import type { RefusalCode } from '@core/room-protocol';
import { Elysia } from 'elysia';
import type { RoomService } from '../../../application/ports/driving';
import { RoomRefusal } from '../../../domain/refusal';
import { clientFiles } from './client-files';
import { roomRoutes } from './room-routes';

const MAX_BODY = 4096;
// 서버는 이 시간이 다 되기 조금 전에 ping 을 보낸다. 앞단의 프록시(Cloudflare)가 조용한 연결을 먼저 끊지 않게 짧게 둔다.
const SOCKET_IDLE_S = 60;
const STATUS = {
  'bad-request': 400,
  'bad-nick': 400,
  'bad-look': 400,
  'bad-seed': 400,
  'bad-seats': 400,
  'not-host': 403,
  'no-room': 404,
  'not-joined': 404,
  'nick-taken': 409,
  full: 409,
  'too-few': 409,
  busy: 503,
} as const satisfies Record<RefusalCode, number>;

// clientDir 이 없으면 API 만 제공한다(개발할 때는 화면을 Vite 가 내려준다).
export async function createHttpApp(rooms: RoomService, clientDir?: string) {
  const app = new Elysia({ serve: { maxRequestBodySize: MAX_BODY }, websocket: { idleTimeout: SOCKET_IDLE_S } })
    .onError(({ code, error, status }) => {
      if (error instanceof RoomRefusal) return status(STATUS[error.code], { error: error.code });
      switch (code) {
        case 'VALIDATION':
        case 'PARSE':
          return status(400, { error: 'bad-request' as const });
        case 'NOT_FOUND':
          return status(404, { error: 'not-found' as const });
        default:
          console.error(error);
          return status(500, { error: 'server' as const });
      }
    })
    // 배포 환경이 서버가 준비됐는지 물어보는 주소.
    .get('/healthz', () => 'ok')
    .use(roomRoutes(rooms));
  if (clientDir) app.use(await clientFiles(clientDir));
  return app;
}

export type App = Awaited<ReturnType<typeof createHttpApp>>;
