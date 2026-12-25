// 표지 그림의 크기. 찍는 쪽(scripts/poster.ts), 보여 주는 쪽(Poster), 3D 카메라가 함께 쓴다.
// 창이 정사각형이거나 세로로 길면 tall, 아니면 wide 를 쓴다. 세로 화면은 시야각이 달라 따로 찍는다.
export const POSTER = {
  wide: { width: 2560, height: 1080 },
  tall: { width: 1198, height: 1200 },
};
