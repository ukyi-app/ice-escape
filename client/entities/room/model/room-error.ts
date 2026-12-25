import { MAX_NICK, type RefusalCode } from '@core/room-protocol';
import { FEWEST } from '@core/rules';

type Trouble = RefusalCode | 'server' | 'offline' | 'no-server';

const RETRY = '요청을 처리하지 못했어요. 다시 시도해 주세요.';
const MESSAGES: Record<Trouble, string> = {
  offline: '서버에 연결하지 못했어요. 네트워크를 확인해 주세요.',
  'no-server': '참가자 모드 서버가 응답하지 않아요. bun start 로 연 주소인지 확인해 주세요.',
  'no-room': '없는 방이에요. QR 코드를 다시 찍어 주세요.',
  'nick-taken': '이미 쓰고 있는 닉네임이에요.',
  'bad-nick': `닉네임을 1~${MAX_NICK}자로 적어 주세요.`,
  'too-few': `참가자가 ${FEWEST}명 이상 모여야 시작할 수 있어요.`,
  full: '방이 가득 찼어요.',
  busy: '지금은 방을 더 만들 수 없어요. 잠시 뒤 다시 해 주세요.',
  'not-host': '이 방의 진행자가 아니에요.',
  'not-joined': '자리가 없어졌어요. 다시 입장해 주세요.',
  server: RETRY,
  'bad-request': RETRY,
  'bad-look': RETRY,
  'bad-seed': RETRY,
  'bad-seats': RETRY,
};

export class RoomError extends Error {
  override name = 'RoomError';

  constructor(readonly code: Trouble) {
    super(MESSAGES[code]);
  }
}

const isTrouble = (code: unknown): code is Trouble => typeof code === 'string' && Object.hasOwn(MESSAGES, code);

// 연결 실패, 방 서버가 아닌 응답, 서버가 거절한 이유를 가른다.
export function troubleFrom(value: unknown): RoomError {
  if (value instanceof Error) return new RoomError('offline');
  if (!value || typeof value !== 'object' || !('error' in value)) return new RoomError('no-server');
  return new RoomError(isTrouble(value.error) ? value.error : 'server');
}
