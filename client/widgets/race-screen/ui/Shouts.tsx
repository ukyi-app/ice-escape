import { cx } from '@/shared/lib/cx';
import { useStore } from '@/shared/lib/store';
import type { RaceRun } from '../model/race-run';
import css from './Shouts.module.css';

export function Shouts({ run }: { run: RaceRun }) {
  const shout = useStore(run.commentary.shout);
  return (
    <div role="status">
      {shout && (
        <div key={shout.id} className={cx(css.shout, css[shout.tone])}>
          {shout.text}
        </div>
      )}
    </div>
  );
}
