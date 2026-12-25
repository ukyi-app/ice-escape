// 빙판길의 모양. 규칙은 거리(s)와 좌우(lat)만 다루므로, 구불구불한 정도는 결과에 영향이 없다.
import { createRng } from '@core/rng';

// bend: 꺾이는 정도(라디안), length: 굽이의 길이(m). 한 코스의 bend 를 모두 더해 1.4 를 넘지 않아야 진행 방향이 90도 넘게
// 꺾이지 않아 길이 스스로와 겹치지 않는다. bend / length 의 합이 0.03 을 넘으면 가장 넓은 길의 안쪽이 접힌다.
const KINDS = [
  {
    name: '굽이 해협',
    waves: [
      [0.55, 95],
      [0.28, 43],
      [0.1, 21],
    ],
  },
  {
    name: '빙붕 활주로',
    waves: [
      [0.2, 190],
      [0.08, 45],
    ],
  },
  {
    name: '지그재그 협만',
    waves: [
      [0.72, 46],
      [0.12, 25],
    ],
  },
  {
    name: '초승달 만',
    waves: [
      [1.05, 210],
      [0.12, 40],
    ],
  },
  {
    name: '물결 유빙길',
    waves: [
      [0.4, 27],
      [0.35, 150],
    ],
  },
] as const;

export interface Point {
  x: number;
  z: number;
  dx: number;
  dz: number;
}
export const BEFORE = 130; // 출발선 뒤로 깔아 두는 길이(m)
export const COURSE_LENGTH = 1350;

export interface Course {
  readonly name: string;
  // 거리(s)와 좌우(lat)를 바닥의 위치와 진행 방향으로 바꾼다.
  sample(s: number, lat?: number, out?: Point): Point;
}

export function createCourse(seed: number): Course {
  const rng = createRng(seed ^ 0x51ed);
  const kind = KINDS[createRng(seed ^ 0x3a7).int(KINDS.length)]!;
  const waves = kind.waves.map(([bend, length]) => ({
    bend: bend * rng.range(0.8, 1.1),
    length,
    phase: rng.range(0, 6.28),
  }));
  const n = BEFORE + COURSE_LENGTH + 2;
  const xs = new Float32Array(n);
  const zs = new Float32Array(n);
  const hx = new Float32Array(n);
  const hz = new Float32Array(n);
  let x = -BEFORE;
  let z = 0;
  for (let i = 0; i < n; i++) {
    const s = i - BEFORE;
    const ease = Math.min(1, Math.max(0, (s - 20) / 80));
    const turn = ease * waves.reduce((sum, w) => sum + w.bend * Math.sin(s / w.length + w.phase), 0);
    hx[i] = Math.cos(turn);
    hz[i] = Math.sin(turn);
    xs[i] = x;
    zs[i] = z;
    x += hx[i]!;
    z += hz[i]!;
  }
  return {
    name: kind.name,
    sample(s: number, lat = 0, out: Point = { x: 0, z: 0, dx: 1, dz: 0 }): Point {
      const at = Math.min(n - 2, Math.max(0, s + BEFORE));
      const i = Math.floor(at);
      const k = at - i;
      const dx = hx[i]! + (hx[i + 1]! - hx[i]!) * k;
      const dz = hz[i]! + (hz[i + 1]! - hz[i]!) * k;
      const l = Math.hypot(dx, dz);
      out.dx = dx / l;
      out.dz = dz / l;
      out.x = xs[i]! + (xs[i + 1]! - xs[i]!) * k - out.dz * lat;
      out.z = zs[i]! + (zs[i + 1]! - zs[i]!) * k + out.dx * lat;
      return out;
    },
  };
}
