import { MAX_PLAYERS } from '@core/rules';

const MAX_NAME = 20;

// 한 줄에 한 명. 겹치는 이름은 번호를 붙여, 결과에서 누가 뽑혔는지 구분되게 한다.
export function parseNames(text: string): string[] {
  const used = new Map<string, number>();
  const names: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const name = line.trim().slice(0, MAX_NAME);
    if (!name) continue;
    if (names.length === MAX_PLAYERS) break;
    const n = (used.get(name) ?? 0) + 1;
    used.set(name, n);
    names.push(n > 1 ? `${name} (${n})` : name);
  }
  return names;
}
