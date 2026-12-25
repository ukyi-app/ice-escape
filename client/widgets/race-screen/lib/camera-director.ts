import { WARN } from '@core/rules';
import type { Sim } from '@core/sim';
import * as THREE from 'three';
import type { Course, Ship } from '@/entities/arctic';
import { ceremony } from '../model/ceremony';
import type { RaceRun } from '../model/race-run';
import { clamp01, damp, smooth } from './math';
import { POSTER } from './poster-size';

const COLLAPSE = 2.2; // 종이 울린 뒤 무너지는 자리를 비추는 시간(초)
const TO_DECK = 1.1; // 배에 오르는 모습을 옆에서 비추다가 갑판으로 다가가는 시간(초)
const TO_LEFT = 1; // 배를 놓친 사람들에게 다가가는 시간(초)
const PORTRAIT = 1.35; // 세로 화면에서 좌우가 잘리지 않게 시야각을 넓히는 배수

const WIDEST = POSTER.wide.width / POSTER.wide.height;

export type Shot = 'idle' | 'count' | 'done' | 'follow' | 'all' | 'lead' | 'goal' | 'final' | 'cut' | 'chase';

export interface Scene {
  dt: number;
  clock: number;
  // 화면에 그린 탈락선. 보이지 않으면 null
  cut: number | null;
  // 순위가 정해진 때. 아직이면 -1
  doneAt: number;
}

interface World {
  run: RaceRun;
  course: Course;
  ship: Ship;
  half: (s: number) => number;
}

// 화면에 맞춘 시야각. 첫 화면은 표지 그림과 겹치므로, 그림보다 납작한 창에서는 그림처럼 가로에 맞추고 위아래를 자른다.
function fit(name: Shot, fov: number, aspect: number) {
  if (aspect <= 1) return fov * PORTRAIT;
  if (name !== 'idle' || aspect <= WIDEST) return fov;
  const { degToRad, radToDeg } = THREE.MathUtils;
  return 2 * radToDeg(Math.atan((Math.tan(degToRad(fov / 2)) * WIDEST) / aspect));
}

// 사람이 많을수록(0~1) 카메라를 높인다.
export const crowd = (sim: Sim) => clamp01((sim.order.length - 30) / 60);

