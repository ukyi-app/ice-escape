import { createRng } from '@core/rng';
import * as THREE from 'three';
import { BEFORE, type Course, COURSE_LENGTH } from './course';
import { createNoiseMap, NOISE_MAP } from './noise';

export const WATER = -1.1;
const BAND = 7; // 무너진 곳에서 완전히 가라앉기까지의 거리(m)

const smooth = (k: number) => {
  const c = Math.min(1, Math.max(0, k));
  return c * c * (3 - 2 * c);
};
// 셰이더와 같은 식이다. 얼음 위의 사람도 얼음과 함께 가라앉는다.
export const sunk = (front: number, s: number) => smooth((front - s) / BAND);

interface Spot {
  s: number;
  lat: number;
}
interface Plate {
  ring: Spot[];
  mid: Spot;
  // 바닥에서 mid 와 ring 이 놓이는 자리. rim 은 옆 판과 틈이 생기게 조금 안으로 들인다.
  m: THREE.Vector3;
  rim: THREE.Vector3[];
}

// 가운데에서 둘레의 모든 변이 바로 보이는가
const opens = (m: THREE.Vector3, rim: THREE.Vector3[]) =>
  rim.every((p, i) => {
    const q = rim[(i + 1) % rim.length]!;
    return (p.z - m.z) * (q.x - m.x) - (p.x - m.x) * (q.z - m.z) > 0;
  });

