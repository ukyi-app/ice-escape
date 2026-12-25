import type { CSSProperties } from 'react';
import { cx } from '../../lib/cx';
import raised from './raised.module.css';
import css from './StartButton.module.css';

interface Props {
  // 화면에서 홀로 서는 큰 단추
  big?: boolean;
  children: string;
  disabled?: boolean;
  // 없으면 둘러싼 폼을 제출한다.
  onClick?: () => void;
}

// 얼음판 위에서 가장 중요한 한 개
export function StartButton({ big = false, children, disabled, onClick }: Props) {
  return (
    <button
      type={onClick ? 'button' : 'submit'}
      className={cx(raised.raised, raised.gold, css.start, big && css.big)}
      disabled={disabled}
      onClick={onClick}
    >
      <span style={{ '--letters': children.length } as CSSProperties}>{children}</span>
      <svg viewBox="0 0 42 28" aria-hidden="true">
        <path opacity=".55" d="M1 1h11l10 13-10 13H1l10-13z" />
        <path d="M18 1h11l10 13-10 13H18l10-13z" />
      </svg>
    </button>
  );
}
