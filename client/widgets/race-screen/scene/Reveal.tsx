import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { smooth } from '../lib/math';
import { FIRST, MAX_DT } from './frame';

const TIME = 0.45;

// 3D 화면이 처음 열릴 때 뒤에 깔린 하늘과 바다에서 서서히 나타난다. 그전까지는 CSS 가 감춰 둔다.
// 장면을 만드느라 브라우저가 멈춘 시간은 치지 않는다. 치면 첫 그림이 나올 때 이미 다 드러나 있다.
export function Reveal() {
  const shown = useRef(0);
  useFrame(({ gl }, delta) => {
    if (shown.current === 1) return;
    shown.current = Math.min(1, shown.current + Math.min(delta, MAX_DT) / TIME);
    gl.domElement.style.opacity = `${smooth(shown.current)}`;
  }, FIRST);
  return null;
}
