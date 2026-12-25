// 탈락 레이스의 규칙. 화면과 무관하며, 같은 입력이면 어느 기기에서나 같은 결과를 낸다.
// 참가자 폰이 시드만 받아 각자 계산하므로 여기서는 Math.sin·pow·exp 처럼
// 브라우저마다 끝자리가 다를 수 있는 함수를 쓰지 않는다(사칙연산과 Math.sqrt 는 안전하다).
import { createRng, type Rng } from './rng';
import { createRoad, type Road } from './road';
import {
  type Action,
  ACTIONS,
  BELL_GAP,
  FIRST_BELL,
  isSeats,
  MAX_BELLS,
  MAX_PLAYERS,
  MAX_SEATS,
  minPlayers,
  WARN,
  BOARDING,
} from './rules';

export const DT = 1 / 60;
const UNPLACED = MAX_PLAYERS + 1;
const BASE = 10.5; // 기본 속도(m/s)
const BODY = { len: 2.3, wide: 1 }; // 썰매 한 대가 차지하는 자리(m)
const LANE = 2.1; // 출발 자리의 좌우 간격(m)
const ROW = 2.7; // 출발 자리의 앞뒤 간격(m)
// 앞이 막혀 속도를 eager(m/s)만큼 못 내면 앞 썰매를 들이받아 밀치고, 둘이 좌우로 갈라진 틈으로 빠져나간다.
// half: 가운데에서 갈라지는 거리(m), push·give: 빠져나가는 쪽이 얻고 밀린 쪽이 잃는 속도(m/s), gain: 갈라지는 빠르기,
// tight: 남과 겹쳐도 되는 폭(m), near: 앞 썰매까지의 거리(m)
const BARGE = { eager: 3, time: 1.6, half: 0.62, push: 5, give: 2, gain: 4, tight: 0.75, near: 1.2 };
const FILTER = 40; // 이보다 많으면 출발 직후에 줄 사이 틈으로 빠져나간다(명)
const SIGHT = 14; // 빈 길을 살피는 거리(m)
const SHIFTS = [0, -1.05, 1.05, -2.1, 2.1, -3.2, 3.2, -4.5, 4.5]; // 옮겨 갈지 견주어 보는 옆자리(m)
const SPRINT = { race: 105, alone: 60 }; // 마지막 종이 울린 뒤 구조선까지 남는 거리(m). 혼자 남으면 겨룰 상대가 없어 짧게 끝낸다.
const FINAL = { least: 2, most: 4 }; // 마지막 질주에 자리보다 이만큼 더 남기려 한다(명).
// 구조선을 놓친 사람들. speed: 달려오는 빠르기(m/s), brake: 멈추려고 줄이는 정도(m/s²), front: 결승선 너머 맨 앞줄이 서는 곳, each·wide: 앞뒤와 좌우 간격(m)
const MISS = { speed: 18, brake: 13, front: 2.6, each: 2.9, wide: 2.4 };
// 그들이 선 얼음까지 다 무너지는 모양. after: 모두 배에 뛰어오르기 시작한 뒤 기다리는 시간(초), speed: 무너져 오는 빠르기(m/s), past: 비워 둔 얼음 너머까지 가는 거리,
// step: 얼음이 깨지는 간격, deep: 발밑이 이만큼 무너지면 빠진 것으로 본다(m)
const CRUMBLE = { after: 0.9, speed: 15, past: 9, step: 3, deep: 3 };
const PARK = { last: 6.4, each: 2.4, least: 3, near: 0.05 }; // 결승선을 넘어 줄지어 서는 자리(m): 꼴찌의 자리, 한 명마다 더 가는 거리, 적어도 비워 두는 자리 수, 다 왔다고 보는 거리(m)
const LIMP = { slow: 0.3, crowd: 0.2, from: 40, to: 120 }; // 기절한 썰매가 미끄러지는 빠르기(기본 속도의 비율). 붐빌수록 더 미끄러져 뒷길을 덜 막는다.
const SINK = 8; // 빠진 사람보다 이만큼 앞까지 무너져야 다 가라앉는다(m)
const BUMP = 45; // 앞 썰매에 닿았을 때 속도가 줄어드는 정도(m/s²)
const ROW_GAP = 26; // 얼음 수정 줄 사이 거리(m)
const DUEL = { from: 6, most: 5, past: 0.3 }; // 막판 추격이 시작되는 때(종까지 남은 초), 가장 센 정도(m/s), 탈락선을 이만큼 넘어서려 한다(m)
const KEEP = { first: 0.45, least: 0.3, most: 0.85 }; // 종 하나에 살아남는 비율. 첫 종이 너무 크면 뒷줄이 따라붙기도 전에 진다.
// 탈락선이 달리는 모양. back: 출발할 때와 종이 울린 뒤에 맨 뒷사람보다 뒤처진 거리(m), beside: 선의 앞뒤로 이만큼의 사람과 빠르기를 맞춘다(명), gain·chase: 놓으려던 자리로 다가가는 정도와
// 가장 빠른 정도(m/s), ease: 빠르기가 바뀌는 정도, surge: 경고가 시작된 뒤 무리보다 빠르거나 느린 정도(m/s), sparse: 이보다 적게 남으면 surge 를 키운다(명)
const CUT = {
  back: { start: 14, bell: 8 },
  beside: 3,
  gain: 0.9,
  chase: 6.5,
  ease: 4,
  surge: { least: -2.2, most: 2.4 },
  sparse: 16,
};
const TOSS = { v: 19, end: 2.5, clear: 0.35, gap: 0.6, skin: 0.55, shove: 0.7, shore: 10 }; // 눈덩이에 튕길 때와 내려앉을 때의 속도(m/s), 길을 비키는 시간(초), 눈덩이와 벌리는 틈(m)
// skin: 눈덩이 겉면에서 썰매 가운데까지(m), shove: 한 스텝에 밀려나는 가장 먼 거리(m)
// shore: 결승선 앞 이만큼에서 눈덩이가 부서진다(m). 여기서 튕기면 결승선 너머 줄지어 설 자리를 지나친다.
const SHUFFLE = 10; // 출발한 뒤 줄이 뒤섞이는 시간(초)

