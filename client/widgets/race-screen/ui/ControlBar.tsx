import { SoundButton } from '@/features/game-sound';
import { FullscreenButton } from '@/features/toggle-fullscreen';
import { useStore } from '@/shared/lib/store';
import { Button } from '@/shared/ui/button';
import type { RaceRun } from '../model/race-run';
import css from './RaceScreen.module.css';
import { ViewButton } from './ViewButton';

export function ControlBar({ run, onQuit }: { run: RaceRun; onQuit: () => void }) {
  const { speed } = useStore(run.controls);
  return (
    <div className={css.bar}>
      <ViewButton run={run} />
      {/* 참가자 모드에서는 모든 폰이 같은 시각을 보므로 빠르기를 바꿀 수 없다. */}
      {!run.plan.live && (
        <Button onClick={() => run.controls.patch({ speed: speed === 1 ? 2 : 1 })}>{speed}배속</Button>
      )}
      <SoundButton />
      <FullscreenButton />
      {/* 참가자 모드에서 누르면 모든 폰의 경기가 함께 끝난다. */}
      <Button onClick={onQuit}>{run.plan.live ? '경기 끝내기' : '나가기'}</Button>
    </div>
  );
}
