import { randomLook } from '@core/animals';
import { MAX_NICK } from '@core/room-protocol';
import { type FormEvent, useState } from 'react';
import { LookPicker } from '@/entities/animal';
import { useStore } from '@/shared/lib/store';
import { Button, StartButton } from '@/shared/ui/button';
import { Note } from '@/shared/ui/note';
import { Sheet } from '@/shared/ui/sheet';
import type { HostSession, JoinEntry } from '../model/host-session';
import css from './HostSeat.module.css';

// 참가자 명단에서 진행자의 자리. 비어 있으면 참가하는 단추, 앉으면 이름이 적힌 빠지는 단추가 된다.
export function HostSeat({ session }: { session: HostSession }) {
  const { invite, mine, players, seating, seatNote } = useStore(session.state);
  const [entry, setEntry] = useState<JoinEntry>(() => ({
    nick: '',
    ...randomLook((list) => list[Math.floor(Math.random() * list.length)]!),
  }));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void session.join(entry);
  };
  const me = players.find(({ id }) => id === mine);
  if (me)
    return (
      <Button look="chip" className={css.mine} disabled={seating} onClick={() => void session.quit()}>
        <i style={{ background: me.paint }} />
        <span>{me.nick}</span>
        <small>참가 취소</small>
      </Button>
    );
  return (
    <Sheet icon="plus" title="나도 참가하기" look="calm" className={css.empty}>
      <form className={css.form} onSubmit={submit}>
        <input
          className={css.nick}
          maxLength={MAX_NICK}
          placeholder={`닉네임 (최대 ${MAX_NICK}자)`}
          aria-label="닉네임"
          autoComplete="off"
          enterKeyHint="done"
          value={entry.nick}
          onChange={(e) => setEntry({ ...entry, nick: e.target.value })}
        />
        <LookPicker value={entry} onChange={(look) => setEntry({ ...entry, ...look })} />
        <Note text={seatNote} />
        <StartButton disabled={!invite || seating}>참가하기</StartButton>
      </form>
    </Sheet>
  );
}
