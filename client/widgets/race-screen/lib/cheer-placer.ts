import { CHEERS } from '@core/room-protocol';
import * as THREE from 'three';
import { type Cheer, CHEER_LIFE } from '../model/cheers';
import type { RaceRun } from '../model/race-run';
import type { Stage } from './stage';

const ABOVE = 2.35; // 발밑에서 이름표까지의 높이(m)
const TAG = 34; // 이름표를 가리지 않게 더 띄우는 높이(px)
const RANGE = 75; // 이보다 멀면 누구인지 알아볼 수 없다(m).
const RISE = { head: 70, crowd: 150 }; // 떠오르는 높이(px)
const POP = 0.16; // 튀어나오는 시간(초)
const SHORE = { watching: 0.8, racing: 0.66 }; // 관중석 응원이 떠오르기 시작하는 높이(화면의 비율)

interface Perch {
  cheer: Cheer;
  onHead: boolean;
  x: number;
  y: number;
}

// 달리는 사람의 응원은 머리 위에, 빠졌거나 화면 밖에 있는 사람의 응원은 이름과 함께 화면 아래에서 떠오르게 한다.
export function createCheerPlacer(run: RaceRun, stage: Stage) {
  const { plan, cheers } = run;
  const at = new THREE.Vector3();
  const big = Number(getComputedStyle(document.documentElement).getPropertyValue('--big')) || 1;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const shore = plan.me >= 0 ? SHORE.racing : SHORE.watching; // 달리면 아래에 내 상태와 응원 단추가 놓인다.
  const perches: (Perch | undefined)[] = [];

  function headOf(racer: number, camera: THREE.Camera): THREE.Vector3 | null {
    if (run.sim.runners[racer]!.out) return null;
    at.copy(stage.spots[racer]!).y += ABOVE;
    if (at.distanceTo(camera.position) > RANGE) return null;
    at.project(camera);
    return at.z > 1 || Math.abs(at.x) > 0.96 || Math.abs(at.y) > 0.9 ? null : at;
  }

  return (layer: HTMLElement, camera: THREE.Camera, { width, height }: { width: number; height: number }) => {
    const now = performance.now();
    const bubbles = layer.children as HTMLCollectionOf<HTMLElement>;
    for (let i = 0; i < bubbles.length; i++) {
      const bubble = bubbles[i]!;
      const cheer = cheers.slots[i];
      const age = cheer ? (now - cheer.at) / 1000 : Infinity;
      if (!cheer || age > CHEER_LIFE) {
        bubble.hidden = true;
        continue;
      }
      const head = headOf(cheer.racer, camera);
      let perch = perches[i];
      if (perch?.cheer !== cheer) {
        perch = { cheer, onHead: head !== null, x: width * (0.12 + cheer.luck * 0.76), y: height * shore };
        perches[i] = perch;
        bubble.firstElementChild!.textContent = CHEERS[cheer.cheer]!.face;
        bubble.lastElementChild!.textContent = perch.onHead ? '' : plan.racers[cheer.racer]!.name;
      }
      if (perch.onHead && head) {
        perch.x = (head.x * 0.5 + 0.5) * width + (cheer.luck - 0.5) * 36 * big;
        perch.y = (-head.y * 0.5 + 0.5) * height - TAG * big;
      }
      const k = age / CHEER_LIFE;
      const rise = calm ? 0 : (1 - (1 - k) ** 2) * (perch.onHead ? RISE.head : RISE.crowd) * big;
      const scale = calm ? 1 : 0.7 + 0.3 * Math.min(1, age / POP);
      bubble.style.transform = `translate(${perch.x.toFixed(1)}px,${(perch.y - rise).toFixed(1)}px) translate(-50%,-100%) scale(${scale.toFixed(2)})`;
      bubble.style.opacity = Math.min(1, age / POP, (1 - k) * 4).toFixed(2);
      bubble.hidden = false;
    }
  };
}
