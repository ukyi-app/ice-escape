import { ANIMAL_NAMES, type Look, SLED_NAMES } from '@core/animals';
import { useEffect, useRef } from 'react';

const SIZE = { width: 480, height: 400 };

// 그림을 그리는 3D 코드는 따로 받는다. 그래야 폰의 입장 화면이 3D 코드를 기다리지 않고 먼저 뜬다.
export function Portrait({ look, className }: { look: Look; className?: string }) {
  const { animal, sled, paint } = look;
  const frame = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let current = true;
    import('../lib/portrait')
      .then(({ portrait }) => portrait({ animal, sled, paint }))
      .then((photo) => {
        const pen = current && frame.current?.getContext('2d');
        if (!pen) return;
        pen.clearRect(0, 0, SIZE.width, SIZE.height);
        pen.drawImage(photo, 0, 0);
      })
      .catch((error: unknown) => console.error('동물 사진을 그리지 못했어요', error));
    return () => {
      current = false;
    };
  }, [animal, sled, paint]);
  return (
    <canvas
      ref={frame}
      {...SIZE}
      className={className}
      role="img"
      aria-label={`${SLED_NAMES[sled]} 탄 ${ANIMAL_NAMES[animal]}`}
    />
  );
}
