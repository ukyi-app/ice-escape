import finalUrl from '../assets/sky-blue-street-final.mp3';
import raceUrl from '../assets/sky-blue-street.mp3';

const FILES = { race: raceUrl, final: finalUrl };
type Part = keyof typeof FILES;

const LEVEL = 0.4; // 다른 곡과 음량을 맞춘다.
const FADE = 0.12;

// 스카이 블루 스트리트. 녹음된 곡이라 처음 틀 때 파일을 받는다.
export function createStreet(ctx: BaseAudioContext, out: AudioNode) {
  let parts = new Map<Part, AudioBuffer | 'loading' | 'failed'>();
  let heard: { part: Part; source: AudioBufferSourceNode; level: GainNode } | null = null;

  function load(part: Part) {
    if (parts.has(part)) return;
    // 받는 사이에 곡이 끝나면 이 묶음은 버려진다.
    const asked = parts;
    asked.set(part, 'loading');
    fetch(FILES[part])
      .then((got) => {
        if (!got.ok) throw new Error(`${got.status}`);
        return got.arrayBuffer();
      })
      .then((bytes) => ctx.decodeAudioData(bytes))
      .then(
        (buffer) => asked.set(part, buffer),
        (error: unknown) => {
          asked.set(part, 'failed');
          console.warn('배경음악을 받지 못했어요', error);
        },
      );
  }

  function hush() {
    if (!heard) return;
    heard.level.gain.setTargetAtTime(0, ctx.currentTime, FADE);
    heard.source.stop(ctx.currentTime + FADE * 8);
    heard = null;
  }

  function start(part: Part, buffer: AudioBuffer) {
    hush();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const level = ctx.createGain();
    level.gain.setValueAtTime(0, ctx.currentTime);
    level.gain.setTargetAtTime(LEVEL, ctx.currentTime, FADE / 4);
    source.connect(level).connect(out);
    source.start();
    heard = { part, source, level };
  }

  return {
    // 이 부분을 이어서 튼다. 파일을 받지 못해 들려줄 것이 없으면 false 를 돌려준다.
    play(part: Part): boolean {
      load(part);
      const ready = parts.get(part)!;
      if (ready instanceof AudioBuffer) {
        if (heard?.part !== part) start(part, ready);
        // 마지막 질주에서 끊기지 않게 미리 받아 둔다.
        load('final');
      }
      return heard !== null || ready !== 'failed';
    },
    // 멈추고, 풀어 둔 소리도 놓아준다. 두 부분을 합치면 메모리를 수십 MB 쓴다.
    stop() {
      hush();
      parts = new Map();
    },
  };
}
