import { cx } from '@/shared/lib/cx';
import { useStore } from '@/shared/lib/store';
import { gapText } from '../lib/gap-text';
import type { Mine } from '../model/hud';
import type { RaceRun } from '../model/race-run';
import css from './MyStatus.module.css';

const WORDS: Record<Mine['state'], string> = {
  safe: '안전',
  risk: '위험',
  out: '탈락',
  rescued: '구조 완료',
  missed: '배를 놓침',
};

// 달리는 사람에게 내 순위와 탈락선까지의 거리를 크게 보여 준다.
export function MyStatus({ run, raised }: { run: RaceRun; raised: boolean }) {
  const { mine } = useStore(run.hud);
  if (!mine) return null;
  const { state, rank, gap } = mine;
  return (
    <div className={cx(css.mine, css[state], raised && css.raised)}>
      <span className={css.state}>{WORDS[state]}</span>
      <strong>{rank}등</strong>
      {gap !== null && <span className={css.gap}>탈락선 {gapText(gap)}</span>}
    </div>
  );
}
