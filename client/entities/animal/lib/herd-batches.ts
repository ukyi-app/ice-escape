import type { Look } from '@core/animals';
import * as THREE from 'three';
import { animalMaterials, modelShape, type Shape } from './animal-geometry';
import { KINDS, SLOTS } from './model-file';

const FAR = 190; // 카메라에서 이보다 멀면 그리지 않는다(m).
const TALL = 1.6; // 썰매에 앉은 동물의 키(m)
const LEVEL_FROM = [170, 70, 0]; // 화면에 이보다 크게(px) 보이면 그 단계의 모양을 쓴다.
const LINGER = 0.88; // 경계에 걸친 사람이 두 모양을 오가며 깜빡이지 않게, 이만큼 더 작아져야 가벼운 모양으로 바꾼다.

export interface HerdBatches {
  readonly group: THREE.Group;
  // height: 그리는 그림의 높이(px). 화면 배율까지 곱한 값이라야 촘촘한 화면에서 각진 모양이 보이지 않는다.
  place: (
    matrices: readonly THREE.Matrix4[],
    camera: THREE.PerspectiveCamera,
    sun: THREE.DirectionalLight,
    height: number,
  ) => void;
  dispose: () => void;
}

// 같은 동물끼리, 같은 썰매끼리 묶어 한 번에 그린다. 보이지 않는 사람은 빼고, 작게 보일수록 가벼운 모양을 쓴다.
export function createHerdBatches(racers: readonly Look[]): HerdBatches {
  const group = new THREE.Group();
  const batches = KINDS.map((kind) => {
    const list = new Map<number, Batch>();
    for (const { [kind]: which } of racers)
      if (!list.has(which)) {
        const batch = createBatch(modelShape(kind, which), racers.filter((racer) => racer[kind] === which).length);
        list.set(which, batch);
        group.add(...batch.meshes);
      }
    return { kind, list };
  });
  const paints = racers.map(({ paint }) => new THREE.Color(paint));
  const levels = racers.map(() => 0);
  const reach = Math.max(...batches.flatMap(({ list }) => [...list.values()].map((batch) => batch.reach)));
  const seen = new THREE.Frustum();
  const view = new THREE.Matrix4();
  const ball = new THREE.Sphere();
  return {
    group,
    place(matrices, camera, sun, height) {
      camera.updateMatrixWorld();
      seen.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      sun.updateMatrixWorld();
      sun.target.updateMatrixWorld();
      sun.shadow.updateMatrices(sun);
      const lit = sun.shadow.getFrustum();
      const scale = (height * TALL) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      for (const { list } of batches) for (const batch of list.values()) batch.begin();
      racers.forEach((racer, id) => {
        const matrix = matrices[id]!;
        ball.center.setFromMatrixPosition(matrix);
        ball.radius = reach * matrix.getMaxScaleOnAxis();
        const distance = ball.center.distanceTo(camera.position);
        if (distance > FAR) return;
        // 화면 밖에 있어도 그림자는 화면 안에 떨어질 수 있다.
        const [shaded, visible] = [lit.intersectsSphere(ball), seen.intersectsSphere(ball)];
        if (visible) levels[id] = levelFor(scale / distance, levels[id]!);
        for (const { kind, list } of batches) {
          const batch = list.get(racer[kind])!;
          if (shaded) batch.shade(matrix);
          if (visible) batch.draw(levels[id]!, matrix, paints[id]!);
        }
      });
      for (const { list } of batches) for (const batch of list.values()) batch.end();
    },
    dispose() {
      for (const { list } of batches) for (const { meshes } of list.values()) for (const mesh of meshes) mesh.dispose();
    },
  };
}

function levelFor(size: number, now: number): number {
  const next = LEVEL_FROM.findIndex((least) => size >= least);
  return next > now && size > LEVEL_FROM[now]! * LINGER ? now : next;
}

type Batch = ReturnType<typeof createBatch>;

// 만든 직후에는 모든 모양을 하나씩 원점에 그린다. 그래서 첫 그림에서 그래픽 카드가 모두 준비해 두게 된다.
function createBatch({ levels, shade, reach }: Shape, max: number) {
  const materials = animalMaterials();
  const build = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const mesh = new THREE.InstancedMesh(geometry, material, max);
    mesh.count = 1;
    mesh.frustumCulled = false;
    return mesh;
  };
  const skins = levels.map((parts) =>
    SLOTS.map((slot) => {
      const mesh = build(parts[slot], materials[slot]);
      mesh.receiveShadow = true;
      if (slot === 'paint') mesh.setColorAt(0, new THREE.Color());
      return mesh;
    }),
  );
  // 그림자 지도에만 그린다. 화면에 그릴 때는 개수가 0 이라 건너뛴다.
  const shadow = build(shade, materials.shade);
  let shaded = 1;
  shadow.count = 0;
  shadow.castShadow = true;
  shadow.onBeforeShadow = () => void (shadow.count = shaded);
  shadow.onAfterShadow = () => void (shadow.count = 0);
  return {
    meshes: [...skins.flat(), shadow],
    reach,
    begin() {
      shaded = 0;
      for (const mesh of skins.flat()) mesh.count = 0;
    },
    shade(matrix: THREE.Matrix4) {
      shadow.setMatrixAt(shaded++, matrix);
    },
    draw(level: number, matrix: THREE.Matrix4, paint: THREE.Color) {
      for (const mesh of skins[level]!) {
        mesh.setMatrixAt(mesh.count, matrix);
        if (mesh.instanceColor) mesh.setColorAt(mesh.count, paint);
        mesh.count++;
      }
    },
    end() {
      shadow.instanceMatrix.needsUpdate = true;
      shadow.visible = shaded > 0;
      for (const mesh of skins.flat()) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    },
  };
}
