import { createSim, DT, type SimOptions } from '@core/sim';
import { ceremony } from './ceremony';

export interface Mark {
  at: number;
  out: number; // 그 종에 빠진 인원
}

// 다시 보기 막대에 그릴 경기의 길이와 종이 울리는 때(초). 느리게 보여 주는 순간까지 더한, 1배속으로 볼 때의 시각이다.
export interface Reel {
  length: number;
  bells: Mark[];
}

const TAIL = 0.1; // 결과가 뜨고도 더 돌리는 시간(초)
const SLICE = 4; // 미리 읽을 때 한 번에 쓰는 시간(ms)

function createReader(options: SimOptions) {
  const sim = createSim(options);
  const bells: Mark[] = [];
  let at = 0;
  return {
    done: () => sim.over,
    reel: (): Reel => ({ length: at + ceremony(sim).result + TAIL, bells }),
    step() {
      at += DT / sim.timeScale();
      for (const event of sim.step()) if (event.type === 'bell') bells.push({ at, out: event.out.length });
    },
  };
}

let last: { key: string; reader: ReturnType<typeof createReader> } | undefined;

// 경기를 끝까지 한 번 달려 보므로 사람이 많으면 오래 걸린다. 읽던 것을 기억해 두고 이어서 읽는다.
function open(tape: SimOptions) {
  const key = [tape.count, tape.seats, tape.seed].join();
  if (last?.key !== key) last = { key, reader: createReader(tape) };
  return last.reader;
}

export function readReel(tape: SimOptions): Reel {
  const reader = open(tape);
  while (!reader.done()) reader.step();
  return reader.reel();
}

// 조금만 읽고 멈춘다. 아직 남았으면 true 를 돌려준다.
export function readSome(tape: SimOptions): boolean {
  const reader = open(tape);
  const until = performance.now() + SLICE;
  while (!reader.done() && performance.now() < until) reader.step();
  return !reader.done();
}
