import { WARN } from '@core/rules';
import type { Runner, Sim } from '@core/sim';
import type { RacePlan } from '@/entities/race';

const TOP = 3; // 순위판 맨 위에 늘 보여 주는 인원
const NEAR = 3; // 탈락선 위아래로 보여 주는 인원
const ALL = 9; // 탈락선이 없을 때 보여 주는 인원

export interface BoardRow {
  id: number;
  rank: number;
  kind: 'plain' | 'edge' | 'risk';
  // 탈락선까지의 거리(m). 앞에 있으면 양수다.
  gap: number | null;
  ring: boolean;
}

export interface Mine {
  state: 'safe' | 'risk' | 'out' | 'rescued';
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
  // 다음 종에 살아남는 인원. order 의 길이와 같으면 탈락선이 없다.
  keep: number;
  board: (BoardRow | 'line')[];
  mine: Mine | null;
  // 출발한 뒤 화면에서 흐른 시간(초)
  at: number;
  finished: boolean;
}

const gapOf = (sim: Sim, r: Runner) => (Number.isFinite(sim.cut) ? r.s - sim.cut : null);

function readBoard(sim: Sim): Hud['board'] {
  const keep = sim.keep();
  const n = sim.order.length;
  const cutting = keep < n;
  const row = (i: number): BoardRow => {
    const r = sim.order[i]!;
    const kind = i >= keep ? 'risk' : cutting && i >= keep - NEAR ? 'edge' : 'plain';
    return { id: r.id, rank: i + 1, kind, gap: kind === 'plain' ? null : gapOf(sim, r), ring: r.ring };
  };
  const rows = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, i) => row(from + i));
  if (!cutting) return rows(0, Math.min(n, ALL));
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
  if (r.place) return { state: 'rescued', rank: r.place, gap: null };
  const at = sim.order.indexOf(r);
  return { state: at >= sim.keep() ? 'risk' : 'safe', rank: at + 1, gap: gapOf(sim, r) };
}

export function readHud(sim: Sim, { me }: RacePlan, at: number, finished: boolean): Hud {
  const mine = sim.runners[me];
  return {
    ...readClock(sim),
    order: sim.order.map((r) => r.id),
    keep: sim.keep(),
    board: readBoard(sim),
    mine: mine ? readMine(sim, mine) : null,
    at,
    finished,
  };
}
