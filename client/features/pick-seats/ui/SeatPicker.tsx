import { MAX_SEATS } from '@core/rules';
import { useId } from 'react';
import { Button } from '@/shared/ui/button';
import css from './SeatPicker.module.css';

const CHOICES = Array.from({ length: MAX_SEATS }, (_, i) => i + 1);

export function SeatPicker({ seats, onPick }: { seats: number; onPick: (seats: number) => void }) {
  const label = useId();
  return (
    <div className={css.picker} role="group" aria-labelledby={label}>
      <b id={label}>뽑을 인원</b>
      {CHOICES.map((n) => (
        <Button key={n} look="chip" aria-pressed={n === seats} aria-label={`${n}명`} onClick={() => onPick(n)}>
          {n}
        </Button>
      ))}
    </div>
  );
}
