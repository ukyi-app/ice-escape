import type { Action } from '@core/rules';
import type { GameEvent, Sim } from '@core/sim';
import { ACTION_INFO } from '@/entities/action';
import type { RacePlan } from '@/entities/race';
import { playSound } from '@/features/game-sound';
import { createStore, type Store } from '@/shared/lib/store';

export const NEWS_MS = 3700;
const MAX_NEWS = 5;
const BUSY = 40; // 이보다 많이 남아 있으면 소식을 골라 전한다(명)
const BUSY_GAP = 0.42; // 붐빌 때 액션 소식 사이의 간격(초)
const BUMP_GAP = 0.25; // 썰매끼리 부딪는 소리 사이의 간격(초)
const LOUD = 60; // 이보다 많으면 부딪히는 소리를 내지 않는다(명)
const SHIP_AFTER = 2.1; // 마지막 종이 울리고 구조선을 알리기까지(초)

export interface News {
  id: number;
  who: string;
  text: string;
  icon: Action | null;
  tone: 'plain' | 'good' | 'bad';
}
export interface Shout {
  id: number;
  text: string;
  tone: 'count' | 'danger' | 'rescue';
}

export interface Commentary {
  readonly news: Store<readonly News[]>;
  readonly shout: Store<Shout | null>;
  // 최근에 쓴 액션. 이름표에 잠깐 보여 준다.
  readonly recent: ReadonlyMap<number, { action: Action; until: number }>;
  count(before: number, after: number): void;
  on(event: GameEvent): void;
  crown(): void;
  // 다른 데로 건너뛸 때 앞에서 하던 말을 지운다.
  clear(): void;
}

// 경기에서 일어난 일을 글과 소리로 바꾼다.
export function createCommentary({ racers, me }: RacePlan, simNow: () => Sim): Commentary {
  const news = createStore<readonly News[]>([]);
  const shout = createStore<Shout | null>(null);
  const recent = new Map<number, { action: Action; until: number }>();
  let last = 0;
  let toldAt = -Infinity;
  let bumpedAt = -Infinity;
  let shipAt = Infinity;
  let crumbling = false;
  const nameOf = (id: number) => racers[id]!.name;

  function post(who: string, text: string, icon: Action | null = null, tone: News['tone'] = 'plain') {
    const item = { id: ++last, who, text, icon, tone };
    news.set([item, ...news.get()].slice(0, MAX_NEWS));
    setTimeout(() => news.set(news.get().filter((n) => n !== item)), NEWS_MS);
  }
  const say = (text: string, tone: Shout['tone']) => shout.set({ id: ++last, text, tone });

  function used({ action, runner, target, hits }: GameEvent & { type: 'use' }) {
    const sim = simNow();
    recent.set(runner, { action, until: sim.t + 1.8 });
    if (sim.order.length > BUSY && runner !== me && target !== me) {
      if (sim.t - toldAt < BUSY_GAP) return;
      toldAt = sim.t;
    }
    playSound(action);
    if (target >= 0) return post(nameOf(runner), '→ ' + nameOf(target), action);
    const slowed = action === 'blizzard' && hits.length ? ` · ${hits.length}명 느려짐` : '';
    post(nameOf(runner), ACTION_INFO[action].name + slowed, action);
  }

  function rang({ out, saved }: GameEvent & { type: 'bell' }) {
    const sim = simNow();
    const final = sim.finish < Infinity;
    playSound(final ? 'last-bell' : 'bell');
    if (saved.length) playSound('saved');
    if (final) shipAt = sim.t + SHIP_AFTER;
    if (out.includes(me)) say(`${sim.runners[me]!.place}등으로 탈락`, 'danger');
    else if (me >= 0 && !sim.runners[me]!.out) say('살았다!', 'rescue');
    else if (!out.length) say(saved.length ? '모두 튜브로 살았다!' : '아무도 안 빠졌다!', 'rescue');
    else say(out.length === 1 ? `${nameOf(out[0]!)} 탈락` : `${out.length}명 탈락`, 'danger');
    for (const id of saved.slice(0, 2)) post(nameOf(id), '튜브로 살았다!', 'ring', 'good');
    for (const id of out.slice(0, 2)) post(nameOf(id), '풍덩', null, 'bad');
  }

  return {
    news,
    shout,
    recent,
    count(before, after) {
      if (after < 0) {
        const left = Math.ceil(-after);
        if (left !== Math.ceil(-before) || !shout.get()) {
          say(String(left), 'count');
          playSound('tick');
        }
      } else if (before < 0) {
        say('출발!', 'count');
        playSound('win');
      }
      if (simNow().t >= shipAt) {
        shipAt = Infinity;
        const { order, seats } = simNow();
        say(order.length > seats ? `남은 자리 ${seats}개!` : '구조선이 왔다!', 'rescue');
      }
    },
    on(event) {
      switch (event.type) {
        case 'use':
          return used(event);
        case 'hit':
          if (simNow().order.length < LOUD || event.runner === me) playSound('hit');
          return;
        case 'barge': {
          const { t, order } = simNow();
          const mine = event.runner === me || event.target === me;
          if ((order.length >= LOUD && !mine) || t - bumpedAt < BUMP_GAP) return;
          bumpedAt = t;
          return playSound('bump');
        }
        case 'bell':
          return rang(event);
        case 'finish':
          playSound(event.place === 1 ? 'win' : 'finish');
          return post(nameOf(event.runner), `${event.place}등으로 구조선 도착`, null, 'good');
        case 'crumble':
          playSound('crack');
          if (!crumbling) say('다 무너진다!', 'danger');
          crumbling = true;
          return;
        case 'splash':
          playSound('splash');
          return post(nameOf(event.runner), '배를 놓치고 풍덩', null, 'bad');
        case 'pick':
      }
    },
    crown() {
      const { finished, runners } = simNow();
      if (runners[me]?.missed) say('눈앞에서 놓쳤다!', 'danger');
      else say(`${nameOf(finished[0]!.id)} 1등!`, 'rescue');
    },
    clear() {
      news.set([]);
      shout.set(null);
      recent.clear();
      toldAt = -Infinity;
      bumpedAt = -Infinity;
      shipAt = Infinity;
      crumbling = false;
    },
  };
}
