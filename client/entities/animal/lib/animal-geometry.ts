import * as THREE from 'three';
import modelsUrl from '../assets/models.bin?url';
import { type Kind, type Model, type Slot, unpackModels } from './model-file';

export type Parts = Record<Slot, THREE.BufferGeometry>;
export interface Shape {
  // 가까이서 볼 것부터 차례로 가벼워진다.
  levels: Parts[];
  // 그림자만 드리우는 모양
  shade: THREE.BufferGeometry;
  // 원점에서 가장 먼 점까지의 거리(m)
  reach: number;
}

// 도형은 한 번 만들어 모든 경기와 사진이 함께 쓴다.
// 3D 화면을 닫을 때는 releaseShapes 를 불러야 한다. 부르지 않으면 닫은 화면이 여기에 매달려 메모리에 남는다.
let shapes: Record<Kind, Shape[]> | undefined;
let loading: Promise<void> | undefined;

// 도형을 쓰기 전에 끝나 있어야 한다. 받지 못하면 다음에 부를 때 다시 받는다.
export function loadModels(): Promise<void> {
  loading ??= fetchModels().catch((error: unknown) => {
    loading = undefined;
    throw error;
  });
  return loading;
}

async function fetchModels() {
  const response = await fetch(modelsUrl);
  if (!response.ok || !response.body) throw new Error(`모델을 받지 못했다(${response.status})`);
  const file = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const { animal, sled } = await unpackModels(new Uint8Array(file));
  shapes = { animal: animal.map(shapeOf), sled: sled.map(shapeOf) };
}

function shapeOf(model: Model): Shape {
  const attribute = (list: Float32Array) => new THREE.BufferAttribute(list, 3);
  const wrap = (attributes: Record<string, THREE.BufferAttribute>, index: Uint16Array) => {
    const geometry = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(index, 1));
    for (const [name, list] of Object.entries(attributes)) geometry.setAttribute(name, list);
    return geometry;
  };
  const [fixed, paint] = [model.fixed, model.paint].map(({ position, normal, color, levels }) => {
    const shared = { position: attribute(position), normal: attribute(normal), color: attribute(color) };
    return levels.map((index) => wrap(shared, index));
  }) as [THREE.BufferGeometry[], THREE.BufferGeometry[]];
  const point = new THREE.Vector3();
  const farthest = ({ position }: THREE.BufferGeometry['attributes']) =>
    Array.from({ length: position!.count }, (_, i) => point.fromBufferAttribute(position!, i).length()).reduce((a, b) =>
      Math.max(a, b),
    );
  return {
    levels: fixed.map((geometry, level) => ({ fixed: geometry, paint: paint[level]! })),
    shade: wrap({ position: attribute(model.shade.position) }, model.shade.index),
    reach: Math.max(farthest(fixed[0]!.attributes), farthest(paint[0]!.attributes)),
  };
}

export function modelShape(kind: Kind, i: number): Shape {
  if (!shapes) throw new Error('loadModels 를 기다리지 않고 도형을 찾았다');
  return shapes[kind][i]!;
}

const createMaterials = () => ({
  fixed: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }),
  paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32 }),
  shade: new THREE.MeshBasicMaterial(),
});
let materials: ReturnType<typeof createMaterials> | undefined;
export const animalMaterials = () => (materials ??= createMaterials());

// 그래픽 카드에 올린 사본만 지운다. 다시 그리면 저절로 다시 올라간다.
export function releaseShapes() {
  const all = Object.values(shapes ?? {}).flat();
  for (const shared of [
    ...all.flatMap(({ levels, shade }) => [shade, ...levels.flatMap(({ fixed, paint }) => [fixed, paint])]),
    ...Object.values(animalMaterials()),
  ])
    shared.dispose();
}
