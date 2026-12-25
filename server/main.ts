// 조립하는 곳. 어떤 어댑터를 어떤 포트에 꽂을지는 여기서만 정한다.
import { createMemoryRoomStore } from './adapters/driven/memory-room-store';
import { systemClock, systemNetwork, systemRandom } from './adapters/driven/system';
import { createHttpApp } from './adapters/driving/http/app';
import { createRoomService } from './application/room-service';

const SWEEP_MS = 60_000;
// 개발할 때는 화면을 Vite 가 내려주므로 API 만 연다.
const dev = process.argv.includes('--dev');
const port = Number(process.env.PORT ?? 5280);
// 밖에서 바로 들어오지 못하게 이 컴퓨터에만 연다. 컨테이너처럼 밖으로 열어야 하면 HOST=0.0.0.0 으로 켠다.
const hostname = process.env.HOST ?? '127.0.0.1';

const rooms = createRoomService({
  store: createMemoryRoomStore(),
  clock: systemClock,
  random: systemRandom,
  // 서버의 내부 주소는 개발할 때만 알려 준다.
  network: dev ? systemNetwork : { addresses: () => [] },
});
setInterval(() => rooms.closeIdle(), SWEEP_MS);

const app = await createHttpApp(rooms, dev ? undefined : `${import.meta.dir}/../dist`);
try {
  app.listen({ port, hostname });
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw error;
  console.error(`${port} 포트를 이미 쓰고 있어요. PORT=5290 bun start 처럼 바꿔 실행하세요.`);
  process.exit(1);
}
// 컨테이너의 PID 1 은 처리기가 없으면 SIGTERM 을 무시해, 배포할 때마다 유예 시간을 다 채우고서야 꺼진다.
// 열려 있는 WebSocket 은 스스로 닫히지 않으므로 기다리지 않고 끊는다.
process.on('SIGTERM', () => void app.stop(true).finally(() => process.exit(0)));
if (!dev) console.log(`http://${hostname}:${port} 에 열었어요.`);
