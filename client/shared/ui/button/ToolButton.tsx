import { cx } from '../../lib/cx';
import { Icon, type IconKind } from '../icon';
import raised from './raised.module.css';
import css from './ToolButton.module.css';

interface Props {
  icon: IconKind;
  label: string;
  // 켜면 이름을 아이콘 옆에 늘 적어 두고, 끄면 가리킬 때만 띄운다.
  wide?: boolean;
  // 화면 아래에 놓이는 단추는 이름을 위로 띄운다.
  above?: boolean;
  onClick: () => void;
}

export function ToolButton({ icon, label, wide = false, above = false, onClick }: Props) {
  return (
    <button
      type="button"
      className={cx(raised.raised, css.tool, wide && css.wide, above && css.above)}
      aria-label={label}
      onClick={onClick}
    >
      <Icon kind={icon} />
      <span>{label}</span>
    </button>
  );
}
