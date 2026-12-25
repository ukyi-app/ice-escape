import { ACTIONS } from '@core/rules';
import * as THREE from 'three';
import { fuse, painted, placed, sculpt, tinted } from '@/shared/lib/three';

const both = <T>(make: (side: 1 | -1) => T): T[] => [make(1), make(-1)];

// 빚는 데 오래 걸려 한 번만 만든다. 다 쓴 경기가 dispose 해도 그래픽 카드의 사본만 지워진다.
let whale: THREE.BufferGeometry | undefined;
export const whaleShape = () => (whale ??= sculptWhale());

function sculptWhale(): THREE.BufferGeometry {
  const dark = '#1d4e78';
  return fuse([
    sculpt(
      [
        { color: dark, at: [0.6, 0, 0], size: [2.9, 1.15, 1.4] },
        { color: dark, at: [-2, 0.2, 0], size: [1.9, 0.55, 0.62], turn: [0, 0, -0.2] },
        ...both((k) => ({
          color: dark,
          at: [-3.75, 0.62, 0.62 * k] as const,
          size: [0.5, 0.13, 0.9] as const,
          turn: [0, 0.55 * k, 0] as const,
        })),
        ...both((k) => ({
          color: dark,
          at: [1.1, -0.45, 1.6 * k] as const,
          size: [0.5, 0.14, 0.95] as const,
          turn: [0.35 * k, 0.6 * k, 0] as const,
        })),
        { color: '#e8f3f8', at: [1, -0.95, 0], size: [2.7, 0.8, 1.3], as: 'paint' },
      ],
      { cell: 0.19, melt: 0.3 },
    ),
    ...both((k) => tinted(new THREE.SphereGeometry(0.12, 8, 6).translate(2.6, 0.12, 0.98 * k), '#0b1420')),
  ]);
}

export function wallShape(): THREE.BufferGeometry {
  const pillars = Array.from({ length: 6 }, (_, i) => {
    const height = 1.5 + ((i * 7) % 5) * 0.22;
    const across = i / 5 - 0.5;
    return placed(
      new THREE.CylinderGeometry(0.28, 0.58, height, 5).toNonIndexed(),
      [((i % 2) - 0.5) * 0.18, height / 2 - 0.1, across * (ACTIONS.wall.wide - 0.7)],
      [across * 0.35, i, 0],
    );
  });
  for (const pillar of pillars) pillar.computeVertexNormals();
  return fuse(pillars.map((g) => painted(g, (_, y) => (y > 1.2 ? '#dff6ff' : '#69c7e8'))));
}

export const ringShape = () =>
  painted(new THREE.TorusGeometry(0.62, 0.2, 9, 24).rotateX(Math.PI / 2).toNonIndexed(), (x, _, z) =>
    Math.floor(((Math.atan2(z, x) + Math.PI) / Math.PI) * 4 + 0.5) % 2 ? '#ffffff' : '#ff4d00',
  );