export interface Flight {
  kind: 'whale' | 'ring' | 'toss';
  from: number;
  to: number;
  v: number; // 뜰 때의 속도(m/s)
  end: number; // 내려앉을 때의 속도(m/s)
  lat: number; // 뜬 자리
  aside: number; // 나는 동안 옆으로 밀려나는 거리(m)
  at: number;
  until: number;
}

export interface Spot {
  s: number;
  lat: number;
}

export interface Runner extends Spot {
  id: number;
  home: number; // 출발 직후 뒤섞일 때 무리 안에서 가려는 자리(m)
  bargeAt: number; // 다시 밀칠 수 있는 때
  bargeUntil: number; // 밀치거나 밀려나는 동작이 끝나는 때
  barging: boolean; // 밀치는 쪽이면 참, 밀려나는 쪽이면 거짓
  // 직전 스텝의 위치. 화면은 두 위치 사이를 보간해 그린다.
  ps: number;
  pl: number;
  latTo: number;
  v: number;
  vl: number; // 옆으로 움직이는 속도
  pace: number;
  paceTo: number;
  paceAt: number;
  steerAt: number;
  stunUntil: number;
  stunFor: number;
  safeUntil: number;
  // 공중에 뜬 동안에는 from 에서 to 까지 날아가고 아무것에도 닿지 않는다.
  air: Flight | null;
  hookTo: number;
  hookUntil: number;
  snowUntil: number;
  ring: boolean;
  out: number; // 몇 번째 종에 빠졌는지. 0 이면 살아 있다.
  place: number; // 최종 등수. 0 이면 아직 정해지지 않았다.
  missed: boolean; // 끝까지 살아남았지만 구조선에 자리가 없었는가
}
export interface Crystal extends Spot {
  readyAt: number;
}
export interface Snowball extends Spot {
  by: number;
  until: number;
  size: number;
  hits: number; // 지금까지 맞힌 사람 수
}
export interface Wall extends Spot {
  by: number;
  at: number;
  until: number;
}

export type GameEvent =
  | { type: 'pick'; runner: number; s: number; lat: number }
  | { type: 'use'; action: Action; runner: number; target: number; hits: number[] }
  | { type: 'hit'; by: 'snowball' | 'wall' | 'slip'; runner: number; from: number }
  | { type: 'barge'; runner: number; target: number }
  | { type: 'bell'; bell: number; out: number[]; saved: number[]; cut: number; left: number }
  | { type: 'finish'; runner: number; place: number }
  // 순위가 정해진 뒤 남은 얼음이 s 까지 무너졌다.
  | { type: 'crumble'; s: number }
  | { type: 'splash'; runner: number };

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

// 종이 몇 번 울릴지 정한다. 사람이 많은데 종까지 적으면 매번 한계까지 쓸려 나가 오히려 뻔해진다.
function countBells(count: number, seats: number, rng: Rng): number {
  // 종 하나에 두 명꼴은 있어야, 몇 명이 빠질지 달라질 수 있다.
  const most = clamp(Math.ceil((count - seats) / 2), 1, MAX_BELLS);
  return most > 3 ? most - rng.int(count > 60 ? 2 : 3) : most;
}

// 이번 종에 적어도 남겨 둘 인원. 남은 종마다 빠질 사람을 남기고, 넉넉하면 마지막 질주에서 겨룰 사람도 남긴다.
const reserve = (n: number, seats: number, left: number) => {
  const spare = seats + left;
  return Math.max(spare + clamp(n - spare - 3, 0, FINAL.least), Math.ceil(n * KEEP.least));
};

// 탈락선을 몇 명 뒤에 놓을지 무작위로 정한다. 한두 명만 걸리기도 하고 절반 넘게 걸리기도 한다. left: 이번 종 뒤에 남은 종
function aimAt(n: number, seats: number, left: number, keep: number, rng: Rng): number {
  // 마지막 종까지 울려도 자리보다 몇 명 많이 남아, 구조선 앞에서 한 번 더 겨룬다.
  let most = seats + FINAL.least + rng.int(FINAL.most - FINAL.least + 1);
  // 한 번에 KEEP.least 밑으로 줄지 않고도 거기에 닿아야 한다.
  for (let i = 0; i < left; i++) most /= KEEP.least;
  return clamp(Math.round(n * keep), Math.min(seats + FINAL.least + left, n - 1), Math.min(n - 1, Math.floor(most)));
}

export interface Sim {
  readonly count: number;
  readonly seats: number;
  readonly road: Road;
  readonly bells: number; // 종이 모두 몇 번 울리는지
  // 결승선 너머로 비워 두는 얼음(m). 오른 사람이 등수대로 줄지어 선다.
  readonly parking: number;
  readonly runners: readonly Runner[];
  // 살아 있는 사람만, 앞선 순서
  order: Runner[];
  crystals: Crystal[];
  balls: Snowball[];
  walls: Wall[];
  t: number;
  bell: number; // 지금까지 울린 종의 수
  bellAt: number; // 다음 종이 울릴 시각. 더 울릴 종이 없으면 Infinity
  // 마지막으로 종이 울린 때와 그때 무너진 자리
  rang: { readonly at: number; readonly cut: number };
  cut: number; // 탈락선. 지금 종이 울리면 여기 뒤가 무너진다. 더 울릴 종이 없으면 -Infinity
  front: number; // 얼음이 무너진 곳
  finish: number; // 구조선이 선 곳. 마지막 종이 울리기 전에는 Infinity
  readonly finished: Runner[];
  over: boolean;
  endedAt: number;
  crumbleAt: number; // 남은 얼음까지 다 무너지기 시작하는 때. 구조선을 놓친 사람이 없으면 Infinity
  step(): GameEvent[];
  timeScale(): number;
  // 탈락선 앞에 있는 인원. 마지막 종이 울린 뒤에는 구조선의 자리 수다.
  keep(): number;
}

export interface SimOptions {
  count: number;
  seats: number;
  seed: number;
}

