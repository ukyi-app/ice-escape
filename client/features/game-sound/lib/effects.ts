import type { Action } from '@core/rules';
import type { Voices } from './voices';

export type SoundName =
  | Action
  | 'tick'
  | 'bell'
  | 'last-bell'
  | 'hit'
  | 'bump'
  | 'saved'
  | 'finish'
  | 'win'
  | 'heart'
  | 'crack'
  | 'splash';

const chime = ({ tone }: Voices, notes: readonly number[], at: number, gap: number, hold: number, gain: number) =>
  notes.forEach((from, i) => tone({ type: 'triangle', from, gain, hold, at: at + i * gap }));

function bell({ tone, hiss }: Voices, at: number) {
  for (const [from, gain, hold] of [
    [520, 0.42, 2.4],
    [1088, 0.24, 1.7],
    [1570, 0.16, 1.1],
    [2310, 0.08, 0.7],
  ] as const)
    tone({ from, to: from * 0.998, gain, hold, at });
  // 얼음이 갈라지고 물이 솟는다.
  hiss({ type: 'lowpass', from: 900, to: 60, q: 0.6, gain: 0.95, hold: 1.7, at });
  for (let i = 0; i < 9; i++) {
    const when = at + i * i * 0.011 + Math.random() * 0.04;
    hiss({
      type: 'bandpass',
      from: 2600 + Math.random() * 3200,
      to: 700,
      q: 3,
      gain: 0.5,
      hold: 0.07 + Math.random() * 0.08,
      attack: 0.002,
      at: when,
    });
  }
  for (let i = 0; i < 5; i++)
    hiss({ type: 'bandpass', from: 900, to: 380, gain: 0.28, hold: 0.5, attack: 0.03, at: at + 0.45 + i * 0.12 });
}

// power(0~1)는 심장 소리의 세기다.
export const EFFECTS: Record<SoundName, (voices: Voices, at: number, power: number) => void> = {
  tick: ({ tone }, at) => tone({ type: 'square', from: 1320, to: 1180, gain: 0.09, hold: 0.07, at }),
  heart({ tone }, at, power) {
    tone({ from: 74, to: 40, gain: 0.25 + 0.75 * power, hold: 0.16, at });
    tone({ from: 62, to: 36, gain: 0.18 + 0.5 * power, hold: 0.14, at: at + 0.15 });
  },
  bell,
  'last-bell'(voices, at) {
    bell(voices, at);
    for (const from of [92, 116, 138])
      voices.tone({ type: 'sawtooth', from, to: from * 0.985, gain: 0.17, hold: 2.6, attack: 0.25, at: at + 1.1 });
  },
  whale({ tone, hiss }, at) {
    tone({ from: 190, to: 620, gain: 0.2, hold: 0.75, attack: 0.08, at });
    hiss({ type: 'bandpass', from: 500, to: 1500, gain: 0.32, hold: 0.6, at });
  },
  hook({ tone, hiss }, at) {
    hiss({ type: 'bandpass', from: 1200, to: 5200, q: 4, gain: 0.3, hold: 0.2, at });
    tone({ type: 'triangle', from: 900, to: 320, gain: 0.14, hold: 0.16, at: at + 0.16 });
  },
  snowball: ({ hiss }, at) => hiss({ type: 'lowpass', from: 260, to: 620, gain: 0.4, hold: 0.5, attack: 0.06, at }),
  blizzard: ({ hiss }, at) => hiss({ type: 'bandpass', from: 700, to: 2300, gain: 0.36, hold: 1.3, attack: 0.3, at }),
  wall({ tone, hiss }, at) {
    tone({ type: 'triangle', from: 240, to: 980, gain: 0.13, hold: 0.18, at });
    hiss({ type: 'highpass', from: 3000, to: 5200, gain: 0.12, hold: 0.16, at });
  },
  ring: (voices, at) => chime(voices, [660, 990], at, 0.1, 0.2, 0.14),
  hit({ tone, hiss }, at) {
    hiss({ type: 'lowpass', from: 1400, to: 180, gain: 0.35, hold: 0.2, at });
    tone({ from: 150, to: 60, gain: 0.28, hold: 0.14, at });
  },
  bump({ tone, hiss }, at) {
    tone({ type: 'triangle', from: 230, to: 110, gain: 0.16, hold: 0.07, at });
    hiss({ type: 'lowpass', from: 900, to: 300, gain: 0.12, hold: 0.09, at });
  },
  crack({ tone, hiss }, at) {
    tone({ from: 96, to: 42, gain: 0.4, hold: 0.3, at });
    hiss({ type: 'lowpass', from: 1100, to: 120, q: 0.6, gain: 0.5, hold: 0.45, at });
    for (let i = 0; i < 3; i++)
      hiss({
        type: 'bandpass',
        from: 2400 + Math.random() * 2600,
        to: 700,
        q: 3,
        gain: 0.3,
        hold: 0.08,
        attack: 0.002,
        at: at + i * 0.05 + Math.random() * 0.03,
      });
  },
  splash({ tone, hiss }, at) {
    tone({ from: 320, to: 70, gain: 0.2, hold: 0.18, at });
    hiss({ type: 'lowpass', from: 2400, to: 260, q: 0.6, gain: 0.5, hold: 0.7, at: at + 0.04 });
  },
  saved: (voices, at) => chime(voices, [523, 659, 784, 1046], at + 0.35, 0.07, 0.2, 0.17),
  finish: (voices, at) => chime(voices, [523, 659, 784], at, 0.09, 0.5, 0.18),
  win: (voices, at) => chime(voices, [784, 1046, 1318, 1568], at, 0.11, 0.9, 0.2),
};
