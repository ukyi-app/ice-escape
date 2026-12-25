import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { typical } from '../lib/sharpness';

const SKIP = 2; // 준비를 막 마쳤거나 해상도를 막 바꾼 프레임은 유난히 느려서 치지 않는다.

interface Props {
  // 이만큼 그릴 때마다 한 번씩 알린다.
  frames: number;
  // time: 그동안 한 프레임이 걸린 시간(초)
  onTimed: (time: number) => void;
}

export function Stopwatch({ frames, onTimed }: Props) {
  const seen = useRef({ skip: SKIP, times: [] as number[] });
  useFrame((_, delta) => {
    const { times } = seen.current;
    if (seen.current.skip > 0) {
      seen.current.skip--;
      return;
    }
    times.push(delta);
    if (times.length < frames) return;
    seen.current = { skip: SKIP, times: [] };
    onTimed(typical(times));
  });
  return null;
}
