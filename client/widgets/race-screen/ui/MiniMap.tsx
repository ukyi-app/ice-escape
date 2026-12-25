import type { Sim } from '@core/sim';
import { useEffect, useMemo, useRef } from 'react';
import { createCourse } from '@/entities/arctic';
import { cx } from '@/shared/lib/cx';
import { createMapPainter } from '../lib/draw-map';
import type { RaceRun } from '../model/race-run';
import css from './MiniMap.module.css';

// 마지막 종이 울려야 결승선이 정해진다. 그 전에는 종의 수로 어림한 곳에 구조선을 그린다(m).
const guessEnd = ({ plan }: Sim) => 140 + 106 * plan.length;
const SETTLE = 0.25; // 결승선이 정해지면 어림한 자리에서 한 번에 이만큼씩 다가간다.

// 코스의 어디쯤을 달리는지 보여 준다.
export function MiniMap({ run, raised }: { run: RaceRun; raised: boolean }) {
  const { racers, seed, me } = run.plan;
  const canvas = useRef<HTMLCanvasElement>(null);
  const end = useRef(guessEnd(run.sim));
  const course = useMemo(() => createCourse(seed), [seed]);
  const paint = useMemo(() => createMapPainter(course, racers), [course, racers]);

  useEffect(() => {
    const draw = () => {
      if (!canvas.current) return;
      const { sim } = run;
      const lead = sim.order.find((r) => !r.place)?.s ?? 0;
      const to = sim.finish < Infinity ? sim.finish : Math.max(guessEnd(sim), lead + 60);
      end.current += (to - end.current) * SETTLE;
      const view = run.view();
      // 폰에서 다른 데를 보는 동안에도 내 자리를 짚어 준다.
      const mine = sim.runners[me]?.out ? -1 : me;
      paint(canvas.current, sim, end.current, typeof view === 'object' ? view.follow : mine);
    };
    draw();
    return run.hud.subscribe(draw);
  }, [run, paint, me]);

  return (
    <figure className={cx(css.map, raised && css.raised)}>
      <figcaption>{course.name}</figcaption>
      <canvas ref={canvas} role="img" aria-label={`${course.name} 지도`} />
    </figure>
  );
}
