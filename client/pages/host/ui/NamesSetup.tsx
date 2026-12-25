import { randomSeed, seedFrom } from '@core/rng';
import { minPlayers } from '@core/rules';
import { type ReactNode, useState } from 'react';
import { ActionGuide } from '@/entities/action';
import type { Looks } from '@/entities/race';
import { useLooks, Wardrobe } from '@/features/dress-up';
import { NamesEditor, useNames } from '@/features/edit-names';
import { Button, StartButton } from '@/shared/ui/button';
import { IceForm, Slot } from '@/shared/ui/ice-screen';
import { Icon } from '@/shared/ui/icon';
import { Note } from '@/shared/ui/note';
import css from './NamesSetup.module.css';

interface Props {
  note: string;
  seats: number;
  // 뽑을 인원을 고르는 단추들
  picker: ReactNode;
  onNote: (note: string) => void;
  onStart: (names: string[], looks: Looks, seed: number) => void;
  // 명단 대신 폰으로 참가자를 받는다.
  onRoom: () => void;
}

export function NamesSetup({ note, seats, picker, onNote, onStart, onRoom }: Props) {
  const { text, change, names } = useNames();
  const { looks, dress } = useLooks();
  const [seed, setSeed] = useState('');
  const start = () => {
    if (names.length < minPlayers(seats))
      return onNote(`${seats}명을 뽑으려면 참가자를 ${minPlayers(seats)}명 이상 적어 주세요.`);
    onNote('');
    onStart(names, looks, seed.trim() ? seedFrom(seed) : randomSeed());
  };
  return (
    <IceForm onSubmit={start}>
      <Slot at="left">
        <NamesEditor text={text} count={names.length} onChange={change} onNote={onNote} />
        <Wardrobe names={names} looks={looks} onDress={dress} />
      </Slot>
      <Slot at="middle" optional>
        <h2 className={css.title}>얼음 수정에서 나오는 액션</h2>
        <ActionGuide wide />
      </Slot>
      <Slot at="right">
        <Note text={note} />
        {picker}
        <StartButton big>출발!</StartButton>
        <Button className={css.phones} onClick={onRoom}>
          <span className={css.qr}>
            <Icon kind="qr" />
          </span>
          <b>폰으로 참가자 받기</b>
          <small>QR 코드를 찍으면 바로 들어와요</small>
          <Icon kind="next" />
        </Button>
        <label className={css.seed}>
          <Icon kind="dice" />
          시드
          <input value={seed} placeholder="비워 두면 무작위" onChange={(e) => setSeed(e.target.value)} />
        </label>
      </Slot>
    </IceForm>
  );
}