export type Ice = ReturnType<typeof createIce>;
// half: 그 거리에서 길 가운데부터 얼음 가장자리까지의 폭(m)
export function createIce(course: Course, seed: number, half: (s: number) => number) {
  const rng = createRng(seed ^ 0x1ce);
  const pos: number[] = [],
    nor: number[] = [],
    col: number[] = [],
    center: number[] = [],
    info: number[] = [],
    along: number[] = [];
  const push = (
    p: THREE.Vector3,
    n: THREE.Vector3,
    c: THREE.Color,
    mid: THREE.Vector3,
    s: number,
    rand: number,
    edge: number,
    at: number,
  ) => {
    pos.push(p.x, p.y, p.z);
    nor.push(n.x, n.y, n.z);
    col.push(c.r, c.g, c.b);
    center.push(mid.x, mid.y, mid.z);
    info.push(s, rand, edge);
    along.push(at);
  };
  const up = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Color('#4fb3d4'),
    deep = new THREE.Color('#1b6f93');
  const SEG = Math.min(10, Math.max(6, Math.round(half(0) / 1.7))); // 가로로 나누는 얼음판의 최대 수
  const line = (s: number): Spot[] =>
    Array.from({ length: SEG + 1 }, (_, j) => {
      const rim = j === 0 || j === SEG;
      return {
        s: s + rng.range(-1, 1),
        lat: (j / SEG - 0.5) * 2 * half(s) + (rim ? Math.sign(j - 1) * rng.range(-0.3, 1.3) : rng.range(-0.8, 0.8)),
      };
    });
  const world = (p: Spot, y = 0) => {
    const w = course.sample(p.s, p.lat);
    return new THREE.Vector3(w.x, y, w.z);
  };

  // 앞뒤 두 금 사이의 a 번째부터 b 번째까지를 얼음판으로 나눈다. 판의 윗면은 가운데에서 둘레로 부채처럼 편다.
  // 움푹한 판은 그 일부가 뒤집혀 옆 판과 같은 높이에서 겹치고, 두 면이 번갈아 보이며 깜빡인다. 그런 판은 제대로 펴질 때까지 둘로 가른다.
  const carve = (back: Spot[], front: Spot[], a: number, b: number): Plate[] => {
    const ring = [...back.slice(a, b + 1), ...front.slice(a, b + 1).toReversed()];
    const mid = {
      s: ring.reduce((t, p) => t + p.s, 0) / ring.length,
      lat: ring.reduce((t, p) => t + p.lat, 0) / ring.length,
    };
    const m = world(mid);
    const rim = ring.map((p) => {
      const v = world(p);
      return v.lerp(m, 0.05 / Math.max(0.6, v.distanceTo(m)) + 0.006);
    });
    if (b - a === 1 || opens(m, rim)) return [{ ring, mid, m, rim }];
    const middle = (a + b) >> 1;
    return [...carve(back, front, a, middle), ...carve(back, front, middle, b)];
  };

  let s = -BEFORE + 4;
  let back = line(s);
  while (s < COURSE_LENGTH - 10) {
    const next = s + rng.range(4.2, 7.6);
    const front = line(next);
    const cuts = [0, ...Array.from({ length: SEG - 1 }, (_, i) => i + 1).filter(() => rng.next() < 0.42), SEG];
    for (const { ring, mid, m, rim } of cuts.slice(1).flatMap((b, i) => carve(back, front, cuts[i]!, b))) {
      const rand = rng.next();
      const top = new THREE.Color().setHSL(0.545, 0.35, 0.86 + rand * 0.07);
      for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length;
        const [p, q] = [rim[i]!, rim[j]!];
        push(m, up, top, m, mid.s, rand, 0, mid.s);
        push(p, up, top, m, mid.s, rand, 1, ring[i]!.s);
        push(q, up, top, m, mid.s, rand, 1, ring[j]!.s);
        const out = new THREE.Vector3().subVectors(q, p).cross(up).normalize();
        if (out.dot(new THREE.Vector3().subVectors(p, m)) < 0) out.negate();
        const low = (v: THREE.Vector3) => v.clone().lerp(m, 0.07).setY(-1.7);
        const [pl, ql] = [low(p), low(q)];
        for (const [v, tone, at] of [
          [p, side, i],
          [pl, deep, i],
          [q, side, j],
          [q, side, j],
          [pl, deep, i],
          [ql, deep, j],
        ] as const)
          push(v, out, tone, m, mid.s, rand, 0, ring[at]!.s);
      }
    }
    back = front;
    s = next;
  }
  // 길가의 깃대. 얼음과 같은 셰이더를 써서 함께 기울고 가라앉는다.
  const cloth = new THREE.Color('#ff5a1f'),
    pole = new THREE.Color('#3b2a24');
  for (let at = -20; at < COURSE_LENGTH - 20; at += 13) {
    for (const lat of [0.5 - half(at), half(at) - 0.5]) {
      const w = course.sample(at, lat);
      const base = new THREE.Vector3(w.x, 0, w.z),
        rand = rng.next();
      const dir = new THREE.Vector3(w.dx, 0, w.dz),
        cross = new THREE.Vector3(-w.dz, 0, w.dx);
      const quad = (o: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3, n: THREE.Vector3, c: THREE.Color) => {
        const [A, B, C, D] = [o, o.clone().add(u), o.clone().add(u).add(v), o.clone().add(v)];
        for (const p of [A, B, C, A, C, D]) push(p, n, c, base, at, rand, 0, at);
      };
      for (const [u, n] of [
        [dir, cross],
        [cross, dir],
      ] as const)
        quad(
          base.clone().addScaledVector(u, -0.05),
          u.clone().multiplyScalar(0.1),
          new THREE.Vector3(0, 2.6, 0),
          n,
          pole,
        );
      const tip = base.clone().setY(2.55);
      for (const n of [cross, cross.clone().negate()]) {
        push(tip, n, cloth, base, at, rand, 0, at);
        push(tip.clone().setY(1.75), n, cloth, base, at, rand, 0, at);
        push(tip.clone().setY(2.15).addScaledVector(dir, -1.15), n, cloth, base, at, rand, 0, at);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  const attr = (name: string, list: number[], size: number) =>
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  attr('position', pos, 3);
  attr('normal', nor, 3);
  attr('color', col, 3);
  attr('aMid', center, 3);
  attr('aInfo', info, 3);
  attr('aAlong', along, 1);
  const noise = createNoiseMap();
  const uniforms = {
    uNoise: { value: noise },
    uFront: { value: -1e4 },
    uCut: { value: -1e4 },
    uDanger: { value: 0 },
    uEnd: { value: 1e5 },
    uTime: { value: 0 },
  };
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.42,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    const head = `attribute vec3 aMid; attribute vec3 aInfo; attribute float aAlong;
uniform float uFront, uEnd, uTime; varying float vEdge, vAlong, vSunk; varying vec3 vSpot; varying float vTop;
float iceSunk(){ float a = smoothstep(0., ${BAND.toFixed(1)}, uFront - aInfo.x - aInfo.y*1.5); float b = smoothstep(0., 9., aInfo.x - uEnd - aInfo.y*4.); return max(a,b); }
vec3 iceTurn(vec3 p, float k){ float t = aInfo.y*61.; vec3 ax = vec3(cos(t),0.,sin(t)); float g = k*(.1+.42*fract(aInfo.y*7.3))*(.8+.2*sin(uTime*1.4+t)); return p*cos(g)+cross(ax,p)*sin(g)+ax*dot(ax,p)*(1.-cos(g)); }`;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + head)
      .replace('#include <beginnormal_vertex>', 'float kIce = iceSunk(); vec3 objectNormal = iceTurn(normal, kIce);')
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = aMid + iceTurn(position - aMid, kIce)*mix(1., .9, kIce);
transformed.y += -kIce*(1.05+.35*aInfo.y) + kIce*.12*sin(uTime*1.7+aInfo.y*50.);
transformed.xz += kIce*vec2(cos(aInfo.y*90.),sin(aInfo.y*90.))*.9;
vEdge = aInfo.z; vAlong = aAlong; vSunk = kIce; vSpot = position; vTop = step(.5, normal.y);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uCut, uDanger, uTime; varying float vEdge, vAlong, vSunk; varying vec3 vSpot; varying float vTop;${NOISE_MAP}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float drift = fbm(vSpot.xz*.23); float snow = smoothstep(.42,.6,drift); float grain = noise(vSpot.xz*5.);
float scratch = smoothstep(.8,.86,noise(vSpot.xz*vec2(.35,5.)+drift*3.));
vec3 iceTop = mix(vec3(.50,.76,.88), vec3(.92,.965,.99), snow) * (.965+.05*grain) + scratch*(1.-snow)*.09;
float crack = smoothstep(.95,1.,vEdge);
iceTop = mix(iceTop, vec3(.16,.45,.6), crack*.55);
float behind = uDanger * smoothstep(-.1,1.2,uCut-vAlong) * (1.-vSunk);
iceTop = mix(iceTop, vec3(.98,.2,.13), behind*.42);
float bar = smoothstep(.42,.3,abs(vAlong-uCut)); float halo = smoothstep(2.6,0.,abs(vAlong-uCut));
float shown = step(-9000.,uCut)*(1.-vSunk);
iceTop = mix(iceTop, vec3(.95,.03,.01), shown*max(bar, halo*(.12+.4*uDanger)));
diffuseColor.rgb = mix(diffuseColor.rgb, iceTop, vTop);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12,.38,.5), vSunk*.55);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
float glow = smoothstep(.985-.1*uDanger,1.,vEdge)*behind;
totalEmissiveRadiance += vec3(1.,.03,.01)*vTop*(glow*.9 + shown*bar*(.3+.45*uDanger));`,
      );
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return {
    mesh,
    uniforms,
    dispose() {
      geometry.dispose();
      material.dispose();
      noise.dispose();
    },
  };
}
