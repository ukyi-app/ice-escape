import { afterAll, beforeEach, expect, test } from 'bun:test';
import { PAINTS } from '@core/animals';
import { ROOM_GONE } from '@core/room-protocol';
import { roomCodeFrom } from './room-code';

const SEAT = { id: 1, token: 'mine' };
const LOOK = { animal: 3, sled: 2, paint: PAINTS[4] };

// 브라우저와 서버 자리를 대신한다. 서버의 답은 테스트마다 answer 로 정한다.
class FakeStorage {
  #items = new Map<string, string>();
  getItem = (key: string) => this.#items.get(key) ?? null;
  setItem = (key: string, value: string) => void this.#items.set(key, value);
  removeItem = (key: string) => void this.#items.delete(key);
}
let socket: EventTarget;
class FakeSocket extends EventTarget {
  constructor() {
    super();
    // oxlint-disable-next-line typescript/no-this-alias
    socket = this;
  }
  send() {}
  close() {}
}
let answer: (path: string) => Response;
const refuse = (error: string) => Response.json({ error }, { status: 404 });
const real = new Map(
  ['location', 'localStorage', 'sessionStorage', 'WebSocket', 'fetch'].map((name) => [
    name,
    Object.getOwnPropertyDescriptor(globalThis, name),
  ]),
);
const fake = (name: string, value: unknown) =>
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
fake('location', { origin: 'http://room.test', pathname: '/' });
fake('WebSocket', FakeSocket);
fake('fetch', async (input: string | URL | Request) =>
  answer(new URL(input instanceof Request ? input.url : input).pathname),
);
const { createPlayerSession } = await import('./player-session');

beforeEach(() => {
  fake('localStorage', new FakeStorage());
  fake('sessionStorage', new FakeStorage());
});
afterAll(() => {
  for (const [name, own] of real) {
    if (own) Object.defineProperty(globalThis, name, own);
    else Reflect.deleteProperty(globalThis, name);
  }
});

const hear = (event: Event) => {
  socket.dispatchEvent(event);
  return Bun.sleep(5);
};
const gone = () => hear(Object.assign(new Event('close'), { code: ROOM_GONE }));

async function seated() {
  answer = () => Response.json(SEAT);
  const session = createPlayerSession('ABCD');
  session.setEntry({ nick: '여우', ...LOOK });
  await session.join();
  const players = [{ id: 1, nick: '여우', ...LOOK, online: true }];
  await hear(new MessageEvent('message', { data: JSON.stringify({ now: 0, players, race: null }) }));
  expect(session.state.get().view).toBe('wait');
  return session;
}

test('방 코드는 소문자와 앞뒤 공백을 받고, 영문 네 글자가 아니면 거절한다', () => {
  expect(roomCodeFrom(' abCd\n')).toBe('ABCD');
  for (const wrong of ['', 'abc', 'abcde', 'ab d', 'ab1d', 'ㅁㅠㅊㅇ']) expect(roomCodeFrom(wrong)).toBeNull();
});

test('없는 방이면 코드를 고치게 하고, 다시 열어도 적어 둔 닉네임과 모습이 남는다', async () => {
  answer = () => refuse('no-room');
  const session = createPlayerSession('ABCD');
  session.setEntry({ nick: '여우', ...LOOK });
  await session.join();
  expect(session.state.get().view).toBe('missing');
  expect(createPlayerSession('EFGH').state.get().entry).toEqual({ nick: '여우', ...LOOK });
});

test('방이 닫히면 닫혔다고 알리고, 자리만 없어졌으면 다시 입장하게 한다', async () => {
  const closed = await seated();
  answer = () => refuse('no-room');
  await gone();
  expect(closed.state.get()).toMatchObject({ view: 'closed', room: null, plan: null });

  const kicked = await seated();
  answer = () => Response.json({ ok: true });
  await gone();
  expect(kicked.state.get()).toMatchObject({ view: 'join', entry: { nick: '여우', ...LOOK } });
  expect(kicked.state.get().note).not.toBe('');
});
