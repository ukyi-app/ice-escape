// 바깥(HTTP 등)이 방을 다룰 때 부르는 입구. 거절은 모두 RoomRefusal 로 던진다.
import type { Look } from '@core/animals';
import type { RoomCheer, RoomSnapshot } from '@core/room-protocol';
import type { Seat } from '../../domain/room';

export interface RoomWatcher {
  state(snapshot: RoomSnapshot): void;
  // 진행 화면에만 온다. 폰마다 모두의 응원을 보내면 200명일 때 전송이 사람 수의 제곱으로 는다.
  cheer(cheer: RoomCheer): void;
  // 방이 닫혔다. 이 뒤로는 아무것도 보내지 않는다.
  gone(): void;
}

export interface OpenedRoom {
  code: string;
  key: string;
  lan: string[];
}

export interface RoomService {
  create(): OpenedRoom;
  // 새로고침한 진행 화면이 열쇠로 방을 되찾는다.
  resume(code: string, key: string): { lan: string[] };
  close(code: string, key: string): void;
  join(code: string, entry: Look & { nick: string }): Seat;
  leave(code: string, token: string): void;
  kick(code: string, key: string, id: number): void;
  startRace(code: string, key: string, race: { seed: number; seats: number }): void;
  backToLobby(code: string, key: string): void;
  cheer(code: string, token: string, cheer: number): void;
  // token 이 null 이면 진행 화면이다. 곧바로 지금 상태를 한 번 보내고, 바뀔 때마다 다시 보낸다. 돌려받은 함수를 부르면 그만 받는다.
  // 화면 쪽이 일부러 닫았거나 페이지를 떠난 것이면 departed 에 참을 넘긴다. 진행 화면이면 방을 더 빨리 닫는다.
  watch(code: string, token: string | null, watcher: RoomWatcher): (departed?: boolean) => void;
  // 진행 화면이 돌아오지 않는 방과 오래 빈 방을 닫는다.
  closeIdle(): void;
}
