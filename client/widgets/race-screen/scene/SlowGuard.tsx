import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { MAX_DT } from './frame';

const SLOW_FRAME = 1 / 32;
const PATIENCE = 50;

// 느린 프레임이 이어지면 알린다. 부르는 쪽이 해상도를 낮춘다.
export function SlowGuard({ onSlow }: { onSlow: () => void }) {
  const slow = useRef(0);
  useFrame((_, delta) => {
    slow.current = Math.min(delta, MAX_DT) > SLOW_FRAME ? slow.current + 1 : Math.max(0, slow.current - 0.5);
    if (slow.current < PATIENCE) return;
    slow.current = 0;
    onSlow();
  });
  return null;
}
