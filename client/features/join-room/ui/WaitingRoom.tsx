import { ANIMAL_NAMES, SLED_NAMES } from '@core/animals';
import { Portrait } from '@/entities/animal';
import { useStore } from '@/shared/lib/store';
import { Button } from '@/shared/ui/button';
import { Note } from '@/shared/ui/note';
import type { PlayerSession } from '../model/player-session';
import { PhoneScreen } from './PhoneScreen';
import css from './WaitingRoom.module.css';

export function WaitingRoom({ session }: { session: PlayerSession }) {
  const { room, me, note } = useStore(session.state);
  if (!room || !me)
    return (
      <PhoneScreen>
        <p>방에 연결하는 중…</p>
        <Note text={note} />
      </PhoneScreen>
    );
  const late = room.race && !room.race.roster.some((p) => p.id === me.id);
  return (
    <PhoneScreen>
      <div className={css.mine}>
        <Portrait look={me} />
        <b>{me.nick}</b>
        <small>
          {ANIMAL_NAMES[me.animal]} · {SLED_NAMES[me.sled]}
        </small>
      </div>
      <p>
        {late
          ? '경기가 진행 중이에요. 다음 경기부터 함께 달려요.'
          : `지금 ${room.players.length}명이 모였어요. 진행자가 시작하면 바로 출발해요.`}
      </p>
      <Note text={note} />
      <Button look="calm" className={css.change} onClick={() => void session.rejoin()}>
        닉네임·모습 바꾸기
      </Button>
    </PhoneScreen>
  );
}
