import { randomLook } from '@core/animals';
import type { RoomPlayer, RoomSnapshot } from '@core/room-protocol';
import { type RacePlan, roomPlan } from '@/entities/race';
import { joinRoom, leaveRoom, RoomError, type RoomLink, watchRoom } from '@/entities/room';
import { readJson } from '@/shared/lib/read-json';
import { createStore, type Store } from '@/shared/lib/store';
import { type JoinEntry, keepEntry, keptEntry } from './room-code';

interface Seat {
  id: number;
  token: string;
}
export interface PlayerState {
  // join: 입장 화면, wait: 대기 화면. 저장된 자리로 다시 연결하는 동안에도 wait 이고 me 는 비어 있다.
  // missing: 적은 코드의 방이 없다, closed: 들어와 있던 방이 닫혔다.
  view: 'join' | 'wait' | 'missing' | 'closed';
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
    entry: keptEntry() ?? { nick: '', ...randomLook((list) => list[Math.floor(Math.random() * list.length)]!) },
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

  function vacate(view: 'join' | 'missing' | 'closed', note = '') {
    detach();
    seat = null;
    localStorage.removeItem(storageKey);
    const { me, entry } = state.get();
    const mine = me ? { nick: me.nick, animal: me.animal, sled: me.sled, paint: me.paint } : entry;
    if (view !== 'join') keepEntry(mine);
    state.patch({ view, note, entry: mine, room: null, me: null, plan: null });
  }

  // 자리를 비우고 입장 화면으로 간다. 방이 없으면 방이 닫혔다고 알린다.
  async function giveUp(token: string, note: string, stillMine: () => boolean) {
    let trouble: RoomError | null = null;
    try {
      await leaveRoom(code, token);
    } catch (error) {
      if (!(error instanceof RoomError)) throw error;
      trouble = error;
    }
    if (!stillMine()) return;
    if (trouble?.code === 'no-room') vacate('closed');
    else vacate('join', trouble?.message ?? note);
  }

  function sit(next: Seat) {
    seat = next;
    localStorage.setItem(storageKey, JSON.stringify(next));
    const watching = watchRoom(code, next.token, {
      onLink(now) {
        // 방이 닫힌 것과 연결이 끊긴 사이에 내보내진 것이 똑같이 gone 으로 온다. 자리를 비워 달라고 해 보면 갈린다.
        if (now === 'gone') void giveUp(next.token, new RoomError('not-joined').message, () => link === watching);
        else state.patch({ note: now === 'retry' ? '연결이 끊겨 다시 연결하고 있어요.' : '' });
      },
      onState(room) {
        const me = room.players.find((p) => p.id === next.id);
        if (!me) return vacate('join', '진행자가 내보냈어요. 다시 입장할 수 있어요.');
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
        if (error.code === 'no-room') vacate('missing');
        else state.patch({ note: error.message });
      } finally {
        state.patch({ busy: false });
      }
    },
    async rejoin() {
      if (!seat || !state.get().me) return;
      const { token } = seat;
      detach();
      await giveUp(token, '', () => link === null);
    },
    dropRace: (note) => state.patch({ plan: null, note }),
  };
}
