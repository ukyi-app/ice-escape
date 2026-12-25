import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PAINTS } from '@core/animals';
import { type RefusalCode, ROOM_GONE, type RoomCheer, type RoomMessage, type RoomSnapshot } from '@core/room-protocol';
import { createRoomService } from '../../../application/room-service';
import { createMemoryRoomStore } from '../../driven/memory-room-store';
import { systemClock, systemNetwork, systemRandom } from '../../driven/system';
import { type App, createHttpApp } from './app';

const LOOK = { animal: 1, sled: 0, paint: PAINTS[0] };
let app: App;
let host: string;
let clientDir: string;

beforeAll(async () => {
  clientDir = await mkdtemp(join(tmpdir(), 'ice-escape-client-'));
  await Bun.write(join(clientDir, 'index.html'), '<title>game</title>');
  await Bun.write(join(clientDir, 'assets/app-1a2b.js'), 'run()');
  const rooms = createRoomService({
    store: createMemoryRoomStore(),
    clock: systemClock,
    random: systemRandom,
    network: systemNetwork,
  });
  app = await createHttpApp(rooms, clientDir);
  app.listen({ port: 0, hostname: '127.0.0.1' });
  host = '127.0.0.1:' + app.server!.port;
});
afterAll(async () => {
  await app.stop(true);
  await rm(clientDir, { recursive: true });
});

