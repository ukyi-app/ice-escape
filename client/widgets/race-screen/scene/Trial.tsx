import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { SLOW_FRAME } from './frame';

const SKIP = 2; // 준비를 막 마쳤거나 해상도를 막 바꾼 프레임은 유난히 느려서 치지 않는다.
const FRAMES = 6;
const MOST = 2; // 해상도는 두 번까지만 낮춘다. 더 낮출 데가 없는 기기에서도 그림이 걷혀야 한다.

interface Props {
  // 이 해상도로는 느리다. 부르는 쪽이 낮추면 다시 잰다.
  onSlow: () => void;
  onReady: () => void;
}

// 표지 그림 뒤에서 몇 프레임을 그려 보고 알맞은 해상도를 찾는다. 해상도를 바꾸는 순간의 멈칫거림이 그림에 가려 보이지 않는다.
export function Trial({ onSlow, onReady }: Props) {
  const seen = useRef({ frames: 0, slow: 0, lowered: 0, over: false });
  useFrame((_, delta) => {
    const trial = seen.current;
    if (trial.over) return;
    trial.frames++;
    if (trial.frames <= SKIP) return;
    if (delta > SLOW_FRAME) trial.slow++;
    if (trial.frames < SKIP + FRAMES) return;
    const slow = trial.slow > FRAMES / 2;
    Object.assign(trial, { frames: 0, slow: 0 });
    if (slow && trial.lowered < MOST) {
      trial.lowered++;
      onSlow();
    } else {
      trial.over = true;
      onReady();
    }
  });
  return null;
}
