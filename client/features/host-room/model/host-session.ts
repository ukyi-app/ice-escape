import type { Look } from '@core/animals';
import type { RoomPlayer, RoomRace } from '@core/room-protocol';
import { type RacePlan, roomPlan } from '@/entities/race';
import {
  backToLobby,
  closeRoom,
  createRoom,
  joinRoom,
  kickPlayer,
  leaveRoom,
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
// 함께 달리는 진행자의 자리
const SEAT_KEY = 'ice-escape:host-seat';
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

interface Seat {
  id: number;
  token: string;
}

function readSeat(code: string): Seat | null {
  const saved = readJson(sessionStorage, SEAT_KEY) as Partial<Seat & { code: string }> | null;
  if (saved?.code !== code || typeof saved.id !== 'number' || typeof saved.token !== 'string') return null;
  return { id: saved.id, token: saved.token };
}

export interface JoinEntry extends Look {
  nick: string;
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
  // 진행자가 참가했으면 그 자리 번호, 아니면 null
  mine: number | null;
  // 자리에 앉거나 비우는 요청이 오가는 중
  seating: boolean;
  // 참가 창에 보여 줄 거절 이유
  seatNote: string;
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
  // 진행자가 참가자로도 들어가고, 다시 빠진다.
  join: (entry: JoinEntry) => Promise<void>;
  quit: () => Promise<void>;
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
    mine: null,
    seating: false,
    seatNote: '',
  });
  let room: RoomKey | null = null;
  let link: RoomLink | null = null;
  let seat: Seat | null = null;
  // 진행 화면 연결과 따로 연다. 서버는 이 연결이 있어야 자리를 접속 중으로 보고 응원을 받는다.
  let seatLink: RoomLink | null = null;
  let racing: RoomRace | null = null;
  let seenRace = 0;
  // 방을 새로 열거나 떠날 때마다 오른다. 늦게 도착한 응답이 지금 화면의 것인지 가른다.
  let turn = 0;

  const forget = () => {
    sessionStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(SEAT_KEY);
  };
  const save = (mine: RoomKey) => sessionStorage.setItem(STORAGE_KEY, JSON.stringify(mine));

  function begin(status: string): number {
    seenRace = 0;
    racing = null;
    state.set({
      open: true,
      invite: null,
      status,
      players: [],
      note: '',
      plan: null,
      mine: null,
      seating: false,
      seatNote: '',
    });
    return ++turn;
  }

  function detach() {
    turn++;
    link?.close();
    link = null;
    seatLink?.close();
    seatLink = null;
    seat = null;
  }

  function leave() {
    detach();
    if (room) closeRoom(room.code, room.key).catch((error: unknown) => console.warn('방을 닫지 못했어요', error));
    room = null;
    forget();
    state.patch({ open: false, plan: null, mine: null });
  }

  function planFor(race: RoomRace, screen: RoomLink): RacePlan {
    const id = seat?.id;
    const wire = {
      now: screen.now,
      cheer: (cheer: number) => seatLink?.cheer(cheer),
      // 서버는 내 응원도 진행 화면에 돌려준다. 보낼 때 이미 띄웠으므로 거른다.
      onCheer: (listener: Parameters<RoomLink['onCheer']>[0]) =>
        screen.onCheer((heard) => {
          if (heard.from !== id) listener(heard);
        }),
    };
    return roomPlan(race, wire, id, false);
  }

  function unseat() {
    if (!seat) return;
    seatLink?.close();
    seatLink = null;
    seat = null;
    sessionStorage.removeItem(SEAT_KEY);
    state.patch({ mine: null });
    // 경기 중에 자리가 없어졌으면 구경하는 화면으로 다시 만든다.
    if (link && racing && state.get().plan) state.patch({ plan: planFor(racing, link) });
  }

  function sit(code: string, next: Seat) {
    seat = next;
    sessionStorage.setItem(SEAT_KEY, JSON.stringify({ code, ...next }));
    state.patch({ mine: next.id });
    seatLink = watchRoom(code, next.token, {
      onLink(now) {
        if (now === 'gone') unseat();
      },
      // 내보내도 연결은 남으므로 명단에서 확인한다.
      onState({ players }) {
        if (!players.some((p) => p.id === next.id)) unseat();
      },
    });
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
        racing = race;
        state.patch({ players });
        if (race && race.id !== seenRace) {
          seenRace = race.id;
          state.patch({ plan: planFor(race, watching) });
        } else if (!race && state.get().plan) {
          state.patch({ plan: null });
        }
      },
    });
    link = watching;
    const kept = readSeat(mine.code);
    if (kept) sit(mine.code, kept);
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

  // 자리 요청 하나를 보낸다. 거절되면 refused 로 이유를 넘긴다.
  async function reseat(
    request: (code: string) => Promise<() => void>,
    refused: (reason: string) => void,
  ): Promise<void> {
    if (!room || state.get().seating) return;
    const mine = turn;
    state.patch({ seating: true, seatNote: '' });
    try {
      const apply = await request(room.code);
      if (mine === turn) apply();
    } catch (error) {
      if (!(error instanceof RoomError)) throw error;
      if (mine === turn) refused(error.message);
    }
    if (mine === turn) state.patch({ seating: false });
  }

  const join = (entry: JoinEntry) =>
    reseat(
      async (code) => {
        const next = await joinRoom(code, entry);
        return () => sit(code, next);
      },
      (seatNote) => state.patch({ seatNote }),
    );

  async function quit() {
    if (!seat) return;
    const { token } = seat;
    await reseat(
      async (code) => {
        await leaveRoom(code, token);
        return unseat;
      },
      (note) => state.patch({ note }),
    );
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
    join,
    quit,
  };
}
