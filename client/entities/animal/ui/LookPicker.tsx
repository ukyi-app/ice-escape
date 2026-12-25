import { ANIMAL_NAMES, type Look, PAINTS, SLED_NAMES } from '@core/animals';
import { type PointerEvent, useRef } from 'react';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';
import css from './LookPicker.module.css';
import { Portrait } from './Portrait';

const SWIPE = 30; // 넘긴 것으로 보는 손가락 이동 거리(px)

// 동물은 넘겨서, 썰매와 색은 눌러서 고른다.
export function LookPicker({ value, onChange }: { value: Look; onChange: (look: Look) => void }) {
  const from = useRef<number | null>(null);
  const turn = (by: number) =>
    onChange({ ...value, animal: (value.animal + by + ANIMAL_NAMES.length) % ANIMAL_NAMES.length });
  const down = (event: PointerEvent<HTMLDivElement>) => {
    from.current = event.clientX;
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    const dx = from.current === null ? 0 : event.clientX - from.current;
    from.current = null;
    if (Math.abs(dx) > SWIPE) turn(dx < 0 ? 1 : -1);
  };
  return (
    <div className={css.pick}>
      <Button className={css.arrow} aria-label="이전 동물" onClick={() => turn(-1)}>
        <Icon kind="back" />
      </Button>
      <div className={css.animal} onPointerDown={down} onPointerUp={up}>
        <Portrait look={value} />
        <b>{ANIMAL_NAMES[value.animal]}</b>
      </div>
      <Button className={css.arrow} aria-label="다음 동물" onClick={() => turn(1)}>
        <Icon kind="next" />
      </Button>
      <div className={css.sleds} role="group" aria-label="썰매">
        {SLED_NAMES.map((name, sled) => (
          <Button
            key={name}
            look="chip"
            aria-pressed={sled === value.sled}
            onClick={() => onChange({ ...value, sled })}
          >
            {name}
          </Button>
        ))}
      </div>
      <div className={css.paints} role="group" aria-label="색">
        {PAINTS.map((paint, i) => (
          <button
            key={paint}
            type="button"
            aria-label={`${i + 1}번 색`}
            aria-pressed={paint === value.paint}
            style={{ background: paint }}
            onClick={() => onChange({ ...value, paint })}
          />
        ))}
      </div>
    </div>
  );
}
