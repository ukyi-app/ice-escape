// 애플리케이션이 바깥 세계에 기대는 것들. 실제 구현은 adapters/driven 에 있다.
import type { Room } from '../../domain/room';

export interface RoomStore {
  find(code: string): Room | undefined;
  save(room: Room): void;
  remove(code: string): void;
  all(): Room[];
}

export interface Clock {
  now(): number;
}

export interface RandomSource {
  secret(): string;
  pick<T>(list: readonly T[]): T;
}

export interface Network {
  // 같은 네트워크의 폰이 이 컴퓨터에 접속할 수 있는 IPv4 주소
  addresses(): string[];
}
