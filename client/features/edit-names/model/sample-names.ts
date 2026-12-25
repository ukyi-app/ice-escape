const FAMILY = [...'김이박최정강조윤장임한오서신권황안송류홍'];
const GIVEN =
  '민준 서연 지우 하은 도윤 서준 예은 시우 수아 지호 유나 현우 채원 건우 소율 태윤 다은 준서 나연 승민'.split(' ');

export const SAMPLE_SIZES = [8, 24, 60, 200] as const;

export const sampleNames = (count: number): string =>
  Array.from({ length: count }, (_, i) => {
    const given = GIVEN[i % GIVEN.length]!;
    return count <= GIVEN.length ? given : FAMILY[(i * 7 + Math.floor(i / 20)) % FAMILY.length]! + given;
  }).join('\n');
