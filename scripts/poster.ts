// 첫 화면에서 3D 보다 먼저 보여 줄 표지 그림을 찍는다: bun run poster
// 기다리는 장면의 카메라, 동물, 빙하, 빛을 바꿨으면 다시 돌린다. 그림이 3D 와 다르면 3D 로 바뀌는 순간 화면이 튄다.
// Chrome 이 있어야 한다. 표준 위치에 없으면 BUN_CHROME_PATH 로 알려 준다.
import type { Camera, Mesh, MeshBasicMaterial, Object3D, WebGLRenderer } from 'three';
import { build, preview } from 'vite';

const OUT = new URL('../client/widgets/race-screen/assets/', import.meta.url).pathname;
// 3D 는 창의 높이에 맞춰 그려지므로 가로만 넉넉하면 어떤 창에도 맞는다. 세로 화면은 시야각이 달라 따로 찍는다.
const SHOTS = [
  { name: 'wide', width: 2560, height: 1080 },
  { name: 'tall', width: 1198, height: 1200 },
];
const QUALITY = 0.8;

declare global {
  var seen: { gl?: WebGLRenderer; scene?: Object3D };
}

// 페이지 안에서 돈다. 준비 작업이 끝나지 않게 막아 두면 장면이 표지와 같은 첫 순간에 멈춰 있다.
function watch() {
  globalThis.requestIdleCallback = () => 0;
  globalThis.seen = {};
  const hook = new EventTarget();
  hook.addEventListener('observe', (event) => {
    const { detail } = event as CustomEvent;
    if (detail.isWebGLRenderer) seen.gl ??= detail;
    if (detail.isScene) seen.scene ??= detail;
  });
  Object.assign(globalThis, { __THREE_DEVTOOLS__: hook });
}

// 페이지 안에서 돈다. 바다, 얼음, 동물을 겹치면 원래 장면이 되는 세 장으로 나눠 찍는다.
async function shoot(width: number, height: number, quality: number) {
  const drawn = () => seen.gl && seen.scene?.getObjectByName('stage') && seen.gl.info.render.triangles > 0;
  while (!drawn()) await new Promise((done) => setTimeout(done, 100));
  const { gl, scene } = seen as { gl: WebGLRenderer; scene: Object3D };
  const camera = await new Promise<Camera>((done) => {
    const render = gl.render.bind(gl);
    gl.render = (what, eye) => {
      gl.render = render;
      render(what, eye);
      done(eye);
    };
  });
  gl.setPixelRatio(2);
  gl.setSize(width, height, false);

  const stage = scene.getObjectByName('stage')!;
  const isMesh = (o: Object3D): o is Mesh => 'isMesh' in o;
  const meshes = (root: Object3D) => {
    const list: Mesh[] = [];
    root.traverse((o) => isMesh(o) && list.push(o));
    return list;
  };
  const [sky, sea] = ['sky', 'sea'].map((name) => meshes(stage).find((o) => o.name === name)!) as [Mesh, Mesh];
  const land = meshes(stage).filter((o) => o !== sky && o !== sea);
  const herd = meshes(scene).filter((o) => o !== sky && o !== sea && !land.includes(o));
  // 눈발은 움직이고 있어야 자연스럽다. 3D 가 드러날 때 함께 나온다.
  stage.getObjectByName('snow')!.visible = false;

  const canvas = new OffscreenCanvas(width, height);
  const paper = canvas.getContext('2d', { willReadFrequently: true })!;
  const show = (list: Mesh[], on: boolean) => list.forEach((o) => (o.visible = on));
  const paint = (list: Mesh[], on: boolean) => list.forEach((o) => ((o.material as MeshBasicMaterial).colorWrite = on));
  const grab = () => {
    gl.render(scene, camera);
    paper.clearRect(0, 0, width, height);
    paper.drawImage(gl.domElement, 0, 0, width, height);
    return paper.getImageData(0, 0, width, height).data;
  };
  const hidden = land.filter((o) => !o.visible);
  const visible = land.filter((o) => o.visible);

  const all = grab();
  show(herd, false);
  const empty = grab();
  show(visible, false);
  const water = grab();
  // 가리는 것은 깊이만 남기고 색을 칠하지 않으면, 앞에 보이는 부분만 불투명하게 찍힌다.
  show([sky], false);
  show(visible, true);
  paint([sea], false);
  const iceCover = grab();
  show(herd, true);
  paint(visible, false);
  const herdCover = grab();
  if (hidden.some((o) => o.visible)) throw new Error('숨은 것이 찍혔다');

  // under 위에 얹으면 over 가 되는 가장 옅은 그림. 그림자는 검은 반투명으로 남는다.
  const lift = (over: Uint8ClampedArray, under: Uint8ClampedArray, cover: Uint8ClampedArray) => {
    const image = new ImageData(width, height);
    for (let i = 0; i < over.length; i += 4) {
      let alpha = cover[i + 3]! / 255;
      for (let c = i; c < i + 3; c++) {
        const [o, u] = [over[c]!, under[c]!];
        if (Math.abs(o - u) > 2) alpha = Math.max(alpha, o < u ? 1 - o / u : (o - u) / (255 - u));
      }
      if (!alpha) continue;
      for (let c = i; c < i + 3; c++) image.data[c] = (over[c]! - under[c]! * (1 - alpha)) / alpha;
      image.data[i + 3] = alpha * 255;
    }
    return image;
  };
  const save = async (image: ImageData) => {
    paper.putImageData(image, 0, 0);
    const blob = await canvas.convertToBlob({ type: 'image/webp', quality });
    return (await blob.bytes()).toBase64();
  };
  return {
    sea: await save(new ImageData(new Uint8ClampedArray(water), width, height)),
    ice: await save(lift(empty, water, iceCover)),
    herd: await save(lift(all, empty, herdCover)),
  };
}

await build({ logLevel: 'warn' });
const server = await preview({ preview: { port: 0 }, logLevel: 'warn' });
const [address] = server.resolvedUrls!.local;
for (const { name, width, height } of SHOTS) {
  await using view = new Bun.WebView({
    width,
    height,
    backend: { type: 'chrome', url: false, argv: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  });
  await view.navigate('about:blank');
  // 창 크기에는 브라우저의 테두리가 들어가므로, 화면의 크기를 따로 정한다.
  await view.cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await view.cdp('Page.addScriptToEvaluateOnNewDocument', { source: `(${watch.toString()})()` });
  await view.navigate(address!);
  const layers = await view.evaluate<Record<string, string>>(`(${shoot.toString()})(${width}, ${height}, ${QUALITY})`);
  for (const [layer, data] of Object.entries(layers)) {
    const bytes = Uint8Array.fromBase64(data);
    await Bun.write(`${OUT}${name}-${layer}.webp`, bytes);
    console.log(`${name}-${layer}.webp`, Math.round(bytes.length / 1024) + 'kB');
  }
}
await server.close();
process.exit();
