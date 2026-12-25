import { randomSeed } from '@core/rng';
import { useEffect, useState } from 'react';
import { localPlan, type Looks, type RacePlan, replayOf } from '@/entities/race';
import { createHostSession } from '@/features/host-room';
import { SeatPicker, useSeats } from '@/features/pick-seats';
import { useStore } from '@/shared/lib/store';
import { IceScreen } from '@/shared/ui/ice-screen';
import { RaceScreen } from '@/widgets/race-screen';
import { RoomLobby } from '@/widgets/room-lobby';
import { NamesSetup } from './NamesSetup';
import { SetupTools } from './SetupTools';

const namesLead = (seats: number) =>
  `종이 울릴 때마다 뒤처진 무리가 바다에 빠져요.\n구조선의 자리는 ${seats}개뿐이에요.`;
const ROOM_LEAD = '폰으로 QR 코드를 찍으세요.\n각자 폰에서 내 동물을 따라가요.';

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
  const { seats, pick } = useSeats();
  const picker = <SeatPicker seats={seats} onPick={pick} />;

  const race = room.plan ?? local?.plan ?? null;
  const plan = replay && replay.of === race?.id ? replay.plan : race;
  const start = (names: string[], looks: Looks, seed: number) =>
    setLocal({ plan: localPlan(names, seats, seed, looks), names, looks });
  const toStart = () => (room.plan ? void session.endRace() : setLocal(null));
  const fail = (message: string) => {
    if (room.open) return session.dropRace(message);
    setLocal(null);
    setProblem(message);
  };
  const rematch = () => {
    if (room.plan) void session.startRace({ seed: randomSeed(), seats });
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
        <IceScreen lead={room.open ? ROOM_LEAD : namesLead(seats)} tools={<SetupTools />}>
          {room.open ? (
            <RoomLobby session={session} seats={seats} picker={picker} />
          ) : (
            <NamesSetup
              note={problem}
              seats={seats}
              picker={picker}
              onNote={setProblem}
              onStart={start}
              onRoom={() => void session.open()}
            />
          )}
        </IceScreen>
      )}
    </>
  );
}
