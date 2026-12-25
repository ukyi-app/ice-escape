// 표지 그림의 크기와 파일. 찍는 쪽(scripts/poster.ts), 보여 주는 쪽(Poster), 3D 카메라가 함께 쓴다.
// 창이 정사각형이거나 세로로 길면 tall, 아니면 wide 를 쓴다. 세로 화면은 시야각이 달라 따로 찍는다.
export const POSTER = {
  wide: { width: 2560, height: 1080 },
  tall: { width: 1198, height: 1200 },
};
export type Shape = keyof typeof POSTER;

// 뒤에 놓는 것부터
export const LAYERS = ['sea', 'ice', 'herd'] as const;
export type Layer = (typeof LAYERS)[number];

// 촘촘한 화면에서 늘어나 흐려지지 않게, 같은 그림을 이만큼 크게도 찍어 둔다. 가장 큰 것은 5K 화면을 채운다.
export const SCALES = [1, 1.5, 2];

export const posterFile = (shape: Shape, layer: Layer, scale: number) =>
  `${shape}-${layer}-${POSTER[shape].width * scale}.webp`;

// 브라우저가 화면에 맞는 크기 하나를 고르게 하는 값. index.html 이 미리 받는 그림도 같은 값으로 골라야 두 번 받지 않는다.
export function posterSources(shape: Shape, layer: Layer, url: (file: string) => string) {
  const { width, height } = POSTER[shape];
  return {
    // 그림이 창에 놓이는 너비. 창을 다 덮을 때까지 커지고 넘치는 쪽이 잘린다.
    // srcSet 보다 앞에 둔다. 창을 돌리면 React 가 이 차례대로 고치는데, Safari 는 하나 고칠 때마다 그림을 새로 고른다.
    sizes: `max(100vw, ${((100 * width) / height).toFixed(1)}vh)`,
    srcSet: SCALES.map((scale) => `${url(posterFile(shape, layer, scale))} ${width * scale}w`).join(', '),
  };
}
