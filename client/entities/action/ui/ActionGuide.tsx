import { ACTION_KINDS } from '@core/rules';
import { cx } from '@/shared/lib/cx';
import { ACTION_INFO } from '../model/action-info';
import css from './ActionGuide.module.css';
import { ActionIcon } from './ActionIcon';

// wide: 세 칸씩 두 줄로 펼친다.
export function ActionGuide({ wide = false }: { wide?: boolean }) {
  return (
    <ul className={cx(css.guide, wide && css.wide)} aria-label="얼음 수정에서 나오는 액션">
      {ACTION_KINDS.map((action) => (
        <li key={action}>
          <span className={css.mark}>
            <ActionIcon action={action} />
          </span>
          <b>{ACTION_INFO[action].name}</b>
          <p>{ACTION_INFO[action].about}</p>
        </li>
      ))}
    </ul>
  );
}
