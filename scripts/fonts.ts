// 화면 문구에 나오는 글자만 담은 작은 글꼴을 만든다: bun run fonts
// 문구에 새 글자가 들어갔으면 다시 돌린다. 글꼴을 다루는 파이썬 도구를 불러 쓰므로 uv 가 있어야 한다.
import { $ } from 'bun';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { screenLetters } from './screen-letters';

const TOOL = ['--from', 'fonttools[woff]==4.69.1'];
const OUT = new URL('../client/app/fonts/', import.meta.url).pathname;
const PACKAGES = new URL('../node_modules/', import.meta.url).pathname;

const POSTER = '@fontsource/black-han-sans';
const BODY = 'pretendard/dist';
const WEIGHTS = 'wght=400:900'; // 화면에서 쓰는 굵기

const work = await mkdtemp(join(tmpdir(), 'fonts-'));
await Bun.write(OUT + 'letters.txt', await screenLetters());

// 원래 이름은 고쳐 만든 글꼴에 남길 수 없다(OFL 의 Reserved Font Name). 저작권(0)과 라이선스(13, 14)만 남긴다.
// tnum 은 숫자의 너비를 같게 하는 기능이다. 따로 적지 않으면 빠진다.
const trim = async (from: string, name: string) => {
  await $`uvx ${TOOL} pyftsubset ${from} --text-file=${OUT}letters.txt --flavor=woff2 --layout-features+=tnum --name-IDs=0,13,14 --output-file=${OUT}${name}.woff2`;
  console.log(name, Math.round(Bun.file(`${OUT}${name}.woff2`).size / 1024) + 'kB');
};
await trim(`${PACKAGES}${POSTER}/files/black-han-sans-korean-400-normal.woff2`, 'poster');
await $`uvx ${TOOL} fonttools varLib.instancer ${PACKAGES}${BODY}/web/variable/woff2/PretendardVariable.woff2 ${WEIGHTS} -q -o ${work}/body.ttf`;
await trim(`${work}/body.ttf`, 'body');

await Bun.write(OUT + 'poster.LICENSE.txt', Bun.file(`${PACKAGES}${POSTER}/LICENSE`));
await Bun.write(OUT + 'body.LICENSE.txt', Bun.file(`${PACKAGES}${BODY}/LICENSE.txt`));
await rm(work, { recursive: true });
