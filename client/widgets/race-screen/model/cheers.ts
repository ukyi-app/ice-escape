import { CHEER_GAP } from '@core/room-protocol';
import type { RacePlan } from '@/entities/race';

export const CHEER_LIFE = 2; // 응원이 떠 있는 시간(초)
export const CHEER_SLOTS = 24; // 한꺼번에 떠 있을 수 있는 응원 수

export interface Cheer {
  racer: number;
  cheer: number;
  at: number; // 도착한 때(ms)
  luck: number; // 겹치지 않게 옆으로 흩는 정도(0~1)
}

export interface Cheers {
  // 칸마다 가장 최근의 응원. 칸이 모자라면 오래된 것부터 덮어쓴다.
  readonly slots: readonly (Cheer | undefined)[];
  // 달리는 사람의 응원을 보내고 내 화면에도 띄운다. 너무 잦으면 버린다.
  send: (cheer: number) => void;
  // 다른 사람의 응원을 받기 시작한다. 돌려받은 함수를 부르면 그만 받는다.
  listen: () => () => void;
}

export function createCheers({ live, me }: RacePlan): Cheers {
  const slots: (Cheer | undefined)[] = [];
  let count = 0;
  let sentAt = -Infinity;
  const show = (racer: number, cheer: number) => {
    slots[count++ % CHEER_SLOTS] = { racer, cheer, at: performance.now(), luck: Math.random() };
  };
  return {
    slots,
    send(cheer) {
      const now = performance.now();
      if (!live || now - sentAt < CHEER_GAP) return;
      sentAt = now;
      live.cheer(cheer);
      show(me, cheer);
    },
    listen: () => live?.onCheer(({ from, cheer }) => show(from, cheer)) ?? (() => {}),
  };
}
