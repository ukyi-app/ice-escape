import { useSyncExternalStore } from 'react';
import { Button, ToolButton } from '@/shared/ui/button';

function subscribe(listener: () => void) {
  document.addEventListener('fullscreenchange', listener);
  return () => document.removeEventListener('fullscreenchange', listener);
}
const isFull = () => document.fullscreenElement !== null;

// compact: 글 대신 아이콘으로 보여 준다.
export function FullscreenButton({ compact = false }: { compact?: boolean }) {
  const full = useSyncExternalStore(subscribe, isFull);
  if (!document.fullscreenEnabled) return null;
  const toggle = () => {
    const change = full ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    change.catch((error: unknown) => console.warn('전체화면을 바꾸지 못했어요', error));
  };
  const label = full ? '창 모드' : '전체화면';
  if (compact) return <ToolButton icon={full ? 'shrink' : 'expand'} label={label} onClick={toggle} />;
  return <Button onClick={toggle}>{label}</Button>;
}
