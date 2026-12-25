// 인원마다 여러 판을 돌려 긴장감과 공정함을 숫자로 낸다. 규칙의 수치를 바꾼 뒤 비교할 때 쓴다: bun run balance
import { SEATS, WARN } from '../core/rules';
import { createSim, DT } from '../core/sim';

const median = (list: number[]) => list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)] ?? NaN;
const percent = (part: number, all: number) => Math.round((100 * part) / all) + '%';

for (const [count, games] of [
  [8, 300],
  [24, 300],
  [60, 200],
  [200, 150],
] as const) {
  const seconds: number[] = [];
  const lastFlips: number[] = [];
  const winners = [0, 0, 0];
  for (let game = 0; game < games; game++) {
    const sim = createSim({ count, seats: SEATS, seed: game * 7919 + 13 });
    const third = new Map(sim.order.map((r, i) => [r.id, Math.floor((i * 3) / count)]));
    let watched = 0;
    let safe = '';
    let flippedAt = 0;
    while (!sim.over) {
      watched += DT / sim.timeScale();
      const { bellAt } = sim;
      if (sim.step().some((e) => e.type === 'bell')) lastFlips.push(bellAt - flippedAt);
      if (sim.bellAt - sim.t >= WARN) continue;
      const now = sim.order
        .slice(0, sim.keep())
        .map((r) => r.id)
        .toSorted((a, b) => a - b)
        .join();
      if (now !== safe) flippedAt = sim.t;
      safe = now;
    }
    seconds.push(watched);
    for (const r of sim.finished) winners[third.get(r.id)!]!++;
  }
  const late = lastFlips.filter((s) => s < 1).length;
  console.log(
    `${count}명 ${games}판 | 한 판 ${median(seconds).toFixed(0)}초`,
    `| 마지막으로 생사가 뒤바뀐 때 종 ${median(lastFlips).toFixed(2)}초 전, 1초 안에 뒤바뀐 종 ${percent(late, lastFlips.length)}`,
    `| 출발 줄 앞·중간·뒤의 우승 ${winners.map((w) => percent(w, games * 3)).join(' ')}`,
  );
}
