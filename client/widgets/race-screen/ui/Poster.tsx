import { type CSSProperties, type RefObject, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import tallHerd from '../assets/tall-herd.webp';
import tallIce from '../assets/tall-ice.webp';
import tallSea from '../assets/tall-sea.webp';
import wideHerd from '../assets/wide-herd.webp';
import wideIce from '../assets/wide-ice.webp';
import wideSea from '../assets/wide-sea.webp';
import { cx } from '@/shared/lib/cx';
import { POSTER } from '../lib/poster-size';
import css from './Poster.module.css';

const LAYERS = [
  { wide: wideSea, tall: tallSea, className: css.sea },
  { wide: wideIce, tall: tallIce, className: css.ice },
  { wide: wideHerd, tall: tallHerd, className: css.herd },
];

const FLAT = { '--flat': POSTER.wide.height / POSTER.wide.width } as CSSProperties;

// 3D 로 그린 첫 장면을 미리 찍어 둔 그림. 3D 를 준비하는 동안 첫 화면의 단추들과 함께 바로 보인다.
// 겹겹이 나뉘어 있어 얼음이 떠오르고 썰매가 미끄러져 온다. 장면을 고치면 `bun run poster` 로 다시 찍는다.
// leaving: 3D 로 바뀌기 시작했다. 그때까지 받지 못한 그림은 3D 와 어긋나게 움직일 테니 띄우지 않는다.
export function Poster({ ref, leaving }: { ref: RefObject<HTMLDivElement | null>; leaving: boolean }) {
  // 한 겹씩 따로 뜨지 않게, 모두 받은 다음 한꺼번에 움직인다.
  const [loaded, setLoaded] = useState(false);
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
      {LAYERS.map(({ wide, tall, className }) => (
        <picture key={wide}>
          <source media="(max-aspect-ratio: 1)" srcSet={tall} />
          <img className={className} src={wide} alt="" />
        </picture>
      ))}
    </div>
  );
}
