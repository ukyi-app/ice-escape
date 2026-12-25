import { FEWEST, fitSeats, MAX_SEATS } from '@core/rules';
import { useId } from 'react';
import { Button } from '@/shared/ui/button';
import css from './SeatPicker.module.css';

const CHOICES = Array.from({ length: MAX_SEATS }, (_, i) => i + 1);

interface Props {
  seats: number;
  // 지금 모인 사람
  count: number;
  onPick: (seats: number) => void;
}

export function SeatPicker({ seats, count, onPick }: Props) {
  const label = useId();
  const fit = fitSeats(seats, count);
  return (
    <div className={css.picker} role="group" aria-labelledby={label}>
      <b id={label}>뽑을 인원</b>
      {CHOICES.map((n) => (
        <Button key={n} look="chip" aria-pressed={n === seats} aria-label={`${n}명`} onClick={() => onPick(n)}>
          {n}
        </Button>
      ))}
      {count >= FEWEST && fit < seats && (
        <small className={css.fit}>
          지금은 {count}명이라 {fit}명만 뽑아요.
        </small>
      )}
    </div>
  );
}
