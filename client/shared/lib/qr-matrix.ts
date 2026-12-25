// QR 코드 만들기: 바이트 모드, 오류 복원 수준 M, 버전 1~6. 접속 주소 한 줄이면 이 범위로 충분하다.
const VERSIONS = [
  null,
  { size: 21, ec: 10, blocks: 1, data: 16 },
  { size: 25, ec: 16, blocks: 1, data: 28 },
  { size: 29, ec: 26, blocks: 1, data: 44 },
  { size: 33, ec: 18, blocks: 2, data: 32 },
  { size: 37, ec: 24, blocks: 2, data: 43 },
  { size: 41, ec: 16, blocks: 4, data: 27 },
];

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x;
  LOG[x] = i;
  x = (x << 1) ^ (x & 128 ? 0x11d : 0);
}
const mul = (a: number, b: number) => (a && b ? EXP[LOG[a]! + LOG[b]!]! : 0);

function errorWords(data: number[], n: number): number[] {
  let gen = [1];
  for (let i = 0; i < n; i++) {
    const next = Array<number>(gen.length + 1).fill(0);
    gen.forEach((g, j) => {
      next[j]! ^= g;
      next[j + 1]! ^= mul(g, EXP[i]!);
    });
    gen = next;
  }
  const rest = [...data, ...Array<number>(n).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const f = rest[i]!;
    if (f)
      gen.forEach((g, j) => {
        rest[i + j]! ^= mul(g, f);
      });
  }
  return rest.slice(data.length);
}

const MASKS: ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

function penalty(m: boolean[][]): number {
  const n = m.length;
  let score = 0;
  let dark = 0;
  const lines = [...m, ...m.map((_, c) => m.map((row) => row[c]!))];
  for (const line of lines) {
    let run = 1;
    for (let i = 1; i <= n; i++) {
      if (i < n && line[i] === line[i - 1]) run++;
      else {
        if (run >= 5) score += run - 2;
        run = 1;
      }
    }
    const text = line.map((v) => (v ? 1 : 0)).join('');
    for (const pat of ['10111010000', '00001011101']) {
      for (let at = text.indexOf(pat); at >= 0; at = text.indexOf(pat, at + 1)) score += 40;
    }
  }
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      if (m[r]![c]) dark++;
      if (r && c && m[r]![c] === m[r - 1]![c] && m[r]![c] === m[r]![c - 1] && m[r]![c] === m[r - 1]![c - 1]) score += 3;
    }
  return score + Math.floor(Math.abs((dark * 100) / (n * n) - 50) / 5) * 10;
}

// 켜진 칸이 true 인 정사각 행렬을 돌려준다.
export function qrMatrix(text: string): boolean[][] {
  const bytes = [...new TextEncoder().encode(text)];
  const v = VERSIONS.findIndex((x) => x && bytes.length <= x.data * x.blocks - 2);
  if (v < 0) throw new RangeError('QR로 담기에 주소가 너무 길어요');
  const { size: n, ec, blocks, data } = VERSIONS[v]!;

  const bits: number[] = [];
  const put = (value: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((value >> i) & 1);
  };
  put(4, 4);
  put(bytes.length, 8);
  bytes.forEach((b) => put(b, 8));
  const total = data * blocks * 8;
  for (let i = 0; i < 4 && bits.length < total; i++) bits.push(0);
  while (bits.length % 8) bits.push(0);
  for (let pad = 0xec; bits.length < total; pad ^= 0xec ^ 0x11) put(pad, 8);
  const words: number[] = [];
  for (let i = 0; i < bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join(''), 2));

  const parts = Array.from({ length: blocks }, (_, i) => words.slice(i * data, (i + 1) * data));
  const checks = parts.map((p) => errorWords(p, ec));
  const stream: number[] = [];
  for (let i = 0; i < data; i++) parts.forEach((p) => stream.push(p[i]!));
  for (let i = 0; i < ec; i++) checks.forEach((c) => stream.push(c[i]!));

  const grid = Array.from({ length: n }, () => Array<boolean | null>(n).fill(null));
  const finder = (r0: number, c0: number) => {
    for (let r = -1; r <= 7; r++)
      for (let c = -1; c <= 7; c++) {
        if (r0 + r < 0 || r0 + r >= n || c0 + c < 0 || c0 + c >= n) continue;
        const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
        grid[r0 + r]![c0 + c] = ring !== 2 && ring <= 3;
      }
  };
  finder(0, 0);
  finder(0, n - 7);
  finder(n - 7, 0);
  if (v > 1) {
    for (let r = -2; r <= 2; r++)
      for (let c = -2; c <= 2; c++) grid[n - 7 + r]![n - 7 + c] = Math.max(Math.abs(r), Math.abs(c)) !== 1;
  }
  for (let i = 8; i < n - 8; i++) grid[6]![i] = grid[i]![6] = i % 2 === 0;

  type Place = [number, number];
  const formatSpots: [Place, Place][] = [];
  for (let i = 0; i < 15; i++) {
    const a: Place = i < 6 ? [8, i] : i === 6 ? [8, 7] : i === 7 ? [8, 8] : i === 8 ? [7, 8] : [14 - i, 8];
    const b: Place = i < 7 ? [n - 1 - i, 8] : [8, n - 15 + i];
    formatSpots.push([a, b]);
    grid[a[0]]![a[1]] = grid[b[0]]![b[1]] = false;
  }
  grid[n - 8]![8] = true;

  const free: Place[] = [];
  for (let right = n - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right--;
    for (let i = 0; i < n; i++) {
      const r = up ? n - 1 - i : i;
      for (const c of [right, right - 1]) if (grid[r]![c] === null) free.push([r, c]);
    }
  }

  let best = { m: [] as boolean[][], score: Infinity };
  MASKS.forEach((mask, id) => {
    const m = grid.map((row) => row.map(Boolean));
    free.forEach(([r, c], i) => {
      const bit = i >> 3 < stream.length ? (stream[i >> 3]! >> (7 - (i & 7))) & 1 : 0;
      m[r]![c] = !!bit !== mask(r, c);
    });
    let rem = id << 10; // 오류 복원 수준 M 의 형식 비트는 00
    for (let i = 14; i >= 10; i--) if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
    const format = ((id << 10) | rem) ^ 0x5412;
    formatSpots.forEach(([a, b], i) => {
      const on = ((format >> (14 - i)) & 1) === 1;
      m[a[0]]![a[1]] = on;
      m[b[0]]![b[1]] = on;
    });
    const score = penalty(m);
    if (score < best.score) best = { m, score };
  });
  return best.m;
}
