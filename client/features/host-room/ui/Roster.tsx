import { ANIMAL_NAMES } from '@core/animals';
import type { RoomPlayer } from '@core/room-protocol';
import type { ReactNode } from 'react';
import { cx } from '@/shared/lib/cx';
import { Button } from '@/shared/ui/button';
import css from './Roster.module.css';

interface Props {
  players: RoomPlayer[];
  // 진행자 자신의 자리 번호. 참가하지 않았으면 null
  mine: number | null;
  // 맨 윗줄에 놓을 진행자의 자리
  seat: ReactNode;
  onKick: (id: number) => void;
}

export function Roster({ players, mine, seat, onKick }: Props) {
  const guests = players.filter(({ id }) => id !== mine);
  return (
    <div>
      <div className={css.cap}>
        <b>
          참가자 <em>{players.length}</em>명
        </b>
        {guests.length > 0 && <small>누르면 내보내요</small>}
      </div>
      <ul className={css.list}>
        <li className={css.whole}>{seat}</li>
        {guests.map(({ id, nick, animal, paint, online }) => (
          <li key={id}>
            <Button
              look="chip"
              className={cx(css.guest, !online && css.off)}
              title="내보내기"
              onClick={() => onKick(id)}
            >
              <i style={{ background: paint }} />
              <span>{nick}</span>
              <small>{online ? ANIMAL_NAMES[animal] : '연결 끊김'}</small>
            </Button>
          </li>
        ))}
        {guests.length === 0 && <li className={cx(css.whole, css.none)}>QR 코드를 찍으면 여기에 나타나요.</li>}
      </ul>
    </div>
  );
}