export function createSim({ count, seats, seed }: SimOptions): Sim {
  if (!isSeats(seats)) throw new RangeError(`자리는 1개부터 ${MAX_SEATS}개까지예요`);
  if (!Number.isInteger(count) || count < minPlayers(seats))
    throw new RangeError(`참가자는 ${minPlayers(seats)}명 이상이어야 해요`);
  const rng = createRng(seed);
  const road = createRoad(count);
  const lanes = Math.max(3, Math.floor((road(0) * 2) / LANE));
  // 사람이 적을수록 세게 따라붙어야 탈락선 싸움이 이어진다.
  const chase = 70 + count * 0.65;

  const depth = Math.floor((count - 1) / lanes) * ROW;

  const runners: Runner[] = [];
  rng.shuffle(Array.from({ length: count }, (_, i) => i)).forEach((id, slot) => {
    const lat = ((slot % lanes) - (lanes - 1) / 2) * LANE;
    const row = Math.floor(slot / lanes) * ROW;
    const s = -2 - row;
    // 붐비면 뒷줄이 앞줄을 뚫을 수 없으므로, 출발하자마자 저마다 무작위로 뽑은 줄로 옮겨 가며 뒤섞인다.
    // 뒷줄일수록 앞사람에게 더 막히므로 그만큼 더 앞을 노리게 한다.
    const crowd = clamp((count - 60) / 140, 0, 1);
    const push = count < FILTER ? 1.4 : 0.75 - crowd * 0.15 + ((0.7 + crowd * 0.4) * row) / depth;
    const drift = row * push - rng.range(0, depth) * (1 + crowd * 0.1);
    // 빠져나갈 사람은 홀짝 줄이 서로 반대쪽 틈으로 갈라져, 처음부터 부딪히지 않는다.
    const eager = count >= FILTER && drift > ROW * 0.8;
    const lean = Math.floor(slot / lanes) % 2 ? 0.1 : -0.1;
    runners[id] = {
      id,
      home: s + drift,
      bargeAt: 0,
      bargeUntil: 0,
      barging: false,
      s,
      lat,
      ps: s,
      pl: lat,
      latTo: eager ? lat + lean : lat,
      v: 0,
      vl: 0,
      pace: 1,
      paceTo: 1,
      paceAt: 0,
      steerAt: eager ? 0 : rng.range(0.6, 2),
      stunUntil: 0,
      stunFor: 1,
      safeUntil: 0,
      air: null,
      hookTo: -1,
      hookUntil: 0,
      snowUntil: 0,
      ring: false,
      out: 0,
      place: 0,
      missed: false,
    };
  });

  let events: GameEvent[] = [];
  let nextRow = 30;
  let frontTo = 0;
  let frontSpeed = 0;
  let pack = 0; // 무리 전체가 나아간 거리(m)
  let aim = 0; // 탈락선을 놓을 때 그 앞에 두려는 인원
  let standing = count; // 지금 탈락선 앞에 있는 인원
  let cutSpeed = 0;
  let caughtUp = false; // 탈락선이 무리의 맨 뒤를 따라잡았는가
  let surge = 0; // 종이 울리기 직전 탈락선이 무리보다 얼마나 빨리 달리는지(m/s)
  let surgeAt = 0; // surge 를 다시 뽑을 때
  const sim: Sim = {
    count,
    seats,
    road,
    parking: PARK.last + PARK.each * Math.max(PARK.least, seats),
    runners,
    order: [...runners],
    crystals: [],
    balls: [],
    walls: [],
    t: 0,
    bell: 0,
    bells: countBells(count, seats, rng),
    bellAt: FIRST_BELL,
    rang: { at: -Infinity, cut: 0 },
    cut: -Infinity,
    front: Math.min(...runners.map((r) => r.s)) - 14,
    finish: Infinity,
    finished: [],
    over: false,
    endedAt: 0,
    crumbleAt: Infinity,
    step,
    timeScale,
    keep: () => Math.min(standing, sim.order.length),
  };
  frontTo = sim.front;
  rank();
  const stands = new Map<Runner, Spot>(); // 구조선을 놓친 사람이 멈춰 설 자리
  layCut(KEEP.first, CUT.back.start);

  function rank() {
    sim.order.sort((a, b) => (a.place || UNPLACED) - (b.place || UNPLACED) || b.s - a.s || a.id - b.id);
  }

  // 앞에서 keep 번째 사람 바로 뒤
  function behind(keep: number) {
    const last = sim.order[keep - 1]!.s;
    return (last + (sim.order[keep]?.s ?? last - ROW)) / 2;
  }

  // 다음 종에 쓸 탈락선을 모두의 뒤에 놓는다. 거기서부터 달려 살아 있는 사람들을 뒤쫓는다.
  function layCut(least: number, back: number) {
    sim.cut = sim.order.at(-1)!.s - back;
    aim = aimAt(sim.order.length, seats, sim.bells - sim.bell - 1, rng.range(least, KEEP.most), rng);
    standing = sim.order.length;
    caughtUp = false;
  }

  // 탈락선은 사람을 따라다니지 않고 제 속도로 달린다. 그래서 종이 울리는 순간까지 몇 명이 빠질지 정해지지 않는다.
  function runCut() {
    const n = sim.order.length;
    const warned = sim.bellAt - sim.t < WARN;
    const beside = sim.order
      .slice(Math.max(0, standing - CUT.beside), standing + CUT.beside)
      .filter((r) => !r.air && sim.t >= r.stunUntil);
    const flow = beside.length ? beside.reduce((sum, r) => sum + r.v, 0) / beside.length : BASE;
    if (sim.t >= surgeAt) {
      // 밀려왔다 물러났다 한다. 적게 남으면 서로 멀찍이 떨어져 있어, 선이 더 크게 움직여야 뒤바뀐다.
      surge = rng.range(CUT.surge.least, CUT.surge.most) * clamp(CUT.sparse / n, 1, 2);
      surgeAt = sim.t + rng.range(0.5, 1.1);
    }
    // 아직 못 따라잡았으면 경고가 뜬 뒤에도 마저 쫓아간다. 한 번에 당겨 놓으면 선이 튀어 보인다.
    const drift = warned && caughtUp ? surge : clamp((behind(aim) + 0.4 - sim.cut) * CUT.gain, -CUT.chase, CUT.chase);
    cutSpeed += (flow + drift - cutSpeed) * CUT.ease * DT;
    const least = reserve(n, seats, sim.bells - sim.bell - 1);
    // 따라잡은 뒤로는 맨 뒤 한 명이 늘 걸린다. 다만 자리보다 딱 한 명 많으면 놓아주기도 해서, 그 한 자리를 구조선 앞에서 겨룬다.
    const most = n === seats + 1 ? n : n - 1;
    caughtUp ||= sim.cut >= behind(most);
    sim.cut = clamp(sim.cut + cutSpeed * DT, caughtUp ? behind(most) : -Infinity, behind(least));
    standing = clamp(sim.order.filter((r) => r.s >= sim.cut).length, least, caughtUp ? most : n);
  }

  function stun(r: Runner, seconds: number): boolean {
    if (r.air || r.place || sim.t < r.safeUntil) return false;
    r.stunUntil = sim.t + seconds;
    r.stunFor = seconds;
    r.safeUntil = r.stunUntil + 1.4;
    r.hookUntil = 0;
    return true;
  }

  // 눈덩이에 맞으면 앞으로 튕겨 오르며 눈덩이가 굴러갈 길 밖으로 밀려난다. 막 풀려난 사람은 튕기기만 하고 기절하지 않는다.
  function toss(r: Runner, b: Snowball): boolean {
    const { toss: time, grow, stun: dazed } = ACTIONS.snowball;
    const edge = road(r.s);
    const clear = b.size + grow * time + BODY.wide / 2 + TOSS.gap;
    let way = r.lat > b.lat || (r.lat === b.lat && r.id % 2) ? 1 : -1;
    if (Math.abs(b.lat + way * clear) > edge) way = -way;
    const hurt = stun(r, dazed);
    if (hurt) {
      r.stunUntil += time;
      r.safeUntil += time;
    }
    r.hookUntil = r.vl = 0;
    r.air = {
      ...takeOff(r, 'toss', r.s + ((TOSS.v + TOSS.end) / 2) * time, time),
      v: TOSS.v,
      end: hurt ? TOSS.end : BASE,
      aside: clamp(b.lat + way * clear, -edge, edge) - r.lat,
    };
    return hurt;
  }

  // 뒤처질수록 따라잡는 액션이, 앞설수록 지키는 액션이 잘 나온다.
  function roll(r: Runner): Action {
    const rel = sim.order.indexOf(r) / Math.max(1, sim.order.length - 1);
    // 튜브가 너무 많이 풀리면 빠지는 사람이 모자라 종을 더 울려야 한다.
    const spare = sim.order.filter((o) => o.ring).length * 4 < sim.order.length;
    const weights: [Action, number][] = [
      ['whale', 4 + 14 * rel],
      ['hook', rel === 0 ? 0 : 8 + 10 * rel],
      ['snowball', rel === 0 ? 0 : 16],
      ['blizzard', rel === 0 ? 0 : 3 + 9 * rel],
      ['wall', 3 + 9 * (1 - rel)],
      // 더 울릴 종이 없으면 튜브는 쓸모가 없다.
      ['ring', r.ring || sim.finish < Infinity || !spare ? 0 : 4],
    ];
    let left = rng.next() * weights.reduce((sum, [, w]) => sum + w, 0);
    for (const [action, w] of weights) {
      left -= w;
      if (left < 0) return action;
    }
    return 'wall';
  }

  function act(r: Runner, action: Action) {
    const t = sim.t;
    const used = { type: 'use', action, runner: r.id, target: -1, hits: [] as number[] } as const;
    switch (action) {
      case 'whale':
        r.air = takeOff(r, 'whale', Math.min(r.s + ACTIONS.whale.reach, sim.finish), ACTIONS.whale.time);
        break;
      case 'hook': {
        const ahead = sim.order.filter((o) => !o.air && !o.place && o.s > r.s + 5 && o.s < r.s + ACTIONS.hook.range);
        if (!ahead.length) return act(r, 'whale');
        const prey = rng.pick(ahead);
        r.hookTo = prey.id;
        r.hookUntil = t + ACTIONS.hook.time;
        events.push({ ...used, target: prey.id });
        return;
      }
      case 'snowball':
        sim.balls.push({
          by: r.id,
          s: r.s + 2,
          lat: r.lat,
          until: t + ACTIONS.snowball.time,
          size: ACTIONS.snowball.size,
          hits: 0,
        });
        break;
      case 'blizzard': {
        const hits = sim.order.filter((o) => !o.air && !o.place && o.s > r.s + 1 && o.s < r.s + ACTIONS.blizzard.range);
        for (const o of hits) o.snowUntil = t + ACTIONS.blizzard.time;
        events.push({ ...used, hits: hits.map((o) => o.id) });
        return;
      }
      case 'wall':
        sim.walls.push({
          by: r.id,
          s: r.s - 3,
          lat: clamp(r.lat, 2 - road(r.s), road(r.s) - 2),
          at: t,
          until: t + ACTIONS.wall.time,
        });
        break;
      case 'ring':
        r.ring = true;
    }
    events.push(used);
  }

  // 앞사람에게 부딪히지 않고 낼 수 있는 속도
  function roomAhead(r: Runner, k: number): number {
    for (let j = k - 1; j >= 0; j--) {
      const o = sim.order[j]!;
      const gap = o.s - r.s - BODY.len;
      if (gap > 3) break;
      if (o.air || o.place || o.s <= r.s || Math.abs(o.lat - r.lat) > BODY.wide * 0.9) continue;
      return Math.max(0, o.v + gap * 2.5);
    }
    return Infinity;
  }

  // 양옆이 막혀 비켜 갈 수 없는가
  function boxedIn(r: Runner): boolean {
    const edge = road(r.s);
    let left = r.lat - LANE < -edge;
    let right = r.lat + LANE > edge;
    for (const o of sim.order) {
      if (o === r || o.air || o.place || Math.abs(o.s - r.s) > BODY.len * 1.5) continue;
      const d = o.lat - r.lat;
      if (d < 0 && d > -LANE) left = true;
      if (d > 0 && d < LANE) right = true;
    }
    return left && right;
  }

  // at, lat 에 섰을 때 둘을 뺀 남들과 가장 많이 겹치는 폭(m)
  function squeeze(at: number, lat: number, r: Runner, o: Runner): number {
    let most = 0;
    for (const q of sim.order) {
      if (q === r || q === o || q.air || q.place || Math.abs(q.s - at) > BODY.len) continue;
      most = Math.max(most, BODY.wide - Math.abs(q.lat - lat));
    }
    return most;
  }

  // 앞 썰매를 들이받아 옆으로 밀치고 그 사이로 빠져나간다. 둘 다 한 번 정한 쪽을 끝까지 지킨다.
  function barge(r: Runner, k: number) {
    const t = sim.t;
    r.bargeAt = t + 0.2;
    let o: Runner | undefined;
    for (let j = k - 1; j >= 0 && !o; j--) {
      const q = sim.order[j]!;
      if (q.s - r.s - BODY.len > BARGE.near) break;
      if (!q.air && !q.place && q.s > r.s && Math.abs(q.lat - r.lat) <= BODY.wide * 0.9) o = q;
    }
    if (!o || t < o.bargeUntil || t < o.stunUntil) return;
    const edge = Math.min(road(r.s), road(o.s)) - BARGE.half;
    const mid = clamp((r.lat + o.lat) / 2, -edge, edge);
    const near = r.lat >= o.lat ? 1 : -1;
    let best = Infinity;
    let way = near;
    for (const side of [near, -near]) {
      const [mine, theirs] = [mid + side * BARGE.half, mid - side * BARGE.half];
      const tight = Math.max(squeeze(r.s, mine, r, o), squeeze(o.s, mine, r, o), squeeze(o.s, theirs, r, o));
      const cost = tight + Math.abs(mine - r.lat) * 0.1;
      if (cost < best) [best, way] = [cost, side];
    }
    if (best > BARGE.tight) return;
    r.latTo = mid + way * BARGE.half;
    o.latTo = mid - way * BARGE.half;
    r.barging = true;
    o.barging = false;
    r.bargeUntil = o.bargeUntil = r.steerAt = o.steerAt = t + BARGE.time;
    events.push({ type: 'barge', runner: r.id, target: o.id });
  }

  // 붐비는 출발에서 앞으로 갈 사람은 줄과 줄 사이의 틈으로, 물러날 사람은 제 줄로 모인다.
  function filterLane(r: Runner): number {
    const ahead = r.home + pack - r.s > ROW * 0.8;
    const base = ((lanes - 1) / 2) * LANE + (ahead ? LANE / 2 : 0);
    // 첫 스텝에는 미리 기울여 둔 쪽의 틈을 고른다.
    const lane = Math.round(((sim.t <= DT ? r.latTo : r.lat) + base) / LANE);
    return clamp(lane * LANE - base, -road(r.s), road(r.s));
  }

  const wallAhead = (r: Runner) =>
    sim.walls.some((w) => w.s > r.s && w.s - r.s < SIGHT && Math.abs(w.lat - r.lat) < ACTIONS.wall.wide / 2 + 0.6);

  // 바로 옆이나 조금 뒤에 있는 사람이 그 자리를 차지하고 있는가
  function besideTaken(r: Runner, k: number, lat: number): boolean {
    for (let j = k + 1; j < sim.order.length; j++) {
      const o = sim.order[j]!;
      if (r.s - o.s > BODY.len) return false;
      if (Math.abs(o.lat - lat) < BODY.wide) return true;
    }
    return false;
  }

  // 옆자리를 견주어 앞이 가장 트인 쪽을 고른다.
  function chooseLane(r: Runner, k: number): number {
    const edge = road(r.s + 6);
    const greedy = rng.next() < 0.55;
    const careful = rng.next() < 0.6;
    const wide = ACTIONS.wall.wide / 2 + 0.6;
    let best = r.lat;
    let bestScore = -Infinity;
    for (const shift of SHIFTS) {
      const lat = r.lat + shift;
      if (Math.abs(lat) > edge) continue;
      let free = SIGHT;
      for (let j = k - 1; j >= 0; j--) {
        const o = sim.order[j]!;
        const gap = o.s - r.s;
        if (gap > free) break;
        if (!o.air && !o.place && Math.abs(o.lat - lat) < BODY.wide) free = Math.max(0, gap);
      }
      if (shift && besideTaken(r, k, lat)) free = 0;
      if (careful) {
        for (const w of sim.walls) {
          if (w.s > r.s && w.s - r.s < free && Math.abs(w.lat - lat) < wide) free = w.s - r.s;
        }
      }
      let score = free - Math.abs(shift) * 0.9 + rng.range(0, 3);
      if (greedy) {
        const near = (c: Crystal) =>
          sim.t >= c.readyAt && c.s > r.s + 4 && c.s < r.s + 26 && Math.abs(c.lat - lat) < 1.1;
        if (sim.crystals.some(near)) score += 6;
      }
      if (score > bestScore) {
        best = lat;
        bestScore = score;
      }
    }
    return best;
  }

  const takeOff = (r: Runner, kind: Flight['kind'], to: number, time: number, at = sim.t): Flight => ({
    kind,
    from: r.s,
    to,
    v: r.v,
    end: BASE,
    lat: r.lat,
    aside: 0,
    at,
    until: at + time,
  });

  // 내려앉을 자리로 누가 들어오면 비켜 갈 쪽(-1, 1)을 돌려준다. 비어 있으면 0
  function aside(r: Runner, to: number, left: number): number {
    for (const o of sim.order) {
      if (o === r || o.place) continue;
      const s = o.air ? o.air.to + BASE * (left + sim.t - o.air.until) : o.s + o.v * left;
      if (Math.abs(s - to) > BODY.len || Math.abs(o.lat - r.lat) > BODY.wide) continue;
      return r.lat > o.lat || (r.lat === o.lat && r.id > o.id) ? 1 : -1;
    }
    return 0;
  }

  // 뜰 때의 속도로 떠서 정해진 속도로 내려앉는다. 속도가 이어지지 않으면 뜨고 내리는 순간 튀어 보인다.
  function glide(r: Runner, { kind, from, to, v, end, lat, aside: push, at, until }: Flight) {
    const time = until - at;
    const p = Math.min(1, (sim.t - at) / time);
    const q = 1 - p;
    r.s = from + (to - from) * p * p * (3 - 2 * p) + time * p * q * (v * q - end * p);
    if (kind === 'toss') {
      const left = Math.max(0, 1 - (sim.t - at) / TOSS.clear);
      r.lat = r.latTo = lat + push * (1 - left * left);
    }
    if (sim.t >= until) {
      r.s = to + end * (sim.t - until);
      r.air = null;
      r.v = end;
      r.steerAt = sim.t;
      r.safeUntil = Math.max(r.safeUntil, sim.t + 0.5);
    } else if (kind !== 'toss' && sim.t - at > 0.2) r.lat += aside(r, to, until - sim.t) * 3 * DT;
    // 나는 동안에도 길이 좁아지므로, 내려앉을 때 길 안에 있게 한다.
    r.lat = clamp(r.lat, -road(r.s), road(r.s));
  }

  function drive(r: Runner, k: number, lead: number, dragged: ReadonlySet<number>) {
    const t = sim.t;
    if (r.air) return glide(r, r.air);
    const stunned = t < r.stunUntil;
    if (t >= r.paceAt) {
      r.paceTo = rng.range(0.84, 1.16);
      r.paceAt = t + rng.range(0.8, 2.2);
    }
    r.pace += (r.paceTo - r.pace) * 1.8 * DT;

    let target = BASE * r.pace * (1 + clamp((lead - r.s) / chase, 0, 0.32));
    if (t < SHUFFLE) target += clamp((r.home + pack - r.s) / Math.max((SHUFFLE - t) * 0.5, 1.5), -7, 12);
    // 탈락선 뒤에 있으면 종이 울리기 직전에 온 힘을 다한다.
    const toBell = sim.bellAt - t;
    if (toBell < WARN && r.s < sim.cut) target *= 1.09;
    // 적게 남으면 간격이 벌어져 결과가 미리 보인다. 그래서 종이 울릴 때쯤 탈락선을 따라잡을 만큼 더 달린다.
    if (toBell < DUEL.from && r.s < sim.cut) {
      const duel = clamp((16 - sim.order.length) / 8, 0, 1);
      target += duel * Math.min(DUEL.most, (sim.cut + DUEL.past - r.s) / Math.max(toBell, 0.5));
    }
    if (t < r.snowUntil) target *= ACTIONS.blizzard.slow;
    if (dragged.has(r.id)) target *= ACTIONS.hook.drag;
    if (t < r.hookUntil) {
      const prey = runners[r.hookTo]!;
      if (prey.out || prey.place || prey.air || prey.s - r.s < 1.5) {
        r.hookUntil = 0;
      } else {
        target *= ACTIONS.hook.pull;
        r.latTo = prey.lat;
      }
    }
    if (stunned) {
      const crowd = clamp((sim.order.length - LIMP.from) / (LIMP.to - LIMP.from), 0, 1);
      target = BASE * (LIMP.slow + crowd * LIMP.crowd);
    } else if (t >= r.hookUntil) {
      if (t < r.bargeUntil) target += r.barging ? BARGE.push : -BARGE.give;
      const room = roomAhead(r, k);
      // 붐비는 출발에서 밀치기까지 하면 앞줄이 뒷줄을 막아 앞자리가 유리해진다.
      const free = t >= SHUFFLE || count < FILTER;
      const stuck = target > room + BARGE.eager && (t < r.bargeUntil ? r.barging : boxedIn(r));
      if (free && t >= r.bargeAt && stuck) barge(r, k);
      target = Math.min(target, room);
    }
    const bargingOut = t < r.bargeUntil && r.barging;
    r.v += clamp(target - r.v, -13 * DT, (target > BASE * 1.4 || bargingOut ? 16 : 7) * DT);

    if (!stunned) {
      if (t > 3 && rng.next() < (0.25 / Math.max(sim.order.length, 12)) * DT && stun(r, 1)) {
        events.push({ type: 'hit', by: 'slip', runner: r.id, from: -1 });
      }
      if (t >= r.steerAt) {
        // 한 번 정한 길은 잠시 지킨다. 매 순간 다시 고르면 붐빌 때 좌우로 떤다.
        r.steerAt = t + rng.range(0.6, 1.4);
        const filtering = count >= FILTER && t < SHUFFLE && !wallAhead(r);
        if (t >= r.hookUntil) r.latTo = filtering ? filterLane(r) : chooseLane(r, k);
      }
    }
    const edge = road(r.s);
    const reach = 0.8 + r.v * 0.17;
    const side = stunned
      ? 0
      : clamp((clamp(r.latTo, -edge, edge) - r.lat) * (t < r.bargeUntil ? BARGE.gain : 1.8), -reach, reach);
    r.vl += clamp(side - r.vl, -8 * DT, 8 * DT);
    r.lat = clamp(r.lat + r.vl * DT, -edge, edge);
    r.s += r.v * DT;
  }

  // 몸이 겹친 둘을 떼어 놓는다. 나란하면 옆으로, 앞뒤면 뒷사람이 물러난다.
  function contacts() {
    const list = sim.order.filter((r) => !r.air && !r.place).toSorted((a, b) => b.s - a.s || a.id - b.id);
    for (let i = 0; i < list.length; i++) {
      const front = list[i]!;
      for (let j = i + 1; j < list.length; j++) {
        const back = list[j]!;
        const long = BODY.len - (front.s - back.s);
        if (long <= 0) break;
        const d = back.lat - front.lat;
        const wide = BODY.wide - Math.abs(d);
        if (wide <= 0) continue;
        const pulling = sim.t < back.hookUntil;
        if (!pulling && long / BODY.len < wide / BODY.wide) {
          back.v = Math.max(Math.min(back.v, front.v + 0.5), back.v - BUMP * DT);
          back.s -= Math.min(long * 0.2, 1.5 * DT);
          continue;
        }
        const side = d > 0 || (d === 0 && back.id > front.id) ? 1 : -1;
        const push = Math.min(wide * 0.3, 2.2 * DT);
        const apart = (r: Runner, way: 1 | -1) => {
          const edge = road(r.s);
          r.lat = clamp(r.lat + way * push, -edge, edge);
          // 상대 쪽으로 가던 것을 멈춘다. 그대로 두면 밀려났다 다시 붙기를 되풀이한다.
          if (r.vl * way < 0) r.vl = 0;
          if ((r.latTo - r.lat) * way < 0) r.latTo = r.lat;
        };
        apart(back, side);
        apart(front, side === 1 ? -1 : 1);
      }
    }
  }

  // 튕기는 사람이 굴러오는 눈덩이에 파묻히지 않게 겉면까지 밀어낸다. 길 가장자리라 옆으로 못 비키면 앞으로 민다.
  function shed(r: Runner, air: Flight, b: Snowball) {
    const reach = b.size + TOSS.skin;
    const ahead = r.s - b.s;
    const beside = r.lat - b.lat;
    if (ahead * ahead + beside * beside >= reach * reach) return;
    const way = (beside || air.aside) < 0 ? -1 : 1;
    const edge = road(r.s);
    const lat = clamp(b.lat + way * Math.sqrt(reach * reach - ahead * ahead), -edge, edge);
    const dl = clamp(lat - r.lat, -TOSS.shove, TOSS.shove);
    const left = lat - b.lat;
    const ds = clamp(b.s + Math.sqrt(Math.max(0, reach * reach - left * left)) - r.s, 0, TOSS.shove);
    r.lat += dl;
    air.lat += dl;
    if (Math.abs(lat) < edge) return;
    r.s += ds;
    air.from += ds;
    air.to += ds;
  }

  function hazards() {
    const t = sim.t;
    for (const b of sim.balls) {
      b.s += ACTIONS.snowball.speed * DT;
      b.size += ACTIONS.snowball.grow * DT;
      for (const r of sim.order) {
        if (r.id === b.by || r.place) continue;
        if (r.air?.kind === 'toss') shed(r, r.air, b);
        if (r.air) continue;
        if (Math.abs(r.s - b.s) > b.size + 0.8 || Math.abs(r.lat - b.lat) > b.size + 0.5) continue;
        if (toss(r, b)) events.push({ type: 'hit', by: 'snowball', runner: r.id, from: b.by });
        if (++b.hits < ACTIONS.snowball.hits) continue;
        b.until = t;
        break;
      }
    }
    // 맞닿은 눈덩이는 큰 쪽만 남는다. 둘 사이에 낀 사람은 어느 쪽으로도 비킬 수 없다.
    sim.balls = sim.balls.filter(
      (b) =>
        t < b.until &&
        b.s < sim.finish - TOSS.shore &&
        !sim.balls.some(
          (o) =>
            o.size > b.size &&
            t < o.until &&
            (o.s - b.s) ** 2 + (o.lat - b.lat) ** 2 < (o.size + b.size + BODY.len) ** 2,
        ),
    );
    // 누가 닿든 벽은 그 자리에서 깨진다. 남겨 두면 썰매가 벽을 뚫고 지나간다.
    sim.walls = sim.walls.filter((w) => {
      if (t >= w.until) return false;
      // 눈덩이는 벽을 부수고 함께 부서진다.
      const ball = sim.balls.find(
        (b) => Math.abs(b.s - w.s) < b.size && Math.abs(b.lat - w.lat) < ACTIONS.wall.wide / 2 + b.size * 0.5,
      );
      if (ball) {
        ball.until = t;
        return false;
      }
      if (t - w.at < 0.3) return true;
      const touching = sim.order.filter(
        (r) =>
          !r.air &&
          !r.place &&
          r.id !== w.by &&
          r.s >= w.s - 1.4 &&
          r.s <= w.s + 0.4 &&
          Math.abs(r.lat - w.lat) <= ACTIONS.wall.wide / 2 + 0.4,
      );
      for (const r of touching) {
        if (stun(r, ACTIONS.wall.stun)) events.push({ type: 'hit', by: 'wall', runner: r.id, from: w.by });
      }
      return !touching.length;
    });
  }

  function pickups(lead: number) {
    while (nextRow < lead + 70 && nextRow < sim.finish - 30) {
      const n = clamp(Math.round(sim.order.length / 24) + 2, 2, 6);
      const shift = rng.range(-1, 1);
      for (let i = 0; i < n; i++) {
        sim.crystals.push({
          s: nextRow + rng.range(-2, 2),
          lat: clamp(((i + 0.5) / n - 0.5) * 1.8 * road(nextRow) + shift, 0.8 - road(nextRow), road(nextRow) - 0.8),
          readyAt: 0,
        });
      }
      nextRow += ROW_GAP;
    }
    for (const c of sim.crystals) {
      if (sim.t < c.readyAt) continue;
      for (const r of sim.order) {
        if (r.air || r.place || sim.t < r.stunUntil || Math.abs(r.s - c.s) > 1.5 || Math.abs(r.lat - c.lat) > 1.3)
          continue;
        c.readyAt = sim.t + 2.5;
        events.push({ type: 'pick', runner: r.id, s: c.s, lat: c.lat });
        act(r, roll(r));
        break;
      }
    }
    const last = sim.order.at(-1);
    if (last) sim.crystals = sim.crystals.filter((c) => c.s > last.s - 20);
  }

  function bell() {
    const t = sim.t;
    if (t < sim.bellAt) return;
    const { cut } = sim;
    const caught = sim.order.slice(standing);
    const doomed = new Set(caught.filter((r) => !r.ring));
    const saved = caught.filter((r) => r.ring);
    const alive = sim.order.filter((r) => !doomed.has(r));
    sim.bell++;
    for (const r of doomed) {
      r.out = sim.bell;
      // 날다가 빠지면 날던 기세로 미끄러진다.
      if (r.air) r.v = clamp((r.s - r.ps) / DT, 0, 16);
      r.air = null;
    }
    [...doomed].forEach((r, i) => (r.place = alive.length + i + 1));
    for (const r of saved) {
      r.ring = false;
      r.stunUntil = r.hookUntil = 0;
      r.air = takeOff(r, 'ring', cut + 7, ACTIONS.ring.time);
    }
    sim.order = alive;
    sim.rang = { at: t, cut };
    frontTo = Math.max(sim.front, cut);
    frontSpeed = Math.max(30, (frontTo - sim.front) / 0.9);
    events.push({
      type: 'bell',
      bell: sim.bell,
      out: [...doomed].map((r) => r.id),
      saved: saved.map((r) => r.id),
      cut,
      left: alive.length,
    });
    if (sim.bell < sim.bells) {
      sim.bellAt = t + BELL_GAP;
      layCut(KEEP.least, CUT.back.bell);
      return;
    }
    sim.bellAt = Infinity;
    sim.cut = -Infinity;
    standing = seats;
    sim.finish = alive[0]!.s + (alive.length > 1 ? SPRINT.race : SPRINT.alone);
  }

  function finishLine() {
    if (sim.over) return;
    for (const r of sim.order.filter((o) => !o.place && o.s >= sim.finish)) {
      if (sim.finished.length === seats) break;
      sim.finished.push(r);
      r.place = sim.finished.length;
      events.push({ type: 'finish', runner: r.id, place: r.place });
    }
    if (sim.finished.length < seats) return;
    sim.over = true;
    sim.endedAt = sim.t;
    const late = sim.order.filter((r) => !r.place);
    if (!late.length) return;
    sim.crumbleAt = sim.t + BOARDING.wait + BOARDING.each * seats + CRUMBLE.after;
    const abreast = Math.floor((road(sim.finish) * 2) / MISS.wide);
    late.forEach((r, i) => {
      r.place = seats + i + 1;
      r.missed = true;
      r.stunUntil = r.hookUntil = 0;
      if (i % abreast) return;
      // 앞선 사람부터 앞줄에 선다. 한 줄 안에서는 지금 늘어선 차례를 지켜 서로 엇갈리지 않는다.
      const row = late.slice(i, i + abreast).toSorted((a, b) => a.lat - b.lat || a.id - b.id);
      const s = sim.finish + MISS.front - (i / abreast) * MISS.each;
      row.forEach((o, k) => stands.set(o, { s, lat: (k - (row.length - 1) / 2) * MISS.wide }));
    });
  }

  // 구조선을 놓친 사람은 결승선까지 달려와, 떠날 배를 바라보고 멈춰 선다.
  function pullUp(r: Runner) {
    if (r.air) return glide(r, r.air);
    const { s, lat } = stands.get(r)!;
    const room = s - r.s;
    if (room < PARK.near) {
      r.v = r.vl = 0;
      return;
    }
    const brake = (r.v * r.v) / (2 * room);
    r.v = brake < MISS.brake ? Math.min(MISS.speed, r.v + 14 * DT) : r.v - brake * DT;
    const ds = Math.min(room, r.v * DT);
    r.vl = ((lat - r.lat) * ds) / room / DT;
    r.lat += r.vl * DT;
    r.s += ds;
  }

  // 구조선을 놓친 사람들의 발밑까지 얼음이 다 무너진다.
  function crumble() {
    if (sim.t < sim.crumbleAt) return;
    frontTo = sim.finish + sim.parking + CRUMBLE.past;
    frontSpeed = CRUMBLE.speed;
    const next = Math.min(frontTo, sim.front + frontSpeed * DT);
    if (Math.floor(next / CRUMBLE.step) > Math.floor(sim.front / CRUMBLE.step))
      events.push({ type: 'crumble', s: next });
    for (const r of stands.keys()) {
      if (r.s + CRUMBLE.deep > next) continue;
      stands.delete(r);
      r.v = r.vl = 0;
      events.push({ type: 'splash', runner: r.id });
    }
  }

  function step(): GameEvent[] {
    events = [];
    sim.t += DT;
    for (const r of runners) {
      r.ps = r.s;
      r.pl = r.lat;
      if (stands.has(r)) pullUp(r);
      else if (r.missed) continue;
      else if (r.place && r.air) glide(r, r.air);
      else if (r.out || r.place) {
        // 결승선을 넘으면 저마다 제 등수의 자리에 딱 멎게 속도를 줄인다. 자리가 달라 서로 겹치지 않는다.
        const room = sim.finish + sim.parking - r.place * PARK.each - r.s;
        const brake = r.out ? 15 : (r.v * r.v) / (2 * Math.max(room, PARK.near));
        r.v = !r.out && room < PARK.near ? 0 : Math.max(0, r.v - brake * DT);
        r.s += r.v * DT;
      }
    }
    const running = sim.order.filter((r) => !r.place);
    const lead = running[0]?.s ?? 0;
    // 줄이 하나라도 걸려 있는 동안만 느려진다.
    const dragged = new Set(running.filter((r) => sim.t < r.hookUntil).map((r) => r.hookTo));
    pack += (sim.order.reduce((sum, r) => sum + r.v, 0) / Math.max(1, sim.order.length)) * DT;
    sim.order.forEach((r, k) => r.place || drive(r, k, lead, dragged));
    contacts();
    hazards();
    pickups(lead);
    rank();
    if (sim.bellAt < Infinity) runCut();
    bell();
    finishLine();
    rank();
    const last = sim.order.at(-1);
    if (last && sim.front >= frontTo) {
      // 빠진 사람이 미끄러져 간 곳까지 마저 무너뜨린다. 살아남은 맨 뒷사람의 발밑은 건드리지 않는다.
      const fallen = runners.reduce((s, r) => (r.out && r.out === sim.bell ? Math.max(s, r.s) : s), -Infinity);
      frontTo = Math.max(sim.front, last.s - 16, Math.min(last.s - 2, fallen + SINK));
      frontSpeed = 22;
    }
    crumble();
    sim.front = Math.min(frontTo, sim.front + frontSpeed * DT);
    return events;
  }

  // 생사가 갈리는 순간만 느리게 보여 준다. 경기 상태만으로 정해져 모든 기기에서 같다.
  function timeScale() {
    if (sim.over) return 1;
    if (sim.bellAt - sim.t < 0.7) return 0.4;
    const [a, b] = sim.order.filter((r) => !r.place);
    if (a && sim.finish - a.s < 9 && (!b || a.s - b.s < 5)) return 0.35;
    return 1;
  }

  return sim;
}