export function createCameraDirector({ run, course, ship, half }: World) {
  const { sim } = run;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const wantEye = new THREE.Vector3();
  const wantLook = new THREE.Vector3();
  const spot = new THREE.Vector3();
  let lens = 0; // 화면에 맞추기 전의 시야각
  let shot: Shot | null = null;
  let target = ''; // 같은 장면이라도 비추는 사람이 바뀌면 새로 잡는다.
  let anchor = 0;
  let side = 0; // 1등이 달리는 좌우 자리
  let shake = 0;
  let homeStretch = false; // 결승선 앞에 자리 잡은 카메라는 경기가 끝날 때까지 그대로 둔다.
  let raised = 0; // 고래에 탄 사람을 내려다보는 정도(0~1)

  const put = (out: THREE.Vector3, s: number, lat: number, y: number) => {
    const { x, z } = course.sample(s, lat);
    out.set(x, y, z);
  };

  // 이번 프레임에 원하는 카메라 자리를 wantEye, wantLook 에 적고 장면 이름과 시야각을 돌려준다.
  function frame({ dt, clock, cut, doneAt }: Scene, aspect: number): { name: Shot; key: string; fov: number } {
    const phase = run.phase();
    const view = run.view();
    const running = sim.order.filter((r) => !r.place);
    const lead = running[0]?.s ?? sim.finish;
    const last = running.at(-1)?.s ?? lead;
    const sinceBell = sim.t - sim.rang.at;
    const toBell = sim.bellAt - sim.t;
    // 새 장면이면 바로, 이어지는 장면이면 부드럽게 따라간다.
    const track = (s: number, rate: number, key: string) => {
      anchor = target === key ? anchor + (s - anchor) * damp(rate, dt) : s;
      return anchor;
    };
    const chase = (focus: number, spread: number) => {
      put(wantEye, focus - 12.5 - spread * 0.42, 0, 6.2 + spread * 0.27);
      put(wantLook, focus + 8, 0, 0.4);
    };

    // 첫 화면의 표지 그림이 이 모습을 찍은 것이다. 고치면 `bun run poster` 로 다시 찍는다.
    if (phase === 'idle') {
      const sway = clock * 0.11;
      put(wantEye, 10 + Math.sin(sway) * 2.5, half(0) * 0.55 * Math.cos(sway), 3.7);
      // 아래에 놓이는 얼음판과 단추에 가리지 않게 동물들을 화면 위쪽에 둔다.
      put(wantLook, -6, half(0) * 0.22, 0.35);
      return { name: 'idle', key: 'idle', fov: 46 };
    }
    if (phase === 'count') {
      put(wantEye, 9, half(0) * 0.35, 3.1);
      put(wantLook, -7, 0, 0.9);
      return { name: 'count', key: 'count', fov: 48 };
    }
    if (phase === 'done') {
      const { hold } = ceremony(sim);
      const since = run.now().t - sim.endedAt - hold;
      const missed = sim.crumbleAt < Infinity;
      // 배를 놓친 사람들을 비추던 카메라는 갑판과 반대쪽을 보고 있어, 돌아가지 않고 장면을 바꾼다.
      const near = missed ? Number(since > 0) : smooth(since / TO_DECK);
      const around = 0.55 + Math.sin(Math.max(0, clock - doneAt - hold) * 0.22) * 0.5;
      const tall = aspect < 1;
      const more = Math.max(0, sim.seats - 3);
      const back = tall ? 15 + more * 2.5 : 12.5 + more;
      // 배에 오르는 모습을 옆에서 비추다가, 놓친 사람이 있으면 배 쪽에서 그 얼굴과 뒤에서 무너져 오는 얼음을 마주 본다.
      const left = smooth(1 - (sim.crumbleAt - run.now().t) / TO_LEFT);
      const mix = (from: number, to: number) => from + (to - from) * left;
      const beside = sim.finish + sim.parking + 1;
      put(
        wantEye,
        mix(beside, sim.finish + (tall ? 25 : 14)),
        mix(tall ? 44 : 27, 3),
        mix(tall ? 15 : 12, tall ? 9.5 : 5.2),
      );
      put(wantLook, mix(beside, sim.finish - 3), 0, mix(2.5, 0.8));
      // 시상대 아래쪽을 바라봐, 화면 아래에 뜨는 결과 창 위로 뽑힌 사람이 다 보이게 한다.
      wantLook.lerp(ship.group.localToWorld(spot.set(3.4, tall ? 4.4 : 2.7, 0)), near);
      wantEye.lerp(ship.group.localToWorld(spot.set(4 + Math.cos(around) * back, 7.6, Math.sin(around) * back)), near);
      return { name: 'done', key: missed && near ? 'deck' : 'done', fov: 48 - near * 8 };
    }
    if (typeof view === 'object') {
      const r = sim.runners[view.follow]!;
      const key = 'follow' + view.follow;
      const s = track(r.s, 9, key);
      // 고래 등에 탄 모습이 꼬리에 가리지 않게 위에서 내려다본다.
      raised += ((r.air?.kind === 'whale' ? 1 : 0) - raised) * damp(4, dt);
      put(wantEye, s - 7.5 - raised * 2, r.lat * 0.75, 3.9 + raised * 5.6);
      put(wantLook, s + 6, r.lat * 0.9, 1 + raised);
      return { name: 'follow', key, fov: 58 };
    }
    if (view === 'all') {
      const s = track((lead + last) / 2, 4, 'all');
      put(wantEye, s - 25, half(s) * 0.5, 36 + (lead - last) * 0.95);
      put(wantLook, s + 4, 0, 0);
      return { name: 'all', key: 'all', fov: 52 };
    }
    if (view === 'lead') {
      chase(track(lead, 12, 'lead'), 0);
      side += ((running[0]?.lat ?? 0) - side) * damp(6, dt);
      put(wantLook, anchor + 8, side * 0.6, 0.4);
      return { name: 'lead', key: 'lead', fov: 48 };
    }
    if (view === 'auto' && sim.finish < Infinity && sinceBell > COLLAPSE) {
      homeStretch ||= sim.finish - lead < 12;
      if (homeStretch) {
        const tall = aspect < 1;
        put(wantEye, sim.finish + sim.parking + (tall ? 11 : 7), tall ? 0 : -half(sim.finish) * 0.6, tall ? 8 : 6);
        put(wantLook, sim.finish - 3, (running[0]?.lat ?? 0) * 0.5, 0.7);
        return { name: 'goal', key: 'goal', fov: tall ? 59 : 52 };
      }
      const s = track(lead, 5, 'final');
      const spread = Math.min(26, lead - last);
      put(wantEye, s - 15 - spread * 0.9, half(s) * 0.2, 6.4 + spread * 0.2);
      put(wantLook, s + 12, 0, 1.6);
      return { name: 'final', key: 'final', fov: 48 };
    }
    if (view === 'cut' || toBell < WARN || sinceBell < COLLAPSE) {
      // 뒤를 돌아보며 탈락선을 잡는다. 종이 울린 뒤에는 무너지는 자리에 머문다.
      const falling = sinceBell < COLLAPSE;
      const s = track(falling ? sim.rang.cut + sinceBell * 3.4 : (cut ?? last), falling ? 5 : 7, 'cut');
      const near = falling ? 0 : clamp01(1 - toBell / WARN);
      const far = crowd(sim);
      put(wantEye, s + 16.5 - near * 4 + far * 5, half(s) * 0.5, 6.6 - near * 1.5 + far * 5.5);
      put(wantLook, s - 2.5, -half(s) * 0.06, 0.6);
      return { name: 'cut', key: 'cut', fov: 46 - near * 4 };
    }
    chase(track(cut === null ? (lead + last) / 2 : lead + (cut - lead) * 0.42, 4, 'chase'), Math.min(46, lead - last));
    return { name: 'chase', key: 'chase', fov: 48 };
  }

  return {
    look,
    shot: () => shot,
    jolt() {
      shake = 1;
    },
    aim(camera: THREE.PerspectiveCamera, scene: Scene) {
      const { dt, clock } = scene;
      const { name, key, fov } = frame(scene, camera.aspect);
      const jump = target !== key;
      shot = name;
      target = key;
      const k = jump ? 1 : damp(name === 'idle' ? 2 : 9, dt);
      eye.lerp(wantEye, k);
      look.lerp(wantLook, k);
      camera.position.copy(eye);
      shake = Math.max(0, shake - dt * 0.9);
      if (!calm && shake > 0) {
        const power = shake * shake * 0.42;
        camera.position.x += Math.sin(clock * 61) * power;
        camera.position.y += Math.sin(clock * 73 + 1) * power;
        camera.position.z += Math.sin(clock * 67 + 2) * power;
      }
      camera.lookAt(look);
      lens = jump ? fov : lens + (fov - lens) * damp(5, dt);
      // 창 크기가 바뀌면 바로 맞춘다. 표지 그림이 보이는 동안은 dt 가 0 이라 서서히 맞추면 그대로 멈춘다.
      camera.fov = fit(name, lens, camera.aspect);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
  };
}
