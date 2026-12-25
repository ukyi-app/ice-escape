import { ANIMAL_NAMES } from '@core/animals';
import type { Runner } from '@core/sim';
import { type CSSProperties, useEffect, useRef } from 'react';
import { Portrait } from '@/entities/animal';
import { cx } from '@/shared/lib/cx';
import { Button } from '@/shared/ui/button';
import { Floe } from '@/shared/ui/floe';
import type { RaceRun } from '../model/race-run';
import css from './Result.module.css';

interface Props {
  run: RaceRun;
  onBack: () => void;
  onRematch?: () => void;
  onReplay?: () => void;
}

const fate = ({ out, missed }: Runner) => {
  if (out) return `${out}번째 종에서 탈락했어요`;
  return missed ? '눈앞에서 구조선을 놓쳤어요' : '구조선에 올라탔어요!';
};

export function Result({ run, onBack, onRematch, onReplay }: Props) {
  const {
    sim,
    plan: { racers, seed, me },
  } = run;
  const main = useRef<HTMLButtonElement>(null);
  useEffect(() => main.current?.focus(), []);
  const ranking = sim.runners.toSorted((a, b) => a.place - b.place);
  const mine = sim.runners[me];
  return (
    <div className={cx(css.result, run.reel && css.raised)} role="dialog" aria-label="경기 결과">
      <Floe wide className={css.floe}>
        {mine && (
          <p className={css.mine}>
            <strong>{mine.place}등</strong>
            {fate(mine)}
          </p>
        )}
        <ol className={css.podium} style={{ '--steps': sim.seats } as CSSProperties}>
          {ranking.slice(0, sim.finished.length).map(({ id, place }) => (
            <li key={id} data-place={place}>
              <Portrait look={racers[id]!} />
              <small>{place}등</small>
              <b>{racers[id]!.name}</b>
            </li>
          ))}
        </ol>
        <details className={css.all}>
          <summary>전체 순위 {sim.count}명</summary>
          <ol>
            {ranking.map(({ id, place, out, missed }) => (
              <li key={id} data-mine={id === me}>
                <b>{place}</b>
                <i style={{ background: racers[id]!.paint }} />
                <span>{racers[id]!.name}</span>
                <small>{out ? `${out}번째 종` : missed ? '배를 놓침' : ANIMAL_NAMES[racers[id]!.animal]}</small>
              </li>
            ))}
          </ol>
        </details>
        {!run.plan.phone && (
          <p className={css.seed}>시드 {seed} · 명단과 뽑을 인원이 같으면 이 시드로 같은 경기가 나와요</p>
        )}
        <div className={css.actions}>
          {onRematch ? (
            <>
              <Button ref={main} look="go" onClick={onRematch}>
                한 판 더
              </Button>
              <Button look="calm" onClick={onReplay}>
                이 경기 다시 보기
              </Button>
              <Button look="calm" onClick={onBack}>
                처음으로
              </Button>
            </>
          ) : (
            <Button ref={main} look="go" onClick={onBack}>
              대기 화면으로
            </Button>
          )}
        </div>
      </Floe>
    </div>
  );
}
