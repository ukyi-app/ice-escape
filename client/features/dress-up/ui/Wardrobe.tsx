import { ANIMAL_NAMES, type Look, randomLook, SLED_NAMES } from '@core/animals';
import { useState } from 'react';
import { LookPicker } from '@/entities/animal';
import type { Looks } from '@/entities/race';
import { Button } from '@/shared/ui/button';
import { Sheet } from '@/shared/ui/sheet';
import css from './Wardrobe.module.css';

interface Props {
  names: readonly string[];
  looks: Looks;
  onDress: (name: string, look: Look | null) => void;
}

const lookOf = (looks: Looks, name: string) => (Object.hasOwn(looks, name) ? looks[name] : undefined);

// 명단의 이름마다 동물과 썰매를 정해 준다.
export function Wardrobe({ names, looks, onDress }: Props) {
  const [chosen, setChosen] = useState('');
  const [sample] = useState(() => randomLook((list) => list[Math.floor(Math.random() * list.length)]!));
  const name = names.includes(chosen) ? chosen : names[0];
  const look = name === undefined ? undefined : lookOf(looks, name);
  return (
    <Sheet icon="look" title="동물·썰매 고르기" look="calm">
      {name === undefined ? (
        <p className={css.none}>명단에 이름을 먼저 적어 주세요.</p>
      ) : (
        <div className={css.wardrobe}>
          <ul className={css.names}>
            {names.map((n) => {
              const worn = lookOf(looks, n);
              return (
                <li key={n}>
                  <Button look="chip" aria-pressed={n === name} onClick={() => setChosen(n)}>
                    <i style={{ background: worn?.paint }} />
                    <span>{n}</span>
                    <small>{worn ? `${ANIMAL_NAMES[worn.animal]} · ${SLED_NAMES[worn.sled]}` : '무작위'}</small>
                  </Button>
                </li>
              );
            })}
          </ul>
          <div className={css.pick}>
            <LookPicker value={look ?? sample} onChange={(next) => onDress(name, next)} />
            <Button look="calm" disabled={!look} onClick={() => onDress(name, null)}>
              {look ? '무작위로 되돌리기' : '고르지 않으면 무작위로 정해져요'}
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
