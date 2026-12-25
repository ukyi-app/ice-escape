import { WARN } from '@core/rules';
import * as THREE from 'three';
import { createCourse, createIce, createShip, createWorld, HIDDEN_Y, WATER } from '@/entities/arctic';
import type { RaceRun } from '../model/race-run';
import { createBursts } from './burst';
import { createCameraDirector, crowd, type Shot } from './camera-director';
import { createEffects } from './effects';
import { createMarkers } from './markers';
import { clamp01, damp, STEADY_DT } from './math';
import { arrivedAt, createRunnerPlacer } from './place-runners';
import { createThingPlacer } from './place-things';

const SHORE = 1.5; // 갈 수 있는 길 바깥으로 남는 얼음의 폭(m)
const NO_CUT = -1e4; // 얼음 셰이더가 탈락선을 그리지 않는 값
const ENDLESS = 1e5; // 얼음 셰이더가 길 끝을 잘라 내지 않는 값
const SETTLE = 1.1; // 종이 울린 뒤 다음 탈락선을 그리기까지(초)
const RISE = { from: 0.3, time: 1.7 }; // 첫 장면이 열린 뒤 얼음이 떠오르기 시작하는 때와 다 떠오르기까지(초)
const SHIP = { gap: 17, from: 120, time: 4.5 }; // 비워 둔 얼음 끝에서 배 가운데까지의 거리(m), 다가오는 거리(m)와 시간(초)

export interface Stage {
  readonly group: THREE.Group;
  readonly fog: THREE.Fog | THREE.FogExp2;
  readonly spots: readonly THREE.Vector3[];
  readonly matrices: readonly THREE.Matrix4[];
  shot: () => Shot | null;
  // 첫 장면의 얼음과 동물이 모두 제자리에 섰는가
  settled: () => boolean;
  // height: 그림을 그리는 버퍼의 높이(px)
  frame: (camera: THREE.PerspectiveCamera, dt: number, height: number) => void;
  // 효과마다 처음 그릴 때 그래픽 카드가 준비하느라 멈칫한다. 종이 울리는 순간에 걸리지 않게 미리 한 번씩 그려 둔다.
  warmUp: (camera: THREE.PerspectiveCamera, render: () => void) => void;
  dispose: () => void;
}

