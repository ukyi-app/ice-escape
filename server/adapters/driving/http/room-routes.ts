import { Elysia, t } from 'elysia';
import { ROOM_GONE, type RoomSnapshot } from '@core/room-protocol';
import type { RoomService } from '../../../application/ports/driving';
import { RoomRefusal } from '../../../domain/refusal';

const DONE = { ok: true } as const;
// 1001 은 페이지를 떠날 때, 1000 과 1005(코드 없이 닫음)는 화면이 스스로 닫을 때다. 연결이 그냥 끊기면 1006 이다.
const DEPARTED = new Set([1000, 1001, 1005]);
// 여기서는 모양만 본다. 닉네임 길이나 인원 같은 규칙은 도메인이 검사한다.
const key = t.String();

export function roomRoutes(rooms: RoomService) {
  const leaveBySocket = new Map<string, (departed: boolean) => void>();
  // 같은 상태를 방 안의 모든 연결에 보내므로 한 번만 글자로 바꾼다.
  const texts = new WeakMap<RoomSnapshot, string>();
  const textOf = (snapshot: RoomSnapshot) => {
    const text = texts.get(snapshot) ?? JSON.stringify(snapshot);
    texts.set(snapshot, text);
    return text;
  };

  return (
    new Elysia({ prefix: '/api/rooms' })
      .ws('/:code/live', {
        query: t.Object({ me: t.Optional(t.String()) }),
        body: t.Object({ cheer: t.Number() }),
        open(ws) {
          try {
            leaveBySocket.set(
              ws.id,
              rooms.watch(ws.data.params.code, ws.data.query.me ?? null, {
                state: (snapshot) => {
                  ws.send(textOf(snapshot));
                },
                cheer: (cheer) => {
                  ws.send(JSON.stringify(cheer));
                },
                gone: () => {
                  ws.close(ROOM_GONE);
                },
              }),
            );
          } catch (error) {
            if (!(error instanceof RoomRefusal)) throw error;
            ws.close(ROOM_GONE, error.code);
          }
        },
        message(ws, { cheer }) {
          const { me } = ws.data.query;
          if (me === undefined) return;
          try {
            rooms.cheer(ws.data.params.code, me, cheer);
          } catch (error) {
            // 방이 닫히거나 내보내진 폰은 곧 연결이 끊긴다. 그사이에 누른 응원은 버린다.
            if (!(error instanceof RoomRefusal)) throw error;
          }
        },
        close(ws, code) {
          leaveBySocket.get(ws.id)?.(DEPARTED.has(code));
          leaveBySocket.delete(ws.id);
        },
      })
      // onParse 는 뒤에 적은 경로에만 걸린다. 본문이 없는 연결 요청(live)은 이보다 앞에 두어야 거절되지 않는다.
      // 다른 사이트가 방문자의 브라우저로 몰래 보내는 요청은 이 형식을 쓰려면 브라우저의 사전 확인에서 막힌다.
      .onParse(({ contentType }) => {
        if (contentType !== 'application/json') throw new RoomRefusal('bad-request');
      })
      .post('/', () => rooms.create(), { body: t.Object({}) })
      .post('/:code/resume', ({ params, body }) => rooms.resume(params.code, body.key), { body: t.Object({ key }) })
      .post('/:code/join', ({ params, body }) => rooms.join(params.code, body), {
        body: t.Object({ nick: t.String(), animal: t.Number(), sled: t.Number(), paint: t.String() }),
      })
      .post(
        '/:code/leave',
        ({ params, body }) => {
          rooms.leave(params.code, body.token);
          return DONE;
        },
        { body: t.Object({ token: t.String() }) },
      )
      .post(
        '/:code/kick',
        ({ params, body }) => {
          rooms.kick(params.code, body.key, body.id);
          return DONE;
        },
        { body: t.Object({ key, id: t.Number() }) },
      )
      .post(
        '/:code/race',
        ({ params, body }) => {
          rooms.startRace(params.code, body.key, body);
          return DONE;
        },
        { body: t.Object({ key, seed: t.Number(), seats: t.Number() }) },
      )
      .post(
        '/:code/lobby',
        ({ params, body }) => {
          rooms.backToLobby(params.code, body.key);
          return DONE;
        },
        { body: t.Object({ key }) },
      )
      .post(
        '/:code/close',
        ({ params, body }) => {
          rooms.close(params.code, body.key);
          return DONE;
        },
        { body: t.Object({ key }) },
      )
  );
}
