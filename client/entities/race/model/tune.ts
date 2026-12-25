import { randomSeed } from '@core/rng';

const TUNES = ['festival', 'street'] as const;
export type Tune = (typeof TUNES)[number];

// 경기의 배경음악. 시드로 정하므로 한 방에 모인 기기가 모두 같은 곡을 튼다.
export const tuneOf = (seed: number): Tune => TUNES[seed % TUNES.length]!;

let turn = randomSeed() % TUNES.length;

// 새 경기의 무작위 시드. 부를 때마다 다음 곡이 나오는 시드를 골라 곡이 번갈아 나온다.
export function nextSeed(): number {
  turn = (turn + 1) % TUNES.length;
  const seed = randomSeed();
  return seed - (seed % TUNES.length) + turn;
}
