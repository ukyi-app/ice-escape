import { CODE_LENGTH } from '@core/room-protocol';
import { type FormEvent, useId, useState } from 'react';
import { cx } from '@/shared/lib/cx';
import { Button } from '@/shared/ui/button';
import { Note } from '@/shared/ui/note';
import { goToRoom, roomCodeFrom } from '../model/room-code';
import css from './CodeForm.module.css';

interface Props {
  // 처음부터 적혀 있을 코드
  code?: string;
  // 화면에서 가장 중요한 단추면 go
  look?: 'calm' | 'go';
  className?: string;
}

// 방 코드를 적어 그 방의 입장 화면으로 간다.
export function CodeForm({ code = '', look = 'calm', className }: Props) {
  const [text, setText] = useState(code);
  const [note, setNote] = useState('');
  const id = useId();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const room = roomCodeFrom(text);
    if (room) goToRoom(room);
    else setNote(`방 코드는 영문 ${CODE_LENGTH}글자예요.`);
  };
  return (
    <form className={cx(css.form, className)} onSubmit={submit}>
      <label htmlFor={id}>방 코드로 들어가기</label>
      <input
        id={id}
        placeholder="예: ABCD"
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="go"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setNote('');
        }}
      />
      <Button look={look} onClick={(e) => e.currentTarget.form?.requestSubmit()}>
        입장
      </Button>
      <Note className={css.note} text={note} />
    </form>
  );
}
