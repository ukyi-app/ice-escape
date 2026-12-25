// 표지 그림의 크기. 찍는 쪽(scripts/poster.ts), 보여 주는 쪽(Poster), 3D 카메라가 함께 쓴다.
// 창이 정사각형이거나 세로로 길면 tall, 아니면 wide 를 쓴다. 세로 화면은 시야각이 달라 따로 찍는다.
export const POSTER = {
  wide: { width: 2560, height: 1080 },
  tall: { width: 1198, height: 1200 },
};

// 크고 촘촘한 화면에는 이만큼 크게 찍은 그림을 쓴다. 5K 화면의 3D 가 그려지는 해상도와 비슷해서 3D 로 바뀔 때 선명도가 튀지 않는다.
export const LARGE = 1.5;

// 브라우저가 두 크기 가운데 하나를 고르게 하는 값. index.html 이 미리 받는 그림도 같은 값으로 골라야 두 번 받지 않는다.
export function posterSources(shape: keyof typeof POSTER, small: string, large: string) {
  const { width, height } = POSTER[shape];
  return {
    // 그림이 창에 놓이는 너비. 창을 다 덮을 때까지 커지고 넘치는 쪽이 잘린다.
    // srcSet 보다 앞에 둔다. 창을 돌리면 React 가 이 차례대로 고치는데, Safari 는 하나 고칠 때마다 그림을 새로 고른다.
    sizes: `max(100vw, ${((100 * width) / height).toFixed(1)}vh)`,
    srcSet: `${small} ${width}w, ${large} ${width * LARGE}w`,
  };
}
