import { createPlayback, type Playback } from '@core/playback';
import { createSim, DT, type GameEvent, type Sim } from '@core/sim';
import { type RacePlan, tuneOf } from '@/entities/race';
import { setScene, setTension } from '@/features/game-sound';
import { createStore, type Store } from '@/shared/lib/store';
import { whenIdle } from '@/shared/lib/when-idle';
import { type Cheers, createCheers } from './cheers';
import { type Commentary, createCommentary } from './commentary';
import { type Hud, readHud } from './hud';
import { type Reel, readReel, readSome } from './reel';

const COUNTDOWN = 3;
const RESULT_DELAY = 3.4; // 순위가 정해지고 결과가 뜨기까지(초)
const HUD_EVERY = 0.1;
const CATCH_UP = 30; // 한 프레임에 이보다 많이 진행했으면 따라잡는 중으로 본다(스텝)
const REWIND_EVERY = 120; // 막대를 끄는 동안 되감는 간격(ms)
const LINGER = 2.6; // 내가 빠진 뒤 그 자리를 더 비추는 시간(초)

export const VIEWS = { auto: '자동 시점', lead: '1등 시점', cut: '탈락선 시점', all: '전체 시점' } as const;
export type View = keyof typeof VIEWS | { follow: number };
const KINDS = Object.keys(VIEWS) as (keyof typeof VIEWS)[];
export type Phase = 'idle' | 'count' | 'run' | 'done';

export interface Controls {
  view: View;
  speed: 1 | 2;
  paused: boolean;
}

// 진행 중인 경기 하나. 3D 장면이 매 프레임 tick 을 부르고, 나머지는 여기서 읽기만 한다.
export interface RaceRun {
  readonly plan: RacePlan;
  // 앞으로 되감으면 처음부터 다시 만든 것으로 바뀐다. 오래 쥐고 있지 말고 쓸 때마다 읽는다.
  readonly sim: Sim;
  // 보던 데서 다른 데로 건너뛴 횟수. 바뀌면 앞 장면에서 이어 오던 것을 버리고 새로 그린다.
  readonly cuts: number;
  // 다시 보기일 때만 있다.
  readonly reel: Reel | null;
  // 이번 프레임에 일어난 사건. 따라잡느라 한꺼번에 지나간 사건은 담지 않는다.
  readonly fresh: readonly GameEvent[];
  readonly controls: Store<Controls>;
  readonly hud: Store<Hud>;
  readonly commentary: Commentary;
  readonly cheers: Cheers;
  phase: () => Phase;
  // 화면에 그릴 시각과, 직전 스텝에서 지금 스텝까지 얼마나 왔는지(0~1)
  now: () => { t: number; blend: number };
  view: () => View;
  // 다음 시점으로 넘긴다. 달리는 사람에게는 내 동물을 따라가는 시점도 차례에 든다.
  turnView: () => void;
  // 다시 보기에서 처음부터 at 초 지난 데로 옮겨 간다.
  seek: (at: number) => void;
  tick: (dt: number) => void;
}

