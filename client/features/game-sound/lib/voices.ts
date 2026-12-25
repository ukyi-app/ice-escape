// 효과음과 축제 곡은 음원 파일 없이 여기서 그때그때 만든다.
export interface Tone {
  type?: OscillatorType;
  from: number; // 처음 음높이(Hz)
  to?: number; // 끝날 때의 음높이
  gain: number;
  hold: number; // 울리는 시간(초)
  attack?: number;
  at?: number;
  // 이 주파수보다 높은 소리를 깎는다(Hz)
  soften?: number;
}
export interface Hiss {
  type: BiquadFilterType;
  from: number;
  to: number;
  q?: number;
  gain: number;
  hold: number;
  attack?: number;
  at?: number;
}

const SILENT = 0.0001; // 지수로 줄어드는 음량은 0 에 닿을 수 없다.

export function createNoise(ctx: BaseAudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export interface Voices {
  tone: (sound: Tone) => void;
  hiss: (sound: Hiss) => void;
}
export function createVoices(ctx: BaseAudioContext, out: AudioNode, noise: AudioBuffer): Voices {
  function envelope(gain: number, attack: number, hold: number, at: number) {
    const node = ctx.createGain();
    node.gain.setValueAtTime(SILENT, at);
    node.gain.exponentialRampToValueAtTime(gain, at + attack);
    node.gain.exponentialRampToValueAtTime(SILENT, at + attack + hold);
    node.connect(out);
    return node;
  }
  return {
    tone({ type = 'sine', from, to = from, gain, hold, attack = 0.008, at = ctx.currentTime, soften }: Tone) {
      const source = ctx.createOscillator();
      source.type = type;
      source.frequency.setValueAtTime(from, at);
      if (to !== from) source.frequency.exponentialRampToValueAtTime(to, at + hold);
      const shaped = envelope(gain, attack, hold, at);
      if (soften) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = soften;
        source.connect(filter).connect(shaped);
      } else source.connect(shaped);
      source.start(at);
      source.stop(at + attack + hold + 0.05);
    },
    hiss({ type, from, to, q = 0.8, gain, hold, attack = 0.01, at = ctx.currentTime }: Hiss) {
      const source = ctx.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.Q.value = q;
      filter.frequency.setValueAtTime(from, at);
      filter.frequency.exponentialRampToValueAtTime(to, at + hold);
      source.connect(filter).connect(envelope(gain, attack, hold, at));
      source.start(at, Math.random());
      source.stop(at + attack + hold + 0.05);
    },
  };
}
