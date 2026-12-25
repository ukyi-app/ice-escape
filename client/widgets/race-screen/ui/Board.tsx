import { cx } from '@/shared/lib/cx';
import { useStore } from '@/shared/lib/store';
import { gapText } from '../lib/gap-text';
import type { RaceRun } from '../model/race-run';
import css from './Board.module.css';

// 순위판. 이름을 누르면 그 사람을 따라간다.
export function Board({ run }: { run: RaceRun }) {
  const { board, line } = useStore(run.hud);
  const { racers } = run.plan;
  return (
    <ol className={css.board} aria-label="순위">
      {board.map((row) =>
        row === 'line' ? (
          <li key="line" className={css.line}>
            {line}
          </li>
        ) : (
          <li key={row.id}>
            <button
              type="button"
              className={cx(css.row, css[row.kind])}
              onClick={() => run.controls.patch({ view: { follow: row.id } })}
            >
              <b>{row.rank}</b>
              <i style={{ background: racers[row.id]!.paint }} />
              <span>{racers[row.id]!.name}</span>
              <small>{row.gap === null ? row.ring && '튜브' : gapText(row.gap)}</small>
            </button>
          </li>
        ),
      )}
    </ol>
  );
}
