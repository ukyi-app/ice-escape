import type { Tune } from '@/entities/race';
import { createFestival } from './festival';
import { createStreet } from './street';

// calm: 첫 화면과 결과, race: 경기, final: 구조선까지 마지막 질주
export type Mood = 'calm' | 'race' | 'final';

export type Music = ReturnType<typeof createMusic>;
export function createMusic(ctx: BaseAudioContext, out: AudioNode, noise: AudioBuffer) {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.connect(out);
  const festival = createFestival(ctx, filter, noise);
  const street = createStreet(ctx, filter);
  let mood: Mood = 'calm';
  let tune: Tune = 'festival';

  function muffle(closeness: number) {
    filter.frequency.setTargetAtTime(9000 * (1 - closeness) ** 3 + 260, ctx.currentTime, 0.12);
  }
  muffle(0);

  return {
    // heat: 경기가 얼마나 진행됐는지(0~1). tune: 경기 중에 틀 곡. 경기 밖에서는 늘 축제의 잔잔한 가락이 나온다.
    set(next: Mood, heat: number, nextTune: Tune) {
      mood = next;
      tune = nextTune;
      festival.set(next, heat);
      if (mood === 'calm' || tune !== 'street') street.stop();
    },
    // 종이 다가올수록 음악이 멀어져 심장 소리가 드러난다. closeness 는 0~1.
    muffle,
    // 지금부터 조금 앞까지 이어 튼다. 0.35초보다 자주 불러야 한다.
    pump() {
      const streeting = tune === 'street' && mood !== 'calm' && street.play(mood);
      if (!streeting) festival.pump();
    },
    stop() {
      street.stop();
    },
  };
}
