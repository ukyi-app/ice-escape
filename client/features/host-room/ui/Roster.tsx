import { ANIMAL_NAMES } from '@core/animals';
import type { RoomPlayer } from '@core/room-protocol';
import { cx } from '@/shared/lib/cx';
import { Button } from '@/shared/ui/button';
import css from './Roster.module.css';

export function Roster({ players, onKick }: { players: RoomPlayer[]; onKick: (id: number) => void }) {
  return (
    <div>
      <div className={css.cap}>
        <b>
          참가자 <em>{players.length}</em>명
        </b>
        <small>누르면 내보내요</small>
      </div>
      <ul className={css.list}>
        {players.map(({ id, nick, animal, paint, online }) => (
          <li key={id}>
            <Button look="chip" className={cx(!online && css.off)} title="내보내기" onClick={() => onKick(id)}>
              <i style={{ background: paint }} />
              <span>{nick}</span>
              <small>{online ? ANIMAL_NAMES[animal] : '연결 끊김'}</small>
            </Button>
          </li>
        ))}
        {players.length === 0 && <li className={css.none}>QR 코드를 찍으면 여기에 나타나요.</li>}
      </ul>
    </div>
  );
}
