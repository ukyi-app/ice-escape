import { createRng } from '@core/rng';
import * as THREE from 'three';

// 하늘과 바다의 셰이더가 쓰는 잡음. noised 는 (값, x 기울기, y 기울기)를 한 번에 돌려준다.
export const NOISE = `
float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
vec3 noised(vec2 p){ vec2 i=floor(p), f=fract(p), u=f*f*(3.-2.*f), du=6.*f*(1.-f); float a=hash(i), b=hash(i+vec2(1,0)), c=hash(i+vec2(0,1)), d=hash(i+vec2(1,1)); float k=a-b-c+d; return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y, du*vec2(b-a+k*u.y, c-a+k*u.x)); }`;

const SIZE = 256;
// 화면을 넓게 덮는 얼음은 잡음을 여러 겹 쓴다. 겹마다 네 모서리의 난수를 계산하는 대신 텍스처에서 한 번에 읽는다.
export const NOISE_MAP = `
uniform sampler2D uNoise;
float noise(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.-2.*f); return texture2D(uNoise,(i+f+.5)/${SIZE.toFixed(1)}).r; }
float fbm(vec2 p){ return noise(p)*.55+noise(p*2.1+7.)*.3+noise(p*4.3+3.)*.15; }`;

// NOISE_MAP 의 uNoise 에 넣을 난수판. 경기마다 같은 무늬가 나오게 시드를 고정한다.
export function createNoiseMap(): THREE.DataTexture {
  const rng = createRng(0x9015e);
  const map = new THREE.DataTexture(
    Uint8Array.from({ length: SIZE * SIZE }, () => rng.int(256)),
    SIZE,
    SIZE,
    THREE.RedFormat,
  );
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}
