import { randomSeed, seedFrom } from '@core/rng';
import { FEWEST } from '@core/rules';
import { type ReactNode, useState } from 'react';
import { ActionGuide } from '@/entities/action';
import type { Looks } from '@/entities/race';
import { useLooks, Wardrobe } from '@/features/dress-up';
import { NamesEditor, useNames } from '@/features/edit-names';
import { StartButton } from '@/shared/ui/button';
import { Slot } from '@/shared/ui/ice-screen';
import { Icon } from '@/shared/ui/icon';
import { Note } from '@/shared/ui/note';
import css from './NamesSetup.module.css';

interface Props {
  note: string;
  // 멀티플레이와 오가는 단추
  tabs: ReactNode;
  // 뽑을 인원을 고르는 단추들. 지금 모인 사람 수를 넘긴다.
  picker: (count: number) => ReactNode;
  onNote: (note: string) => void;
  onStart: (names: string[], looks: Looks, seed: number) => void;
}

// 싱글플레이. 명단을 적어 이 화면에서 바로 달린다.
export function NamesSetup({ note, tabs, picker, onNote, onStart }: Props) {
  const { text, change, names } = useNames();
  const { looks, dress } = useLooks();
  const [seed, setSeed] = useState('');
  const start = () => {
    if (names.length < FEWEST) return onNote(`참가자를 ${FEWEST}명 이상 적어 주세요.`);
    onNote('');
    onStart(names, looks, seed.trim() ? seedFrom(seed) : randomSeed());
  };
  return (
    <>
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
        {tabs}
        {picker(names.length)}
        <StartButton big onClick={start}>
          출발!
        </StartButton>
        {/* 시드를 적고 Enter 를 눌러도 출발한다. */}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            start();
          }}
        >
          <label className={css.seed}>
            <Icon kind="dice" />
            시드
            <input value={seed} placeholder="비워 두면 무작위" onChange={(e) => setSeed(e.target.value)} />
          </label>
        </form>
      </Slot>
    </>
  );
}
