import { cx } from '@/shared/lib/cx';
import { Button } from '@/shared/ui/button';
import css from './ModeTabs.module.css';

// single: 이 화면에 명단을 적고 달린다. multi: 방을 만들거나 방에 들어가 각자 기기로 달린다.
export type Mode = 'single' | 'multi';

const NAMES: Record<Mode, string> = { single: '싱글플레이', multi: '멀티플레이' };
const MODES: readonly Mode[] = ['single', 'multi'];

interface Props {
  mode: Mode;
  onPick: (mode: Mode) => void;
  // 넓은 화면에서는 출발 단추 위(side), 좁은 화면에서는 로고 바로 아래(top)의 것만 보인다.
  at: 'side' | 'top';
}

export function ModeTabs({ mode, onPick, at }: Props) {
  return (
    <div className={cx(css.tabs, css[at])} role="group" aria-label="플레이 방식">
      {MODES.map((each) => (
        <Button key={each} look="chip" aria-pressed={each === mode} onClick={() => onPick(each)}>
          {NAMES[each]}
        </Button>
      ))}
    </div>
  );
}
