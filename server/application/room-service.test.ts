import { beforeEach, expect, test } from 'bun:test';
import { PAINTS } from '@core/animals';
import { CHEER_GAP, type RoomCheer, type RoomSnapshot } from '@core/room-protocol';
import { createMemoryRoomStore } from '../adapters/driven/memory-room-store';
import type { RoomService, RoomWatcher } from './ports/driving';
import { createRoomService } from './room-service';

const LOOK = { animal: 1, sled: 0, paint: PAINTS[0] };
const MINUTE = 60_000;
let now: number;
let rooms: RoomService;

beforeEach(() => {
  now = 1_000_000;
  let turn = 0;
  rooms = createRoomService({
    store: createMemoryRoomStore(),
    clock: { now: () => now },
    random: { secret: () => 'secret' + turn++, pick: (list) => list[turn++ % list.length]! },
    network: { addresses: () => ['10.0.0.7'] },
  });
});

function spy() {
  const seen: RoomSnapshot[] = [];
  const cheers: RoomCheer[] = [];
  const watcher: RoomWatcher & { seen: RoomSnapshot[]; cheers: RoomCheer[]; ended: boolean } = {
    seen,
    cheers,
    ended: false,
    state: (s) => void seen.push(s),
    cheer: (c) => void cheers.push(c),
    gone() {
      this.ended = true;
    },
  };
  return watcher;
}

test('보는 사람이 없는 방만 30분 뒤에 닫힌다', () => {
  const empty = rooms.create();
  const busy = rooms.create();
  rooms.watch(busy.code, null, spy());
  now += 31 * MINUTE;
  rooms.closeIdle();
  expect(() => rooms.resume(empty.code, empty.key)).toThrow('no-room');
  expect(rooms.resume(busy.code, busy.key)).toEqual({ lan: ['10.0.0.7'] });
});

test('새로고침한 진행 화면이 방을 되찾으면 30분을 다시 센다', () => {
  const { code, key } = rooms.create();
  now += 20 * MINUTE;
  rooms.resume(code, key);
  now += 20 * MINUTE;
  rooms.closeIdle();
  expect(() => rooms.resume(code, key)).not.toThrow();
});

test('같은 자리로 탭을 두 개 열었다가 하나만 닫으면 접속 중으로 남는다', () => {
  const { code } = rooms.create();
  const seat = rooms.join(code, { nick: '민준', ...LOOK });
  const host = spy();
  rooms.watch(code, null, host);
  const online = () => host.seen.at(-1)!.players[0]!.online;
  expect(online()).toBe(false);
  const first = rooms.watch(code, seat.token, spy());
  const second = rooms.watch(code, seat.token, spy());
  first();
  first();
  expect(online()).toBe(true);
  second();
  expect(online()).toBe(false);
});

test('경기 명단은 시작한 순간의 참가자로 고정되고, 폰이 준비할 시간을 두고 출발한다', () => {
  const { code, key } = rooms.create();
  const host = spy();
  rooms.watch(code, null, host);
  rooms.join(code, { nick: '민준', ...LOOK });
  const other = rooms.join(code, { nick: '서연', ...LOOK });
  for (const nick of ['지우', '하은']) rooms.join(code, { nick, ...LOOK });
  rooms.startRace(code, key, { seed: 42, seats: 3 });
  rooms.kick(code, key, other.id);
  rooms.join(code, { nick: '도윤', ...LOOK });
  const { players, race } = host.seen.at(-1)!;
  expect(players.map((p) => p.nick)).toEqual(['민준', '지우', '하은', '도윤']);
  expect(race!.roster.map((p) => p.nick)).toEqual(['민준', '서연', '지우', '하은']);
  expect(race!.startAt).toBeGreaterThan(now);
});

