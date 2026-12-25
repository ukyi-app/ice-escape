import { type KeyboardEvent, useState } from 'react';
import { useStore } from '@/shared/lib/store';
import { ToolButton } from '@/shared/ui/button';
import type { RaceRun } from '../model/race-run';
import type { Reel } from '../model/reel';
import css from './SeekBar.module.css';

const JUMP = 5; // 방향키 한 번에 옮겨 가는 시간(초)
const JUMPS: Record<string, number> = { ArrowLeft: -JUMP, ArrowRight: JUMP };

const clockText = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

// 다시 보기에서 원하는 데로 옮겨 가는 막대. 종이 울리는 때를 함께 보여 준다.
export function SeekBar({ run, reel }: { run: RaceRun; reel: Reel }) {
  const { at: playedAt } = useStore(run.hud);
  const { paused } = useStore(run.controls);
  // 끄는 동안에는 손끝의 자리를 바로 보여 준다. 경기는 다음 프레임에 따라온다.
  const [held, setHeld] = useState<{ at: number; wasPaused: boolean } | null>(null);
  const at = Math.min(reel.length, held?.at ?? playedAt);
  const ended = at >= reel.length;

  const go = (to: number) => {
    const next = Math.min(reel.length, Math.max(0, to));
    if (held) setHeld({ ...held, at: next });
    run.seek(next);
  };
  const hold = () => {
    setHeld({ at, wasPaused: paused });
    run.controls.patch({ paused: true });
  };
  const release = () => {
    if (!held) return;
    run.controls.patch({ paused: held.wasPaused });
    setHeld(null);
  };
  const jump = (event: KeyboardEvent) => {
    const by = JUMPS[event.key];
    if (!by) return;
    event.preventDefault();
    go(at + by);
  };
  const toggle = () => {
    if (ended) go(0);
    run.controls.patch({ paused: ended ? false : !paused });
  };
  const playing = !(held?.wasPaused ?? paused) && !ended;
  return (
    <div className={css.bar}>
      <ToolButton
        icon={playing ? 'pause' : 'play'}
        label={playing ? '멈추기' : ended ? '처음부터' : '재생'}
        above
        onClick={toggle}
      />
      <div className={css.track}>
        <div className={css.rail}>
          <div className={css.done} style={{ width: (at / reel.length) * 100 + '%' }} />
          {reel.bells.map((bell) => (
            <span key={bell.at} className={css.bell} style={{ left: (bell.at / reel.length) * 100 + '%' }}>
              {bell.out}명
            </span>
          ))}
        </div>
        <input
          type="range"
          aria-label="보는 자리"
          aria-valuetext={`${clockText(reel.length)} 중 ${clockText(at)}`}
          min={0}
          max={reel.length}
          step={0.05}
          value={at}
          onChange={(event) => go(event.target.valueAsNumber)}
          onPointerDown={hold}
          onPointerUp={release}
          onPointerCancel={release}
          onKeyDown={jump}
        />
      </div>
      <output className={css.time}>
        {clockText(at)} / {clockText(reel.length)}
      </output>
    </div>
  );
}
