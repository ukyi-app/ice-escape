import type { Look } from '@core/animals';
import { useFrame } from '@react-three/fiber';
import { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { animalGeometry, animalMaterials, type Detail, sledGeometry, type Slot, SLOTS } from '../lib/animal-geometry';

const LIGHT_FROM = 60; // 이보다 많으면 가벼운 모양으로 그린다.

interface Props {
  racers: readonly Look[];
  // 매 프레임 값만 바뀌는 배열. 순서는 racers 와 같다.
  matrices: readonly THREE.Matrix4[];
  light: boolean;
}

const FAR = 190; // 카메라에서 이보다 멀면 그리지 않는다(m).

const tint = new THREE.Color();
const at = new THREE.Vector3();

const groupBy = (racers: readonly Look[], key: 'animal' | 'sled') =>
  [...new Set(racers.map((racer) => racer[key]))].map((kind) => ({
    kind,
    ids: racers.flatMap((racer, id) => (racer[key] === kind ? [id] : [])),
  }));

// 같은 동물끼리, 같은 썰매끼리 묶어 한 번에 그린다.
export function Herd({ racers, matrices, light }: Props) {
  const [animals, sleds] = useMemo(() => [groupBy(racers, 'animal'), groupBy(racers, 'sled')], [racers]);
  const detail: Detail = light || racers.length > LIGHT_FROM ? 'light' : 'fine';
  return (
    <>
      {animals.map(({ kind, ids }) => (
        <Kind key={'animal' + kind} parts={animalGeometry(kind, detail)} {...{ ids, racers, matrices }} />
      ))}
      {sleds.map(({ kind, ids }) => (
        <Kind key={'sled' + kind} parts={sledGeometry(kind, detail)} {...{ ids, racers, matrices }} />
      ))}
    </>
  );
}

interface KindProps extends Pick<Props, 'racers' | 'matrices'> {
  parts: Record<Slot, THREE.BufferGeometry>;
  ids: number[];
}

function Kind({ parts, ids, racers, matrices }: KindProps) {
  const meshes = useRef(new Map<Slot, THREE.InstancedMesh>());
  const materials = animalMaterials();
  const drawn = useRef<number[]>([]);
  const colour = useCallback(
    (list: readonly number[]) => {
      const mesh = meshes.current.get('paint')!;
      list.forEach((id, i) => mesh.setColorAt(i, tint.set(racers[id]!.paint)));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      drawn.current = [...list];
    },
    [racers],
  );
  useLayoutEffect(() => colour(ids), [ids, colour]);
  useFrame(({ camera }) => {
    const near = ids.filter(
      (id) => at.setFromMatrixPosition(matrices[id]!).distanceToSquared(camera.position) < FAR * FAR,
    );
    // 멀어진 사람을 빼고 앞으로 당겨 채우므로, 색도 같은 순서로 다시 넣는다.
    if (near.length !== drawn.current.length || near.some((id, i) => id !== drawn.current[i])) colour(near);
    for (const mesh of meshes.current.values()) {
      near.forEach((id, i) => mesh.setMatrixAt(i, matrices[id]!));
      mesh.count = near.length;
      mesh.instanceMatrix.needsUpdate = true;
    }
  });
  return SLOTS.map((slot) => (
    <instancedMesh
      key={slot}
      ref={(mesh: THREE.InstancedMesh) => {
        meshes.current.set(slot, mesh);
      }}
      args={[parts[slot], materials[slot], ids.length]}
      castShadow
      receiveShadow
      frustumCulled={false}
    />
  ));
}
