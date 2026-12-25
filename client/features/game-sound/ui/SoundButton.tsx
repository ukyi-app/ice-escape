import { useStore } from '@/shared/lib/store';
import { Button, ToolButton } from '@/shared/ui/button';
import { chooseLevel, type Level, LEVELS, soundLevel } from '../model/player';

const LABELS: Record<Level, string> = { all: '소리 켜짐', effects: '음악만 끔', off: '소리 꺼짐' };
const ICONS = { all: 'sound', effects: 'soundLow', off: 'soundOff' } as const satisfies Record<Level, string>;

// 누를 때마다 모두 켜기 → 효과음만 → 모두 끄기로 넘어간다. compact 이면 글 대신 아이콘으로 보여 준다.
export function SoundButton({ compact = false }: { compact?: boolean }) {
  const level = useStore(soundLevel);
  const next = LEVELS[(LEVELS.indexOf(level) + 1) % LEVELS.length]!;
  const turn = () => chooseLevel(next);
  if (compact) return <ToolButton icon={ICONS[level]} label={LABELS[level]} onClick={turn} />;
  return <Button onClick={turn}>{LABELS[level]}</Button>;
}
