import { randomSeed } from '@core/rng';
import { FEWEST, fitSeats } from '@core/rules';
import type { ReactNode } from 'react';
import { HostSeat, type HostSession, RoomInvite, Roster } from '@/features/host-room';
import { useStore } from '@/shared/lib/store';
import { Button, StartButton } from '@/shared/ui/button';
import { Slot } from '@/shared/ui/ice-screen';
import { Note } from '@/shared/ui/note';
import css from './RoomLobby.module.css';

interface Props {
  session: HostSession;
  seats: number;
  // 뽑을 인원을 고르는 단추들. 지금 모인 사람 수를 넘긴다.
  picker: (count: number) => ReactNode;
}

export function RoomLobby({ session, seats, picker }: Props) {
  const { invite, status, players, note, mine } = useStore(session.state);
  const start = () => {
    if (players.length < FEWEST) session.setNote(`참가자가 ${FEWEST}명 이상 모여야 해요.`);
    else void session.startRace({ seed: randomSeed(), seats: fitSeats(seats, players.length) });
  };
  return (
    <>
      <Slot at="left">
        <Roster
          players={players}
          mine={mine}
          seat={<HostSeat session={session} />}
          onKick={(id) => void session.kick(id)}
        />
      </Slot>
      <Slot at="middle">
        <RoomInvite invite={invite} status={status} />
      </Slot>
      <Slot at="right">
        <Note text={note} />
        {picker(players.length)}
        <StartButton big disabled={!invite} onClick={start}>
          출발!
        </StartButton>
        <Button className={css.leave} onClick={session.leave}>
          방 닫고 나가기
        </Button>
      </Slot>
    </>
  );
}
