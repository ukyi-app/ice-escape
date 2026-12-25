// 프레임 간격과 상관없이 같은 빠르기로 목표에 다가가는 비율
export const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
// 장면이 막 열려 프레임이 늘어질 때도 움직임이 건너뛰지 않게, 한 프레임에 이만큼만 나아간다(초).
export const STEADY_DT = 1 / 30;
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
// 0 에서 1 까지 천천히 움직이기 시작해 천천히 멈춘다.
export const smooth = (k: number) => clamp01(k) ** 2 * (3 - 2 * clamp01(k));
// 0 과 1 에서 바닥에 닿고 가운데에서 1 이 되는 포물선
export const arc = (k: number) => 4 * k * (1 - k);
export const between = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
