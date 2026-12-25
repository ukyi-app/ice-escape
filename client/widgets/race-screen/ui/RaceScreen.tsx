import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { setScene } from '@/features/game-sound';
import { entered, stillness } from '@/shared/lib/entrance';
import { ErrorBoundary } from '@/shared/ui/error-boundary';
import { Poster } from './Poster';
import css from './RaceScreen.module.css';
import type { RaceViewProps } from './RaceView';

// 3D 코드는 따로 받는다. 첫 화면의 글과 단추가 그만큼 빨리 뜬다.
const RaceView = lazy(async () => {
  const [view, { shapeAhead }] = await Promise.all([import('./RaceView'), import('../lib/shape-ahead')]);
  const stop = shapeAhead();
  // 3D 화면을 처음 만드는 동안은 다른 움직임이 끊긴다. 첫 화면이 다 떠오른 뒤에 그린다.
  await entered;
  stop();
  return view;
});

const FAILED = '이 기기에서 3D 화면을 열지 못했어요. 다른 브라우저로 열어 주세요.';

interface Props extends Omit<RaceViewProps, 'covered' | 'ready' | 'onReady' | 'onShown'> {
  onFail: (message: string) => void;
}

// plan 이 null 이면 출발선에서 기다리는 모습을 배경으로 보여 준다.
export function RaceScreen({ onFail, ...view }: Props) {
  const scene = view.plan?.id ?? 'idle';
  const waiting = view.plan === null;
  const poster = useRef<HTMLDivElement>(null);
  const [covered, setCovered] = useState(waiting);
  const [ready, setReady] = useState(false);
  const show = useCallback(() => {
    // 그림이 아직 움직이는데 바꾸면 3D 와 어긋나 보인다.
    if (waiting && poster.current) void stillness(poster.current).then(() => setReady(true));
    else setReady(true);
  }, [waiting]);
  // 경기 음악은 3D 장면이 고르지만, 첫 화면의 음악까지 3D 를 기다리면 늦게 나온다.
  useEffect(() => {
    if (waiting) setScene('calm');
  }, [waiting]);
  useEffect(() => () => setScene(null), []);
  const [failure, setFailure] = useState({ scene: '', count: 0 });
  const fail = () => {
    setFailure({ scene, count: failure.count + 1 });
    onFail(FAILED);
  };
  return (
    <section className={css.race}>
      {covered && <Poster ref={poster} leaving={ready} />}
      {failure.scene !== scene && (
        <ErrorBoundary key={failure.count} onError={fail}>
          <Suspense>
            <RaceView {...view} {...{ covered, ready }} onReady={show} onShown={() => setCovered(false)} />
          </Suspense>
        </ErrorBoundary>
      )}
    </section>
  );
}
