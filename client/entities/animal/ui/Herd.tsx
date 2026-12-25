import type { Look } from '@core/animals';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import type * as THREE from 'three';
import { createHerdBatches } from '../lib/herd-batches';

interface Props {
  racers: readonly Look[];
  // 매 프레임 값만 바뀌는 배열. 순서는 racers 와 같다.
  matrices: readonly THREE.Matrix4[];
  // 그림자를 드리우는 빛
  sun: THREE.DirectionalLight;
}

export function Herd({ racers, matrices, sun }: Props) {
  const batches = useMemo(() => createHerdBatches(racers), [racers]);
  useEffect(() => batches.dispose, [batches]);
  useFrame(({ camera, size, gl }) =>
    batches.place(matrices, camera as THREE.PerspectiveCamera, sun, size.height * gl.getPixelRatio()),
  );
  return <primitive object={batches.group} />;
}