interface Reply {
  status: number;
  error?: RefusalCode;
  code: string;
  key: string;
  token: string;
  id: number;
  lan: string[];
}
async function post(path: string, body: unknown = {}, type = 'application/json'): Promise<Reply> {
  const res = await fetch(`http://${host}/api/rooms${path}`, {
    method: 'POST',
    headers: { 'content-type': type },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  return { status: res.status, ...((await res.json()) as object) } as Reply;
}

function live(code: string, token?: string) {
  const socket = new WebSocket(`ws://${host}/api/rooms/${code}/live${token ? '?me=' + token : ''}`);
  const states: RoomSnapshot[] = [];
  let wake = () => {};
  const cheered = new Promise<RoomCheer>((done) => {
    socket.addEventListener('message', (e) => {
      const message = JSON.parse(String(e.data)) as RoomMessage;
      if ('cheer' in message) return done(message);
      states.push(message);
      wake();
    });
  });
  const closed = new Promise<number>((done) => socket.addEventListener('close', (e) => done(e.code)));
  return {
    closed,
    cheered,
    send: (message: unknown) => socket.send(JSON.stringify(message)),
    states,
    async until(match: (s: RoomSnapshot) => unknown): Promise<RoomSnapshot> {
      for (;;) {
        const hit = states.find(match);
        if (hit) return hit;
        await new Promise<void>((done) => {
          wake = done;
        });
      }
    },
  };
}

test('입장부터 경기 시작, 내보내기, 방 닫기까지 참가자 폰이 상태를 받는다', async () => {
  const { code, key } = await post('');
  const a = await post(`/${code}/join`, { nick: '민준', ...LOOK });
  const phone = live(code, a.token);
  await phone.until((s) => s.players[0]?.online);
  expect((await post(`/${code}/race`, { key, seed: 1, seats: 1 })).error).toBe('too-few');

  const b = await post(`/${code}/join`, { nick: '서연', ...LOOK });
  for (const nick of ['지우', '하은']) await post(`/${code}/join`, { nick, ...LOOK });
  expect((await post(`/${code}/race`, { key, seed: 42, seats: 4 })).error).toBe('too-few');
  expect((await post(`/${code}/race`, { key, seed: 42, seats: 2 })).status).toBe(200);
  const started = await phone.until((s) => s.race);
  expect(started.race).toMatchObject({ seed: 42, seats: 2 });
  expect(started.race!.startAt).toBeGreaterThan(started.now);

  const screen = live(code);
  await screen.until((s) => s.race);
  phone.send({ cheer: 3 });
  expect(await screen.cheered).toEqual({ from: a.id, cheer: 3 });

  const late = live(code, b.token);
  await late.until((s) => s.players[1]?.online);
  await post(`/${code}/kick`, { key, id: b.id });
  await phone.until((s) => s.race && s.players.length === 3);
  expect(await live(code, b.token).closed).toBe(ROOM_GONE);

  await post(`/${code}/close`, { key });
  expect(await phone.closed).toBe(ROOM_GONE);
  expect(await live(code).closed).toBe(ROOM_GONE);
  for (const secret of [key, a.token, b.token]) expect(JSON.stringify(phone.states)).not.toContain(secret);
});

test('진행 화면이 스스로 닫으면 15초, 연결이 그냥 끊기면 2분 뒤에 방을 닫는다', async () => {
  let now = 0;
  const rooms = createRoomService({
    store: createMemoryRoomStore(),
    clock: { now: () => now },
    random: systemRandom,
    network: systemNetwork,
  });
  const own = await createHttpApp(rooms);
  own.listen({ port: 0, hostname: '127.0.0.1' });
  const base = `ws://127.0.0.1:${own.server!.port}/api/rooms`;
  // 폰이 보는 방에서 진행 화면을 end 로 끊고, 서버가 처리해 폰에 새 상태를 보낼 때까지 기다린다.
  async function leftBy(end: (screen: Bun.WebSocket | WebSocket) => void) {
    const { code } = rooms.create();
    const seat = rooms.join(code, { nick: '민준', ...LOOK });
    const phone = new WebSocket(`${base}/${code}/live?me=${seat.token}`);
    const next = () => new Promise((done) => phone.addEventListener('message', done, { once: true }));
    const closed = new Promise<number>((done) => phone.addEventListener('close', (e) => done(e.code)));
    await next();
    const announced = next();
    const screen = new WebSocket(`${base}/${code}/live`);
    // 열리기 전에 닫으면 종료 코드 없이 끊긴다. 양쪽이 첫 상태를 받은 뒤에 끊는다.
    await Promise.all([announced, new Promise((done) => screen.addEventListener('message', done, { once: true }))]);
    const told = next();
    end(screen);
    await told;
    return { code, closed };
  }
  try {
    const onPurpose = [await leftBy((s) => s.close(1001)), await leftBy((s) => s.close())];
    const lost = await leftBy((s) => (s as Bun.WebSocket).terminate());
    now = 15_001;
    rooms.closeIdle();
    for (const room of onPurpose) expect(await room.closed).toBe(ROOM_GONE);
    expect(() => rooms.join(lost.code, { nick: '서연', ...LOOK })).not.toThrow();
    now = 120_001;
    rooms.closeIdle();
    expect(await lost.closed).toBe(ROOM_GONE);
  } finally {
    await own.stop(true);
  }
});

test('진행자만 경기를 시작하고, 내보내고, 방을 닫을 수 있다', async () => {
  const { code } = await post('');
  for (const action of ['race', 'lobby', 'kick', 'close', 'resume']) {
    expect(await post(`/${code}/${action}`, { key: 'x', seed: 1, seats: 3, id: 1 })).toMatchObject({
      status: 403,
      error: 'not-host',
    });
  }
});

test('겹치는 닉네임, 잘못된 값, 없는 방을 서로 다른 오류로 거절한다', async () => {
  const { code, key } = await post('');
  await post(`/${code}/join`, { nick: '민준', ...LOOK });
  await post(`/${code}/join`, { nick: '서연', ...LOOK });
  const joinError = async (nick: string, look: object) =>
    (await post(`/${code}/join`, { nick, ...LOOK, ...look })).error;
  expect(await joinError(' 민준 ', {})).toBe('nick-taken');
  expect(await joinError('열한글자가넘는닉네임이다', {})).toBe('bad-nick');
  expect(await joinError('  ', {})).toBe('bad-nick');
  expect(await joinError('x', { animal: 999 })).toBe('bad-look');
  expect(await joinError('x', { animal: 0.5 })).toBe('bad-look');
  expect(await joinError('x', { sled: -1 })).toBe('bad-look');
  expect(await joinError('x', { paint: 'url(x)' })).toBe('bad-look');
  const raceError = async (seed: unknown, seats: unknown = 1) =>
    (await post(`/${code}/race`, { key, seed, seats })).error;
  expect(await raceError('1')).toBe('bad-request');
  expect(await raceError(-1)).toBe('bad-seed');
  expect(await raceError(1.5)).toBe('bad-seed');
  expect(await raceError(1, '1')).toBe('bad-request');
  for (const seats of [0, 6, 1.5]) expect(await raceError(1, seats)).toBe('bad-seats');
  expect((await post('/ZZZZZ/join', { nick: 'x', ...LOOK })).error).toBe('no-room');
  expect((await post(`/${code.toLowerCase()}/resume`, { key })).status).toBe(200);
});

test('다른 사이트가 사전 확인 없이 보낼 수 있는 형식의 요청은 받지 않는다', async () => {
  for (const type of ['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data; boundary=x']) {
    expect(await post('', '{}', type)).toMatchObject({ status: 400, error: 'bad-request' });
  }
  expect((await fetch(`http://${host}/api/rooms`, { method: 'POST' })).status).toBe(400);
  expect((await post('', '{}', 'application/json; charset=utf-8')).status).toBe(200);
});

test('배포 환경의 준비 확인에 200 으로 답한다', async () => {
  expect((await fetch(`http://${host}/healthz`)).status).toBe(200);
});

test('빌드한 화면만 내려주고, 이름에 해시가 붙은 파일만 오래 저장하게 한다', async () => {
  const get = (path: string) => fetch(`http://${host}${path}`);
  expect(await (await get('/')).text()).toContain('game');
  expect((await get('/?room=ABCD')).headers.get('cache-control')).toBe('no-cache');
  expect((await get('/assets/app-1a2b.js')).headers.get('cache-control')).toContain('immutable');
  for (const path of ['/server/main.ts', '/package.json', '/assets/%2e%2e/%2e%2e/package.json', '/assets'])
    expect((await get(path)).status).toBe(404);
});
