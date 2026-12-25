import { expect, test } from 'bun:test';
import { LAYERS, POSTER, posterFile, posterSources, SCALES, type Shape } from './poster-size';

const PAGE = new URL('../../../index.html', import.meta.url).pathname;
const ASSETS = new URL('../assets/', import.meta.url).pathname;

test('index.html 이 화면에 쓸 것과 같은 표지 그림을 미리 받는다. 다르면 그림을 두 번 받는다', async () => {
  const early: { srcSet: string | null; sizes: string | null }[] = [];
  const rewriter = new HTMLRewriter().on('link[rel="preload"][as="image"]', {
    element(link) {
      const srcSet = link.getAttribute('imagesrcset');
      early.push({ srcSet: srcSet && srcSet.trim().replace(/\s+/g, ' '), sizes: link.getAttribute('imagesizes') });
    },
  });
  await rewriter.transform(new Response(Bun.file(PAGE))).text();
  expect(early).toEqual(
    LAYERS.map((layer) => posterSources('wide', layer, (file) => `./widgets/race-screen/assets/${file}`)),
  );
});

test('표지 그림이 크기마다 있다. 아니면 bun run poster 로 다시 찍는다', async () => {
  const files = (Object.keys(POSTER) as Shape[]).flatMap((shape) =>
    LAYERS.flatMap((layer) => SCALES.map((scale) => posterFile(shape, layer, scale))),
  );
  expect(new Set(new Bun.Glob('*').scanSync(ASSETS))).toEqual(new Set(files));
});