// idle 이면 출발선에 선 채로 기다린다. 첫 화면의 배경으로 쓴다.
export function createRaceRun(plan: RacePlan, idle: boolean): RaceRun {
  const { racers, seed, seats, live, me } = plan;
  const options = { count: racers.length, seats, seed };
  const tape = { ...options, tail: RESULT_DELAY + 0.1 };
  const reel = plan.replay ? readReel(tape) : null;
  const fresh: GameEvent[] = [];
  let sim: Sim;
  let playback: Playback;
  function rewind() {
    sim = createSim(options);
    playback = createPlayback(sim, (events) => fresh.push(...events));
    played = 0;
  }
  const controls = createStore<Controls>({ view: me >= 0 ? { follow: me } : 'auto', speed: 1, paused: false });
  const commentary = createCommentary(plan, () => sim);

  let elapsed = reel ? 0 : -COUNTDOWN; // 출발한 뒤 흐른 시간. 출발 전에는 음수다.
  let played = 0;
  let sinceHud = 0;
  let fellAt = Infinity;
  let cuts = 0;
  let rewoundAt = -Infinity;
  let target: number | null = null; // 다음 프레임에 옮겨 갈 때
  rewind();
  const hud = createStore(readHud(sim!, plan, elapsed, false));

  const phase = (): Phase => {
    if (idle) return 'idle';
    if (elapsed < 0) return 'count';
    return sim.over ? 'done' : 'run';
  };

  // 빠졌거나 배에 오르고 나면 따라갈 내가 없다.
  function canFollowMe() {
    const mine = sim.runners[me];
    if (!mine) return false;
    return mine.out ? sim.t < fellAt + LINGER : !mine.place;
  }

  function view(): View {
    const chosen = controls.get().view;
    const lost = typeof chosen === 'object' && chosen.follow === me && !canFollowMe();
    return lost ? 'auto' : chosen;
  }

  function setMusic() {
    const now = phase();
    if (now === 'idle' || now === 'done') setScene('calm');
    else if (sim.finish < Infinity) setScene('final', 1, tuneOf(seed));
    else setScene('race', sim.plan.length ? sim.bell / sim.plan.length : 0, tuneOf(seed));
    setTension(now === 'run' ? sim.bellAt - sim.t : Infinity);
  }

  return {
    plan,
    get sim() {
      return sim;
    },
    get cuts() {
      return cuts;
    },
    reel,
    fresh,
    controls,
    hud,
    commentary,
    cheers: createCheers(plan),
    phase,
    now() {
      const blend = playback.blend();
      return { t: sim.t + (blend - 1) * DT, blend };
    },
    view,
    turnView() {
      const now = view();
      const cycle: View[] = canFollowMe() ? [{ follow: me }, ...KINDS] : KINDS;
      const at = cycle.findIndex((v) =>
        typeof now === 'object' ? typeof v === 'object' && v.follow === now.follow : v === now,
      );
      controls.patch({ view: cycle[(at + 1) % cycle.length]! });
    },
    seek(at) {
      if (reel) target = Math.min(reel.length, Math.max(0, at));
    },
    tick(dt) {
      setMusic();
      if (idle) return;
      let jumped = false;
      const now = performance.now();
      // 시뮬레이션은 앞으로만 갈 수 있어, 되감을 때는 처음부터 다시 달린다. 막대를 끄는 동안 매 프레임 그러면 화면이 끊긴다.
      const back = target !== null && target < played;
      if (target !== null && !(back && now < rewoundAt + REWIND_EVERY)) {
        if (back) {
          rewind();
          rewoundAt = now;
        }
        elapsed = target;
        target = null;
        cuts++;
        jumped = true;
        commentary.clear();
        sinceHud = HUD_EVERY;
      }
      const before = elapsed;
      const { speed, paused } = controls.get();
      if (live) elapsed = (live.now() - live.startAt) / 1000 - COUNTDOWN;
      else if (!paused && !jumped) elapsed += elapsed < 0 ? dt : dt * speed;

      fresh.length = 0;
      const wasOver = sim.over;
      let caughtUp = jumped;
      if (elapsed > played) {
        caughtUp = playback.advance(elapsed - played) > CATCH_UP || jumped;
        played = elapsed;
      }
      if (me >= 0 && fellAt === Infinity && sim.runners[me]!.out) fellAt = caughtUp ? -Infinity : sim.t;
      if (caughtUp) fresh.length = 0;
      else {
        commentary.count(before, elapsed);
        for (const event of fresh) commentary.on(event);
        if (sim.over && !wasOver) commentary.crown();
      }
      // 결과 창에서 다시 보기를 누를 때 기다리지 않게 미리 읽어 둔다.
      if (sim.over && !wasOver && !plan.phone) whenIdle([() => readSome(tape)]);

      sinceHud += dt;
      const finished = sim.over && sim.t - sim.endedAt > RESULT_DELAY;
      if (sinceHud < HUD_EVERY && finished === hud.get().finished) return;
      sinceHud = 0;
      hud.set(readHud(sim, plan, elapsed, finished));
    },
  };
}
