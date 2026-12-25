import { randomBytes, randomInt } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import type { Clock, Network, RandomSource } from '../../application/ports/driven';

export const systemClock: Clock = { now: () => Date.now() };

export const systemRandom: RandomSource = {
  secret: () => randomBytes(16).toString('hex'),
  pick: (list) => list[randomInt(list.length)]!,
};

export const systemNetwork: Network = {
  addresses: () =>
    Object.values(networkInterfaces())
      .flatMap((list) => list ?? [])
      .filter((a) => a.family === 'IPv4' && !a.internal)
      .map((a) => a.address),
};
