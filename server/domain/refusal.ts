import type { RefusalCode } from '@core/room-protocol';

// 규칙에 맞지 않아 거절한 요청. 화면은 code 로 다음 행동과 안내 문구를 고른다.
export class RoomRefusal extends Error {
  override name = 'RoomRefusal';

  constructor(readonly code: RefusalCode) {
    super(code);
  }
}
