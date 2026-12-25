import { expect, test } from 'bun:test';
import { seedFrom } from './rng';

test('숫자 시드는 그대로, 글자 시드는 고정된 숫자로 바뀐다', () => {
  expect(seedFrom('390600139')).toBe(390600139);
  expect(seedFrom(' 회식 ')).toBe(seedFrom('회식'));
  expect(seedFrom('a')).not.toBe(seedFrom('b'));
});
