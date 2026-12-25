import {
  type PlayerMessage,
  ROOM_GONE,
  type RoomCheer,
  type RoomMessage,
  type RoomSnapshot,
} from '@core/room-protocol';
import { api } from '@/shared/api';

const RETRY_MS = 2000;

export type LinkState = 'ok' | 'retry' | 'gone';
export interface RoomLink {
  // 서버 시각에 맞춘 지금. 상태를 한 번이라도 받은 뒤에만 쓸 수 있다.
  now: () => number;
  // 자리에 앉은 폰만 보낼 수 있다. 연결이 끊겨 있으면 버린다.
  cheer: (cheer: number) => void;
  // 진행 화면에만 온다. 돌려받은 함수를 부르면 그만 듣는다.
  onCheer: (listener: (cheer: RoomCheer) => void) => () => void;
  close: () => void;
}
interface Listener {
  onState: (state: RoomSnapshot) => void;
  onLink: (link: LinkState) => void;
}

// 방 상태를 구독한다. 연결이 끊기면 스스로 다시 잇고, 방이나 자리가 없다고 서버가 답할 때만 끝낸다.
export function watchRoom(code: string, token: string | null, { onState, onLink }: Listener): RoomLink {
  // 받은 서버 시각은 전송 시간만큼 늦으므로, 여러 번 받은 차이 중 가장 큰 값이 실제에 가장 가깝다.
  let offset = -Infinity;
  let socket: WebSocket;
  let timer: ReturnType<typeof setTimeout>;
  let done = false;
  const cheerers = new Set<(cheer: RoomCheer) => void>();

  function open() {
    socket = api.rooms({ code }).live.subscribe({ query: token === null ? {} : { me: token } }).ws;
    socket.addEventListener('open', () => {
      if (!done) onLink('ok');
    });
    socket.addEventListener('message', (event: MessageEvent<string>) => {
      if (done) return;
      const message = JSON.parse(event.data) as RoomMessage;
      if ('cheer' in message) {
        for (const listener of cheerers) listener(message);
        return;
      }
      offset = Math.max(offset, message.now - Date.now());
      onState(message);
    });
    // 페이지를 떠날 때나 서버가 잠깐 꺼졌을 때도 닫히므로, 종료 코드로 이유를 가른다.
    socket.addEventListener('close', (event) => {
      if (done) return;
      if (event.code === ROOM_GONE) {
        done = true;
        onLink('gone');
        return;
      }
      onLink('retry');
      timer = setTimeout(open, RETRY_MS);
    });
  }
  open();
  return {
    now: () => Date.now() + offset,
    cheer(cheer) {
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ cheer } satisfies PlayerMessage));
    },
    onCheer(listener) {
      cheerers.add(listener);
      return () => void cheerers.delete(listener);
    },
    close() {
      done = true;
      clearTimeout(timer);
      socket.close();
    },
  };
}
