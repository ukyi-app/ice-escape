const ROOT = new URL('..', import.meta.url).pathname;
const readers = {
  ts: new Bun.Transpiler({ loader: 'ts', target: 'browser' }),
  tsx: new Bun.Transpiler({ loader: 'tsx', target: 'browser' }),
};

// 화면 문구에 나올 수 있는 글자. 주석과 타입은 화면에 나오지 않으므로, 그것을 지우고 남은 코드에서 모은다.
// 키보드에 있는 글자와 기호는 어디에나 나올 수 있어 모두 넣는다.
export async function screenLetters(): Promise<string> {
  const letters = new Set(Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)));
  for await (const name of new Bun.Glob('{client,core}/**/*.{ts,tsx}').scan(ROOT)) {
    if (name.endsWith('.test.ts')) continue;
    const reader = name.endsWith('.tsx') ? readers.tsx : readers.ts;
    const code = reader.transformSync(await Bun.file(ROOT + name).text());
    for (const letter of code) if (letter > '~') letters.add(letter);
  }
  return [...letters].toSorted().join('');
}
