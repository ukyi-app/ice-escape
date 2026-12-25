import { expect, test } from 'bun:test';
import { createPlayback } from './playback';
import { seedFrom } from './rng';
import { ACTIONS, BOARDING, fitSeats, MAX_PLAYERS, MAX_SEATS, minPlayers, SEATS, WARN } from './rules';
import { createSim, DT, type GameEvent, type Sim } from './sim';

const TIME_LIMIT = 150; // 어떤 경기든 이 안에 끝나야 한다(초)
const EVERY_SEATS = Array.from({ length: MAX_SEATS }, (_, i) => i + 1);

function run(
  count: number,
  seed: number,
  onStep: (events: GameEvent[], sim: Sim) => void = () => {},
  seats = SEATS,
): Sim {
  const sim = createSim({ count, seats, seed });
  while (!sim.over) {
    if (sim.t > TIME_LIMIT) throw new Error('경기가 끝나지 않는다');
    onStep(sim.step(), sim);
  }
  return sim;
}

test('같은 시드는 같은 결과, 다른 시드는 다른 결과를 낸다', () => {
  const trace = (seed: number) => {
    const log: string[] = [];
    run(24, seed, (events) => log.push(...events.map((e) => JSON.stringify(e))));
    return log.join();
  };
  expect(trace(1)).toBe(trace(1));
  expect(trace(1)).not.toBe(trace(2));
});

test('나눠 진행하든 한꺼번에 따라잡든 같은 장면이 된다', () => {
  const at = (chunks: number[]) => {
    const sim = createSim({ count: 24, seats: SEATS, seed: 7 });
    const play = createPlayback(sim, () => {});
    for (const seconds of chunks) play.advance(seconds);
    return sim;
  };
  const live = at(Array<number>(47 * 64).fill(1 / 64));
  const late = at([47]);
  expect(Math.abs(live.t - late.t)).toBeLessThan(DT * 1.5);
  expect(live.order.map((r) => r.id)).toEqual(late.order.map((r) => r.id));
});

test('끝난 지 오래된 경기는 썰매가 멈춘 데까지만 계산하고 결과를 유지한다', () => {
  const sim = createSim({ count: 24, seats: SEATS, seed: 7 });
  let steps = 0;
  createPlayback(sim, () => {
    steps++;
  }).advance(24 * 3600);
  expect(sim.finished.map((r) => r.id)).toEqual(run(24, 7).finished.map((r) => r.id));
  expect(steps).toBeLessThan(TIME_LIMIT / DT);
  expect(sim.runners.filter((r) => r.v !== 0)).toEqual([]);
});

test('종이 울리면 탈락선 뒤에 있던 사람만 빠지고, 자리 수만큼은 늘 남는다', () => {
  for (const seats of EVERY_SEATS) {
    for (const count of [minPlayers(seats), 9, 24, 61, MAX_PLAYERS]) {
      const check = (events: GameEvent[], { runners, order }: Sim) => {
        for (const e of events) {
          if (e.type !== 'bell') continue;
          for (const id of e.out) expect(runners[id]!.s).toBeLessThanOrEqual(e.cut);
          for (const { id, s } of order) if (!e.saved.includes(id)) expect(s).toBeGreaterThanOrEqual(e.cut);
          expect(order.length).toBeGreaterThanOrEqual(seats);
        }
      };
      run(count, count * 31, check, seats);
    }
  }
});

test('구조선에는 자리 수만큼만 오르고, 모두에게 겹치지 않는 등수가 매겨진다', () => {
  for (const seats of EVERY_SEATS) {
    for (const count of [minPlayers(seats), 9, 24, 61, MAX_PLAYERS]) {
      const { runners, finished } = run(count, count * 31, undefined, seats);
      expect(finished.map((r) => r.place)).toEqual(Array.from({ length: seats }, (_, i) => i + 1));
      expect(runners.filter((r) => !r.out && !r.missed)).toHaveLength(seats);
      expect(runners.map((r) => r.place).toSorted((a, b) => a - b)).toEqual(
        Array.from({ length: count }, (_, i) => i + 1),
      );
    }
  }
});

test('경고가 뜬 때 탈락선에 걸려 있던 인원만으로는 몇 명이 빠질지 알 수 없다', () => {
  for (const count of [8, 24, 60]) {
    const seen = { fewer: 0, same: 0, more: 0 };
    for (let seed = 0; seed < 60; seed++) {
      let risky = 0;
      run(count, seed, (events, sim) => {
        for (const e of events) {
          if (e.type !== 'bell') continue;
          const caught = e.out.length + e.saved.length;
          seen[caught < risky ? 'fewer' : caught > risky ? 'more' : 'same']++;
        }
        if (sim.bellAt - sim.t > WARN) risky = sim.order.length - sim.keep();
      });
    }
    const all = seen.fewer + seen.same + seen.more;
    expect(seen.fewer / all).toBeGreaterThan(0.08);
    expect(seen.more / all).toBeGreaterThan(0.08);
    expect(seen.same / all).toBeLessThan(0.65);
  }
});

