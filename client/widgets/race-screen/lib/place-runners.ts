import { ACTIONS } from '@core/rules';
import type { Flight, Runner } from '@core/sim';
import * as THREE from 'three';
import { type Course, type Ship, sunk, WATER } from '@/entities/arctic';
import type { RaceRun } from '../model/race-run';
import { rideOf } from '../model/ride';
import type { Effects } from './effects';
import { arc, clamp01, damp } from './math';

const SIZE = 0.9;
const WHALE_NEAR = 8; // 카메라에서 이보다 가까운 고래는 화면을 통째로 가려서 그리지 않는다(m).
const LIFT = { whale: 7.4, ring: 5.2, toss: 2.8, leap: 4.6 }; // 가장 높이 떴을 때의 높이(m)
const WHALE = { deep: 2.4, back: 1.05, tilt: 0.62 }; // 솟을 때의 깊이(m), 등의 높이(m), 고개를 드는 각도
const DIVE = { time: 0.75, speed: 8, sink: 5 }; // 사람을 내려 준 고래가 얼음 밑으로 사라지는 시간(초)과 속도(m/s)
const SHOVE = { time: 0.7, yaw: 0.42, roll: 0.5, high: 0.16, nose: 0.13 }; // 밀려난 썰매가 휘청이는 시간(초)·각도·높이(m), 들이받는 쪽이 숙이는 각도
const BOUNCE = { time: 0.45, high: 0.3 }; // 내려앉은 썰매가 한 번 튀는 시간(초)과 높이(m)
const FALL = 22; // 공중에서 빠진 사람이 떨어지는 가속도(m/s²)
const PLUNGE = 0.45; // 발밑이 꺼진 사람이 물에 잠기기까지 걸리는 가장 짧은 시간(초)
const THROW = 0.16; // 갈고리가 앞사람에게 닿기까지(초)
// 배를 놓친 사람: 물속에 잠겼다 떠오르는 시간(초)과 깊이(m), 물 위에서 발밑의 높이(m), 튜브를 탄 채 도는 빠르기(라디안/초)
const AFLOAT = { dunk: 0.9, deep: 2.2, ring: -0.45, whale: 0.5, spin: 0.5 };
const BOARDING = { wait: 0.6, each: 0.22, time: 0.9 }; // 구조선에 차례로 올라타는 박자(초)

export interface Frame {
  clock: number; // 화면이 열린 뒤 흐른 시간(초). 경기가 멈춰도 계속 흐른다.
  dt: number;
  eye: THREE.Vector3;
  // 카메라가 따라가는 사람. 없으면 -1
  followed: number;
  // 얼음이 무너진 곳
  front: number;
  // 순위가 정해진 때. 아직이면 -1
  doneAt: number;
}

interface Dive {
  id: number;
  at: THREE.Vector3;
  heading: number;
  age: number;
}

// 두 값 중 큰 쪽을 따르되, 갈아타는 곳을 soft 폭만큼 둥글린다.
const softMax = (a: number, b: number, soft: number) =>
  Math.max(a, b) + (Math.max(soft - Math.abs(a - b), 0) ** 2 / soft) * 0.25;

interface World {
  run: RaceRun;
  course: Course;
  ship: Ship;
  fx: Effects;
  // 매 프레임 채워 넣을 배열. spots 는 발밑, matrices 는 그대로 그릴 자세다.
  spots: readonly THREE.Vector3[];
  matrices: readonly THREE.Matrix4[];
}

