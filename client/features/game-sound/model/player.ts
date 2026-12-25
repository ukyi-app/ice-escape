import { createStore } from '@/shared/lib/store';
import { whenIdle } from '@/shared/lib/when-idle';
import { EFFECTS, type SoundName } from '../lib/effects';
import { createMusic, type Mood, type Music } from '../lib/music';
import { createNoise, createVoices, type Voices } from '../lib/voices';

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

// 지금 소리가 나는가. 켜 두었어도 브라우저가 아직 막고 있으면 false 다.
export const soundOn = createStore(false);
let wanted = false; // 사람이 고른 값
let allowed = false; // 브라우저가 소리를 허락했는가
let engine: Engine | null = null;
let scene: { mood: Mood; heat: number } | null = null;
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

const audible = () => wanted && engine?.ctx.state === 'running';

function applyVolume() {
  soundOn.set(wanted && allowed);
  if (!engine) return;
  const { ctx, master, musicBus } = engine;
  master.gain.setTargetAtTime(wanted ? VOLUME.all : 0, ctx.currentTime, 0.05);
  musicBus.gain.setTargetAtTime(scene ? VOLUME.music : 0, ctx.currentTime, 0.25);
}

function pump() {
  if (audible() && scene) engine!.music.pump();
}

function wake() {
  if (!wanted) return;
  if (!engine) {
    engine = createEngine();
    engine.ctx.addEventListener('statechange', () => {
      if (!audible()) return;
      allowed = true;
      applyVolume();
      pump();
    });
    if (scene) engine.music.set(scene.mood, scene.heat);
  }
  applyVolume();
  if (engine.ctx.state !== 'running' && !document.hidden)
    engine.ctx.resume().catch((error: unknown) => {
      const blocked = error instanceof DOMException && error.name === 'NotAllowedError';
      if (!blocked) console.warn('소리를 켜지 못했어요', error);
    });
}

// 소리 단추는 누른 뜻을 스스로 정한다. 여기서 먼저 켜면 켜려고 누른 단추가 도로 끈다.
const touch = ({ target }: Event) => {
  if (!(target instanceof Element && target.closest('[data-sound]'))) wake();
};

// 브라우저는 대개 사람이 화면을 누른 뒤에만 소리를 허락한다. 바로 켜 보고, 막히면 첫 손길에 켠다.
export function startSound(fallback: boolean): () => void {
  const kept = localStorage.getItem(STORAGE_KEY);
  wanted = kept ? kept !== 'off' : fallback;
  const cancel = whenIdle([wake]);
  const stop = new AbortController();
  // 손가락으로 누를 때는 뗀 뒤에야 허락하는 브라우저가 있다.
  for (const type of ['pointerdown', 'pointerup', 'click', 'keydown'])
    addEventListener(type, touch, { signal: stop.signal });
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) void engine?.ctx.suspend();
      else if (engine) wake();
    },
    { signal: stop.signal },
  );
  const timer = setInterval(pump, PUMP_MS);
  return () => {
    cancel();
    stop.abort();
    clearInterval(timer);
  };
}

export function turnSound(on: boolean) {
  localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
  wanted = on;
  wake();
  applyVolume();
}

export function playSound(name: SoundName) {
  if (audible()) EFFECTS[name](engine!.voices, engine!.ctx.currentTime, 0);
}

// 배경음악의 분위기. null 이면 멈춘다.
export function setScene(mood: Mood | null, heat = 0) {
  if (scene?.mood === mood && scene?.heat === heat) return;
  scene = mood && { mood, heat };
  if (scene) engine?.music.set(scene.mood, scene.heat);
  applyVolume();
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
