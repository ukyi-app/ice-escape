import { cx } from '../../lib/cx';
import css from './Logo.module.css';

const TITLE = '빙하 탈출';

function Penguin() {
  return (
    <g
      transform="translate(282 55) rotate(-10)"
      stroke="#0b3357"
      strokeWidth="4"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d="M-109 30h53m-86 12h105m-41-24h37m-33 35h74" stroke="white" strokeWidth="5" />
      <path d="M-22 2Q-53-11-65-1T-113-9l9 17-15 7q25 14 50 3t45 3" fill="#ff4928" />
      <path d="M-33 6Q-48-5-69 5t-32-3" fill="none" stroke="#ff9852" strokeWidth="5" />
      <path d="M-49 40h101l-6 11h-83z" fill="#579bb6" />
      <path d="M-68 50H52q17 0 21-14 1-5 7-4 7 3 2 12Q75 61 50 61H-62Z" fill="#bdefff" />
      <path d="M-65 32h110q13 0 17-9l10 5q-4 16-26 16H-59Z" fill="#fe781a" />
      <path d="M-54 36h87" stroke="#ffce4d" />
      <path d="M26-6q17 7 28-6 12-12 11 2Q63 12 29 22" fill="#15527a" />
      <path d="M-35-9q-1-40 36-40 36 1 36 36 13 20 0 45l-58 1Q-43 19-35-9Z" fill="#143a60" />
      <path
        d="M-28-19Q-20-45 5-31q23-9 27 16 2 10-5 17 19 14 6 29h-53q-9-14 2-24-15-9-10-26"
        fill="#fff"
        stroke="none"
      />
      <path d="M-24 21q14 9 54 3l2 7h-51z" fill="#d0edff" stroke="none" />
      <path d="M-33 4Q-72 9-61 23q12 9 36-5" fill="#1c5278" />
      <path d="M-32-3Q-6 9 30 1l4 10q-30 8-64-1Z" fill="#ff4823" />
      <path d="M-19 4Q3 10 23 6" stroke="#ff9559" strokeWidth="3" fill="none" />
      <path d="M30 31q-5-16 8-18 11-1 10 13l-2 6zM-2 32q-4-14 5-16 10-3 13 16z" fill="#ffb323" />
      <path d="M-6-18v5m27-5v5" strokeWidth="6" />
      <path d="M1-8q7-10 15-1L9-2Z" fill="#ffb326" strokeWidth="2.4" />
      <path d="M-19-9h5m40-1h2" stroke="#ff947e" strokeWidth="5" />
      <path d="M-24-31q6-10 21-11" stroke="#387198" fill="none" />
    </g>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <h1 className={cx(css.logo, className)} aria-label={TITLE}>
      <svg viewBox="0 0 440 232" aria-hidden="true">
        <defs>
          <linearGradient id="snowLetters" x2="0" y2="1">
            <stop offset="0.48" stopColor="white" />
            <stop offset="0.49" stopColor="#d5f8ff" />
            <stop offset="1" stopColor="#9ceeff" />
          </linearGradient>
          <path id="spark" d="M0-18Q2-2 12 0 2 2 0 18-2 2-12 0-2-2 0-18" />
        </defs>
        <g fill="#fff">
          <use href="#spark" transform="translate(98 95) scale(.85)" />
          <use href="#spark" transform="translate(120 69) scale(.4)" />
          <use href="#spark" transform="translate(365 40) scale(.66)" />
          <use href="#spark" transform="translate(399 95)" />
          <path d="M44 144 15 103l24 4 15 30m-11 22-33-9-4-16zM378 129l47-27-12 34-34 8" />
          <path fill="#65dbfa" d="M49 139 23 109l14 2zM383 140l34-29-9 20zM33 151 12 142l2 6z" />
        </g>
        <Penguin />
        <g transform="rotate(-5 220 146) skewX(-5)" textAnchor="middle" strokeLinejoin="round" paintOrder="stroke">
          {[12, 6, 0].map((dy) => (
            <text
              key={dy}
              x="233"
              y={189 + dy}
              textLength="353"
              lengthAdjust="spacingAndGlyphs"
              fill={dy ? '#0085be' : 'url(#snowLetters)'}
              stroke={dy === 6 ? '#0085be' : '#0b3357'}
              strokeWidth={dy === 12 ? 15 : dy === 6 ? 5 : 10}
            >
              {TITLE}
            </text>
          ))}
        </g>
        <g fill="white">
          <use href="#spark" transform="translate(57 143) scale(.7)" />
          <use href="#spark" transform="translate(383 174) scale(.65)" />
          <use href="#spark" transform="translate(195 180) scale(.4)" />
        </g>
      </svg>
    </h1>
  );
}
