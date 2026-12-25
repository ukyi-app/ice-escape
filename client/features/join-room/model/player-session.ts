import { type Look, randomLook } from '@core/animals';
import type { RoomPlayer, RoomSnapshot } from '@core/room-protocol';
import { type RacePlan, roomPlan } from '@/entities/race';
import { joinRoom, leaveRoom, RoomError, type RoomLink, watchRoom } from '@/entities/room';
import { readJson } from '@/shared/lib/read-json';
import { createStore, type Store } from '@/shared/lib/store';

interface Seat {
  id: number;
  token: string;
}
export interface JoinEntry extends Look {
  nick: string;
}

export interface PlayerState {
  // join: 입장 화면, wait: 대기 화면. 저장된 자리로 다시 연결하는 동안에도 wait 이고 me 는 비어 있다.
  view: 'join' | 'wait';
  entry: JoinEntry;
  busy: boolean;
  note: string;
  room: RoomSnapshot | null;
  me: RoomPlayer | null;
  plan: RacePlan | null;
}

export interface PlayerSession {
  state: Store<PlayerState>;
  // 새로고침 전에 앉아 있던 자리가 있으면 이어서 앉는다.
  resume: () => void;
  detach: () => void;
  setEntry: (entry: JoinEntry) => void;
  join: () => Promise<void>;
  // 자리를 비우고 닉네임과 모습을 다시 고른다.
  rejoin: () => Promise<void>;
  // 이 폰에서만 경기를 접고 대기 화면으로 간다.
  dropRace: (note: string) => void;
}

function readSeat(key: string): Seat | null {
  const seat = readJson(localStorage, key) as Partial<Seat> | null;
  return typeof seat?.id === 'number' && typeof seat.token === 'string' ? { id: seat.id, token: seat.token } : null;
}

export function createPlayerSession(code: string): PlayerSession {
  const storageKey = 'ice-escape:' + code;
  const state = createStore<PlayerState>({
    view: readSeat(storageKey) ? 'wait' : 'join',
    entry: { nick: '', ...randomLook((list) => list[Math.floor(Math.random() * list.length)]!) },
    busy: false,
    note: '',
    room: null,
    me: null,
    plan: null,
  });
  let seat: Seat | null = null;
  let link: RoomLink | null = null;
  let seenRace = 0;

  function detach() {
    link?.close();
    link = null;
  }

  function showJoin(note: string) {
    detach();
    seat = null;
    localStorage.removeItem(storageKey);
    state.patch({ view: 'join', note, room: null, me: null, plan: null });
  }

  function sit(next: Seat) {
    seat = next;
    localStorage.setItem(storageKey, JSON.stringify(next));
    const watching = watchRoom(code, next.token, {
      onLink(now) {
        if (now === 'gone') showJoin('방이 닫혔거나 자리가 없어졌어요. QR 코드를 다시 찍어 주세요.');
        else state.patch({ note: now === 'retry' ? '연결이 끊겨 다시 연결하고 있어요.' : '' });
      },
      onState(room) {
        const me = room.players.find((p) => p.id === next.id);
        if (!me) return showJoin('진행자가 내보냈어요. 다시 입장할 수 있어요.');
        state.patch({ view: 'wait', room, me });
        const { race } = room;
        if (!race) state.patch({ plan: null });
        else if (race.id !== seenRace && race.roster.some((p) => p.id === next.id)) {
          seenRace = race.id;
          state.patch({ plan: roomPlan(race, watching, next.id) });
        }
      },
    });
    link = watching;
  }

  return {
    state,
    detach,
    resume() {
      const saved = readSeat(storageKey);
      if (!saved) return;
      seenRace = 0;
      sit(saved);
    },
    setEntry: (entry) => state.patch({ entry }),
    async join() {
      state.patch({ busy: true, note: '' });
      try {
        sit(await joinRoom(code, state.get().entry));
      } catch (error) {
        if (!(error instanceof RoomError)) throw error;
        state.patch({ note: error.message });
      } finally {
        state.patch({ busy: false });
      }
    },
    async rejoin() {
      const { me, entry } = state.get();
      if (!seat || !me) return;
      const { token } = seat;
      detach();
      state.patch({ entry: { ...entry, nick: me.nick } });
      try {
        await leaveRoom(code, token);
        showJoin('');
      } catch (error) {
        if (!(error instanceof RoomError)) throw error;
        showJoin(error.message);
      }
    },
    dropRace: (note) => state.patch({ plan: null, note }),
  };
}
