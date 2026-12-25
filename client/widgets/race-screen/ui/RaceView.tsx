import { SEATS } from '@core/rules';
import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { NeutralToneMapping } from 'three';
import { localPlan, type RacePlan } from '@/entities/race';
import { SoundButton } from '@/features/game-sound';
import { cx } from '@/shared/lib/cx';
import { FULL, judge, ratioAt } from '../lib/sharpness';
import { createRaceRun } from '../model/race-run';
import { RaceScene, SharedShapes } from '../scene/RaceScene';
import { SceneCanvas } from '../scene/SceneCanvas';
import { Board } from './Board';
import { CheerBar, Cheers } from './Cheers';
import { Clock } from './Clock';
import { ControlBar } from './ControlBar';
import { MiniMap } from './MiniMap';
import { MyStatus } from './MyStatus';
import { NameTags } from './NameTags';
import { NewsFeed } from './NewsFeed';
import css from './RaceScreen.module.css';
import { Result } from './Result';
import { SeekBar } from './SeekBar';
import { Shouts } from './Shouts';
import { ViewButton } from './ViewButton';
import { Vignette } from './Vignette';

const RATIO = { host: 2, phone: 1.75 };
// 큰 화면을 레티나 그대로 그리면 프레임이 밀린다. 도중에 해상도를 낮추면 그 순간 멈칫하므로 처음부터 이만큼만 그린다(px).
const MOST_PIXELS = 5e6;
const CAMERA = { fov: 48, near: 0.3, far: 1200 };
const RENDERER = {
  antialias: true,
  powerPreference: 'high-performance',
  toneMapping: NeutralToneMapping,
  toneMappingExposure: 0.93,
} as const;
const WAITING = localPlan(
  Array.from({ length: 24 }, () => ''),
  SEATS,
  6,
);

const onResize = (changed: () => void) => {
  addEventListener('resize', changed);
  return () => removeEventListener('resize', changed);
};

export interface RaceViewProps {
  plan: RacePlan | null;
  // 표지 그림이 아직 보이는가
  covered: boolean;
  // 3D 를 드러내도 되는가
  ready: boolean;
  // 드러낼 준비가 됐다.
  onReady: () => void;
  // 3D 가 다 드러났다.
  onShown: () => void;
  // 경기를 그만둔다. 참가자 폰에는 이 단추가 없다.
  onQuit?: () => void;
  // 결과 창에서 나간다.
  onBack: () => void;
  // 같은 명단으로 새 경기를 연다. 참가자 폰에는 이것과 onReplay 가 없다.
  onRematch?: () => void;
  onReplay?: () => void;
}

export default function RaceView({
  plan,
  covered,
  ready,
  onReady,
  onShown,
  onQuit,
  onBack,
  onRematch,
  onReplay,
}: RaceViewProps) {
  const run = useMemo(() => createRaceRun(plan ?? WAITING, plan === null), [plan]);
  const tags = useRef<HTMLDivElement>(null);
  const cheers = useRef<HTMLDivElement>(null);
  // hud 전체를 구독하면 0.1초마다 3D 장면까지 다시 그린다.
  const finished = useSyncExternalStore(run.hud.subscribe, () => run.hud.get().finished);
  const { phone, me, live } = run.plan;
  const racing = me >= 0;
  const area = useSyncExternalStore(onResize, () => innerWidth * innerHeight);
  const full = Math.min(devicePixelRatio, phone ? RATIO.phone : RATIO.host, Math.sqrt(MOST_PIXELS / area));
  const sharpness = useRef(FULL);
  const [level, setLevel] = useState(FULL.level);
  const tune = useCallback((time: number) => {
    sharpness.current = judge(sharpness.current, time);
    setLevel(sharpness.current.level);
    return sharpness.current.from !== null;
  }, []);
  return (
    <>
      <div className={cx(css.stage, ready && css.shown)} onTransitionEnd={onShown}>
        <SceneCanvas shadows="percentage" dpr={ratioAt(level, full)} camera={CAMERA} gl={RENDERER}>
          <SharedShapes />
          <RaceScene key={run.plan.id} {...{ run, tags, cheers, covered }} onTimed={tune} onReady={onReady} />
        </SceneCanvas>
      </div>
      {plan && (
        <div key={plan.id} className={cx(css.hud, run.reel && css.replay)} data-surface="ice">
          <Vignette run={run} />
          <NameTags phone={phone} ref={tags} />
          {!finished && (
            <>
              <Clock run={run} />
              {!phone && <Board run={run} raised={run.reel !== null} />}
              {racing && <MyStatus run={run} raised={run.reel !== null} />}
              <NewsFeed run={run} />
              <MiniMap run={run} raised={run.reel !== null} />
              {onQuit ? (
                <>
                  <ControlBar run={run} onQuit={onQuit} />
                  {racing && live && (
                    <div className={css.cheering}>
                      <CheerBar run={run} />
                    </div>
                  )}
                </>
              ) : (
                <div className={css.pad}>
                  <CheerBar run={run} />
                  <div className={css.tools}>
                    <ViewButton run={run} />
                    <SoundButton />
                  </div>
                </div>
              )}
            </>
          )}
          {run.plan.live && <Cheers run={run} ref={cheers} />}
          <Shouts run={run} />
          {finished && <Result run={run} onBack={onBack} onRematch={onRematch} onReplay={onReplay} />}
          {run.reel && <SeekBar run={run} reel={run.reel} />}
        </div>
      )}
    </>
  );
}
