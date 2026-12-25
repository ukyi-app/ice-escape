import { MAX_NICK } from '@core/room-protocol';
import type { FormEvent } from 'react';
import { LookPicker } from '@/entities/animal';
import { useStore } from '@/shared/lib/store';
import { StartButton } from '@/shared/ui/button';
import { Note } from '@/shared/ui/note';
import type { PlayerSession } from '../model/player-session';
import css from './JoinForm.module.css';
import { PhoneScreen } from './PhoneScreen';

export function JoinForm({ session }: { session: PlayerSession }) {
  const { entry, busy, note } = useStore(session.state);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void session.join();
  };
  return (
    <PhoneScreen>
      <form className={css.form} onSubmit={submit}>
        <input
          className={css.nick}
          maxLength={MAX_NICK}
          placeholder={`닉네임 (최대 ${MAX_NICK}자)`}
          aria-label="닉네임"
          autoComplete="off"
          enterKeyHint="done"
          value={entry.nick}
          onChange={(e) => session.setEntry({ ...entry, nick: e.target.value })}
        />
        <LookPicker value={entry} onChange={(look) => session.setEntry({ ...entry, ...look })} />
        <Note text={note} />
        <StartButton disabled={busy}>입장하기</StartButton>
      </form>
    </PhoneScreen>
  );
}
