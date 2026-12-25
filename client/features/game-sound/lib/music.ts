import { createVoices } from './voices';

// calm: 첫 화면과 결과, race: 경기, final: 구조선까지 마지막 질주
export type Mood = 'calm' | 'race' | 'final';

const AHEAD = 0.35; // 미리 적어 두는 길이(초). 화면이 잠깐 멈춰도 박자가 끊기지 않는다.
const STEPS = 16; // 한 마디를 나눈 수
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12); // 미디 음 번호를 주파수로 바꾼다.

// 마디마다의 화음. 라단조로 달리다가 구조선이 오면 바장조로 밝아진다.
const CHORDS: Record<Mood, readonly (readonly [number, number, number])[]> = {
  calm: [
    [62, 65, 69],
    [58, 62, 65],
    [65, 69, 72],
    [60, 64, 67],
  ],
  race: [
    [62, 65, 69],
    [62, 65, 69],
    [58, 62, 65],
    [57, 61, 64],
  ],
  final: [
    [65, 69, 72],
    [60, 64, 67],
    [62, 65, 69],
    [58, 62, 65],
  ],
};
// 아르페지오가 짚는 화음의 순서. null 은 쉰다. 3 부터는 한 옥타브 위다.
const RIFF = [0, null, 2, 1, 3, null, 2, 4, null, 3, 2, null, 4, 3, 1, 2] as const;
const MELODY = [84, null, 81, null, 79, 81, null, 77, null, 79, 81, null, 84, null, 86, null] as const;

function echo(ctx: BaseAudioContext): ConvolverNode {
  const seconds = 2.4;
  const buffer = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate);
  for (const channel of [0, 1]) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3.2;
  }
  const node = ctx.createConvolver();
  node.buffer = buffer;
  return node;
}

export type Music = ReturnType<typeof createMusic>;
export function createMusic(ctx: BaseAudioContext, out: AudioNode, noise: AudioBuffer) {
  // 북과 저음은 또렷하게, 종소리와 화음은 얼음 동굴처럼 울리게 한다.
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 9000;
  filter.connect(out);
  const wet = ctx.createGain();
  wet.gain.value = 0.32;
  const airy = ctx.createGain();
  airy.connect(filter);
  airy.connect(wet).connect(echo(ctx)).connect(filter);
  const dry = createVoices(ctx, filter, noise);
  const wide = createVoices(ctx, airy, noise);

  let mood: Mood = 'calm';
  let heat = 0;
  let step = 0;
  let nextAt = 0;

  function play(at: number, seconds: number) {
    const bar = Math.floor(step / STEPS) % 4;
    const beat = step % STEPS;
    const chord = CHORDS[mood][bar]!;
    const tones = [...chord, ...chord.map((n) => n + 12)];
    if (beat === 0) {
      for (const note of chord) {
        wide.tone({
          type: 'sawtooth',
          from: hz(note - 12),
          gain: mood === 'calm' ? 0.08 : 0.045,
          hold: seconds * STEPS * 1.1,
          attack: 0.5,
          at,
          soften: 700 + heat * 900,
        });
        wide.tone({ from: hz(note) * 1.003, gain: 0.03, hold: seconds * STEPS, attack: 0.7, at });
      }
    }
    const pick = RIFF[beat];
    if (pick !== null && pick !== undefined && (mood !== 'calm' || beat % 4 === 0)) {
      const note = tones[pick]! + 12;
      wide.tone({
        type: 'triangle',
        from: hz(note),
        gain: mood === 'calm' ? 0.11 : 0.075,
        hold: 0.42,
        attack: 0.004,
        at,
      });
      wide.tone({ from: hz(note) * 2.01, gain: 0.022, hold: 0.2, attack: 0.003, at });
    }
    if (mood === 'calm') return;

    const root = hz(chord[0] - 24);
    if (beat % 2 === 0)
      dry.tone({
        type: 'sawtooth',
        from: beat % 8 === 6 ? root * 2 : root,
        gain: 0.17,
        hold: seconds * 1.5,
        at,
        soften: 260 + heat * 420,
      });
    if (beat % 4 === 0) dry.tone({ from: 135, to: 44, gain: 0.5, hold: 0.17, attack: 0.003, at });
    if (beat % 8 === 4) {
      dry.hiss({ type: 'bandpass', from: 1900, to: 1300, gain: 0.2, hold: 0.13, attack: 0.002, at });
      dry.tone({ type: 'triangle', from: 210, to: 140, gain: 0.12, hold: 0.09, at });
    }
    // 종이 울릴수록 잔박자가 촘촘해진다.
    if (beat % 4 === 2 || (heat > 0.3 && beat % 2 === 0) || (heat > 0.65 && beat % 2 === 1))
      dry.hiss({
        type: 'highpass',
        from: 8200,
        to: 7600,
        gain: beat % 4 === 2 ? 0.075 : 0.04,
        hold: 0.045,
        attack: 0.002,
        at,
      });
    if (heat > 0.5 && bar === 3 && beat >= 12)
      dry.tone({ from: 190 - (beat - 12) * 22, to: 80, gain: 0.26, hold: 0.13, at });
    const lead = mood === 'final' ? MELODY[beat] : null;
    if (lead) {
      wide.tone({ type: 'square', from: hz(lead), gain: 0.03, hold: 0.32, attack: 0.012, at, soften: 3200 });
      wide.tone({ type: 'triangle', from: hz(lead), gain: 0.07, hold: 0.36, attack: 0.012, at });
    }
  }

  return {
    // heat: 경기가 얼마나 진행됐는지(0~1). 클수록 빠르고 빽빽해진다.
    set(next: Mood, nextHeat: number) {
      if (next !== mood) step = 0;
      mood = next;
      heat = nextHeat;
    },
    // 종이 다가올수록 음악이 멀어져 심장 소리가 드러난다. closeness 는 0~1.
    muffle(closeness: number) {
      filter.frequency.setTargetAtTime(9000 * (1 - closeness) ** 3 + 260, ctx.currentTime, 0.12);
    },
    // 지금부터 조금 앞까지의 음을 적어 둔다. 0.35초보다 자주 불러야 한다.
    pump() {
      const now = ctx.currentTime;
      if (nextAt < now) nextAt = now + 0.06;
      while (nextAt < now + AHEAD) {
        const bpm = mood === 'calm' ? 84 : mood === 'final' ? 152 : 116 + heat * 28;
        const seconds = 15 / bpm;
        play(nextAt, seconds);
        nextAt += seconds;
        step++;
      }
    },
  };
}
