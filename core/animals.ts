// 고를 수 있는 동물의 목록과 색. 생김새는 화면 쪽이 이 이름을 열쇠로 채운다.
export const ANIMAL_NAMES = ['펭귄', '북극곰', '물범', '여우', '토끼', '순록', '바다코끼리', '올빼미'] as const;
export type AnimalName = (typeof ANIMAL_NAMES)[number];

export const PAINTS = [
  '#e5383b',
  '#ff7b00',
  '#ffc300',
  '#38b000',
  '#00a896',
  '#0496ff',
  '#3a47d5',
  '#8338ec',
  '#ff4d9d',
  '#7f4f24',
  '#b5e61d',
  '#f8f9fa',
] as const;

export const SLED_NAMES = ['통썰매', '나무썰매', '봅슬레이', '스노모빌'] as const;
export type SledName = (typeof SLED_NAMES)[number];

// 한 사람의 생김새. animal 과 sled 는 위 목록의 차례다.
export interface Look {
  animal: number;
  sled: number;
  paint: string;
}

export const isLook = ({ animal, sled, paint }: Look): boolean =>
  Object.hasOwn(ANIMAL_NAMES, animal) &&
  Object.hasOwn(SLED_NAMES, sled) &&
  (PAINTS as readonly string[]).includes(paint);

// pick 은 목록에서 하나를 무작위로 고르는 함수다.
export const randomLook = (pick: <T>(list: readonly T[]) => T): Look => ({
  animal: pick(Object.keys(ANIMAL_NAMES).map(Number)),
  sled: pick(Object.keys(SLED_NAMES).map(Number)),
  paint: pick(PAINTS),
});
