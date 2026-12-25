import type { SledName } from '@core/animals';
import type { Lump, V3 } from '@/shared/lib/three';

// 썰매는 +x 가 앞이고, 동물은 높이 0.3m 인 바닥에 앉는다.
export interface SledShape {
  // 사람마다 다른 색을 곱하는 몸통. 흰색에 가까울수록 고른 색이 그대로 나온다.
  shell: Lump[];
  parts: Part[];
}
// 굵기(r)가 고른 관, 모서리가 각진 상자, 공
export type Part = { color: string; painted?: true } & (
  | { path: V3[]; r: number }
  | { box: V3; at: V3; turn?: V3 }
  | { ball: V3; at: V3 }
);

const WOOD = '#6b4630';
const PLANK = '#c98d52';
const STEEL = '#9fb4c2';
const INK = '#26303f';
const both = <T>(make: (side: 1 | -1) => T): T[] => [make(1), make(-1)];
const box = (at: V3, size: V3, round: number, color = '#ffffff', extra: Partial<Lump> = {}): Lump => ({
  at,
  size,
  round,
  color,
  ...extra,
});

const runners: Part[] = [
  ...both((k): Part[] => [
    {
      color: STEEL,
      r: 0.05,
      path: [
        [-1.08, 0.09, 0.36 * k],
        [-0.9, 0.055, 0.36 * k],
        [0.7, 0.055, 0.36 * k],
        [0.98, 0.11, 0.36 * k],
        [1.16, 0.26, 0.36 * k],
        [1.14, 0.46, 0.36 * k],
      ],
    },
    ...[-0.65, 0.05, 0.62].map((x): Part => ({
      color: WOOD,
      r: 0.06,
      path: [
        [x, 0.05, 0.36 * k],
        [x, 0.25, 0.36 * k],
      ],
    })),
  ]).flat(),
  ...[-0.65, 0.62].map((x): Part => ({
    color: WOOD,
    r: 0.045,
    path: [
      [x, 0.17, -0.36],
      [x, 0.17, 0.36],
    ],
  })),
];

