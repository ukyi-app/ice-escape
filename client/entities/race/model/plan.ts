import { ANIMAL_NAMES, type Look, randomLook } from '@core/animals';
import { createRng } from '@core/rng';
import type { RoomCheer, RoomRace } from '@core/room-protocol';

// 방에 모인 기기들을 잇는 줄
export interface Wire {
  // 서버 시각에 맞춘 지금
  now: () => number;
  cheer: (cheer: number) => void;
  onCheer: (listener: (cheer: RoomCheer) => void) => () => void;
}

export interface Racer extends Look {
  name: string;
}

// 이름마다 골라 둔 모습. 고르지 않은 이름은 들어 있지 않다.
export type Looks = Readonly<Record<string, Look>>;

// 경기 하나를 여는 데 필요한 모든 것. 같은 plan 객체를 넘기는 동안은 같은 경기가 이어진다.
export interface RacePlan {
  id: string;
  racers: Racer[];
  seed: number;
  seats: number;
  // 이 화면의 사람이 달리면 몇 번째인지, 구경만 하면 -1
  me: number;
  // 참가자 폰인가. 함께 달리는 진행 화면은 me 가 0 이상이어도 false 다.
  phone: boolean;
  // 참가자 모드에서는 모든 기기가 서버 시각에 맞춰 같은 장면을 본다.
  live: (Wire & { startAt: number }) | null;
  // 이미 본 경기를 다시 보는 것이면, 멈추거나 원하는 데로 옮겨 가며 볼 수 있다.
  replay: boolean;
}

// 고르지 않은 사람에게는 모습을 나눠 준다. 같은 시드면 같은 모습이 나온다.
function dealRacers(names: readonly string[], seed: number, looks: Looks): Racer[] {
  // 경기 난수와 섞이지 않게 따로 뽑는다.
  const rng = createRng(seed ^ 0x2545f491);
  const animals = rng.shuffle(ANIMAL_NAMES.map((_, animal) => animal));
  return names.map((name, i) => {
    // 고른 사람이 있어도 다른 사람의 모습이 바뀌지 않도록 난수는 늘 뽑는다.
    const dealt = { ...randomLook((list) => rng.pick(list)), animal: animals[i % animals.length]! };
    return { ...dealt, ...(Object.hasOwn(looks, name) && looks[name]), name };
  });
}

let localRaces = 0;
export const localPlan = (names: readonly string[], seats: number, seed: number, looks: Looks = {}): RacePlan => ({
  id: 'local-' + ++localRaces,
  racers: dealRacers(names, seed, looks),
  seed,
  seats,
  me: -1,
  phone: false,
  live: null,
  replay: false,
});

// 이 화면에서만 다시 본다. 함께 보던 폰에는 영향을 주지 않는다.
export const replayOf = (plan: RacePlan): RacePlan => ({
  ...plan,
  id: 'replay-' + ++localRaces,
  live: null,
  replay: true,
});

export const roomPlan = (
  race: RoomRace,
  { now, cheer, onCheer }: Wire,
  playerId?: number,
  phone = playerId !== undefined,
): RacePlan => ({
  id: 'room-' + race.id,
  racers: race.roster.map(({ nick, animal, sled, paint }) => ({ name: nick, animal, sled, paint })),
  seed: race.seed,
  seats: race.seats,
  me: race.roster.findIndex((p) => p.id === playerId),
  phone,
  live: {
    startAt: race.startAt,
    now,
    cheer,
    // 방의 자리 번호를 이 경기에서 몇 번째 사람인지로 바꾼다.
    onCheer: (listener) =>
      onCheer(({ from, ...rest }) => {
        const racer = race.roster.findIndex((p) => p.id === from);
        if (racer >= 0) listener({ ...rest, from: racer });
      }),
  },
  replay: false,
});
