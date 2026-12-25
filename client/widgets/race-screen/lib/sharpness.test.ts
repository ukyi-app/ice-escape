import { describe, expect, test } from 'bun:test';
import { FULL, judge, ratioAt, type Sharpness, SLOW_FRAME, typical } from './sharpness';

const RETINA = 2;
// 알맞은 단계를 찾을 때까지 잰다. device: 배율을 주면 한 프레임이 걸리는 시간(초)
function settle(device: (ratio: number) => number, start: Sharpness = FULL) {
  let now = start;
  for (let i = 0; i < 20; i++) {
    now = judge(now, device(ratioAt(now.level, RETINA)));
    if (!now.from) return { ...now, ratio: ratioAt(now.level, RETINA), time: device(ratioAt(now.level, RETINA)) };
  }
  throw new Error('끝나지 않는다');
}
const drawing = (whole: number) => (ratio: number) => whole * (ratio / RETINA) ** 2;

describe('해상도 자동 조절', () => {
  test('빠른 기기는 그대로 둔다', () => {
    expect(settle(drawing(1 / 60)).ratio).toBe(RETINA);
  });

  test('그림이 버거운 기기는 느리지 않을 만큼만 낮춘다', () => {
    const { ratio, time } = settle(drawing(1 / 35));
    expect(time).toBeLessThanOrEqual(SLOW_FRAME);
    expect(ratio).toBeLessThan(RETINA);
    expect(ratio).toBeGreaterThan(RETINA / 2);
  });

  test('다 낮춰도 느리지만 훨씬 빨라졌으면 낮춘 채로 둔다', () => {
    const { ratio } = settle(drawing(1 / 5));
    expect(ratio).toBeLessThan(RETINA / 2);
  });

  test('많이 느린 기기는 단계를 건너뛰어 바로 낮춘다', () => {
    const { level } = judge(FULL, 1 / 5);
    expect(ratioAt(level, RETINA)).toBeLessThan(RETINA / 2);
  });

  test('화면이 30fps 로 묶인 기기는 원래 해상도로 되돌리고 다시 건드리지 않는다', () => {
    const locked = () => 1 / 30;
    const once = settle(locked);
    expect(once.ratio).toBe(RETINA);
    expect(settle(drawing(1 / 5), once).ratio).toBe(RETINA);
  });

  test('아주 느린 기기는 재는 시간이 흔들려 빨라진 티가 안 나도 낮춘 채로 둔다', () => {
    const shaky = [0.25, 0.26];
    expect(settle(() => shaky.shift()!).ratio).toBeLessThan(RETINA / 2);
  });

  test('경기 중에 낮춰서 소용이 없으면 경기 전에 찾은 해상도로 되돌린다', () => {
    const waiting = settle(drawing(1 / 35));
    expect(settle(() => 1 / 25, waiting).ratio).toBe(waiting.ratio);
  });

  test('배율이 1 인 화면은 알아볼 수 있는 만큼만 낮춘다', () => {
    const lowest = Math.min(...[0, 1, 2, 3].map((level) => ratioAt(level, 1)));
    expect(lowest).toBe(0.75);
    expect(ratioAt(3, 0.6)).toBe(0.6);
  });

  test('한두 번 튄 프레임은 느린 것으로 치지 않는다', () => {
    const smooth = Array.from({ length: 60 }, () => 1 / 60);
    expect(typical([...smooth, 0.4, 0.3])).toBeLessThanOrEqual(SLOW_FRAME);
    // 세 프레임에 하나꼴로 놓치면 눈에 띄게 끊긴다.
    expect(typical(smooth.map((time, i) => (i % 5 < 2 ? time * 2 : time)))).toBeGreaterThan(SLOW_FRAME);
  });
});
