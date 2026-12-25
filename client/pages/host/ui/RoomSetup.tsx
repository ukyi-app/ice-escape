import type { ReactNode } from 'react';
import { ActionGuide } from '@/entities/action';
import { CodeForm } from '@/features/join-room';
import { StartButton } from '@/shared/ui/button';
import { Slot } from '@/shared/ui/ice-screen';
import { Note } from '@/shared/ui/note';
import css from './RoomSetup.module.css';

const STEPS = [
  '방을 만들면 QR 코드와 방 코드가 나와요',
  '각자 기기로 들어와 동물을 골라요',
  '다 모이면 방장이 출발시켜요',
];

interface Props {
  note: string;
  // 싱글플레이와 오가는 단추
  tabs: ReactNode;
  onCreate: () => void;
}

// 멀티플레이. 방을 만들어 참가자를 받거나, 남이 만든 방에 들어간다.
export function RoomSetup({ note, tabs, onCreate }: Props) {
  return (
    <>
      <Slot at="left" optional>
        <h2 className={css.title}>이렇게 모여요</h2>
        <ol className={css.steps}>
          {STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </Slot>
      <Slot at="middle" optional>
        <h2 className={css.title}>얼음 수정에서 나오는 액션</h2>
        <ActionGuide wide />
      </Slot>
      <Slot at="right">
        <Note text={note} />
        {tabs}
        <StartButton big onClick={onCreate}>
          방 만들기
        </StartButton>
        <CodeForm className={css.code} />
      </Slot>
    </>
  );
}
