import type { Sim } from '@core/sim';

// 순위가 정해진 뒤, 배에 오르는 모습을 옆에서 비추는 시간(hold)과 결과가 뜨기까지(result)의 시간(초)
const BOARDED = { hold: 2.1, result: 3.4 };
const CRUMBLE = 2.6; // 배를 놓친 사람이 있으면 남은 얼음이 다 무너질 때까지 더 보여 준다(초).

export function ceremony({ crumbleAt, endedAt }: Sim) {
  if (crumbleAt === Infinity) return BOARDED;
  const hold = crumbleAt - endedAt + CRUMBLE;
  return { hold, result: hold + BOARDED.result - BOARDED.hold };
}
