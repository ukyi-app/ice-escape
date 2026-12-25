import type { ReactNode } from 'react';
import { cx } from '../../lib/cx';
import { Floe } from '../floe';
import { Logo } from '../logo';
import css from './IceScreen.module.css';

interface Props {
  lead: string;
  // 오른쪽 위에 놓을 단추들
  tools: ReactNode;
  // Slot 들. 폼으로 묶으려면 IceForm 을 쓴다.
  children: ReactNode;
}

// 가운데로 3D 배경이 보이고, 그 둘레에 로고와 얼음판이 놓인다.
export function IceScreen({ lead, tools, children }: Props) {
  return (
    <main className={css.screen} data-surface="ice">
      <svg className={css.sea} viewBox="0 0 1600 300" preserveAspectRatio="none" aria-hidden="true">
        <linearGradient id="seaDepth" x2="0" y2="1">
          <stop offset="0" stopColor="#1f6d9c" />
          <stop offset="1" stopColor="#0c3458" />
        </linearGradient>
        <path fill="#fff" d="M0 14 210 26 430 4 610 30 820 8 1010 28 1190 6 1390 26 1600 10V80H0Z" />
        <path fill="#56cae6" d="M0 30 210 42 430 20 610 47 820 24 1010 44 1190 22 1390 42 1600 26V90H0Z" />
        <path fill="url(#seaDepth)" d="M0 44 210 57 430 34 610 62 820 38 1010 59 1190 36 1390 57 1600 40V300H0Z" />
      </svg>
      <header className={css.head}>
        <Logo className={css.logo} />
        <p className={css.lead}>{lead}</p>
      </header>
      <div className={css.tools}>{tools}</div>
      {children}
    </main>
  );
}

interface SlotProps {
  // left: 세로로 긴 판, middle: 가로로 긴 판, right: 판 없이 놓는 큰 단추들
  at: 'left' | 'middle' | 'right';
  // 자리가 넉넉할 때만 보인다.
  optional?: boolean;
  children: ReactNode;
}

export function Slot({ at, optional = false, children }: SlotProps) {
  const className = cx(css[at], optional && css.optional);
  if (at === 'right') return <div className={className}>{children}</div>;
  return (
    <Floe wide={at === 'middle'} className={className}>
      {children}
    </Floe>
  );
}

// optional 인 Slot 이 숨을 때만 보인다.
export const WhenTight = ({ children }: { children: ReactNode }) => <div className={css.tight}>{children}</div>;

// Slot 여러 개를 한 폼으로 묶는다. 배치에는 끼어들지 않는다.
export const IceForm = ({ onSubmit, children }: { onSubmit: () => void; children: ReactNode }) => (
  <form
    className={css.form}
    onSubmit={(event) => {
      event.preventDefault();
      onSubmit();
    }}
  >
    {children}
  </form>
);
