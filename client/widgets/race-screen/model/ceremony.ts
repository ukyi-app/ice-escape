import type { Sim } from '@core/sim';

// 순위가 정해진 뒤, 배에 오르는 모습을 옆에서 비추는 시간(hold)과 결과가 뜨기까지(result)의 시간(초)
const BOARDED = { hold: 2.1, result: 3.4 };
// 배를 놓친 사람이 있으면 바다에 빠졌다 떠오르는 데까지 보여 준다.
const MISSED = { hold: 4.3, result: 5.6 };

export const ceremony = (sim: Sim) => (sim.order.length > sim.seats ? MISSED : BOARDED);
