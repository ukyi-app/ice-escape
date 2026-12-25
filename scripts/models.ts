// 동물과 썰매를 미리 빚어, 멀리서 쓸 가벼운 모양까지 파일 하나로 구워 둔다: bun run models
// 모양의 정의(client/entities/animal/model)나 빚는 방법(lib/sculpt-models.ts)을 바꿨으면 다시 돌린다.
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import type { BufferGeometry } from 'three';
import { type Model, packModels, type Skin, SLOTS } from '../client/entities/animal/lib/model-file';
import { type Parts, sculptAnimals, sculptSleds } from '../client/entities/animal/lib/sculpt-models';
import { fuse } from '../client/shared/lib/three';

const FILE = new URL('../client/entities/animal/assets/models.bin', import.meta.url).pathname;

// 면을 줄이면서 겉면이 어긋나도 되는 정도(도형 크기에 대한 비율). 가까이서 볼 것부터 적는다.
const LEVELS = [0.004, 0.012, 0.03];
const SHADE = 0.05;
// 겉면이 그대로여도 결(normal)과 색이 달라지면 이만큼 어긋난 것으로 친다. 눈과 무늬가 뭉개지지 않게 색을 더 지킨다.
const WEIGHTS = [0.25, 0.25, 0.25, 0.6, 0.6, 0.6];

const floats = (geometry: BufferGeometry, name: string) => geometry.getAttribute(name).array as Float32Array;
const faces = (geometry: BufferGeometry) => Uint32Array.from(geometry.getIndex()!.array);
const pick = (list: Float32Array, points: number[]) =>
  Float32Array.from(points.flatMap((i) => [list[i * 3]!, list[i * 3 + 1]!, list[i * 3 + 2]!]));

// 가까운 면끼리 이어서 늘어놓는다. 그래픽 카드가 덜 일하고 파일도 작아진다.
function sorted(index: Uint32Array): number[] {
  const list = index.slice();
  const [renamed] = MeshoptEncoder.reorderMesh(list, true, true);
  const names = new Map(Array.from(renamed, (name, point) => [name, point]));
  return Array.from(list, (name) => names.get(name)!);
}

// 쓰는 점만 남기고 번호를 다시 매긴다. 가벼운 모양의 점이 앞에 모인다.
function renumber(levels: Uint32Array[]) {
  const lists = levels.map(sorted);
  const points = [...new Set(lists.toReversed().flat())];
  const place = new Map(points.map((point, i) => [point, i]));
  return { points, levels: lists.map((list) => Uint16Array.from(list, (point) => place.get(point)!)) };
}

function skin(geometry: BufferGeometry): Skin {
  const [position, normal, color] = [
    floats(geometry, 'position'),
    floats(geometry, 'normal'),
    floats(geometry, 'color'),
  ];
  const traits = Float32Array.from({ length: position.length * 2 }, (_, i) => {
    const [point, k] = [Math.floor(i / 6), i % 6];
    return k < 3 ? normal[point * 3 + k]! : color[point * 3 + k - 3]!;
  });
  // 앞 단계에 남은 점만으로 다음 단계를 만들어, 모든 단계가 한 벌의 점을 나눠 쓴다.
  let index = faces(geometry);
  const { points, levels } = renumber(
    LEVELS.map((error) => {
      [index] = MeshoptSimplifier.simplifyWithAttributes(index, position, 3, traits, 6, WEIGHTS, null, 0, error, [
        'Prune',
      ]) as [typeof index, number];
      return index;
    }),
  );
  return { position: pick(position, points), normal: pick(normal, points), color: pick(color, points), levels };
}

function shade(geometry: BufferGeometry): Model['shade'] {
  const position = floats(geometry, 'position');
  const [index] = MeshoptSimplifier.simplify(faces(geometry), position, 3, 0, SHADE, ['Prune']);
  const { points, levels } = renumber([index]);
  return { position: pick(position, points), index: levels[0]! };
}

const bake = (parts: Parts): Model => {
  const whole = fuse(SLOTS.map((slot) => parts[slot]));
  return {
    fixed: skin(parts.fixed),
    paint: skin(parts.paint),
    shade: shade(whole),
    source: whole.getAttribute('position').count,
  };
};

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const models = { animal: sculptAnimals().map(bake), sled: sculptSleds().map(bake) };
const packed = packModels(models, (index) =>
  MeshoptEncoder.encodeIndexBuffer(new Uint8Array(index.buffer, index.byteOffset, index.byteLength), index.length, 2),
);
const file = Bun.gzipSync(packed, { level: 9 });
await Bun.write(FILE, file);

const all = [...models.animal, ...models.sled];
const average = (count: (model: Model) => number) =>
  Math.round(all.reduce((sum, model) => sum + count(model), 0) / all.length / 3);
console.log(`models.bin ${Math.round(file.length / 1024)}kB, 한 개의 평균 면 수`, {
  levels: LEVELS.map((_, i) => average(({ fixed, paint }) => fixed.levels[i]!.length + paint.levels[i]!.length)),
  shade: average((model) => model.shade.index.length),
});
