import { DT, type GameEvent, type Sim } from './sim';

const SETTLE = 10; // 순위가 정해진 뒤 썰매가 모두 멈추기에 충분한 시간(초)

export interface Playback {
  // 다음 스텝까지 얼마나 왔는지(0~1)
  blend(): number;
  advance(realSeconds: number): number;
}

// 실제 흐른 시간을 경기 시간으로 바꿔 진행한다. 느린 화면도 한 스텝 단위로 반영하므로
// 늦게 들어온 기기가 한꺼번에 따라잡아도 같은 시각에 같은 장면이 된다.
export function createPlayback(sim: Sim, onStep: (events: GameEvent[]) => void): Playback {
  let owed = 0;
  return {
    blend: () => Math.min(1, owed / (DT / sim.timeScale())),
    advance(realSeconds) {
      owed += realSeconds;
      let steps = 0;
      for (;;) {
        // 결과 화면을 오래 켜 두거나 한참 뒤에 새로고침해도 멈춘 경기를 계속 계산하지 않는다.
        if (sim.over && sim.t - sim.endedAt > SETTLE) {
          owed = 0;
          break;
        }
        const cost = DT / sim.timeScale();
        if (owed < cost) break;
        owed -= cost;
        onStep(sim.step());
        steps++;
      }
      return steps;
    },
  };
}
