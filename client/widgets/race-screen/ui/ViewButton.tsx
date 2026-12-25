import { useCallback, useSyncExternalStore } from 'react';
import { Button } from '@/shared/ui/button';
import { type RaceRun, VIEWS } from '../model/race-run';

// 지금 시점의 이름을 보여 주고, 누르면 다음 시점으로 넘긴다.
export function ViewButton({ run }: { run: RaceRun }) {
  const label = () => {
    const view = run.view();
    if (typeof view === 'string') return VIEWS[view];
    return view.follow === run.plan.me ? '내 시점' : run.plan.racers[view.follow]!.name + ' 시점';
  };
  // 내가 빠지면 누르지 않아도 시점이 바뀌므로, 경기 상황이 바뀔 때도 다시 읽는다.
  const subscribe = useCallback(
    (listener: () => void) => {
      const stops = [run.controls.subscribe(listener), run.hud.subscribe(listener)];
      return () => stops.forEach((stop) => stop());
    },
    [run],
  );
  return <Button onClick={run.turnView}>{useSyncExternalStore(subscribe, label)}</Button>;
}
