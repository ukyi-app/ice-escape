import { expect, test } from 'bun:test';
import { screenLetters } from './screen-letters';

const LETTERS = new URL('../client/app/fonts/letters.txt', import.meta.url).pathname;

// 빠진 글자가 있어도 화면은 전체 글꼴에서 찾아 보여 준다. 그만큼 늦게 뜰 뿐이라 눈으로는 알아채기 어렵다.
test('작은 글꼴에 화면 문구의 글자가 모두 들어 있다. 아니면 bun run fonts 로 다시 만든다', async () => {
  const made = new Set(await Bun.file(LETTERS).text());
  expect([...(await screenLetters())].filter((letter) => !made.has(letter))).toEqual([]);
});
