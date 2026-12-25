import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { V3 } from './sculpt';

// 정점마다 색을 넣은 도형. 이렇게 만든 도형끼리는 fuse 로 한 묶음이 된다.
export function tinted(geometry: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  return painted(geometry, () => color);
}

export function painted(geometry: THREE.BufferGeometry, tone: (x: number, y: number, z: number) => string) {
  geometry.deleteAttribute('uv');
  const at = geometry.getAttribute('position');
  const list = new Float32Array(at.count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < at.count; i++) color.set(tone(at.getX(i), at.getY(i), at.getZ(i))).toArray(list, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(list, 3));
  return geometry;
}

export function placed(geometry: THREE.BufferGeometry, at: V3, turn: V3 = [0, 0, 0], scale: V3 = [1, 1, 1]) {
  return geometry.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(...at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),
      new THREE.Vector3(...scale),
    ),
  );
}

export function fuse(parts: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  // 색인이 있는 것과 없는 것은 섞어 합칠 수 없다. 색인이 있으면 점을 함께 써서 그리는 일이 몇 배로 준다.
  const indexed = parts.every((g) => g.index);
  const merged = mergeGeometries(indexed ? [...parts] : parts.map((g) => (g.index ? g.toNonIndexed() : g)));
  if (!merged) throw new Error('속성이 서로 다른 도형은 합칠 수 없다');
  return merged;
}
