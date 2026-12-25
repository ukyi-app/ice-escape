import { expect, test } from 'bun:test';
import { isSeed } from '@core/rng';
import { nextSeed, tuneOf } from './tune';

test('새 경기마다 두 곡이 번갈아 나온다', () => {
  const seeds = Array.from({ length: 40 }, nextSeed);
  expect(seeds.every(isSeed)).toBe(true);
  const tunes = seeds.map(tuneOf);
  expect(new Set(tunes)).toEqual(new Set(['festival', 'street']));
  for (let i = 1; i < tunes.length; i++) expect(tunes[i]).not.toBe(tunes[i - 1]);
});
