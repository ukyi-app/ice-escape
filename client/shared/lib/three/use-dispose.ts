import { useEffect } from 'react';

// 직접 만든 GPU 자원(도형, 재질, 텍스처)을 화면에서 빠질 때 돌려준다. JSX 로 만든 것은 R3F 가 알아서 한다.
export function useDispose(...owned: readonly { dispose(): void }[]) {
  // oxlint-disable-next-line react/exhaustive-deps -- 인자 목록 자체가 의존성이다. 부르는 쪽이 useMemo 로 고정한 값을 넘긴다
  useEffect(() => () => owned.forEach((x) => x.dispose()), owned);
}
