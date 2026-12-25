import css from './Icon.module.css';

const SHAPES = {
  sound: 'M11 4 5 9H2v6h3l6 5z M15 8q4 4 0 8 M18.5 4.5q7 7.5 0 15',
  soundLow: 'M11 4 5 9H2v6h3l6 5z M16 9q3 3 0 6',
  soundOff: 'M11 4 5 9H2v6h3l6 5z M16 10l5 5m0-5-5 5',
  expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  shrink: 'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5',
  guide: 'M12 6C9 4 6 4 2 5v14q6-2 10 1 4-3 10-1V5c-4-1-7-1-10 1v14',
  plus: 'M12 5v14M5 12h14',
  close: 'M5 5l14 14M19 5 5 19',
  upload: 'M12 15V3m-5 5 5-5 5 5M4 14v6h16v-6',
  clear: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  qr: 'M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h2v2h-2zM21 14v3m-7 4h2m4 0h1',
  next: 'm9 5 7 7-7 7',
  play: 'M7 4.5v15L19.5 12z',
  pause: 'M8 5v14M16 5v14',
  back: 'm15 5-7 7 7 7',
  look: 'm4 20 1-5L16 4l4 4L9 19zM13 7l4 4',
  dice: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2zM8 8h.2m3.8 4h.2m3.8 4h.2',
};

export type IconKind = keyof typeof SHAPES;

export function Icon({ kind }: { kind: IconKind }) {
  return (
    <svg className={css.icon} viewBox="0 0 24 24" aria-hidden="true">
      <path d={SHAPES[kind]} />
    </svg>
  );
}
