import { expect, test } from 'bun:test';
import { KINDS, type Skin, SLOTS, unpackModels } from '../client/entities/animal/lib/model-file';
import { type Parts, sculptAnimals, sculptSleds } from '../client/entities/animal/lib/sculpt-models';

const FILE = new URL('../client/entities/animal/assets/models.bin', import.meta.url).pathname;
// 파일은 자리를 1mm, 색을 한 바이트로 적는다. 그만큼의 차이는 같은 것으로 본다.
const GAP = { position: 0.001, color: 0.01 };

const same = (a: ArrayLike<number>, i: number, b: ArrayLike<number>, j: number, gap: number) =>
  [0, 1, 2].every((k) => Math.abs(a[i * 3 + k]! - b[j * 3 + k]!) <= gap);

// 굽는 일은 점을 지우기만 하고 옮기지 않는다. 그래서 구운 점은 모두 지금 빚은 도형에도 있어야 한다.
function strays({ position, color }: Skin, source: Parts[keyof Parts]): number {
  const [places, colors] = [source.getAttribute('position').array, source.getAttribute('color').array];
  const all = Array.from({ length: places.length / 3 }, (_, i) => i);
  return Array.from({ length: position.length / 3 }, (_, i) => i).filter(
    (i) => !all.some((j) => same(position, i, places, j, GAP.position) && same(color, i, colors, j, GAP.color)),
  ).length;
}

test('구워 둔 모델이 지금의 동물과 썰매 정의에서 나온 것이다. 아니면 bun run models 로 다시 굽는다', async () => {
  const baked = await unpackModels(Bun.gunzipSync(await Bun.file(FILE).bytes()));
  const sculpted = { animal: sculptAnimals(), sled: sculptSleds() };
  for (const kind of KINDS) {
    const count = ({ fixed, paint }: Parts) =>
      fixed.getAttribute('position').count + paint.getAttribute('position').count;
    expect(baked[kind].map((model) => model.source)).toEqual(sculpted[kind].map(count));
    for (const [i, model] of baked[kind].entries())
      for (const slot of SLOTS)
        expect([kind, i, slot, strays(model[slot], sculpted[kind][i]![slot])]).toEqual([kind, i, slot, 0]);
  }
});
