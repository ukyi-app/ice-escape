import type { ReactNode } from 'react';
import { Floe } from '@/shared/ui/floe';
import { Logo } from '@/shared/ui/logo';
import css from './PhoneScreen.module.css';

export function PhoneScreen({ children }: { children: ReactNode }) {
  return (
    <main className={css.screen} data-surface="ice">
      <Logo className={css.logo} />
      <Floe className={css.floe}>{children}</Floe>
    </main>
  );
}