// 시뮬레이션의 위치를 화면의 자세로 바꾼다.
export function createRunnerPlacer({ run, course, ship, fx, spots, matrices }: World) {
  const { sim } = run;
  const lean = sim.runners.map(() => 0);
  const lift = sim.runners.map(() => 0);
  const tilt = sim.runners.map(() => 0);
  const spin = sim.runners.map(() => 0);
  const liftedFrom = sim.runners.map(() => 0); // 뜬 채로 다시 뜨면 그 높이에서 이어 간다.
  const falling = sim.runners.map(() => 0);
  const sinking = sim.runners.map((r) => Number(r.out > 0));
  const touchedAt = sim.runners.map(() => -Infinity);
  const shoved = sim.runners.map(() => ({ until: 0, at: -Infinity, way: 1 }));
  const dives = new Set<Dive>();
  const flying = new Map<number, Flight['kind']>();
  const wet = new Set(sim.runners.filter((r) => r.out).map((r) => r.id));
  const pose = new THREE.Object3D();
  const spot = new THREE.Vector3();
  const other = new THREE.Vector3();

  function takeOff(id: number, kind: Flight['kind'], x: number, z: number) {
    flying.set(id, kind);
    liftedFrom[id] = lift[id]!;
    fx.shard(spot.set(x, 0.1, z), 16, 7);
    fx.puff(spot, 22, { spread: 1.8, up: 6, side: 2.4, size: 1, life: 1.1, fall: 9 });
  }

  const dive = (id: number, x: number, y: number, z: number, heading: number) =>
    dives.add({ id, at: new THREE.Vector3(x, y, z), heading, age: 0 });

  function land(id: number, x: number, z: number, heading: number, clock: number) {
    const kind = flying.get(id);
    flying.delete(id);
    touchedAt[id] = clock;
    if (kind === 'leap') return;
    if (kind === 'whale') {
      dive(id, x, -WHALE.deep, z, heading);
      fx.shard(spot.set(x, 0.1, z), 14, 5);
    }
    fx.puff(spot.set(x, 0.1, z), 20, { spread: 1.5, up: 4, side: 3.4, size: 0.9, life: 1, fall: 8 });
  }

  function drawWhale(id: number, x: number, y: number, z: number, heading: number, pitch: number, frame: Frame) {
    const { eye, followed } = frame;
    pose.position.set(x, y, z);
    pose.rotation.set(0, heading, pitch, 'YZX');
    pose.scale.setScalar(1);
    pose.updateMatrix();
    if (id === followed || pose.position.distanceTo(eye) > WHALE_NEAR) fx.pools.whales.add(pose.matrix);
  }

  function spray(x: number, y: number, z: number, dt: number) {
    if (Math.random() < dt * 60) fx.puff(spot.set(x, y, z), 1, { spread: 1.6, size: 0.6, fall: 9, up: 1 });
  }

  // 사람이 내린 뒤에도 고래는 앞으로 숙이며 꼬리까지 얼음 밑으로 들어간다.
  function sinkWhales(frame: Frame) {
    for (const down of dives) {
      const { id, at, heading } = down;
      down.age += frame.dt;
      if (down.age > DIVE.time) {
        dives.delete(down);
        continue;
      }
      at.x += Math.cos(heading) * DIVE.speed * frame.dt;
      at.z -= Math.sin(heading) * DIVE.speed * frame.dt;
      at.y -= DIVE.sink * frame.dt;
      drawWhale(id, at.x, at.y, at.z, heading, -WHALE.tilt - down.age * 0.3, frame);
      spray(at.x, at.y, at.z, frame.dt);
    }
  }

  function place(r: Runner, t: number, blend: number, frame: Frame) {
    const { clock, dt, front, doneAt } = frame;
    const { id } = r;
    const s = r.ps + (r.s - r.ps) * blend;
    const p = course.sample(s, r.pl + (r.lat - r.pl) * blend);
    const { x, z } = p;
    const at = spots[id]!.set(x, 0, z);
    const heading = Math.atan2(-p.dz, p.dx);
    const turn = r.air || r.out ? 0 : Math.atan2(r.vl, Math.max(r.v, 5));
    lean[id]! += (turn - lean[id]!) * damp(9, dt);
    let yaw = heading - lean[id]! * 0.9;
    let roll = lean[id]! * 0.5;
    let pitch = Math.sin(t * 13 + id * 1.7) * 0.015 * Math.min(1, r.v / 6);

    const shove = shoved[id]!;
    if (r.bargeUntil !== shove.until) {
      Object.assign(shove, { until: r.bargeUntil, at: t, way: Math.sign(r.latTo - r.lat) || 1 });
    }
    const jolt = clamp01((t - shove.at) / SHOVE.time);
    if (jolt < 1 && !r.air && !r.out) {
      if (r.barging) {
        pitch -= SHOVE.nose * arc(jolt);
        if (Math.random() < dt * 24) fx.puff(spot.set(x, 0.1, z), 1, { spread: 0.7, up: 1.8, side: 1.4, size: 0.5 });
      } else {
        // 밀린 쪽으로 홱 틀어졌다가 좌우로 휘청이며 중심을 잡는다.
        const sway = (1 - jolt) ** 2 * Math.sin(jolt * Math.PI * 3);
        yaw -= shove.way * SHOVE.yaw * sway;
        roll -= shove.way * SHOVE.roll * sway;
        at.y += arc(clamp01(jolt * 2.5)) * SHOVE.high;
      }
    }

    if (r.stunUntil > 0 && t < r.stunUntil && r.air?.kind !== 'toss' && !r.out) {
      const left = (r.stunUntil - t) / r.stunFor;
      const way = id % 2 ? 1 : -1;
      spin[id] = way * left * left * Math.PI * 2 * Math.max(1, Math.round(r.stunFor * 1.6));
      at.y += arc(((1 - left) * 2) % 1) * 0.4 * left;
    } else {
      // 도는 도중에 빠지거나 구조되면 가까운 쪽으로 마저 돌아선다.
      spin[id] = Math.atan2(Math.sin(spin[id]!), Math.cos(spin[id]!)) * (1 - damp(9, dt));
    }
    yaw += spin[id];
    if (r.air && !r.out) {
      const { kind } = r.air;
      const k = clamp01((t - r.air.at) / (r.air.until - r.air.at));
      if (flying.get(id) !== kind) takeOff(id, kind, x, z);
      // 얼음을 떠나고 닿을 때는 썰매가 얼음과 나란해진다.
      const level = Math.min(1, k / 0.12, (1 - k) / 0.22);
      if (kind === 'whale') {
        const y = arc(k) * LIFT.whale - WHALE.deep;
        const nose = Math.cos(k * Math.PI) * WHALE.tilt;
        drawWhale(id, x, y, z, heading, nose, frame);
        spray(x, y, z, dt);
        lift[id] = Math.max(liftedFrom[id]! * (1 - k), softMax(0, y + WHALE.back, 1.3));
        pitch = nose * level;
      } else if (kind === 'leap') {
        // 배에 닿으려고 버둥거리다가 물까지 떨어진다.
        lift[id] = arc(k) * LIFT.leap + WATER * k ** 3;
        pitch = 0.5 - k * 1.5 + Math.sin(t * 24 + id) * 0.16;
        roll += Math.sin(t * 19 + id * 2) * 0.35 * level;
      } else {
        lift[id] = liftedFrom[id]! * (1 - k) + arc(k) * LIFT[kind];
        pitch = (0.5 - k) * 1.1 * level;
        // 튕겨 나간 쪽으로 한 바퀴 구른다.
        if (kind === 'toss') roll += Math.sign(r.air.aside) * Math.PI * 2 * k * k * (3 - 2 * k);
      }
    } else {
      // 공중에서 종이 울려 빠진 사람은 떠 있던 높이에서 떨어진다.
      falling[id] = lift[id]! > 0 ? falling[id]! + FALL * dt : 0;
      lift[id] = Math.max(0, lift[id]! - falling[id] * dt);
      if (r.out) {
        if (flying.get(id) === 'whale') dive(id, x, lift[id] - WHALE.back, z, heading);
        flying.delete(id);
      } else if (flying.has(id)) land(id, x, z, heading, clock);
    }
    tilt[id]! += (pitch - tilt[id]!) * damp(18, dt);
    pitch = tilt[id]!;
    at.y += lift[id] + arc(clamp01((clock - touchedAt[id]!) / BOUNCE.time)) * BOUNCE.high;

    if (r.out) {
      // 얼음이 한꺼번에 꺼져도 사람은 눈에 보일 만큼은 천천히 잠긴다.
      const k = (sinking[id] = Math.min(sunk(front, s), sinking[id]! + dt / PLUNGE));
      const bob = Math.sin(clock * 1.9 + id) * 0.09;
      at.y += k * (WATER - 0.12 + bob);
      roll += k * (Math.sin(id * 2.3) * 0.5 + bob);
      pitch += k * (0.22 + Math.cos(id) * 0.2);
      yaw += k * Math.sin(id * 5) * 1.4;
      if (at.y < WATER + 0.25 && !wet.has(id)) {
        wet.add(id);
        fx.puff(spot.set(x, WATER, z), 14, { spread: 0.7, up: 5, side: 1.7, size: 0.6, fall: 10, life: 0.9 });
      }
    } else if (doneAt >= 0 && r.place && !r.missed) {
      const since = clock - doneAt - BOARDING.wait - r.place * BOARDING.each;
      const step = clamp01(since / BOARDING.time);
      const k = step * step * (3 - 2 * step);
      at.lerp(ship.group.localToWorld(spot.set(...ship.seat(r.place - 1))), k);
      at.y += arc(step) * 4 + (step === 1 ? Math.abs(Math.sin((since - BOARDING.time) * 6)) * 0.32 : 0);
      yaw = heading + spin[id] + k * Math.PI;
      roll = pitch = 0;
    }

    const wetFor = clock - touchedAt[id]!;
    const ride = r.missed && !r.air && s > sim.finish + sim.parking ? rideOf(r) : null;
    if (ride) {
      const bob = Math.sin(clock * 1.9 + id);
      at.y = WATER + AFLOAT[ride] + bob * 0.12 - arc(clamp01(wetFor / AFLOAT.dunk)) * AFLOAT.deep;
      yaw =
        heading + (ride === 'ring' ? Math.sin(clock * AFLOAT.spin + id) * Math.PI : Math.sin(clock * 0.6 + id) * 0.3);
      roll = bob * 0.09;
      pitch = Math.cos(clock * 1.6 + id) * 0.08;
      if (ride === 'whale') drawWhale(id, x, at.y - WHALE.back, z, yaw, pitch, frame);
    }

    pose.position.copy(at);
    pose.rotation.set(roll, yaw, pitch, 'YZX');
    pose.scale.setScalar(SIZE);
    pose.updateMatrix();
    matrices[id]!.copy(pose.matrix);
    const rescued = r.air?.kind === 'ring' ? Math.min(1, (t - r.air.at) / 0.18) : 0;
    // 튜브는 물속에 잠긴 사이에 끼고 나온다.
    if (r.ring || rescued || (ride === 'ring' && wetFor > AFLOAT.dunk / 2)) {
      pose.position.y += 0.95;
      pose.scale.setScalar(1 + rescued * 0.3);
      pose.updateMatrix();
      fx.pools.rings.add(pose.matrix);
    }
  }

  return (frame: Frame) => {
    const { t, blend } = run.now();
    const pools = [fx.pools.whales, fx.pools.rings, fx.pools.ropes, fx.pools.hooks];
    for (const pool of pools) pool.begin();
    for (const r of sim.runners) place(r, t, blend, frame);
    sinkWhales(frame);
    for (const r of sim.order) {
      if (t >= r.hookUntil || r.hookTo < 0) continue;
      spot.copy(spots[r.id]!).y += 1.2;
      other.copy(spots[r.hookTo]!).y += 1;
      // 던진 갈고리가 날아가 걸린 다음 당겨진다.
      const reach = clamp01((t - (r.hookUntil - ACTIONS.hook.time)) / THROW);
      fx.rope(spot, other.lerpVectors(spot, other, reach));
    }
    for (const pool of pools) pool.end();
  };
}
