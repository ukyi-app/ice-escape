// 기기가 버거워하면 3D 의 해상도를 한 단계씩 낮춘다.

export const SLOW_FRAME = 1 / 45; // 이보다 길게 걸리면 느린 프레임으로 친다(초).
const STEPS = [1, 0.8, 0.62, 0.45]; // 처음 해상도에 곱하는 값
const LEAST = 0.75; // 기기 배율로 이보다 낮추면 동물을 알아보기 어렵다.
const GAIN = 0.93; // 맨 아래까지 낮춰서 프레임 시간이 이만큼으로도 줄지 않으면 해상도 탓이 아니다.
const CAPPED = 1 / 20; // 화면이 프레임을 늦춰도 이보다 느리지는 않다(초). 이보다 느리면 기기가 버거운 것이다.

export interface Sharpness {
  readonly level: number;
  // 낮추기 시작한 때의 단계와 프레임 시간(초). 알맞은 단계를 찾고 있을 때만 있다.
  readonly from: { readonly level: number; readonly time: number } | null;
  // 해상도로는 빨라지지 않는 기기라서 더는 건드리지 않는다.
  readonly settled: boolean;
}

export const FULL: Sharpness = { level: 0, from: null, settled: false };

// time: 지금 단계로 그릴 때 한 프레임이 걸리는 시간(초)
export function judge(now: Sharpness, time: number): Sharpness {
  const { level, from, settled } = now;
  if (settled || time <= SLOW_FRAME) return { level, from: null, settled };
  const last = STEPS.length - 1;
  if (level < last) {
    // 픽셀 수만큼 시간이 든다고 치고, 느리지 않을 만한 단계로 바로 간다.
    const enough = STEPS[level]! * Math.sqrt(SLOW_FRAME / time);
    const next = STEPS.findIndex((step, i) => i > level && step <= enough);
    return { level: next < 0 ? last : next, from: from ?? { level, time }, settled };
  }
  // 절전 모드의 폰이나 30Hz TV 는 화면이 스스로 프레임을 늦춘다. 낮춰 봐야 흐려지기만 하므로 되돌린다.
  if (from && from.time < CAPPED && time > from.time * GAIN) return { level: from.level, from: null, settled: true };
  return { level, from: null, settled };
}

// full: 이 화면을 가장 선명하게 그릴 때의 배율
export function ratioAt(level: number, full: number): number {
  return Math.max(full * STEPS[level]!, Math.min(full, LEAST));
}

// 가끔 튀는 프레임에 흔들리지 않게, 셋 중 하나가 넘기는 시간을 그 동안의 프레임 시간으로 친다.
export function typical(times: readonly number[]): number {
  return times.toSorted((a, b) => a - b)[Math.floor((times.length * 2) / 3)]!;
}
