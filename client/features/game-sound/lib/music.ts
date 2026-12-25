import { createVoices, type Voices } from './voices';

// calm: 첫 화면, race: 경기, final: 구조선까지 마지막 질주, party: 시상식
export type Mood = 'calm' | 'race' | 'final' | 'party';

const AHEAD = 0.35; // 미리 적어 두는 길이(초). 화면이 잠깐 멈춰도 박자가 끊기지 않는다.
const STEPS = 16; // 한 마디를 나눈 수. 4분의 4박자를 16분음표로 센다.
const PER_BEAT = 4; // 한 박을 나눈 수
const LEVEL: Record<Mood, number> = { calm: 0.94, race: 1.18, final: 1.03, party: 0.95 }; // 분위기끼리 음량을 맞춘다.
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12); // 미디 음 번호를 주파수로 바꾼다.

// 마디마다의 [밑음, 화음 셋]. 내림나장조에 내림가장조를 섞어 축제 가락처럼 푼다.
const CHORDS = [
  [46, 62, 65, 70],
  [44, 60, 63, 68],
  [39, 63, 67, 70],
  [46, 62, 65, 70],
  [36, 63, 67, 72],
  [39, 63, 67, 70],
  [41, 60, 65, 69],
  [41, 63, 65, 69],
] as const;
// 0 은 쉰다. 셋, 셋, 둘로 묶여 통통 튄다.
const MELODY = [
  [82, 0, 0, 77, 0, 0, 79, 0, 77, 0, 74, 0, 77, 0, 0, 0],
  [80, 0, 0, 75, 0, 0, 77, 0, 75, 0, 72, 0, 75, 0, 0, 0],
  [79, 0, 82, 0, 0, 84, 0, 82, 79, 0, 75, 0, 79, 0, 0, 0],
  [77, 0, 0, 74, 0, 0, 70, 0, 0, 0, 74, 77, 82, 0, 0, 0],
  [84, 0, 0, 79, 0, 0, 82, 0, 84, 0, 0, 82, 79, 0, 0, 0],
  [82, 0, 79, 0, 0, 75, 0, 79, 82, 0, 84, 0, 87, 0, 0, 0],
  [86, 0, 0, 84, 0, 0, 81, 0, 84, 0, 81, 0, 77, 0, 0, 0],
  [77, 0, 79, 0, 81, 0, 84, 0, 0, 81, 0, 0, 77, 0, 0, 0],
];
const WOOD = [0, 3, 6, 10, 12];
const BASS = [0, 6, 8, 14];
const BELLS = [0, 2, 5, 8, 10, 13];
const SWING = 0.16; // 짝수째 칸을 이만큼 늦춰 어깨가 들썩이게 한다.
const FINAL_LIFT = 2; // 마지막 질주부터 시상식까지 올려 치는 음. 승리 효과음과 같은 다장조가 된다.
const WIND_DOWN = 0.035; // 시상식에서 한 칸마다 느긋한 빠르기로 다가가는 비율

function echo(ctx: BaseAudioContext): ConvolverNode {
  const seconds = 1.4;
  const buffer = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate);
  for (const channel of [0, 1]) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3.2;
  }
  const node = ctx.createConvolver();
  node.buffer = buffer;
  return node;
}

function leveled({ tone, hiss }: Voices, level: () => number): Voices {
  return {
    tone: (sound) => tone({ ...sound, gain: sound.gain * level() }),
    hiss: (sound) => hiss({ ...sound, gain: sound.gain * level() }),
  };
}

