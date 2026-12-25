import { type RefObject, useEffect, useRef, useState } from 'react';
import { cx } from '@/shared/lib/cx';
import { useStore } from '@/shared/lib/store';
import { gapText } from '../lib/gap-text';
import type { RaceRun } from '../model/race-run';
import css from './Board.module.css';

// 상자에 이름이 두 줄로 몇 개 들어가는지 잰다. 화면 배율(zoom)을 셈에 넣는 법이 브라우저마다 달라, 같은 방식으로 읽은 값끼리만 견준다.
function useCapacity(box: RefObject<HTMLUListElement | null>): number {
  const [capacity, setCapacity] = useState(0);
  useEffect(() => {
    const list = box.current;
    if (!list) return;
    const measure = () => {
      const { gridAutoRows, rowGap, height } = getComputedStyle(list);
      const [row, gap] = [parseFloat(gridAutoRows), parseFloat(rowGap)];
      setCapacity(2 * Math.max(0, Math.floor((parseFloat(height) + gap) / (row + gap))));
    };
    const watch = new ResizeObserver(measure);
    watch.observe(list);
    return () => watch.disconnect();
  }, [box]);
  return capacity;
}

// 순위판. 이름을 누르면 그 사람을 따라간다.
export function Board({ run, raised }: { run: RaceRun; raised: boolean }) {
  const { board, behind, order, keep } = useStore(run.hud);
  const { racers } = run.plan;
  const rest = useRef<HTMLUListElement>(null);
  const capacity = useCapacity(rest);
  const named = behind.length > capacity ? behind.slice(0, Math.max(0, capacity - 1)) : behind;
  const follow = (id: number) => run.controls.patch({ view: { follow: id } });
  return (
    <div className={cx(css.board, raised && css.raised)}>
      <ol aria-label="순위">
        {board.map((row) =>
          row === 'line' ? (
            <li key="line" className={css.line}>
              탈락 예정 {order.length - keep}명
            </li>
          ) : (
            <li key={row.id}>
              <button type="button" className={cx(css.row, css[row.kind])} onClick={() => follow(row.id)}>
                <b>{row.rank}</b>
                <i style={{ background: racers[row.id]!.paint }} />
                <span>{racers[row.id]!.name}</span>
                <small>{row.gap === null ? row.ring && '튜브' : gapText(row.gap)}</small>
              </button>
            </li>
          ),
        )}
      </ol>
      <ul ref={rest} className={css.rest} aria-label="탈락 예정인 다른 사람">
        {named.map((id) => (
          <li key={id}>
            <button type="button" className={css.chip} onClick={() => follow(id)}>
              <i style={{ background: racers[id]!.paint }} />
              <span>{racers[id]!.name}</span>
            </button>
          </li>
        ))}
        {named.length < behind.length && capacity > 0 && (
          <li className={css.more}>외 {behind.length - named.length}명</li>
        )}
      </ul>
    </div>
  );
}
