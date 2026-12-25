import { CODE_LENGTH } from '@core/room-protocol';
import { RoomRefusal } from '../domain/refusal';
import { Room } from '../domain/room';
import type { Clock, Network, RandomSource, RoomStore } from './ports/driven';
import type { RoomService, RoomWatcher } from './ports/driving';

// 숫자 0, 1 과 헷갈리는 I, O 와 L 은 방 코드에 쓰지 않는다.
const LETTERS = [...'ABCDEFGHJKMNPQRSTUVWXYZ'];
const MAX_ROOMS = 200;
const IDLE_MS = 30 * 60 * 1000;
// 진행 화면이 모두 끊긴 방을 닫기까지 기다리는 시간. 새로고침한 방장이 돌아올 수 있어야 한다.
const HOST_LEFT_MS = 15_000; // 진행 화면이 스스로 닫았거나 페이지를 떠났다.
const HOST_LOST_MS = 2 * 60 * 1000; // 네트워크가 끊겼거나 폰이 다른 앱으로 넘어갔다.
const LEAD_MS = 2500; // 모든 폰이 바다를 그릴 시간을 준 뒤 카운트다운을 시작한다.

interface Ports {
  store: RoomStore;
  clock: Clock;
  random: RandomSource;
  network: Network;
}

export function createRoomService({ store, clock, random, network }: Ports): RoomService {
  const audiences = new Map<Room, Set<RoomWatcher>>();
  const screens = new WeakSet<RoomWatcher>(); // 진행 화면
  const deadlines = new WeakMap<Room, number>(); // 진행 화면이 모두 끊긴 방을 닫을 시각
  const audienceOf = (room: Room) => audiences.get(room) ?? new Set<RoomWatcher>();

  function find(code: string): Room {
    const room = store.find(code.toUpperCase());
    if (!room) throw new RoomRefusal('no-room');
    return room;
  }

  function announce(room: Room) {
    room.touchedAt = clock.now();
    const snapshot = room.snapshot(room.touchedAt);
    for (const watcher of audienceOf(room)) watcher.state(snapshot);
  }

  function remove(room: Room) {
    const audience = audienceOf(room);
    store.remove(room.code);
    audiences.delete(room);
    for (const watcher of audience) watcher.gone();
  }

  function newCode(): string {
    let code;
    do code = Array.from({ length: CODE_LENGTH }, () => random.pick(LETTERS)).join('');
    while (store.find(code));
    return code;
  }

  return {
    create() {
      if (store.all().length >= MAX_ROOMS) throw new RoomRefusal('busy');
      const room = new Room(newCode(), random.secret(), clock.now());
      store.save(room);
      return { code: room.code, key: room.key, lan: network.addresses() };
    },
    resume(code, key) {
      const room = find(code);
      room.assertHost(key);
      deadlines.delete(room);
      room.touchedAt = clock.now();
      return { lan: network.addresses() };
    },
    close(code, key) {
      const room = find(code);
      room.assertHost(key);
      remove(room);
    },
    join(code, { nick, animal, sled, paint }) {
      const room = find(code);
      const seat = room.join({ nick, animal, sled, paint, token: random.secret() });
      announce(room);
      return seat;
    },
    leave(code, token) {
      const room = find(code);
      room.leave(token);
      announce(room);
    },
    kick(code, key, id) {
      const room = find(code);
      room.kick(key, id);
      announce(room);
    },
    startRace(code, key, { seed, seats }) {
      const room = find(code);
      room.startRace(key, { seed, seats, startAt: clock.now() + LEAD_MS });
      announce(room);
    },
    backToLobby(code, key) {
      const room = find(code);
      room.backToLobby(key);
      announce(room);
    },
    cheer(code, token, cheer) {
      const room = find(code);
      const from = room.cheer(token, cheer, clock.now());
      if (from === null) return;
      for (const watcher of audienceOf(room)) if (screens.has(watcher)) watcher.cheer({ from, cheer });
    },
    watch(code, token, watcher) {
      const room = find(code);
      if (token === null) {
        screens.add(watcher);
        deadlines.delete(room);
      }
      const disconnect = token === null ? null : room.connect(token);
      audiences.set(room, audienceOf(room).add(watcher));
      announce(room);
      return (departed = false) => {
        if (!audiences.get(room)?.delete(watcher)) return;
        disconnect?.();
        if (token === null && ![...audienceOf(room)].some((other) => screens.has(other))) {
          deadlines.set(room, clock.now() + (departed ? HOST_LEFT_MS : HOST_LOST_MS));
        }
        announce(room);
      };
    },
    closeIdle() {
      for (const room of store.all()) {
        // 보는 사람이 없는 방은 내보낼 사람이 없으니, 진행 화면이 떠났어도 오래 비었을 때만 닫는다.
        const over = audienceOf(room).size
          ? clock.now() > (deadlines.get(room) ?? Infinity)
          : clock.now() - room.touchedAt > IDLE_MS;
        if (over) remove(room);
      }
    },
  };
}
