// 메신저에 주소를 붙였을 때 뜨는 그림을 찍는다: bun run og
// 표지 그림이나 로고를 바꿨으면 다시 돌린다. 크기와 파일 이름은 index.html 의 og:image 를 따른다.
// 카카오톡은 그림을 주소로 기억한다. 다시 찍은 그림이 바로 보이게 하려면 og:image 주소 끝의 ?v= 숫자를 붙이거나 올린다.
// Chrome 이 있어야 한다. 표준 위치에 없으면 BUN_CHROME_PATH 로 알려 준다.
import { build, preview } from 'vite';
import { ogImage } from './og-image';

const QUALITY = 88;

// 페이지 안에서 돈다. 3D 준비를 막아 두면 표지 그림이 걷히지 않고 남아 있다.
function holdPoster() {
  globalThis.requestIdleCallback = () => 0;
}

// 페이지 안에서 돈다. 단추와 판을 걷어 내고, 동물이 아래쪽을 채우게 키운 표지 그림 위에 로고만 놓는다.
// 메신저마다 가장자리를 조금씩 잘라 보여 주므로 로고와 동물은 끝에 붙이지 않는다.
async function arrange() {
  const find = () => ({ poster: document.querySelector('img')?.parentElement, logo: document.querySelector('h1') });
  while (!find().poster || !find().logo || document.querySelector('[data-veiled]'))
    await new Promise((done) => setTimeout(done, 100));
  const { poster, logo } = find();
  document.body.replaceChildren(poster!, logo!);
  Object.assign(poster!.style, { inset: '-12px auto auto -685px', width: '2165px', height: '913px' });
  Object.assign(logo!.style, { position: 'fixed', top: '28px', left: '50%', width: '480px', translate: '-50%' });
  await Promise.all([document.fonts.ready, ...[...document.images].map((picture) => picture.decode())]);
  for (const motion of document.getAnimations()) motion.finish();
}

const { file, width, height } = await ogImage();
await build({ logLevel: 'warn' });
const server = await preview({ preview: { port: 0 }, logLevel: 'warn' });
{
  await using view = new Bun.WebView({ width, height, backend: { type: 'chrome', url: false } });
  await view.navigate('about:blank');
  // 창 크기에는 브라우저의 테두리가 들어가므로, 화면의 크기를 따로 정한다.
  await view.cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await view.cdp('Page.addScriptToEvaluateOnNewDocument', { source: `(${holdPoster.toString()})()` });
  await view.navigate(server.resolvedUrls!.local[0]!);
  await view.evaluate(`(${arrange.toString()})()`);
  const shot = await view.screenshot({ format: 'jpeg', quality: QUALITY });
  await Bun.write(file, shot);
  console.log(file, Math.round(shot.size / 1024) + 'kB');
}
await server.close();
process.exit();