export function createStage(run: RaceRun, shadow: number): Stage {
  const { seed } = run.plan;
  const { road, runners } = run.sim;
  const half = (s: number) => road(s) + SHORE;
  const course = createCourse(seed);
  const ice = createIce(course, seed, half);
  const world = createWorld(course, seed, half(0), shadow);
  const ship = createShip(run.sim.seats);
  const markers = createMarkers();
  const fx = createEffects();
  const spots = runners.map(() => new THREE.Vector3());
  const matrices = runners.map(() => new THREE.Matrix4());
  const group = new THREE.Group();
  group.add(ice.mesh, world.group, ship.group, markers.curtain, markers.goal, fx.group);

  let clock = 0;
  // 기다리는 장면이 열린 뒤 흐른 시간. 경기와 움직임을 줄인 화면은 다 열린 채로 시작한다.
  let opened = run.phase() === 'idle' && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : Infinity;
  let cut: number | null = null;
  let arrived = 0;
  let doneAt = -1;
  let cuts = run.cuts;
  let crew = gather();

  // 앞 프레임에서 이어지는 상태를 지닌 것들. 다른 데로 건너뛰면 새로 만든다.
  function gather() {
    const { sim } = run;
    return {
      sim,
      placeRunners: createRunnerPlacer({ run, course, ship, fx, spots, matrices }),
      placeThings: createThingPlacer({ run, course, fx, spots }),
      burst: createBursts({ sim, course, fx, spots, half }),
      director: createCameraDirector({ run, course, ship, half }),
    };
  }

  function recut() {
    cuts = run.cuts;
    crew = gather();
    fx.clear();
    const { sim } = run;
    cut = null;
    arrived = clamp01((sim.t - sim.rang.at) / SHIP.time);
    doneAt = sim.over ? clock - (sim.t - sim.endedAt) : -1;
    if (sim.finish === Infinity) {
      ship.group.position.y = HIDDEN_Y;
      ice.uniforms.uEnd.value = ENDLESS;
    }
  }

  function drawCut(dt: number) {
    const { sim } = crew;
    const live = sim.bellAt < Infinity && Number.isFinite(sim.cut) && sim.t > 1.5 && sim.t - sim.rang.at > SETTLE;
    const toBell = sim.bellAt - sim.t;
    if (!live) cut = null;
    else cut = cut === null ? sim.cut : cut + (sim.cut - cut) * damp(14, dt);
    const beat = 0.8 + 0.2 * Math.cos(clock * 11);
    const danger = !live ? 0 : toBell < WARN ? 0.55 + 0.45 * (1 - toBell / WARN) * beat : 0.16;
    const { uCut, uDanger } = ice.uniforms;
    uCut.value = cut ?? NO_CUT;
    uDanger.value += (danger - uDanger.value) * damp(10, dt);
    const at = cut === null ? null : course.sample(cut);
    const tall = (toBell < WARN ? 1.9 : 1) + crowd(sim) * 1.3;
    markers.setCut(at, half(cut ?? 0) * 2, tall, uDanger.value, clock);
  }

  function bringShip(dt: number) {
    const { sim } = crew;
    if (sim.finish === Infinity) return markers.setGoal(null, 0);
    markers.setGoal(course.sample(sim.finish), half(sim.finish) * 2);
    arrived = Math.min(1, arrived + dt / SHIP.time);
    const away = (1 - arrived) ** 3 * SHIP.from;
    const { x, z, dx, dz } = course.sample(sim.finish + sim.parking + SHIP.gap + away);
    ship.group.position.set(x, WATER + 0.25 + Math.sin(clock * 0.9) * 0.12, z);
    ship.group.rotation.set(Math.sin(clock * 0.7) * 0.012, Math.atan2(dz, -dx), 0);
    ship.group.updateMatrixWorld();
    ship.update(clock);
    ship.lights(!sim.over);
    ice.uniforms.uEnd.value = sim.finish + sim.parking - 1 + away;
  }

  function nightfall() {
    const { sim } = crew;
    if (run.phase() === 'idle' || run.phase() === 'count') return 0;
    return sim.plan.length ? Math.min(1, sim.bell / sim.plan.length) : 1;
  }

  return {
    group,
    fog: world.fog,
    spots,
    matrices,
    shot: () => crew.director.shot(),
    settled: () => runners.every((r) => opened >= arrivedAt(r)),
    frame(camera, dt, height) {
      clock += dt;
      opened += Math.min(dt, STEADY_DT);
      const jumped = cuts !== run.cuts;
      if (jumped) recut();
      const { sim, placeRunners, placeThings, burst, director } = crew;
      if (sim.over && doneAt < 0) doneAt = clock;
      for (const event of run.fresh) {
        burst(event);
        if (event.type !== 'bell') continue;
        cut = null;
        director.jolt();
      }
      ice.uniforms.uTime.value = clock;
      ice.uniforms.uFront.value = sim.front;
      ice.uniforms.uRise.value = clamp01((opened - RISE.from) / RISE.time);
      drawCut(dt);
      bringShip(dt);
      const view = run.view();
      const followed = typeof view === 'object' ? view.follow : -1;
      const frame = { clock, opened, dt, eye: camera.position, followed, front: sim.front, doneAt };
      placeRunners(frame);
      placeThings(frame);
      fx.resize(height);
      fx.update(dt);
      director.aim(camera, { dt, clock, cut, doneAt });
      // 건너뛰면 하늘도 그때의 밤으로 바로 바꾼다.
      world.update(jumped ? Infinity : dt, director.look, camera.position, nightfall(), clock);
    },
    warmUp(camera, render) {
      const pools = Object.values(fx.pools);
      for (const { mesh } of pools) mesh.count = 1;
      markers.curtain.visible = markers.goal.visible = true;
      ship.group.position.y = 0;
      camera.position.set(0, 12, 50);
      camera.lookAt(0, 2, 0);
      // 해를 제자리에 두고 두 번 그려야 그림자용 셰이더까지 모두 만들어진다.
      world.update(Infinity, new THREE.Vector3(0, 2, 0), camera.position, 0, 0);
      render();
      render();
      ship.group.position.y = HIDDEN_Y;
      for (const { mesh } of pools) mesh.count = 0;
    },
    dispose() {
      for (const part of [ice, world, ship, markers, fx]) part.dispose();
    },
  };
}
