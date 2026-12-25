import * as THREE from 'three';

// 같은 모양을 매 프레임 필요한 개수만큼만 그린다. begin → add … → end 순서로 쓴다.
export interface InstancePool {
  readonly mesh: THREE.InstancedMesh;
  begin(): void;
  add(matrix: THREE.Matrix4): void;
  end(): void;
}

export function createPool(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  max: number,
  shadow = true,
): InstancePool {
  const mesh = new THREE.InstancedMesh(geometry, material, max);
  mesh.count = 0;
  mesh.castShadow = shadow;
  mesh.frustumCulled = false;
  return {
    mesh,
    begin() {
      mesh.count = 0;
    },
    add(matrix) {
      if (mesh.count < max) mesh.setMatrixAt(mesh.count++, matrix);
    },
    end() {
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
