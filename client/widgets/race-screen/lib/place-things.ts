import { ACTIONS } from '@core/rules';
import { DT, type Snowball, type Wall } from '@core/sim';
import * as THREE from 'three';
import { type Course, sunk } from '@/entities/arctic';
import type { RaceRun } from '../model/race-run';
import type { Effects } from './effects';
import type { Frame } from './place-runners';

const TRAIL_RANGE = 49; // 이보다 가까운 썰매만 눈을 날린다(m).
const BUSY = 60; // 이보다 많으면 눈을 덜 날린다(명).

interface World {
  run: RaceRun;
  course: Course;
  fx: Effects;
  spots: readonly THREE.Vector3[];
}

// 얼음 수정, 눈덩이, 얼음벽과 썰매 뒤로 날리는 눈
export function createThingPlacer({ run, course, fx, spots }: World) {
  const { sim } = run;
  const { crystals, balls, walls } = fx.pools;
  const pose = new THREE.Object3D();
  const spot = new THREE.Vector3();
  const wind = new THREE.Vector3();
  const standing = new Map<Wall, THREE.Vector3>();
  const rolling = new Map<Snowball, { at: THREE.Vector3; s: number; angle: number }>();

  function placeCrystals(t: number, { clock, front }: Frame) {
    crystals.begin();
    for (const c of sim.crystals) {
      const back = t - c.readyAt;
      if (back < 0 || sunk(front, c.s) > 0.5) continue;
      const { x, z } = course.sample(c.s, c.lat);
      pose.position.set(x, 1.15 + Math.sin(clock * 2.4 + c.s) * 0.14, z);
      pose.rotation.set(0, clock * 1.8 + c.s, 0);
      pose.scale.setScalar(c.readyAt ? Math.min(1, back * 4) : 1);
      pose.updateMatrix();
      crystals.add(pose.matrix);
    }
    crystals.end();
  }

  function placeBalls(blend: number, dt: number) {
    balls.begin();
    for (const b of sim.balls) {
      const { x, z, dx, dz } = course.sample(b.s + (blend - 1) * DT * ACTIONS.snowball.speed, b.lat);
      // 커지면서 구르므로 지나온 거리 전체가 아니라 이번에 구른 만큼만 돌린다.
      const ball = rolling.get(b) ?? { at: new THREE.Vector3(), s: b.s, angle: 0 };
      ball.angle -= (b.s - ball.s) / b.size;
      ball.s = b.s;
      rolling.set(b, ball);
      pose.position.set(x, b.size * 0.92, z);
      ball.at.copy(pose.position);
      pose.rotation.set(0, Math.atan2(-dz, dx), ball.angle, 'YZX');
      pose.scale.setScalar(b.size);
      pose.updateMatrix();
      balls.add(pose.matrix);
      if (Math.random() < dt * 40) fx.puff(spot.set(x, 0.1, z), 1, { spread: b.size * 0.7, size: 0.7 });
    }
    for (const [b, { at }] of rolling) {
      if (sim.balls.includes(b)) continue;
      rolling.delete(b);
      fx.shard(at, 14, 5, 0.4);
      fx.puff(at, 34, { spread: b.size * 0.8, up: 3.5, side: 3.5, size: 1.3, life: 1, fall: 8 });
    }
    balls.end();
  }

  function placeWalls(t: number, front: number) {
    walls.begin();
    for (const w of sim.walls) {
      const { x, z, dx, dz } = course.sample(w.s, w.lat);
      const rise = Math.min(1, (t - w.at) / 0.28);
      pose.position.set(x, (rise - 1) * 1.8 - sunk(front, w.s) * 2, z);
      pose.rotation.set(0, Math.atan2(-dz, dx), 0);
      pose.scale.setScalar(1);
      pose.updateMatrix();
      walls.add(pose.matrix);
      if (standing.has(w)) continue;
      standing.set(w, new THREE.Vector3(x, 0.6, z));
      fx.puff(spot.set(x, 0.1, z), 12, { spread: 1.8, up: 2.5, size: 0.8 });
    }
    for (const [w, at] of standing) {
      if (sim.walls.includes(w)) continue;
      standing.delete(w);
      fx.shard(at, 18, 5, 0.34);
    }
    walls.end();
  }

  function kickSnow(t: number, { dt, eye }: Frame) {
    const share = sim.order.length > BUSY ? 0.25 : 1;
    for (const r of sim.order) {
      const at = spots[r.id]!;
      if (r.air || r.place || r.v < 4 || at.distanceTo(eye) > TRAIL_RANGE) continue;
      spot.copy(at).y = 0.12;
      if (Math.random() < dt * (t < r.hookUntil ? 40 : 13) * share)
        fx.puff(spot, 1, { spread: 0.4, up: 1, side: 0.6, size: 0.42, life: 0.55 });
      if (t < r.stunUntil && Math.random() < dt * 24 * share)
        fx.puff(spot, 1, { spread: 0.8, up: 1.6, side: 2, size: 0.6 });
      if (t < r.snowUntil && Math.random() < dt * 26 * share) {
        const { dx, dz } = course.sample(r.s, r.lat);
        spot.y = 0.9;
        fx.puff(spot, 1, {
          spread: 1.2,
          up: 1.4,
          side: 1.6,
          size: 0.95,
          life: 0.6,
          drift: wind.set(-dx * 9, 0, -dz * 9),
        });
      }
    }
  }

  return (frame: Frame) => {
    const { t, blend } = run.now();
    placeCrystals(t, frame);
    placeBalls(blend, frame.dt);
    placeWalls(t, frame.front);
    kickSnow(t, frame);
  };
}
