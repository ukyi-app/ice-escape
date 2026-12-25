import { type Action, ACTION_KINDS } from '@core/rules';
import type { ReactNode } from 'react';
import css from './ActionIcon.module.css';

const SHAPES: Record<Action, ReactNode> = {
  whale: (
    <>
      <path d="M3 13c0 4 3.5 6 8 6 5 0 8-2.500 8.500-7" />
      <path d="M19.500 12c-2.500 0-4-1.500-4-4 2 0 3.200.6 4 2 .8-1.400 1.500-2 2.700-2 0 2.500-.7 4-2.700 4Z" />
      <path d="M3 13c1.500-3 5-4 9.500-2" />
      <path d="M8 5v2.500M6 4.500C6.500 5.500 7 6 8 6s1.500-.5 2-1.500" />
    </>
  ),
  hook: (
    <>
      <path d="M14 3v10a4.500 4.500 0 1 1-9 0v-2l3 2.500" />
      <circle cx="14" cy="3.500" r="1.200" />
      <path d="M18 8l3-3" />
    </>
  ),
  snowball: (
    <>
      <circle cx="14" cy="13" r="7" />
      <path d="M11 10c1-1.200 2.500-1.500 4-1M3 19h4M2 15h3" />
    </>
  ),
  blizzard: (
    <>
      <path d="M3 8h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 18h6" />
    </>
  ),
  wall: (
    <>
      <path d="M3 20V9l3-4 3 4v11M9 20V6l3-3 3 3v14M15 20v-9l3-4 3 4v9M2 20h20" />
    </>
  ),
  ring: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4" />
      <path d="M6 6l3 3M18 6l-3 3M6 18l3-3M18 18l-3-3" />
    </>
  ),
};

export const iconHref = (action: Action) => '#action-' + action;

// 아이콘 그림의 원본. 화면에 한 번만 놓아두면 ActionIcon 과 iconHref 가 이것을 가져다 쓴다.
export function ActionSprite() {
  return (
    <svg className={css.sprite} aria-hidden="true">
      {ACTION_KINDS.map((action) => (
        <symbol key={action} id={'action-' + action} viewBox="0 0 24 24">
          {SHAPES[action]}
        </symbol>
      ))}
    </svg>
  );
}

export function ActionIcon({ action }: { action: Action }) {
  return (
    <svg className={css.icon} aria-hidden="true">
      <use href={iconHref(action)} />
    </svg>
  );
}
