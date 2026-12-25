import { type CSSProperties, type RefObject, useEffect, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { cx } from '@/shared/lib/cx';
import { LAYERS, POSTER, posterSources, type Shape } from '../lib/poster-size';
import css from './Poster.module.css';

const FILES = import.meta.glob<string>('../assets/*.webp', { eager: true, import: 'default' });
const sources = (shape: Shape) =>
  LAYERS.map((layer) => ({ layer, ...posterSources(shape, layer, (file) => FILES[`../assets/${file}`]!) }));
const PICTURES = { wide: sources('wide'), tall: sources('tall') };

// Safari 는 <picture> 로 묶어도 <img> 에 적힌 그림부터 받기 시작해 가로와 세로를 모두 받는다. 그래서 여기서 하나만 골라 준다.
const upright = matchMedia('(max-aspect-ratio: 1)');
const onTurn = (changed: () => void) => {
  upright.addEventListener('change', changed);
  return () => upright.removeEventListener('change', changed);
};

const FLAT = { '--flat': POSTER.wide.height / POSTER.wide.width } as CSSProperties;

// 3D 로 그린 첫 장면을 미리 찍어 둔 그림. 3D 를 준비하는 동안 첫 화면의 단추들과 함께 바로 보인다.
// 겹겹이 나뉘어 있어 얼음이 떠오르고 썰매가 미끄러져 온다. 장면을 고치면 `bun run poster` 로 다시 찍는다.
// leaving: 3D 로 바뀌기 시작했다. 그때까지 받지 못한 그림은 3D 와 어긋나게 움직일 테니 띄우지 않는다.
export function Poster({ ref, leaving }: { ref: RefObject<HTMLDivElement | null>; leaving: boolean }) {
  // 한 겹씩 따로 뜨지 않게, 모두 받은 다음 한꺼번에 움직인다.
  const [loaded, setLoaded] = useState(false);
  const shape = useSyncExternalStore(onTurn, () => (upright.matches ? 'tall' : 'wide'));
  useEffect(() => {
    if (leaving) return;
    let waiting = true;
    const layers = [...ref.current!.querySelectorAll('img')];
    void Promise.allSettled(layers.map((layer) => layer.decode())).then(() => {
      // main.tsx 도 같은 그림을 기다렸다가 화면을 연다. 그 전에 반영해야 단추들과 함께 움직이기 시작한다.
      if (waiting) flushSync(() => setLoaded(true));
    });
    return () => void (waiting = false);
  }, [ref, leaving]);
  return (
    <div className={cx(css.poster, loaded && css.loaded)} style={FLAT} ref={ref} aria-hidden="true">
      {PICTURES[shape].map(({ layer, ...picture }) => (
        <img key={layer} className={css[layer]} {...picture} alt="" />
      ))}
    </div>
  );
}
