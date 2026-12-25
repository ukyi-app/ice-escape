import { isLook, type Look } from '@core/animals';
import { isSeed } from '@core/rng';
import { CHEER_GAP, isCheer, MAX_NICK, type RoomRace, type RoomSnapshot, type RosterEntry } from '@core/room-protocol';
import { isSeats, MAX_PLAYERS, minPlayers } from '@core/rules';
import { RoomRefusal } from './refusal';

interface Player extends RosterEntry {
  token: string;
  links: number;
  cheeredAt: number;
}

export interface Seat {
  id: number;
  token: string;
}

export class Room {
  #players: Player[] = [];
  #race: RoomRace | null = null;
  #lastPlayer = 0;
  #lastRace = 0;

  constructor(
    readonly code: string,
    readonly key: string,
    public touchedAt: number,
  ) {}

  join(entry: Look & { nick: string; token: string }): Seat {
    const nick = entry.nick.trim().replace(/\s+/g, ' ');
    if (!nick || [...nick].length > MAX_NICK) throw new RoomRefusal('bad-nick');
    if (!isLook(entry)) throw new RoomRefusal('bad-look');
    if (this.#players.some((p) => p.nick === nick)) throw new RoomRefusal('nick-taken');
    if (this.#players.length >= MAX_PLAYERS) throw new RoomRefusal('full');
    const player = {
      id: ++this.#lastPlayer,
      nick,
      animal: entry.animal,
      sled: entry.sled,
      paint: entry.paint,
      token: entry.token,
      links: 0,
      cheeredAt: -Infinity,
    };
    this.#players.push(player);
    return { id: player.id, token: player.token };
  }

  leave(token: string) {
    this.#players = this.#players.filter((p) => p.token !== token);
  }

  kick(key: string, id: number) {
    this.assertHost(key);
    this.#players = this.#players.filter((p) => p.id !== id);
  }

  startRace(key: string, plan: { seed: number; seats: number; startAt: number }) {
    this.assertHost(key);
    if (!isSeed(plan.seed)) throw new RoomRefusal('bad-seed');
    if (!isSeats(plan.seats)) throw new RoomRefusal('bad-seats');
    if (this.#players.length < minPlayers(plan.seats)) throw new RoomRefusal('too-few');
    this.#race = {
      id: ++this.#lastRace,
      seed: plan.seed,
      seats: plan.seats,
      startAt: plan.startAt,
      roster: this.#players.map(({ id, nick, animal, sled, paint }) => ({ id, nick, animal, sled, paint })),
    };
  }

  backToLobby(key: string) {
    this.assertHost(key);
    this.#race = null;
  }

  assertHost(key: string) {
    if (key !== this.key) throw new RoomRefusal('not-host');
  }

  // 자리의 연결을 하나 늘리고, 그 연결을 끝내는 함수를 돌려준다. 같은 폰이 탭을 두 개 열 수 있어 수를 센다.
  connect(token: string): () => void {
    const player = this.#players.find((p) => p.token === token);
    if (!player) throw new RoomRefusal('not-joined');
    player.links++;
    return () => {
      player.links--;
    };
  }

  // 응원한 사람의 번호를 돌려준다. 달리고 있지 않거나 너무 잦으면 null
  cheer(token: string, cheer: number, now: number): number | null {
    const player = this.#players.find((p) => p.token === token);
    if (!player) throw new RoomRefusal('not-joined');
    if (!isCheer(cheer)) throw new RoomRefusal('bad-request');
    if (!this.#race?.roster.some((p) => p.id === player.id)) return null;
    // 폰이 간격을 지켜 보내도 네트워크에서 뭉쳐 도착할 수 있어, 여기서는 절반까지 봐준다.
    if (now - player.cheeredAt < CHEER_GAP / 2) return null;
    player.cheeredAt = now;
    return player.id;
  }

  // 모두에게 보내는 상태. 자리 토큰과 진행 열쇠는 담지 않는다.
  snapshot(now: number): RoomSnapshot {
    return {
      now,
      players: this.#players.map(({ id, nick, animal, sled, paint, links }) => ({
        id,
        nick,
        animal,
        sled,
        paint,
        online: links > 0,
      })),
      race: this.#race,
    };
  }
}
