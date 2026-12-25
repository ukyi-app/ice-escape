import { expect, test } from 'bun:test';
import { posterSources } from './poster-size';

const PAGE = new URL('../../../index.html', import.meta.url).pathname;

test('index.html 이 화면에 쓸 것과 같은 표지 그림을 미리 받는다. 다르면 그림을 두 번 받는다', async () => {
  const early: { srcSet: string | null; sizes: string | null }[] = [];
  const rewriter = new HTMLRewriter().on('link[rel="preload"][as="image"]', {
    element(link) {
      early.push({ srcSet: link.getAttribute('imagesrcset'), sizes: link.getAttribute('imagesizes') });
    },
  });
  await rewriter.transform(new Response(Bun.file(PAGE))).text();
  const folder = './widgets/race-screen/assets/';
  expect(early).toEqual(
    ['sea', 'ice', 'herd'].map((layer) =>
      posterSources('wide', `${folder}wide-${layer}.webp`, `${folder}wide-${layer}-large.webp`),
    ),
  );
});
