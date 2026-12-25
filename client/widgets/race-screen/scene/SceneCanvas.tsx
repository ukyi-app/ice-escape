import { createRoot, type ReconcilerRoot, type RenderProps } from '@react-three/fiber';
import { type ReactNode, useInsertionEffect, useLayoutEffect, useRef, useState } from 'react';
import { ErrorBoundary } from '@/shared/ui/error-boundary';

interface Props extends Omit<RenderProps<HTMLCanvasElement>, 'size' | 'events'> {
  children: ReactNode;
}

// 부모를 가득 채우는 3D 화면. R3F 의 Canvas 는 three 의 모든 클래스를 태그로 등록하느라 안 쓰는 코드까지 묶음에 넣어서 쓰지 않는다.
// 그래서 안에서는 <primitive> 만 쓸 수 있다. <mesh> 같은 태그를 쓰려면 extend 로 그 클래스를 등록해야 한다.
export function SceneCanvas({ children, ...options }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const root = useRef<ReconcilerRoot<HTMLCanvasElement>>(null);
  const [size, setSize] = useState({ width: 0, height: 0, top: 0, left: 0 });
  const [error, setError] = useState<unknown>(null);
  if (error) throw error;
  useLayoutEffect(() => {
    const parent = canvas.current!.parentElement!;
    const measure = () => setSize({ width: parent.clientWidth, height: parent.clientHeight, top: 0, left: 0 });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    return () => observer.disconnect();
  }, []);
  // StrictMode 가 되풀이하는 정리에 3D 화면까지 닫히지 않게, 정말 사라질 때만 도는 효과에서 닫는다.
  useInsertionEffect(
    () => () => {
      root.current?.unmount();
      root.current = null;
    },
    [],
  );
  useLayoutEffect(() => {
    if (!size.width || !size.height) return;
    root.current ??= createRoot(canvas.current!);
    root.current.configure({ ...options, size }).catch(setError);
    if (root.current.ready.status !== 'fulfilled') return;
    root.current.render(<ErrorBoundary onError={setError}>{children}</ErrorBoundary>);
  }, [children, options, size]);
  return <canvas ref={canvas} />;
}
