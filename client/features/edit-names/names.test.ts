import { expect, test } from 'bun:test';
import { decodeText, namesFromCsv } from './lib/csv-names';
import { parseNames } from './model/parse-names';

test('빈 줄은 버리고, 겹치는 이름에는 번호를 붙이고, 200명에서 자른다', () => {
  expect(parseNames(' 민준 \r\n\n서연\n민준\n')).toEqual(['민준', '서연', '민준 (2)']);
  expect(parseNames(Array.from({ length: 250 }, (_, i) => 'p' + i).join('\n'))).toHaveLength(200);
});

test('CSV 는 이름 열을 찾고, 없으면 첫 열을 쓴다', () => {
  expect(namesFromCsv('\ufeff번호,이름,팀\n1,"김, 민준",A\n2,"서""연""",B\n')).toEqual(['김, 민준', '서"연"']);
  expect(namesFromCsv('민준,A\r\n서연,B')).toEqual(['민준', '서연']);
  expect(namesFromCsv('\n\n')).toEqual([]);
});

test('엑셀이 저장한 CP949 파일도 읽는다', () => {
  expect(decodeText(new Uint8Array([0xb9, 0xce, 0xc1, 0xd8]).buffer)).toBe('민준');
  expect(decodeText(new TextEncoder().encode('민준').buffer)).toBe('민준');
});
