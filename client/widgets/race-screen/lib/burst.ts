import { ACTIONS } from '@core/rules';
import type { GameEvent, Sim } from '@core/sim';
import * as THREE from 'three';
import type { Course } from '@/entities/arctic';
import type { Effects } from './effects';

interface World {
  sim: Sim;
  course: Course;
  fx: Effects;
  spots: readonly THREE.Vector3[];
  half: (s: number) => number;
}

// 사건이 일어난 자리에 얼음 조각과 눈을 터뜨린다.
export function createBursts({ sim, course, fx, spots, half }: World) {
  const spot = new THREE.Vector3();
  const wind = new THREE.Vector3();
  const across = (s: number) => course.sample(s, (Math.random() - 0.5) * 2 * half(s));

  return (event: GameEvent) => {
    if (event.type === 'pick') {
      const { x, z } = course.sample(event.s, event.lat);
      fx.shard(spot.set(x, 1, z), 5, 3, 0.18);
    } else if (event.type === 'hit') {
      spot.copy(spots[event.runner]!).y = 0.4;
      fx.puff(spot, event.by === 'slip' ? 8 : 18, { spread: 0.7, up: 3, side: 2.6, size: 0.75 });
    } else if (event.type === 'barge') {
      // 두 썰매가 맞닿은 자리에서 눈이 튄다.
      spot.lerpVectors(spots[event.runner]!, spots[event.target]!, 0.5).y = 0.45;
      fx.shard(spot, 3, 3, 0.16);
      fx.puff(spot, 7, { spread: 0.5, up: 2.4, side: 2.4, size: 0.6 });
    } else if (event.type === 'use' && event.action === 'blizzard') {
      const { s } = sim.runners[event.runner]!;
      for (let i = 0; i < 70; i++) {
        const { x, z, dx, dz } = across(s + Math.random() * ACTIONS.blizzard.range);
        const drift = wind.set(-dx * 11, 0, -dz * 11);
        fx.puff(spot.set(x, 0.6, z), 1, { spread: 1, up: 1.6, side: 1.5, size: 1.7, life: 1.5, fall: 0.5, drift });
      }
    } else if (event.type === 'crumble') {
      for (let i = 0; i < 9; i++) {
        const { x, z } = across(event.s - Math.random() * 4);
        fx.shard(spot.set(x, 0, z), 5, 7, 0.45);
        fx.puff(spot, 5, { spread: 1.4, up: 4.5, side: 2, size: 1.1, life: 1.1, fall: 8 });
      }
    } else if (event.type === 'bell') {
      for (let i = 0; i < 26; i++) {
        const { x, z } = across(event.cut - Math.random() * 14);
        fx.shard(spot.set(x, 0, z), 6, 8, 0.5);
        fx.puff(spot, 8, { spread: 1.6, up: 5, side: 2, size: 1.3, life: 1.3, fall: 7 });
      }
    }
  };
}
