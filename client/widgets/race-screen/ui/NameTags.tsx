import type { RefObject } from 'react';
import { iconHref } from '@/entities/action';
import css from './NameTags.module.css';

const COUNT = { host: 18, phone: 9 };

// 자리만 만들어 둔다. 누구를 어디에 보여 줄지는 lib/tag-placer 가 매 프레임 정한다.
export function NameTags({ phone, ref }: { phone: boolean; ref: RefObject<HTMLDivElement | null> }) {
  return (
    <div ref={ref} className={css.layer} aria-hidden="true">
      {Array.from({ length: phone ? COUNT.phone : COUNT.host }, (_, i) => (
        <span key={i} className={css.tag} hidden>
          <svg>
            <use href={iconHref('whale')} />
          </svg>
          <b />
        </span>
      ))}
    </div>
  );
}
