import { WARN } from '@core/rules';
import type { Runner, Sim } from '@core/sim';
import type { RacePlan } from '@/entities/race';

const TOP = 3; // 순위판 맨 위에 늘 보여 주는 인원
const NEAR = 3; // 선 위아래로 거리까지 보여 주는 인원
const ALL = 9; // 선이 없을 때 보여 주는 인원

export interface BoardRow {
  id: number;
  rank: number;
  kind: 'plain' | 'edge' | 'risk';
  // 탈락선까지의 거리(m). 앞에 있으면 양수다.
  gap: number | null;
  ring: boolean;
}

export interface Mine {
  state: 'safe' | 'risk' | 'out' | 'rescued' | 'missed';
  rank: number;
  gap: number | null;
}

export interface Hud {
  label: string;
  number: string;
  // 종이 울리기 직전의 긴장(0~1). 0 이면 평온하다.
  heat: number;
  // 앞선 순서대로 살아 있는 사람의 번호
  order: number[];
  // 선보다 앞선 인원. 종이 남았으면 탈락선, 마지막 종 뒤에는 구조선의 자리가 그 선이다. order 의 길이와 같으면 선이 없다.
  keep: number;
  board: (BoardRow | 'line')[];
  // 선 뒤에 있지만 board 에는 없는 사람. 순위가 바뀌어도 이름의 자리가 흔들리지 않게 명단 순서로 둔다.
  behind: number[];
  mine: Mine | null;
  // 출발한 뒤 화면에서 흐른 시간(초)
  at: number;
  finished: boolean;
}

// 선이 무리를 따라잡기 전에는 누구도 걸려 있지 않아 거리도 선도 보여 주지 않는다. 경고가 뜨면 아무도 안 걸렸어도 보여 준다.
const cutting = (sim: Sim) => sim.keep() < sim.order.length || sim.bellAt - sim.t < WARN;

const gapOf = (sim: Sim, r: Runner) => (Number.isFinite(sim.cut) ? r.s - sim.cut : null);

function readBoard(sim: Sim): Hud['board'] {
  const keep = sim.keep();
  const n = sim.order.length;
  const row = (i: number): BoardRow => {
    const r = sim.order[i]!;
    const kind = i >= keep ? 'risk' : cutting(sim) && i >= keep - NEAR ? 'edge' : 'plain';
    return { id: r.id, rank: i + 1, kind, gap: kind === 'plain' ? null : gapOf(sim, r), ring: r.ring };
  };
  const rows = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, i) => row(from + i));
  // 순위가 정해지면 뽑힌 사람만 남겨, 배를 놓친 사람들의 마지막 모습을 가리지 않는다.
  if (sim.over) return rows(0, sim.seats);
  if (!cutting(sim)) return rows(0, Math.min(n, ALL));
  const top = Math.min(TOP, Math.max(0, keep - NEAR));
  return [...rows(0, top), ...rows(Math.max(top, keep - NEAR), keep), 'line', ...rows(keep, Math.min(n, keep + NEAR))];
}

function readClock(sim: Sim): Pick<Hud, 'label' | 'number' | 'heat'> {
  const left = sim.bellAt - sim.t;
  if (left < Infinity)
    return {
      label: `현재 ${sim.order.length}명`,
      number: Math.max(0, left).toFixed(left < 10 ? 1 : 0),
      heat: left < WARN ? 1 - Math.max(0, left) / WARN : 0,
    };
  const lead = sim.order.find((r) => !r.place);
  if (sim.over || !lead) return { label: '', number: '', heat: 0 };
  return { label: '구조선까지', number: Math.max(0, Math.round(sim.finish - lead.s)) + 'm', heat: 0 };
}

function readMine(sim: Sim, r: Runner): Mine {
  if (r.out) return { state: 'out', rank: r.place, gap: null };
  if (r.place) return { state: r.missed ? 'missed' : 'rescued', rank: r.place, gap: null };
  const at = sim.order.indexOf(r);
  return { state: at >= sim.keep() ? 'risk' : 'safe', rank: at + 1, gap: cutting(sim) ? gapOf(sim, r) : null };
}

export function readHud(sim: Sim, { me }: RacePlan, at: number, finished: boolean): Hud {
  const mine = sim.runners[me];
  return {
    ...readClock(sim),
    order: sim.order.map((r) => r.id),
    keep: sim.keep(),
    board: readBoard(sim),
    behind: (sim.over ? [] : sim.order.slice(sim.keep() + NEAR)).map((r) => r.id).toSorted((a, b) => a - b),
    mine: mine ? readMine(sim, mine) : null,
    at,
    finished,
  };
}
