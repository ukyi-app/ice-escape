import { randomSeed } from '@core/rng';
import { minPlayers } from '@core/rules';
import type { ReactNode } from 'react';
import { type HostSession, RoomInvite, Roster } from '@/features/host-room';
import { useStore } from '@/shared/lib/store';
import { Button, StartButton } from '@/shared/ui/button';
import { Slot } from '@/shared/ui/ice-screen';
import { Note } from '@/shared/ui/note';
import css from './RoomLobby.module.css';

interface Props {
  session: HostSession;
  seats: number;
  // 뽑을 인원을 고르는 단추들
  picker: ReactNode;
}

export function RoomLobby({ session, seats, picker }: Props) {
  const { invite, status, players, note } = useStore(session.state);
  const start = () => {
    if (players.length < minPlayers(seats))
      session.setNote(`${seats}명을 뽑으려면 참가자가 ${minPlayers(seats)}명 이상 모여야 해요.`);
    else void session.startRace({ seed: randomSeed(), seats });
  };
  return (
    <>
      <Slot at="left">
        <Roster players={players} onKick={(id) => void session.kick(id)} />
      </Slot>
      <Slot at="middle">
        <RoomInvite invite={invite} status={status} />
      </Slot>
      <Slot at="right">
        <Note text={note} />
        {picker}
        <StartButton big disabled={!invite} onClick={start}>
          출발!
        </StartButton>
        <Button className={css.leave} onClick={session.leave}>
          방 닫고 명단으로
        </Button>
      </Slot>
    </>
  );
}