test('마지막 질주에는 자리보다 많은 사람이 남기도 하고, 못 탄 사람은 배 앞에 멈춰 섰다가 얼음과 함께 빠진다', () => {
  let missed = 0;
  for (const count of [24, MAX_PLAYERS]) {
    for (let seed = 0; seed < 20; seed++) {
      const sim = createSim({ count, seats: SEATS, seed });
      const fell: number[] = [];
      createPlayback(sim, (events) => {
        for (const e of events) if (e.type === 'splash') fell.push(e.runner);
      }).advance(24 * 3600);
      const late = sim.runners.filter((r) => r.missed);
      expect(fell.toSorted((a, b) => a - b)).toEqual(late.map((r) => r.id));
      // 뽑힌 사람이 배에 오르기 전에는 그 발밑이 무너지지 않는다.
      if (late.length) expect(sim.crumbleAt).toBeGreaterThan(sim.endedAt + BOARDING.wait + BOARDING.each * SEATS);
      else expect(sim.crumbleAt).toBe(Infinity);
      const ship = sim.finished.at(-1)!.s;
      for (const r of late) {
        missed++;
        expect(r.s).toBeLessThan(ship);
        expect(r.v).toBe(0);
        for (const o of late) if (o !== r) expect(Math.hypot(o.s - r.s, o.lat - r.lat)).toBeGreaterThan(1.5);
      }
    }
  }
  expect(missed).toBeGreaterThan(30);
});

test('탈락선은 모두의 뒤에서 출발해, 경고가 뜨기 전에 무리를 따라잡는다', () => {
  for (const count of [minPlayers(SEATS), 8, 24, 60, MAX_PLAYERS]) {
    for (let seed = 0; seed < 10; seed++) {
      const sim = createSim({ count, seats: SEATS, seed });
      expect(sim.keep()).toBe(count);
      let before = sim.cut;
      while (sim.bellAt < Infinity) {
        const { bell } = sim;
        sim.step();
        // 선이 건너뛰어 갑자기 누가 걸리는 일이 없다.
        if (sim.bell === bell && sim.bellAt < Infinity) expect(Math.abs(sim.cut - before)).toBeLessThan(1.5);
        before = sim.cut;
        if (sim.t < 2) expect(sim.keep()).toBe(count);
      }
    }
  }
});

test('뽑힌 사람은 비워 둔 얼음 안에 등수대로 겹치지 않고 선다', () => {
  for (const seats of EVERY_SEATS) {
    for (let seed = 0; seed < 10; seed++) {
      const sim = createSim({ count: 24, seats, seed });
      createPlayback(sim, () => {}).advance(24 * 3600);
      const parked = sim.finished.map((r) => r.s - sim.finish);
      expect(parked[0]).toBeLessThan(sim.parking);
      parked.reduce((ahead, behind) => {
        expect(ahead - behind).toBeGreaterThan(1.2);
        return behind;
      });
    }
  }
});

test('눈덩이는 정해진 인원을 맞히면 부서진다', () => {
  let most = 0;
  for (let seed = 0; seed < 6; seed++) {
    run(MAX_PLAYERS, seed, (_, sim) => {
      for (const ball of sim.balls) most = Math.max(most, ball.hits);
    });
  }
  // 다 맞힌 눈덩이는 그 스텝에 사라져, 밖에서는 하나 모자란 데까지만 보인다.
  expect(most).toBe(ACTIONS.snowball.hits - 1);
});

test('200명이 붐벼도 쓰러진 사람에게 막혀 오래 서 있지 않는다', () => {
  let slow = 0;
  let all = 0;
  for (let seed = 0; seed < 12; seed++) {
    run(MAX_PLAYERS, seed * 97 + 5, (_, sim) => {
      if (!sim.bell || sim.finish < Infinity) return;
      for (const r of sim.order) {
        all++;
        if ((r.s - r.ps) / DT < 6) slow++;
      }
    });
  }
  expect(slow / all).toBeLessThan(0.08);
});

test('눈덩이에 맞은 사람은 튕겨 나가 눈덩이와 겹치지 않는다', () => {
  let hits = 0;
  let tossed = 0;
  let inside = 0;
  for (let seed = 0; seed < 12; seed++) {
    run(60, seed, (events, sim) => {
      hits += events.filter((e) => e.type === 'hit' && e.by === 'snowball').length;
      for (const r of sim.order) {
        if (r.air?.kind !== 'toss') continue;
        tossed++;
        if (sim.balls.some((b) => Math.hypot(b.s - r.s, b.lat - r.lat) < b.size * 0.8)) inside++;
      }
    });
  }
  expect(hits).toBeGreaterThan(20);
  expect(inside / tossed).toBeLessThan(0.02);
});

