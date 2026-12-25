import { useStore } from '@/shared/lib/store';
import { Button, ToolButton } from '@/shared/ui/button';
import { soundOn, turnSound } from '../model/player';

// compact 이면 글 대신 아이콘으로 보여 준다.
export function SoundButton({ compact = false }: { compact?: boolean }) {
  const on = useStore(soundOn);
  const label = on ? '소리 켜짐' : '소리 꺼짐';
  const turn = () => turnSound(!on);
  if (compact) return <ToolButton icon={on ? 'sound' : 'soundOff'} label={label} onClick={turn} data-sound />;
  return (
    <Button onClick={turn} data-sound>
      {label}
    </Button>
  );
}
