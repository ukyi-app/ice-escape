import { CHEERS } from '@core/room-protocol';
import { type RefObject, useEffect } from 'react';
import { Button } from '@/shared/ui/button';
import { CHEER_SLOTS } from '../model/cheers';
import type { RaceRun } from '../model/race-run';
import css from './Cheers.module.css';

// 자리만 만들어 둔다. 무엇을 어디에 띄울지는 lib/cheer-placer 가 매 프레임 정한다.
export function Cheers({ run, ref }: { run: RaceRun; ref: RefObject<HTMLDivElement | null> }) {
  useEffect(() => run.cheers.listen(), [run]);
  return (
    <div ref={ref} className={css.layer} aria-hidden="true">
      {Array.from({ length: CHEER_SLOTS }, (_, i) => (
        <span key={i} className={css.cheer} hidden>
          <i />
          <b />
        </span>
      ))}
    </div>
  );
}

// 참가자 폰에서 큰 화면으로 응원을 보낸다.
export function CheerBar({ run }: { run: RaceRun }) {
  return (
    <div className={css.bar} role="group" aria-label="응원 보내기">
      {CHEERS.map(({ face, name }, cheer) => (
        <Button key={name} aria-label={name} onClick={() => run.cheers.send(cheer)}>
          {face}
        </Button>
      ))}
    </div>
  );
}
