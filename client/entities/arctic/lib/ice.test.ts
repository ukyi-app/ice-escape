import { expect, test } from 'bun:test';
import { createRoad } from '@core/road';
import { createCourse } from './course';
import { createIce } from './ice';

// 윗면의 삼각형 가운데 뒤집힌 것의 수. 뒤집힌 삼각형은 옆 얼음판과 같은 높이에서 겹쳐 검게 깜빡인다.
function flipped(seed: number, count: number) {
  const road = createRoad(count);
  const ice = createIce(createCourse(seed), seed, (s) => road(s) + 1.5);
  const { position, normal } = ice.mesh.geometry.attributes;
  let tops = 0;
  let wrong = 0;
  for (let i = 0; i < position!.count; i += 3) {
    if (normal!.getY(i) < 0.5) continue;
    tops++;
    const [x, z] = [position!.getX(i), position!.getZ(i)];
    const [px, pz] = [position!.getX(i + 1) - x, position!.getZ(i + 1) - z];
    const [qx, qz] = [position!.getX(i + 2) - x, position!.getZ(i + 2) - z];
    if (pz * qx - px * qz <= 0) wrong++;
  }
  ice.dispose();
  return { tops, wrong };
}

test('어느 코스, 어느 폭에서도 얼음판의 윗면이 뒤집히지 않는다', () => {
  for (const count of [2, 60, 200])
    for (let seed = 1; seed <= 60; seed++) {
      const { tops, wrong } = flipped(seed, count);
      expect(tops).toBeGreaterThan(1000);
      expect({ seed, count, wrong }).toEqual({ seed, count, wrong: 0 });
    }
});
