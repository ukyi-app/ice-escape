// 동물과 썰매를 정의대로 촘촘하게 빚는다. 오래 걸려서 화면에서는 부르지 않고, `bun run models` 가 미리 구워 둔다.
import { ANIMAL_NAMES, SLED_NAMES } from '@core/animals';
import * as THREE from 'three';
import { fuse, placed, sculpt, tinted, type V3 } from '@/shared/lib/three';
import { type AnimalShape, SHAPES } from '../model/shapes';
import { type Part, SLEDS } from '../model/sleds';
import type { Slot } from './model-file';

const SEAT = 0.3; // 동물이 앉는 썰매 바닥의 높이(m)
const CELL = { body: 0.06, sled: 0.07 };

export type Parts = Record<Slot, THREE.BufferGeometry>;

function sledPart(part: Part): THREE.BufferGeometry {
  if ('ball' in part)
    return tinted(placed(new THREE.SphereGeometry(1, 10, 8), part.at, [0, 0, 0], part.ball), part.color);
  if ('box' in part) return tinted(placed(new THREE.BoxGeometry(...part.box), part.at, part.turn), part.color);
  const curve = new THREE.CatmullRomCurve3(
    part.path.map((p) => new THREE.Vector3(...p)),
    false,
    'centripetal',
  );
  const caps = [part.path[0]!, part.path.at(-1)!].map((at) => placed(new THREE.SphereGeometry(part.r, 6, 4), at));
  const tube = new THREE.TubeGeometry(curve, part.path.length > 2 ? 14 : 1, part.r, 6);
  return tinted(fuse([tube, ...caps]), part.color);
}

function scarf({ at: [x, y, z], r }: AnimalShape['scarf']): THREE.BufferGeometry[] {
  return [
    placed(new THREE.TorusGeometry(r, 0.095, 8, 20), [x, y + SEAT, z], [Math.PI / 2, 0.1, 0], [1, 1, 1.15]),
    placed(
      new THREE.CapsuleGeometry(0.085, 0.3, 3, 8),
      [x - r - 0.09, y + SEAT - 0.16, 0.2],
      [0.25, 0, -0.45],
      [0.7, 1, 1],
    ),
    placed(new THREE.SphereGeometry(0.11, 8, 6), [x - r - 0.02, y + SEAT, 0.16]),
  ].map((g) => tinted(g, '#ffffff'));
}

// 작은 것은 면을 적게 써도 둥글어 보인다.
function beadShape(size: V3, cone?: boolean): THREE.BufferGeometry {
  if (cone) return new THREE.ConeGeometry(1, 2, 8);
  return Math.max(...size) < 0.04 ? new THREE.SphereGeometry(1, 6, 4) : new THREE.SphereGeometry(1, 12, 8);
}

export const sculptAnimals = (): Parts[] =>
  ANIMAL_NAMES.map((name) => {
    const shape = SHAPES[name];
    const beads = shape.details.map(({ at, size, color, turn, cone }) =>
      tinted(placed(beadShape(size, cone), at, turn, size), color),
    );
    const body = sculpt(shape.body, { cell: CELL.body, melt: 0.1 });
    return {
      fixed: fuse([body, ...beads].map((g) => g.translate(0, SEAT, 0))),
      paint: fuse(scarf(shape.scarf)),
    };
  });

export const sculptSleds = (): Parts[] =>
  SLED_NAMES.map((name) => {
    const { shell, parts } = SLEDS[name];
    return {
      fixed: fuse(parts.filter((p) => !p.painted).map(sledPart)),
      paint: fuse([sculpt(shell, { cell: CELL.sled, melt: 0.12 }), ...parts.filter((p) => p.painted).map(sledPart)]),
    };
  });
