import { randomSeed } from '@core/rng';
import { fitSeats } from '@core/rules';
import { useEffect, useState } from 'react';
import { localPlan, type Looks, type RacePlan, replayOf } from '@/entities/race';
import { createHostSession } from '@/features/host-room';
import { SeatPicker, useSeats } from '@/features/pick-seats';
import { useStore } from '@/shared/lib/store';
import { IceScreen } from '@/shared/ui/ice-screen';
import { RaceScreen } from '@/widgets/race-screen';
import { RoomLobby } from '@/widgets/room-lobby';
import { type Mode, ModeTabs } from './ModeTabs';
import { NamesSetup } from './NamesSetup';
import { RoomSetup } from './RoomSetup';
import { SetupTools } from './SetupTools';

const LEADS: Record<Mode, string> = {
  single: '종이 울릴 때마다 뒤처진 무리가 바다에 빠져요.\n구조선에 먼저 닿은 사람만 살아남아요.',
  multi: '친구들과 한 방에 모여 달려요.\n방을 만들거나 방 코드로 들어가요.',
};
const ROOM_LEAD = 'QR 코드나 방 코드로 들어오세요.\n각자 화면에서 내 동물을 따라가요.';

export function HostPage() {
  const [session] = useState(createHostSession);
  const room = useStore(session.state);
  useEffect(() => {
    void session.resume();
    return session.detach;
  }, [session]);

  const [local, setLocal] = useState<{ plan: RacePlan; names: string[]; looks: Looks } | null>(null);
  // 다시 보기는 보던 경기(of) 위에 덮인다. 새 경기가 시작되면 저절로 걷힌다.
  const [replay, setReplay] = useState<{ of: string; plan: RacePlan } | null>(null);
  const [problem, setProblem] = useState('');
  // 방에서 나오면 방을 만들던 멀티플레이로 돌아간다.
  const [mode, setMode] = useState<Mode>(room.open ? 'multi' : 'single');
  const { seats, pick } = useSeats();
  const picker = (count: number) => <SeatPicker seats={seats} count={count} onPick={pick} />;

  const pickMode = (next: Mode) => {
    setProblem('');
    setMode(next);
  };
  const tabs = (at: 'side' | 'top') => <ModeTabs mode={mode} onPick={pickMode} at={at} />;

  const race = room.plan ?? local?.plan ?? null;
  const plan = replay && replay.of === race?.id ? replay.plan : race;
  const start = (names: string[], looks: Looks, seed: number) =>
    setLocal({ plan: localPlan(names, fitSeats(seats, names.length), seed, looks), names, looks });
  const toStart = () => (room.plan ? void session.endRace() : setLocal(null));
  const fail = (message: string) => {
    if (room.open) return session.dropRace(message);
    setLocal(null);
    setProblem(message);
  };
  const rematch = () => {
    if (room.plan) void session.startRace({ seed: randomSeed(), seats: fitSeats(seats, room.players.length) });
    else if (local) start(local.names, local.looks, randomSeed());
  };
  const watchAgain = () => race && setReplay({ of: race.id, plan: replayOf(race) });

  return (
    <>
      <RaceScreen
        plan={plan}
        onQuit={toStart}
        onBack={toStart}
        onFail={fail}
        onRematch={rematch}
        onReplay={watchAgain}
      />
      {!plan && (
        <IceScreen lead={room.open ? ROOM_LEAD : LEADS[mode]} under={!room.open && tabs('top')} tools={<SetupTools />}>
          {room.open ? (
            <RoomLobby session={session} seats={seats} picker={picker} />
          ) : mode === 'single' ? (
            <NamesSetup note={problem} tabs={tabs('side')} picker={picker} onNote={setProblem} onStart={start} />
          ) : (
            <RoomSetup note={problem} tabs={tabs('side')} onCreate={() => void session.open()} />
          )}
        </IceScreen>
      )}
    </>
  );
}
