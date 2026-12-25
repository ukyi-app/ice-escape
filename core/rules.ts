// 경기 규칙의 수치. 시뮬레이션, 서버 검사, 액션 소개 문구가 모두 이 값을 읽는다.
// 구조선의 자리, 곧 뽑히는 인원. 진행자가 1부터 MAX_SEATS 사이에서 정한다.
export const SEATS = 3; // 따로 정하지 않았을 때
export const MAX_SEATS = 5;
export const isSeats = (seats: number) => Number.isInteger(seats) && seats >= 1 && seats <= MAX_SEATS;
export const minPlayers = (seats: number) => seats + 1; // 자리보다 한 명은 많아야 탈락이 생긴다.
export const FEWEST = minPlayers(1); // 경기를 열 수 있는 가장 적은 인원
// 모인 사람이 모자라면 뽑을 인원을 줄여, 고른 수와 상관없이 FEWEST 명부터 달릴 수 있게 한다.
export const fitSeats = (seats: number, count: number) => Math.max(1, Math.min(seats, count - 1));
export const MAX_PLAYERS = 200;

export const MAX_BELLS = 6;
export const FIRST_BELL = 13; // 출발한 뒤 첫 종까지(초)
export const BELL_GAP = 9; // 종과 종 사이(초)
export const WARN = 3.5; // 종이 울리기 전 경고 시간(초)
export const BOARDING = { wait: 0.6, each: 0.22, time: 0.9 }; // 구조선에 등수대로 올라타는 박자(초)

export const ACTIONS = {
  whale: { time: 1.5, reach: 34 },
  hook: { time: 1.8, range: 45, pull: 1.75, drag: 0.55 },
  // hits: 이만큼 맞히면 부서진다. 붐빌 때 끝까지 굴러가면 쓰러진 사람들이 길을 막아 뒷사람까지 멈춘다.
  snowball: { time: 3, speed: 17, size: 0.7, grow: 0.65, toss: 0.7, stun: 0.9, hits: 3 },
  blizzard: { time: 2.4, range: 40, slow: 0.72 },
  wall: { time: 6, wide: 5.2, stun: 0.9 },
  ring: { time: 0.9 },
} as const;
export type Action = keyof typeof ACTIONS;
export const ACTION_KINDS = Object.keys(ACTIONS) as Action[];
