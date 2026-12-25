import { cx } from '@/shared/lib/cx';
import { useStore } from '@/shared/lib/store';
import type { RaceRun } from '../model/race-run';
import css from './RaceScreen.module.css';

// 종이 울리기 직전 화면 가장자리가 붉게 뛴다.
export function Vignette({ run }: { run: RaceRun }) {
  const { heat } = useStore(run.hud);
  return <div className={cx(css.vignette, heat > 0 && css.beating)} style={{ opacity: heat && 0.25 + 0.6 * heat }} />;
}
