// 길의 폭. 출발할 때는 모두가 겹치지 않을 만큼 넓고, 사람이 줄어드는 만큼 좁아진다.
const TAPER = { from: 130, to: 310, each: 2 }; // 좁아지기 시작하는 곳과 다 좁아지는 곳(m), CROWD 를 넘는 사람마다 늦추는 거리(m)
const CROWD = 60;
const NARROW = 8.6;

export type Road = (s: number) => number;

// 길 가운데에서 갈 수 있는 가장 먼 곳(m)을 돌려준다.
export function createRoad(count: number): Road {
  const start = Math.min(16, 6.8 + count * 0.046);
  const end = Math.min(start, NARROW);
  const to = TAPER.to + Math.max(0, count - CROWD) * TAPER.each;
  return (s) => {
    const k = Math.min(1, Math.max(0, (s - TAPER.from) / (to - TAPER.from)));
    return start + (end - start) * k * k * (3 - 2 * k);
  };
}