test('달리는 사람의 응원은 진행 화면에만 가고, 너무 잦은 것은 버린다', () => {
  const { code, key } = rooms.create();
  const seats = ['민준', '서연'].map((nick) => rooms.join(code, { nick, ...LOOK }));
  const [me, other] = [seats[0]!, seats[1]!];
  const [host, phone] = [spy(), spy()];
  rooms.watch(code, null, host);
  rooms.watch(code, other.token, phone);
  rooms.cheer(code, me.token, 0);
  expect(host.cheers).toEqual([]);

  rooms.startRace(code, key, { seed: 1, seats: 1 });
  const late = rooms.join(code, { nick: '지우', ...LOOK });
  rooms.cheer(code, late.token, 0);
  rooms.cheer(code, me.token, 2);
  rooms.cheer(code, me.token, 3);
  rooms.cheer(code, other.token, 1);
  now += CHEER_GAP;
  rooms.cheer(code, me.token, 4);
  expect(host.cheers).toEqual([
    { from: me.id, cheer: 2 },
    { from: other.id, cheer: 1 },
    { from: me.id, cheer: 4 },
  ]);
  expect(phone.cheers).toEqual([]);
  expect(() => rooms.cheer(code, 'x', 0)).toThrow('not-joined');
  for (const wrong of [-1, 99, 0.5]) expect(() => rooms.cheer(code, me.token, wrong)).toThrow('bad-request');
});

test('방을 닫으면 보던 사람에게 알리고, 그 뒤에는 아무것도 보내지 않는다', () => {
  const { code, key } = rooms.create();
  const phone = spy();
  const stop = rooms.watch(code, null, phone);
  const before = phone.seen.length;
  rooms.close(code, key);
  stop();
  expect(phone.ended).toBe(true);
  expect(phone.seen.length).toBe(before);
});

function hostedRoom() {
  const { code, key } = rooms.create();
  const seat = rooms.join(code, { nick: '민준', ...LOOK });
  const phone = spy();
  rooms.watch(code, seat.token, phone);
  const open = () => rooms.watch(code, null, spy());
  // ms 만큼 지난 뒤 닫을 방을 거둔다.
  const after = (ms: number) => {
    now += ms;
    rooms.closeIdle();
    return phone.ended;
  };
  return { code, key, phone, open, after };
}

test.each([
  ['페이지를 떠나면 15초', true, 15_000],
  ['연결이 끊기면 2분', false, 2 * MINUTE],
])('진행 화면이 %s 뒤에 방을 닫고 남은 폰에 알린다', (_, departed, grace) => {
  const { code, key, open, after } = hostedRoom();
  open()(departed);
  expect(after(grace)).toBe(false);
  expect(after(1)).toBe(true);
  expect(() => rooms.resume(code, key)).toThrow('no-room');
});

test('진행 화면이 다시 연결하거나 방을 되찾으면 세던 시간을 지운다', () => {
  const { code, key, open, after } = hostedRoom();
  open()(true);
  const again = open();
  expect(after(10 * MINUTE)).toBe(false);
  again(true);
  rooms.resume(code, key);
  expect(after(10 * MINUTE)).toBe(false);
});

test('진행 화면이 여럿이면 마지막 하나가 끊긴 때부터 센다', () => {
  const { open, after } = hostedRoom();
  const [first, second] = [open(), open()];
  first(true);
  expect(after(10 * MINUTE)).toBe(false);
  second(true);
  expect(after(15_000)).toBe(false);
  expect(after(1)).toBe(true);
});

test('진행 화면이 연결된 적 없는 방은 폰이 보고 있으면 닫지 않는다', () => {
  expect(hostedRoom().after(60 * MINUTE)).toBe(false);
});

test('보는 사람이 없는 방은 진행 화면이 떠났어도 30분을 기다린다', () => {
  const { code, key } = rooms.create();
  rooms.watch(code, null, spy())(true);
  now += 30 * MINUTE;
  rooms.closeIdle();
  expect(() => rooms.join(code, { nick: '민준', ...LOOK })).not.toThrow();
  now += 30 * MINUTE + 1;
  rooms.closeIdle();
  expect(() => rooms.resume(code, key)).toThrow('no-room');
});
