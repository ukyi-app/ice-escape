import { cx } from '../../lib/cx';
import css from './Logo.module.css';
import penguin from './penguin.webp';

const TITLE = '빙하 탈출';
const NAVY = '#12406b';

interface Letter {
  letter: string;
  x: number;
  y: number;
  turn: number;
  wide: number;
  tall: number;
  // 글자 위를 덮은 눈. 아랫변이 물결진다.
  snow: string;
}

const DRIFTS = [
  'M-60-110H60V-52q-8 9-16 1-8-9-17 2-7 13-18 2-6-8-14 1-9 12-19 0-8-8-18 1-9 6-18-3Z',
  'M-60-110H60V-55q-10-6-18 3-9 11-19 1-8-8-17 2-6 12-17 3-9-9-18-1-9 9-17 0-7-6-14-1Z',
] as const;
const LETTERS: readonly Letter[] = [
  { letter: '빙', x: 96, y: 190, turn: -4, wide: 1.06, tall: 1, snow: DRIFTS[0] },
  { letter: '하', x: 185, y: 186, turn: 3, wide: 1.06, tall: 1, snow: DRIFTS[1] },
  { letter: '탈', x: 292, y: 190, turn: -3, wide: 1.1, tall: 1.08, snow: DRIFTS[0] },
  { letter: '출', x: 383, y: 187, turn: 4, wide: 1.1, tall: 1.08, snow: DRIFTS[1] },
];

interface LettersProps {
  // 이만큼 내려 그린다.
  down?: number;
  fill?: string;
  // 같은 색으로 두르는 테두리의 굵기
  outline?: number;
}

function Letters({ down = 0, fill, outline }: LettersProps) {
  return LETTERS.map(({ letter, x, y, turn, wide, tall }) => (
    <text
      key={letter}
      transform={`translate(${x} ${y + down}) rotate(${turn}) scale(${wide} ${tall})`}
      fill={fill}
      stroke={outline ? fill : undefined}
      strokeWidth={outline}
    >
      {letter}
    </text>
  ));
}

export function Logo({ className }: { className?: string }) {
  return (
    <h1 className={cx(css.logo, className)} aria-label={TITLE}>
      <svg viewBox="40 -3 400 228" textAnchor="middle" strokeLinejoin="round" aria-hidden="true">
        <defs>
          <clipPath id="logo-behind">
            <path d="M210-80H440V148L210 170Z" />
          </clipPath>
          <clipPath id="logo-letters">
            <Letters />
          </clipPath>
          {/* 글자에서 조금 올린 글자를 빼고 남는 아랫변. 테두리를 둘러 획 사이 좁은 틈에는 남지 않게 한다. */}
          <mask id="logo-underside" maskUnits="userSpaceOnUse" x="0" y="30" width="490" height="230">
            <Letters fill="#fff" />
            <Letters fill="#000" outline={9} down={-10.5} />
          </mask>
        </defs>
        {/* 게임 속 펭귄을 그린 그림. 글자 뒤에서 고개를 내민다. */}
        <g clipPath="url(#logo-behind)">
          <image href={penguin} x="236" y="0" width="142" height="211" transform="rotate(6 305 80)" />
        </g>
        <g transform="rotate(-4 220 146)">
          <Letters fill={NAVY} outline={14} down={11} />
          <Letters fill={NAVY} outline={14} />
          <Letters fill="#86d6f4" />
          <rect x="0" y="30" width="490" height="230" fill="#3fa9da" mask="url(#logo-underside)" />
          <g clipPath="url(#logo-letters)" fill="#fff">
            {LETTERS.map(({ letter, x, y, turn, tall, snow }) => (
              <path key={letter} d={snow} transform={`translate(${x} ${y}) rotate(${turn}) scale(1 ${tall})`} />
            ))}
          </g>
        </g>
      </svg>
    </h1>
  );
}
