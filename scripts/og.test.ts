import { expect, test } from 'bun:test';
import { ogImage } from './og-image';

// 주소가 틀려도 화면은 멀쩡하고 메신저의 미리보기에서만 그림이 빠져서, 눈으로는 알아채기 어렵다.
test('index.html 이 알려 주는 미리보기 그림이 있다. 아니면 bun run og 로 다시 찍는다', async () => {
  const { file } = await ogImage();
  expect(await Bun.file(file).exists()).toBe(true);
});