export type Music = ReturnType<typeof createMusic>;
export function createMusic(ctx: BaseAudioContext, out: AudioNode, noise: AudioBuffer) {
  // 마당에서 치는 것처럼 북과 마림바를 가까이 둔다.
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 9000;
  filter.connect(out);
  const wet = ctx.createGain();
  wet.gain.value = 0.16;
  const airy = ctx.createGain();
  airy.connect(filter);
  airy.connect(wet).connect(echo(ctx)).connect(filter);
  const dry = leveled(createVoices(ctx, filter, noise), () => LEVEL[mood]);
  const wide = leveled(createVoices(ctx, airy, noise), () => LEVEL[mood]);

  let mood: Mood = 'calm';
  let heat = 0;
  let step = 0;
  let nextAt = 0;
  let bpm = 0;

  function marimba(note: number, gain: number, at: number) {
    wide.tone({ from: hz(note), gain, hold: 0.3, attack: 0.002, at });
    wide.tone({ from: hz(note) * 3.93, gain: gain * 0.28, hold: 0.06, attack: 0.001, at });
  }

  function clap(at: number) {
    for (const late of [0, 0.012, 0.025])
      dry.hiss({
        type: 'bandpass',
        from: 1600,
        to: 1300,
        q: 1.2,
        gain: 0.24,
        hold: late ? 0.08 : 0.02,
        attack: 0.001,
        at: at + late,
      });
  }

  function play(onTime: number, seconds: number) {
    const bar = Math.floor(step / STEPS) % CHORDS.length;
    const beat = step % STEPS;
    const at = onTime + (beat % 2) * seconds * SWING;
    const last = mood === 'final';
    const party = mood === 'party';
    const lift = last || party ? FINAL_LIFT : 0;
    const [root, ...tones] = CHORDS[bar]!;
    const lead = MELODY[bar]![beat]!;
    if (mood === 'calm') {
      if (beat % 8 === 0)
        dry.tone({ type: 'triangle', from: hz(root + (beat ? 7 : 0)), gain: 0.17, hold: 0.5, attack: 0.006, at });
      if (lead) marimba(lead - 12, 0.15, at);
      if (beat % 8 === 6) for (const note of tones) marimba(note, 0.035, at);
      if (beat % 8 === 4)
        dry.hiss({ type: 'bandpass', from: 6000, to: 5200, gain: 0.05, hold: 0.07, attack: 0.02, at });
      return;
    }

    if (lead) {
      marimba(lead + lift, 0.17, at);
      if (last || party) marimba(lead + lift - 12, 0.12, at);
    }
    if (BASS.includes(beat))
      dry.tone({
        type: 'triangle',
        from: hz(root + lift + (beat >= 6 && beat <= 8 ? 7 : 0)),
        gain: 0.3,
        hold: 0.17,
        attack: 0.005,
        at,
      });
    // 손풍금이 엇박을 짚는다.
    if (beat % 4 === 2)
      for (const note of tones)
        dry.tone({ type: 'square', from: hz(note + lift), gain: 0.022, hold: 0.08, attack: 0.006, at, soften: 1900 });

    if (beat % 8 === 4) {
      dry.tone({ from: 98, to: 56, gain: beat === 12 ? 0.42 : 0.28, hold: 0.2, attack: 0.003, at });
      clap(at);
    }
    if ((last || party) && beat % 8 === 0)
      dry.tone({ from: 120, to: 60, gain: last ? 0.3 : 0.2, hold: 0.12, attack: 0.003, at });
    // 시상대 위에서 작은 종이 화음을 굴린다.
    if (party && beat % 4 === 0)
      wide.tone({
        type: 'triangle',
        from: hz(tones[(beat / 4) % 3]! + lift + 24),
        gain: 0.04,
        hold: 0.6,
        attack: 0.003,
        at,
      });
    if (WOOD.includes(beat))
      dry.tone({ type: 'triangle', from: 1180, to: 1060, gain: 0.08, hold: 0.04, attack: 0.001, at });
    if (heat > 0.3)
      dry.hiss({
        type: 'bandpass',
        from: 6600,
        to: 6000,
        gain: beat % 4 === 0 ? 0.08 : 0.045,
        hold: 0.035,
        attack: 0.006,
        at,
      });
    if (heat > 0.65 && BELLS.includes(beat))
      dry.tone({ type: 'square', from: beat % 5 ? 1245 : 932, gain: 0.02, hold: 0.07, attack: 0.001, at });
    if (heat > 0.5 && bar % 4 === 3 && (beat === 14 || beat === 15))
      dry.tone({ from: 1900, to: 2250, gain: 0.04, hold: 0.07, attack: 0.01, at });
  }

  return {
    // heat: 경기가 얼마나 진행됐는지(0~1). 클수록 빠르고 빽빽해진다.
    set(next: Mood, nextHeat: number) {
      // 시상식은 마지막 질주의 가락을 끊지 않고 이어 간다.
      if (next !== mood && !(mood === 'final' && next === 'party')) step = 0;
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
        const goal = { calm: 90, race: 120 + heat * 26, final: 158, party: 126 }[mood];
        bpm = mood === 'party' && bpm ? bpm + (goal - bpm) * WIND_DOWN : goal;
        const seconds = 60 / bpm / PER_BEAT;
        play(nextAt, seconds);
        nextAt += seconds;
        step++;
      }
    },
  };
}
