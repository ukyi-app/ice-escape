import type { Look } from './animals';

// 서버와 화면이 주고받는 방 상태의 모양.
export const MAX_NICK = 10;
// 방 코드는 영문 대문자 이만큼이다.
export const CODE_LENGTH = 4;

// 방이나 자리가 없어 다시 연결해도 소용없을 때 서버가 쓰는 WebSocket 종료 코드.
export const ROOM_GONE = 4404;

export type RefusalCode =
  | 'bad-request'
  | 'bad-nick'
  | 'bad-look'
  | 'bad-seed'
  | 'bad-seats'
  | 'nick-taken'
  | 'full'
  | 'too-few'
  | 'busy'
  | 'not-host'
  | 'not-joined'
  | 'no-room';

export interface RosterEntry extends Look {
  id: number;
  nick: string;
}

export interface RoomPlayer extends RosterEntry {
  online: boolean;
}

export interface RoomRace {
  id: number;
  seed: number;
  seats: number;
  startAt: number;
  roster: RosterEntry[];
}

export interface RoomSnapshot {
  now: number;
  players: RoomPlayer[];
  race: RoomRace | null;
}

// 경기 중에 폰에서 보내는 응원. 목록에서 몇 번째인지로 주고받는다.
export const CHEERS = [
  { face: '👏', name: '박수' },
  { face: '🔥', name: '불꽃' },
  { face: '😱', name: '비명' },
  { face: '😂', name: '웃음' },
  { face: '💙', name: '하트' },
] as const;
export const CHEER_GAP = 600; // 한 사람이 응원을 다시 보내기까지(ms)
export const isCheer = (cheer: number) => Number.isInteger(cheer) && cheer >= 0 && cheer < CHEERS.length;

export interface RoomCheer {
  from: number; // 보낸 사람의 자리 번호
  cheer: number;
}

// 서버가 보내는 것과 폰이 보내는 것
export type RoomMessage = RoomSnapshot | RoomCheer;
export type PlayerMessage = Pick<RoomCheer, 'cheer'>;
