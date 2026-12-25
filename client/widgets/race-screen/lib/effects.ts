import * as THREE from 'three';
import { ringShape, wallShape, whaleShape } from './effect-shapes';
import { createPool } from './instance-pool';
import { createParticles } from './particles';

export type Effects = ReturnType<typeof createEffects>;
export function createEffects() {
  const toy = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
  const pools = {
    crystals: createPool(
      new THREE.OctahedronGeometry(0.62, 0).scale(0.8, 1.25, 0.8),
      new THREE.MeshStandardMaterial({
        color: '#19d3ff',
        emissive: '#00a2e8',
        emissiveIntensity: 0.9,
        roughness: 0.1,
        flatShading: true,
      }),
      160,
      // 해가 낮아 그림자가 수정에서 멀리 떨어진 데 생긴다. 무엇의 그림자인지 알 수 없는 검은 얼룩이 깜빡이는 것처럼 보인다.
      false,
    ),
    balls: createPool(
      new THREE.IcosahedronGeometry(1, 2),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, flatShading: true }),
      40,
    ),
    walls: createPool(
      wallShape(),
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.12,
        flatShading: true,
        emissive: '#1d86b5',
        emissiveIntensity: 0.25,
      }),
      40,
    ),
    whales: createPool(whaleShape(), toy, 16),
    rings: createPool(ringShape(), toy, 80),
    ropes: createPool(
      new THREE.CylinderGeometry(0.055, 0.055, 1, 5).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ff5a1f' }),
      40,
      false,
    ),
    hooks: createPool(
      new THREE.TorusGeometry(0.34, 0.08, 6, 12, 4.4),
      new THREE.MeshStandardMaterial({ color: '#ff5a1f', roughness: 0.4 }),
      40,
      false,
    ),
  };
  const particles = createParticles();
  const group = new THREE.Group();
  group.add(...Object.values(pools).map(({ mesh }) => mesh), ...particles.meshes);

  const pose = new THREE.Object3D();
  return {
    group,
    pools,
    ...particles,
    rope(from: THREE.Vector3, to: THREE.Vector3) {
      pose.position.lerpVectors(from, to, 0.5);
      pose.scale.set(1, 1, from.distanceTo(to));
      pose.lookAt(to);
      pose.updateMatrix();
      pools.ropes.add(pose.matrix);
      pose.position.copy(to);
      pose.scale.setScalar(1);
      pose.updateMatrix();
      pools.hooks.add(pose.matrix);
    },
    dispose() {
      group.traverse((o) => {
        if (!(o instanceof THREE.Mesh || o instanceof THREE.Points)) return;
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
        if (o instanceof THREE.InstancedMesh) o.dispose();
      });
    },
  };
}
