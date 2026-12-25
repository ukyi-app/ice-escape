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
  // 사람이 많아 목록이 스크롤되어도 내 칸은 처음부터 보이게 맨 앞에 둔다.
  const people = [me, ...room.players.filter((p) => p.id !== me.id)];
  return (
    <PhoneScreen>
      <div className={css.mine}>
        <Portrait look={me} />
        <div>
          <b>{me.nick}</b>
          <small>
            {ANIMAL_NAMES[me.animal]} · {SLED_NAMES[me.sled]}
          </small>
        </div>
      </div>
      <section className={css.crowd}>
        <h2>
          지금 <em>{people.length}명</em>이 모였어요
        </h2>
        <ul aria-label="모인 사람">
          {people.map((p) => (
            <li key={p.id} className={css.person} data-me={p === me || undefined} data-away={!p.online || undefined}>
              <i style={{ background: p.paint }} />
              {p.nick}
              {p === me && <small>나</small>}
              {!p.online && <small>끊김</small>}
            </li>
          ))}
        </ul>
      </section>
      <p>{late ? '경기가 진행 중이에요. 다음 경기부터 함께 달려요.' : '진행자가 시작하면 바로 출발해요.'}</p>
      <Note text={note} />
      <Button look="calm" className={css.change} onClick={() => void session.rejoin()}>
        닉네임·모습 바꾸기
      </Button>
    </PhoneScreen>
  );
}
