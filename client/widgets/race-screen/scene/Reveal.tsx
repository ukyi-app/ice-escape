import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { smooth, STEADY_DT } from '../lib/math';
import { FIRST } from './frame';

const TIME = 0.8;

// 3D 화면이 처음 열릴 때 뒤에 깔린 하늘과 바다에서 서서히 나타난다. 그전까지는 CSS 가 감춰 둔다.
// 장면을 만드는 동안 브라우저가 멈추므로, 흐른 시간이 아니라 실제로 그린 프레임을 세어 움직인다.
export function Reveal() {
  const shown = useRef(0);
  useFrame(({ gl }, delta) => {
    if (shown.current === 1) return;
    shown.current = Math.min(1, shown.current + Math.min(delta, STEADY_DT) / TIME);
    gl.domElement.style.opacity = `${smooth(shown.current)}`;
  }, FIRST);
  return null;
}
