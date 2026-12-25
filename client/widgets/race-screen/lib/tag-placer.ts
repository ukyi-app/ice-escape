import { WARN } from '@core/rules';
import type { Runner } from '@core/sim';
import * as THREE from 'three';
import { iconHref } from '@/entities/action';
import { ceremony } from '../model/ceremony';
import type { RaceRun } from '../model/race-run';
import type { Stage } from './stage';

const RANGE = 75;
const ABOVE = 2.35; // 발밑에서 이름표까지의 높이(m)
const LINE_GAP = 23; // 이름표끼리 세로로 이만큼은 떨어진다(px).
const TIGHT_GAP = 17; // 이미 떠 있던 이름표는 이만큼 가까워질 때까지 남긴다(px).
const HOLD = 0.5; // 이름을 보여 줄 순서에서 밀려나도 이만큼은 더 남긴다(초)
const NEAR_CUT = { cut: 9, other: 3 }; // 탈락선이나 구조선 자리의 위아래로 먼저 이름을 보여 줄 인원

// 이름표는 layer 의 자식으로 놓여 있고, 매 프레임 누구를 가리킬지와 위치를 바꾼다.
// 겹치면 먼저 고른 사람만 보여 준다.
export function createTagPlacer(run: RaceRun, stage: Stage) {
  const { plan, commentary, phase, view } = run;
  let { sim } = run;
  const at = new THREE.Vector3();
  const { recent } = commentary;
  const wantedAt = new Map<number, number>();
  const big = Number(getComputedStyle(document.documentElement).getPropertyValue('--big')) || 1;
  let shown: Runner[] = []; // 직전 프레임에 이름표가 뜬 사람. 먼저 뜬 순서다.

  // 순위가 엎치락뒤치락할 때 깜빡이지 않게, 이미 떠 있는 사람부터 먼저 뜬 순서대로 자리를 준다.
  function steady(most: number): Iterable<Runner | undefined> {
    const now = view();
    const mine = sim.runners[plan.me];
    const first = [typeof now === 'object' ? sim.runners[now.follow] : undefined, mine?.out ? undefined : mine];
    const wanted = new Set(candidates());
    let left = most;
    for (const r of wanted) {
      if (r && left-- > 0) wantedAt.set(r.id, sim.t);
    }
    return [...first, ...shown.filter((r) => !r.out && sim.t - (wantedAt.get(r.id) ?? -HOLD) < HOLD), ...wanted];
  }

  function* candidates(): Iterable<Runner | undefined> {
    if (sim.over) {
      yield* sim.finished;
      // 갑판을 비출 때는 배 너머 바다에 있는 사람의 이름이 갑판에 겹친다.
      if (sim.t - sim.endedAt < ceremony(sim).hold) yield* sim.order;
      return;
    }
    const now = view();
    if (typeof now === 'object') yield sim.runners[now.follow];
    const keep = sim.keep();
    const near = stage.shot() === 'cut' ? NEAR_CUT.cut : NEAR_CUT.other;
    if (near === NEAR_CUT.other) yield* sim.order.slice(0, 3);
    if (keep < sim.order.length)
      for (let i = 0; i < near; i++) {
        yield sim.order[keep + i];
        yield sim.order[keep - 1 - i];
      }
    for (const [id, { until }] of recent) if (until > sim.t && !sim.runners[id]!.out) yield sim.runners[id];
    yield* sim.order;
  }

  function fill(tag: HTMLElement, id: number) {
    const used = recent.get(id);
    const action = used && used.until > sim.t ? used.action : null;
    const key = id + (action ?? '');
    if (tag.dataset.key === key) return;
    tag.dataset.key = key;
    tag.lastElementChild!.textContent = plan.racers[id]!.name;
    const icon = tag.firstElementChild!;
    icon.toggleAttribute('hidden', !action);
    if (action) icon.firstElementChild!.setAttribute('href', iconHref(action));
  }

  return (layer: HTMLElement, camera: THREE.Camera, { width, height }: { width: number; height: number }) => {
    if (sim !== run.sim) {
      ({ sim } = run);
      shown = [];
      wantedAt.clear();
    }
    const tags = layer.children as HTMLCollectionOf<HTMLElement>;
    const keep = sim.keep();
    const doomed = new Set(sim.order.slice(keep).map((r) => r.id));
    const left = sim.bellAt - sim.t;
    const now = view();
    const mine = plan.me >= 0 ? plan.me : typeof now === 'object' ? now.follow : -1;
    const seen = new Set<Runner>();
    const kept: Runner[] = [];
    const taken: { x: number; y: number; wide: number }[] = [];
    if (phase() !== 'idle') {
      for (const r of steady(tags.length)) {
        if (taken.length === tags.length) break;
        if (!r || seen.has(r)) continue;
        seen.add(r);
        at.copy(stage.spots[r.id]!).y += ABOVE;
        const far = at.distanceTo(camera.position);
        at.project(camera);
        if (far > RANGE || at.z > 1 || Math.abs(at.x) > 1 || Math.abs(at.y) > 1) continue;
        const x = (at.x * 0.5 + 0.5) * width;
        const y = (-at.y * 0.5 + 0.5) * height;
        const wide = [...plan.racers[r.id]!.name].length * 14 * big + 40;
        const gap = (shown.includes(r) ? TIGHT_GAP : LINE_GAP) * big;
        if (taken.some((t) => Math.abs(t.x - x) < (t.wide + wide) / 2 && Math.abs(t.y - y) < gap)) continue;
        kept.push(r);
        const tag = tags[taken.length]!;
        taken.push({ x, y, wide });
        fill(tag, r.id);
        tag.dataset.tone = r.id === mine ? 'mine' : !doomed.has(r.id) ? '' : left < WARN ? 'hot' : 'risk';
        const scale = Math.min(1.08, Math.max(0.74, 21 / far));
        tag.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%) scale(${scale.toFixed(2)})`;
        tag.hidden = false;
      }
    }
    shown = [...shown.filter((r) => kept.includes(r)), ...kept.filter((r) => !shown.includes(r))];
    for (let i = taken.length; i < tags.length; i++) tags[i]!.hidden = true;
  };
}
