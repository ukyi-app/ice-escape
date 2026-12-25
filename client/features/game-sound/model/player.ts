import type { Tune } from '@/entities/race';
import { createStore } from '@/shared/lib/store';
import { EFFECTS, type SoundName } from '../lib/effects';
import { createMusic, type Mood, type Music } from '../lib/music';
import { createNoise, createVoices, type Voices } from '../lib/voices';

export const LEVELS = ['all', 'effects', 'off'] as const;
export type Level = (typeof LEVELS)[number];

const STORAGE_KEY = 'ice-escape:sound';
const VOLUME = { all: 0.8, music: 0.9 };
const PUMP_MS = 100;
const HEART_FROM = 6; // 종까지 이만큼 남았을 때부터 심장이 뛴다(초).

interface Engine {
  ctx: AudioContext;
  master: GainNode;
  musicBus: GainNode;
  voices: Voices;
  music: Music;
}

const readLevel = (fallback: Level): Level =>
  LEVELS.find((level) => level === localStorage.getItem(STORAGE_KEY)) ?? fallback;

export const soundLevel = createStore<Level>('all');
let engine: Engine | null = null;
let scene: { mood: Mood; heat: number; tune: Tune } | null = null;
let nextBeat = 0;

function createEngine(): Engine {
  const ctx = new AudioContext();
  const master = ctx.createGain();
  // 여러 소리가 겹쳐도 찢어지지 않게 눌러 준다.
  master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
  const noise = createNoise(ctx);
  const musicBus = ctx.createGain();
  musicBus.connect(master);
  return { ctx, master, musicBus, voices: createVoices(ctx, master, noise), music: createMusic(ctx, musicBus, noise) };
}

function applyLevel() {
  if (!engine) return;
  const { ctx, master, musicBus } = engine;
  const level = soundLevel.get();
  master.gain.setTargetAtTime(level === 'off' ? 0 : VOLUME.all, ctx.currentTime, 0.05);
  musicBus.gain.setTargetAtTime(level === 'all' && scene ? VOLUME.music : 0, ctx.currentTime, 0.25);
}

function wake() {
  if (soundLevel.get() === 'off') return;
  if (!engine) {
    engine = createEngine();
    if (scene) engine.music.set(scene.mood, scene.heat, scene.tune);
  }
  applyLevel();
  if (engine.ctx.state !== 'running' && !document.hidden)
    engine.ctx.resume().catch((error: unknown) => console.warn('소리를 켜지 못했어요', error));
}

// 브라우저는 사람이 화면을 누른 뒤에만 소리를 허락한다. 첫 손길을 기다렸다가 켠다.
export function watchFirstTouch(fallback: Level): () => void {
  soundLevel.set(readLevel(fallback));
  const stop = new AbortController();
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, wake, { signal: stop.signal });
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) void engine?.ctx.suspend();
      else if (engine) wake();
    },
    { signal: stop.signal },
  );
  const timer = setInterval(() => {
    if (engine?.ctx.state === 'running' && scene && soundLevel.get() === 'all') engine.music.pump();
  }, PUMP_MS);
  return () => {
    stop.abort();
    clearInterval(timer);
  };
}

export function chooseLevel(level: Level) {
  localStorage.setItem(STORAGE_KEY, level);
  soundLevel.set(level);
  wake();
  applyLevel();
}

const audible = () => engine?.ctx.state === 'running' && soundLevel.get() !== 'off';

export function playSound(name: SoundName) {
  if (audible()) EFFECTS[name](engine!.voices, engine!.ctx.currentTime, 0);
}

// 배경음악의 분위기와 곡. null 이면 멈춘다.
export function setScene(mood: Mood | null, heat = 0, tune: Tune = 'festival') {
  if (scene?.mood === mood && scene?.heat === heat && scene?.tune === tune) return;
  scene = mood && { mood, heat, tune };
  if (scene) engine?.music.set(scene.mood, scene.heat, scene.tune);
  else engine?.music.stop();
  applyLevel();
}

// 종까지 남은 시간(초)을 매 프레임 알려 준다. 심장 소리가 점점 빨라지고 음악은 멀어진다.
export function setTension(left: number) {
  if (!audible()) return;
  const { ctx, music, voices } = engine!;
  const near = left < HEART_FROM ? 1 - Math.max(0, left) / HEART_FROM : 0;
  music.muffle(near * 0.85);
  if (near <= 0 || ctx.currentTime < nextBeat) return;
  nextBeat = ctx.currentTime + 0.92 - 0.58 * near;
  EFFECTS.heart(voices, ctx.currentTime, near);
}