export const SLEDS: Record<SledName, SledShape> = {
  // 앞이 말려 올라간 두툼한 통
  통썰매: {
    shell: [
      box([-0.05, 0.36, 0], [1.0, 0.18, 0.5], 0.14),
      box([0.93, 0.5, 0], [0.17, 0.27, 0.46], 0.15, '#ffffff', { turn: [0, 0, -0.35] }),
      box([-0.98, 0.5, 0], [0.1, 0.24, 0.42], 0.1, '#ffffff', { turn: [0, 0, 0.18] }),
      box([-0.05, 0.62, 0], [0.84, 0.32, 0.37], 0.12, '#ffffff', { as: 'carve' }),
      box([-0.05, 0.62, 0], [0.85, 0.34, 0.38], 0.12, '#b9bfc6', { as: 'paint' }),
    ],
    parts: runners,
  },
  // 널빤지에 색칠한 난간을 두른 옛날 썰매
  나무썰매: {
    shell: [box([-0.98, 0.56, 0], [0.06, 0.27, 0.42], 0.06, '#ffffff', { turn: [0, 0, 0.2] })],
    parts: [
      ...runners,
      ...[-0.34, -0.17, 0, 0.17, 0.34].map((z): Part => ({
        color: PLANK,
        box: [1.86, 0.07, 0.145],
        at: [-0.06, 0.265, z],
      })),
      ...both((k): Part => ({
        color: '#ffffff',
        painted: true,
        r: 0.07,
        path: [
          [-1.0, 0.5, 0.47 * k],
          [-0.6, 0.45, 0.48 * k],
          [0.5, 0.43, 0.48 * k],
          [0.95, 0.5, 0.45 * k],
          [1.17, 0.74, 0.41 * k],
          [1.06, 0.97, 0.38 * k],
          [0.88, 0.92, 0.36 * k],
        ],
      })),
      ...both((k): Part[] =>
        [-0.62, 0, 0.6].map((x): Part => ({
          color: PLANK,
          r: 0.035,
          path: [
            [x, 0.24, 0.46 * k],
            [x, 0.45, 0.48 * k],
          ],
        })),
      ).flat(),
      {
        color: '#ffffff',
        painted: true,
        r: 0.055,
        path: [
          [1.15, 0.72, -0.41],
          [1.15, 0.72, 0.41],
        ],
      },
    ],
  },
  // 코가 길고 꼬리 날개가 달린 경주용
  봅슬레이: {
    shell: [
      box([-0.12, 0.42, 0], [0.98, 0.22, 0.47], 0.2),
      { at: [0.86, 0.42, 0], size: [0.52, 0.23, 0.37], color: '#ffffff' },
      { at: [0.62, 0.62, 0], size: [0.32, 0.2, 0.36], color: '#ffffff' },
      ...both((k) => box([-0.96, 0.74, 0.4 * k], [0.17, 0.24, 0.05], 0.05, '#ffffff', { turn: [0, 0, 0.3] })),
      box([-0.17, 0.72, 0], [0.7, 0.42, 0.35], 0.12, '#ffffff', { as: 'carve' }),
      box([-0.17, 0.72, 0], [0.71, 0.44, 0.36], 0.12, '#8d96a3', { as: 'paint' }),
      ...both((k) => box([0.4, 0.45, 0.55 * k], [1.4, 0.05, 0.3], 0.03, '#77818f', { as: 'paint' })),
    ],
    parts: [
      ...runners.filter((part) => part.color === STEEL),
      ...[-0.6, 0.55].map((x): Part => ({ color: INK, box: [0.12, 0.2, 0.74], at: [x, 0.17, 0] })),
      { color: '#ffffff', ball: [0.07, 0.13, 0.13], at: [1.32, 0.44, 0] },
    ],
  },
  // 바람막이와 손잡이가 달린 탈것. 엔진 없이 똑같이 미끄러진다.
  스노모빌: {
    shell: [
      box([-0.22, 0.4, 0], [0.86, 0.2, 0.38], 0.16),
      { at: [0.8, 0.52, 0], size: [0.46, 0.27, 0.42], color: '#ffffff' },
      box([-1.02, 0.6, 0], [0.09, 0.2, 0.34], 0.09, '#ffffff', { turn: [0, 0, 0.25] }),
      box([-0.24, 0.68, 0], [0.68, 0.38, 0.3], 0.1, '#ffffff', { as: 'carve' }),
      box([-0.24, 0.68, 0], [0.69, 0.4, 0.31], 0.1, '#6d7683', { as: 'paint' }),
    ],
    parts: [
      { color: INK, box: [1.25, 0.22, 0.46], at: [-0.42, 0.13, 0] },
      ...both((k): Part[] => [
        {
          color: STEEL,
          r: 0.06,
          path: [
            [0.2, 0.06, 0.42 * k],
            [1.0, 0.06, 0.42 * k],
            [1.28, 0.13, 0.42 * k],
            [1.36, 0.28, 0.42 * k],
          ],
        },
        {
          color: INK,
          r: 0.05,
          path: [
            [0.78, 0.07, 0.42 * k],
            [0.68, 0.42, 0.3 * k],
          ],
        },
        { color: '#ffe27a', ball: [0.05, 0.085, 0.1], at: [1.2, 0.56, 0.16 * k] },
      ]).flat(),
      { color: '#4aa7cc', box: [0.05, 0.22, 0.5], at: [0.98, 0.84, 0], turn: [0, 0, 0.75] },
      {
        color: INK,
        r: 0.04,
        path: [
          [0.62, 0.88, -0.4],
          [0.7, 0.84, 0],
          [0.62, 0.88, 0.4],
        ],
      },
    ],
  },
};
