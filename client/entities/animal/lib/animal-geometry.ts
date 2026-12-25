import { ANIMAL_NAMES, SLED_NAMES } from '@core/animals';
import * as THREE from 'three';
import { fuse, placed, sculpt, tinted, type V3 } from '@/shared/lib/three';
import { type AnimalShape, SHAPES } from '../model/shapes';
import { type Part, SLEDS } from '../model/sleds';

const SEAT = 0.3; // 동물이 앉는 썰매 바닥의 높이(m)
// 가까이서 보는 사진과 인원이 적은 경기는 fine, 붐비는 경기와 폰은 light 로 그린다.
const CELLS = { fine: { body: 0.06, sled: 0.07 }, light: { body: 0.085, sled: 0.1 } } as const;
export type Detail = keyof typeof CELLS;
// paint: 사람마다 다른 색을 곱하는 부분(썰매 몸통과 목도리), fixed: 색이 정해진 부분
export type Slot = 'paint' | 'fixed';
export const SLOTS: readonly Slot[] = ['fixed', 'paint'];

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

// 도형은 한 번 만들어 모든 경기와 사진이 함께 쓴다.
// 3D 화면을 닫을 때는 releaseShapes 를 불러야 한다. 부르지 않으면 닫은 화면이 여기에 매달려 메모리에 남는다.
type Parts = Record<Slot, THREE.BufferGeometry>;
const built = new Map<string, Parts>();
type Kind = 'animal' | 'sled';
const keyOf = (kind: Kind, i: number, detail: Detail) => kind + i + detail;
function once(key: string, build: () => Parts): Parts {
  let geometry = built.get(key);
  if (!geometry) built.set(key, (geometry = build()));
  return geometry;
}

export const animalGeometry = (animal: number, detail: Detail): Parts =>
  once(keyOf('animal', animal, detail), () => {
    const shape = SHAPES[ANIMAL_NAMES[animal]!];
    const beads = shape.details.map(({ at, size, color, turn, cone }) =>
      tinted(placed(beadShape(size, cone), at, turn, size), color),
    );
    const body = sculpt(shape.body, { cell: CELLS[detail].body, melt: 0.1 });
    return {
      fixed: fuse([body, ...beads].map((g) => g.translate(0, SEAT, 0))),
      paint: fuse(scarf(shape.scarf)),
    };
  });

export const sledGeometry = (sled: number, detail: Detail): Parts =>
  once(keyOf('sled', sled, detail), () => {
    const { shell, parts } = SLEDS[SLED_NAMES[sled]!];
    return {
      fixed: fuse(parts.filter((p) => !p.painted).map(sledPart)),
      paint: fuse([
        sculpt(shell, { cell: CELLS[detail].sled, melt: 0.12 }),
        ...parts.filter((p) => p.painted).map(sledPart),
      ]),
    };
  });

const createMaterials = () => ({
  fixed: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }),
  paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32 }),
});
let materials: ReturnType<typeof createMaterials> | undefined;
export const animalMaterials = () => (materials ??= createMaterials());

// 그래픽 카드에 올린 사본만 지운다. 다시 그리면 저절로 다시 올라간다.
export function releaseShapes() {
  for (const shared of [
    ...[...built.values()].flatMap(Object.values<THREE.BufferGeometry>),
    ...Object.values(animalMaterials()),
  ])
    shared.dispose();
}

// 아직 빚지 않은 도형을 하나씩 빚는 일의 목록
export const shapeJobs = (detail: Detail): (() => void)[] => {
  const left = (kind: Kind, names: readonly string[], shape: (i: number, detail: Detail) => Parts) =>
    names.flatMap((_, i) => (built.has(keyOf(kind, i, detail)) ? [] : [() => void shape(i, detail)]));
  return [...left('animal', ANIMAL_NAMES, animalGeometry), ...left('sled', SLED_NAMES, sledGeometry)];
};
