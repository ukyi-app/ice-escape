import { useEffect, useRef } from 'react';
import { cx } from '@/shared/lib/cx';
import { useStore } from '@/shared/lib/store';
import { drawStrip } from '../lib/draw-strip';
import type { RaceRun } from '../model/race-run';
import css from './Clock.module.css';

const FILL = 0.7; // 빠진 사람의 자리를 남은 사람이 메우는 시간(초)

export function Clock({ run }: { run: RaceRun }) {
  const { label, number, heat, order, keep } = useStore(run.hud);
  const strip = useRef<HTMLCanvasElement>(null);
  const fill = useRef({ count: order.length, from: order.length, at: -Infinity });
  const { racers } = run.plan;
  const counting = Number.isFinite(run.sim.bellAt);

  useEffect(() => {
    const canvas = strip.current;
    if (!canvas) return;
    const now = performance.now() / 1000;
    const { count } = fill.current;
    if (count !== order.length) fill.current = { count: order.length, from: Math.max(count, order.length), at: now };
    const { from, at } = fill.current;
    let frame = 0;
    const draw = () => {
      const left = Math.max(0, 1 - (performance.now() / 1000 - at) / FILL) ** 3;
      drawStrip(canvas, { racers, order, keep, slots: order.length + (from - order.length) * left });
      if (left) frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [order, keep, racers]);

  return (
    <div className={cx(css.clock, heat > 0 && css.hot)}>
      <div className={css.label}>{label}</div>
      <div className={css.number}>{number}</div>
      {counting && (
        <div className={css.strip}>
          <canvas ref={strip} />
        </div>
      )}
    </div>
  );
}
