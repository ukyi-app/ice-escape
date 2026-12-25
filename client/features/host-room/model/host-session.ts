import type { RoomPlayer } from '@core/room-protocol';
import { type RacePlan, roomPlan } from '@/entities/race';
import {
  backToLobby,
  closeRoom,
  createRoom,
  kickPlayer,
  type LinkState,
  RoomError,
  type RoomLink,
  resumeRoom,
  startRoomRace,
  watchRoom,
} from '@/entities/room';
import { readJson } from '@/shared/lib/read-json';
import { createStore, type Store } from '@/shared/lib/store';
import { type Invite, inviteTo } from './invite';

// 탭마다 따로 남는 sessionStorage 에 방 열쇠를 두어, 새로고침한 탭만 같은 방을 이어서 진행한다.
const STORAGE_KEY = 'ice-escape:host';
const REOPENING = '방을 다시 여는 중…';
const NO_ROOM = '방이 닫혔어요. 명단으로 돌아갔다가 다시 만들어 주세요.';

interface RoomKey {
  code: string;
  key: string;
}

function readSaved(): RoomKey | null {
  const saved = readJson(sessionStorage, STORAGE_KEY) as Partial<RoomKey> | null;
  if (typeof saved?.code !== 'string' || typeof saved.key !== 'string') return null;
  return { code: saved.code, key: saved.key };
}

export interface HostState {
  // 참가자 모드 창이 떠 있는가
  open: boolean;
  // 방이 준비되기 전에는 null 이고, 그동안 QR 자리에 status 를 보여 준다.
  invite: Invite | null;
  status: string;
  players: RoomPlayer[];
  note: string;
  plan: RacePlan | null;
}

export interface HostSession {
  state: Store<HostState>;
  open: () => Promise<void>;
  // 새로고침 전에 진행하던 방이 있으면 이어서 연다.
  resume: () => Promise<void>;
  leave: () => void;
  // 화면에서 빠질 때 연결만 끊는다. 방은 그대로 남는다.
  detach: () => void;
  setNote: (note: string) => void;
  startRace: (race: { seed: number; seats: number }) => Promise<void>;
  endRace: () => Promise<void>;
  // 이 화면에서만 경기를 접고 이유를 보여 준다.
  dropRace: (note: string) => void;
  kick: (id: number) => Promise<void>;
}

export function createHostSession(): HostSession {
  const state = createStore<HostState>({
    // 이어서 열 방이 있으면 처음부터 방 화면을 보여 준다. 그러지 않으면 명단 화면이 잠깐 스친다.
    open: readSaved() !== null,
    invite: null,
    status: REOPENING,
    players: [],
    note: '',
    plan: null,
  });
  let room: RoomKey | null = null;
  let link: RoomLink | null = null;
  let seenRace = 0;
  // 방을 새로 열거나 떠날 때마다 오른다. 늦게 도착한 응답이 지금 화면의 것인지 가른다.
  let turn = 0;

  const forget = () => sessionStorage.removeItem(STORAGE_KEY);
  const save = (mine: RoomKey) => sessionStorage.setItem(STORAGE_KEY, JSON.stringify(mine));

  function begin(status: string): number {
    seenRace = 0;
    state.set({ open: true, invite: null, status, players: [], note: '', plan: null });
    return ++turn;
  }

  function detach() {
    turn++;
    link?.close();
    link = null;
  }

  function leave() {
    detach();
    if (room) closeRoom(room.code, room.key).catch((error: unknown) => console.warn('방을 닫지 못했어요', error));
    room = null;
    forget();
    state.patch({ open: false, plan: null });
  }

  function run(mine: RoomKey, lan: readonly string[]) {
    room = mine;
    const { invite, reachable } = inviteTo(mine.code, lan);
    const notes: Record<LinkState, string> = {
      ok: reachable ? '' : '이 주소는 이 컴퓨터에서만 열려요. 폰에서 열 수 있는 주소로 다시 열어 주세요.',
      retry: '서버와 연결이 끊겨 다시 연결하고 있어요.',
      gone: NO_ROOM,
    };
    state.patch({ invite });
    const watching = watchRoom(mine.code, null, {
      onLink(now) {
        if (now === 'gone') forget();
        state.patch({ note: notes[now] });
      },
      onState({ players, race }) {
        state.patch({ players });
        if (race && race.id !== seenRace) {
          seenRace = race.id;
          state.patch({ plan: roomPlan(race, watching) });
        } else if (!race && state.get().plan) {
          state.patch({ plan: null });
        }
      },
    });
    link = watching;
  }

  async function open() {
    leave();
    const mine = begin('방을 만드는 중…');
    let made;
    try {
      made = await createRoom();
    } catch (error) {
      if (!(error instanceof RoomError)) throw error;
      if (mine === turn) state.patch({ status: '방을 만들지 못했어요', note: error.message });
      return;
    }
    const { code, key, lan } = made;
    if (mine !== turn) {
      await closeRoom(code, key);
      return;
    }
    run({ code, key }, lan);
    save({ code, key });
  }

  async function resume() {
    const saved = readSaved();
    if (!saved) return;
    const mine = begin(REOPENING);
    try {
      const { lan } = await resumeRoom(saved.code, saved.key);
      if (mine === turn) run({ code: saved.code, key: saved.key }, lan);
    } catch (error) {
      if (!(error instanceof RoomError)) throw error;
      if (mine !== turn) return;
      const gone = error.code === 'no-room' || error.code === 'not-host';
      if (gone) forget();
      state.patch({
        status: '방을 열지 못했어요',
        note: gone ? NO_ROOM : error.message + ' 새로고침하면 다시 시도해요.',
      });
    }
  }

  // 서버가 거절하면 대기실로 돌아가 이유를 보여 준다.
  async function tell(request: (room: RoomKey) => Promise<unknown>) {
    if (!room) return;
    try {
      await request(room);
    } catch (error) {
      if (!(error instanceof RoomError)) throw error;
      dropRace(error.message);
    }
  }

  const setNote = (note: string) => state.patch({ note });
  const dropRace = (note: string) => state.patch({ plan: null, note });

  return {
    state,
    open,
    resume,
    leave,
    detach,
    setNote,
    dropRace,
    startRace: (race) => tell(({ code, key }) => startRoomRace(code, key, race)),
    endRace: () => tell(({ code, key }) => backToLobby(code, key)),
    kick: (id) => tell(({ code, key }) => kickPlayer(code, key, id)),
  };
}
