import { useMemo } from 'react';
import { qrMatrix } from '../../lib/qr-matrix';

export function QrCode({ text, label }: { text: string; label: string }) {
  const { size, path } = useMemo(() => {
    const matrix = qrMatrix(text);
    const cells = matrix.flatMap((row, r) => row.flatMap((on, c) => (on ? `M${c} ${r}h1v1h-1z` : [])));
    return { size: matrix.length, path: cells.join('') };
  }, [text]);
  // 둘레의 흰 여백이 두 칸은 있어야 카메라가 모서리 무늬를 찾는다.
  return (
    <svg viewBox={`-2 -2 ${size + 4} ${size + 4}`} shapeRendering="crispEdges" role="img" aria-label={label}>
      <path d={path} />
    </svg>
  );
}
