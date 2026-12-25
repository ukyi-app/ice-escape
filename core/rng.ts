const MAX_SEED = 0xffffffff;

export const isSeed = (value: number) => Number.isInteger(value) && value >= 0 && value <= MAX_SEED;

// 문자열 시드를 32비트 정수로 바꾼다(FNV-1a). 숫자 문자열은 그 숫자를 그대로 써서,
// 화면에 표시된 시드를 다시 입력하면 같은 경기가 나온다.
export function seedFrom(text: string): number {
  const t = text.trim();
  if (/^\d{1,10}$/.test(t) && isSeed(Number(t))) return Number(t);
  let h = 0x811c9dc5;
  for (const ch of t) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export const randomSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0]!;

export interface Rng {
  next(): number;
  range(lo: number, hi: number): number;
  int(n: number): number;
  pick<T>(list: readonly T[]): T;
  shuffle<T>(list: readonly T[]): T[];
}

// mulberry32. 정수 연산과 나눗셈만 써서 모든 브라우저에서 같은 수열을 낸다.
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + (hi - lo) * next(),
    int: (n) => Math.floor(next() * n),
    pick: (list) => list[Math.floor(next() * list.length)]!,
    shuffle(list) {
      const out = [...list];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j]!, out[i]!];
      }
      return out;
    },
  };
}