test('눈덩이에 튕겨 나가는 사람은 눈덩이 속에 파묻히지 않는다', () => {
  let tossed = 0;
  let deepest = 0;
  for (let seed = 0; seed < 8; seed++) {
    run(MAX_PLAYERS, seed, (_, sim) => {
      for (const r of sim.order) {
        if (r.air?.kind !== 'toss') continue;
        tossed++;
        for (const b of sim.balls)
          deepest = Math.max(deepest, b.size - Math.sqrt((b.s - r.s) ** 2 + (b.lat - r.lat) ** 2));
      }
    });
  }
  expect(tossed).toBeGreaterThan(0);
  // 맞은 순간에는 눈덩이의 겉면에 걸쳐 있다. 몸의 절반(m)보다 깊이 들어가면 파묻혀 보인다.
  expect(deepest).toBeLessThan(0.9);
});

test('튜브를 가진 사람은 종이 울려도 빠지지 않는다', () => {
  let held = 0;
  for (let seed = 0; seed < 15; seed++) {
    let holders = new Set<number>();
    run(MAX_PLAYERS, seed, (events, sim) => {
      for (const e of events) if (e.type === 'bell') expect(e.out.filter((id) => holders.has(id))).toEqual([]);
      holders = new Set(sim.order.filter((r) => r.ring).map((r) => r.id));
      held += holders.size;
    });
  }
  expect(held).toBeGreaterThan(0);
});

test('튜브로 살아난 사람은 경기를 이어 가고 튜브를 잃는다', () => {
  let saves = 0;
  for (let seed = 0; seed < 20; seed++) {
    run(24, seed, (events, sim) => {
      for (const e of events) {
        if (e.type !== 'bell') continue;
        for (const id of e.saved) {
          expect(sim.order).toContain(sim.runners[id]!);
          expect(sim.runners[id]!.ring).toBe(false);
          saves++;
        }
      }
    });
  }
  expect(saves).toBeGreaterThan(0);
});

test('명단에서 어느 자리에 적혀도 우승 확률이 같다', () => {
  const races = 900;
  const count = 6;
  const wins = Array<number>(count).fill(0);
  for (let seed = 0; seed < races; seed++) wins[run(count, seedFrom('fair' + seed)).finished[0]!.id]!++;
  const expected = races / count;
  const chi = wins.reduce((sum, w) => sum + (w - expected) ** 2 / expected, 0);
  expect(chi).toBeLessThan(20.5); // 자유도 5, 유의수준 0.1% 의 기준값
});

test('200명이 붐벼도 좌우로 떨거나 서로 겹치거나 길을 벗어나지 않는다', () => {
  const sim = createSim({ count: MAX_PLAYERS, seats: SEATS, seed: 5 });
  const facing = new Map<number, number>();
  let turns = 0;
  let seconds = 0;
  let overlaps = 0;
  let looks = 0;
  for (let step = 0; step < 20 / DT; step++) {
    sim.step();
    const ground = sim.order.filter((r) => !r.air);
    for (const r of ground) {
      seconds += DT;
      expect(Math.abs(r.lat)).toBeLessThanOrEqual(sim.road(r.s) + 0.1);
      const side = (r.lat - r.pl) / DT;
      if (Math.abs(side) < 0.25) continue;
      if (facing.get(r.id) === -Math.sign(side)) turns++;
      facing.set(r.id, Math.sign(side));
    }
    if (step % 30) continue;
    looks += ground.length;
    overlaps += ground.filter((a) =>
      ground.some((b) => a !== b && Math.abs(a.s - b.s) < 1.8 && Math.abs(a.lat - b.lat) < 0.8),
    ).length;
  }
  expect(turns / seconds).toBeLessThan(0.6);
  expect(overlaps / looks).toBeLessThan(0.05);
});

test('몇 명을 뽑기로 했든 2명부터 달릴 수 있고, 사람이 넉넉하면 고른 만큼 뽑는다', () => {
  for (const seats of EVERY_SEATS)
    for (const count of [2, 3, 4, 5, 6]) {
      const fit = fitSeats(seats, count);
      expect(run(count, seats * count, undefined, fit).finished).toHaveLength(Math.min(seats, count - 1));
    }
});

test('자리보다 많지 않은 인원으로는 경기를 만들지 않는다', () => {
  for (const count of [0, SEATS, 4.5, NaN])
    expect(() => createSim({ count, seats: SEATS, seed: 1 })).toThrow(RangeError);
  for (const seats of [0, MAX_SEATS + 1, 1.5, NaN])
    expect(() => createSim({ count: 24, seats, seed: 1 })).toThrow(RangeError);
});
