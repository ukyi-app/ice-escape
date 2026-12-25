import { createRng } from '@core/rng';
import * as THREE from 'three';
import { BEFORE, type Course, COURSE_LENGTH } from './course';
import { WATER } from './ice';
import { NOISE } from './noise';

const c = (hex: string) => new THREE.Color(hex);
// 출발할 때의 하늘. 시드마다 하나를 고른다.
const SKIES = [
  { top: c('#1f6fc0'), mid: c('#7cc0ea'), low: c('#ffc39b') },
  { top: c('#1668b8'), mid: c('#74c3ee'), low: c('#dff2f7') },
  { top: c('#3a4ea6'), mid: c('#a49fe0'), low: c('#ffb3bd') },
];
// 종이 울릴수록 밤이 깊어지고 오로라가 뜬다.
const DAY = {
  sea: c('#07536f'),
  sun: c('#ffe0bd'),
  sky: c('#d6ecff'),
  ground: c('#5b9ab8'),
  power: 3,
  fill: 1.75,
};
const NIGHT = {
  top: c('#071030'),
  mid: c('#123a5e'),
  low: c('#2b7a83'),
  sea: c('#04202f'),
  sun: c('#a9c8ff'),
  sky: c('#8fb7e6'),
  ground: c('#2b5a70'),
  power: 1.7,
  fill: 1.5,
};

export type World = ReturnType<typeof createWorld>;
// half: 길 가운데부터 얼음 가장자리까지 가장 넓은 폭(m)
export function createWorld(course: Course, seed: number, half: number, shadow: number) {
  const rng = createRng(seed ^ 0xbe49);
  const look = createRng(seed ^ 0x5c1);
  const DAWN = { ...DAY, ...SKIES[look.int(SKIES.length)]! };
  // 빙산이 얼마나 많고 큰지. 드문드문한 바다부터 산이 늘어선 바다까지 있다.
  const bergs = { count: Math.round(look.range(26, 62)), big: look.range(0.15, 0.5), tall: look.range(0.85, 1.45) };
  const group = new THREE.Group();
  const shared = {
    uTime: { value: 0 },
    uNight: { value: 0 },
    uTop: { value: DAWN.top.clone() },
    uMid: { value: DAWN.mid.clone() },
    uLow: { value: DAWN.low.clone() },
    uSea: { value: DAWN.sea.clone() },
    uSun: { value: new THREE.Vector3(0.62, 0.42, -0.66).normalize() },
  };
  const fog = new THREE.Fog('#c9d6d6', 90, 470);

  const SKY = `uniform float uTime,uNight; uniform vec3 uTop,uMid,uLow,uSun;${NOISE}
vec3 skyColor(vec3 d){ float h=max(d.y,0.); vec3 col=mix(uLow,uMid,smoothstep(0.,.12,h)); col=mix(col,uTop,smoothstep(.08,.55,h));
  float s=max(dot(d,uSun),0.); col+=(1.-uNight)*vec3(1.,.72,.42)*(pow(s,9.)*.3+pow(s,420.)*2.2); return col; }`;
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(900, 40, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: shared,
      vertexShader:
        'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 vD;${SKY}
void main(){ vec3 d=normalize(vD); vec3 col=skyColor(d);
  if(d.y>.02 && uNight>.001){ vec2 p=d.xz/(d.y+.22);
    float star=step(.9975,hash(floor(d.xz/(d.y+.35)*190.)))*smoothstep(.12,.5,d.y); col+=star*uNight*.8;
    float glow=0.; vec3 au=vec3(0.);
    for(int i=0;i<3;i++){ float f=float(i); float w=p.y*.75+f*1.5+sin(p.x*.8+uTime*.06+f*2.)*.75+noise(p*vec2(1.1,.8)+uTime*.05+f*9.)*1.1; float r=abs(fract(w*.33)-.5)*2.; float ray=.55+.45*noise(vec2(p.x*9.+f*5.,uTime*.35)); glow=pow(max(0.,1.-r*1.7),3.)*ray*smoothstep(.03,.22,d.y)*smoothstep(.95,.35,d.y); au+=glow*mix(vec3(.12,.95,.55),vec3(.45,.3,.95),clamp(f*.4+d.y*.7,0.,1.)); }
    col+=au*uNight*.75; }
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    }),
  );
  sky.renderOrder = 2;
  sky.name = 'sky';
  group.add(sky);

  const sea = new THREE.Mesh(
    new THREE.CircleGeometry(860, 48).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: shared,
      vertexShader:
        'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec3 vW; uniform vec3 uSea;${SKY}
vec3 wave(vec2 p){ return noised(p*.16+uTime*.12)*vec3(1.3,vec2(.208))+noised(p*.45-uTime*.2)*vec3(.5,vec2(.225))+noised(p*1.3+uTime*.35)*vec3(.16,vec2(.208)); }
void main(){ vec3 v=normalize(cameraPosition-vW); float far=length(cameraPosition-vW);
  vec3 slope=wave(vW.xz); float w=slope.x; vec3 n=normalize(vec3(-slope.y,2.2,-slope.z)); n=normalize(mix(n,vec3(0.,1.,0.),smoothstep(60.,420.,far)*.8));
  float fres=.04+.96*pow(1.-max(dot(n,v),0.),5.); vec3 r=reflect(-v,n); r.y=abs(r.y)+.16; r=normalize(r);
  vec3 col=mix(uSea*(.75+.5*w*.5),skyColor(r)*.85,clamp(fres,0.,.8));
  float g=pow(max(dot(r,uSun),0.),160.); col+=g*vec3(1.,.8,.55)*(1.-uNight)*.9;
  col=mix(col,mix(uLow,uMid,.5),smoothstep(150.,620.,far)*.9);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    }),
  );
  sea.position.y = WATER;
  // 하늘과 바다는 넓고 계산이 많다. 다른 것에 가려질 자리까지 칠하지 않게 맨 나중에 그린다.
  sea.renderOrder = 1;
  sea.name = 'sea';
  group.add(sea);

  const hemi = new THREE.HemisphereLight(DAWN.sky, DAWN.ground, DAWN.fill);
  const sun = new THREE.DirectionalLight(DAWN.sun, DAWN.power);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(shadow);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 10, far: 240 });
  group.add(hemi, sun, sun.target);

  // 빙산과 유빙. 길에서 충분히 떨어진 곳에만 놓는다.
  const path = Array.from({ length: Math.ceil((BEFORE + COURSE_LENGTH) / 8) }, (_, i) => course.sample(i * 8 - BEFORE));
  const clear = (x: number, z: number, r: number) => path.every((p) => (p.x - x) ** 2 + (p.z - z) ** 2 > r * r);
  const bergMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.55 });
  const dummy = new THREE.Object3D();
  for (let kind = 0; kind < 4; kind++) {
    const g = new THREE.IcosahedronGeometry(1, 2);
    const p = g.getAttribute('position');
    const colors: number[] = [];
    const f = [rng.range(1.5, 2.6), rng.range(1.5, 2.6), rng.range(0, 6)];
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const k =
        1 +
        0.26 * Math.sin(x * f[0]! * 1.9 + f[2]!) * Math.cos(z * f[1]! * 1.7) +
        0.13 * Math.sin((x + y - z) * 5 + f[2]!);
      const lift = y > 0 ? y ** 1.15 * (1 + 0.6 * Math.max(0, Math.sin(x * 2.4 + z * 1.6 + f[2]!))) : y * 0.4;
      p.setXYZ(i, x * k, lift * k, z * k);
    }
    for (let i = 0; i < p.count; i += 3) {
      const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
      const tone = new THREE.Color().lerpColors(c('#3fa3c6'), c('#eef8fc'), Math.min(1, Math.max(0, 0.12 + y * 1.5)));
      for (let j = 0; j < 3; j++) colors.push(tone.r, tone.g, tone.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    const spots: THREE.Matrix4[] = [];
    for (let i = 0; i < bergs.count; i++) {
      const near = path[rng.int(path.length)]!,
        big = rng.next() < bergs.big;
      const size = big ? rng.range(12, 30) : rng.range(2.5, 8);
      const away = half + size * 1.35 + rng.range(6, big ? 190 : 60),
        turn = rng.range(0, 6.28);
      const [x, z] = [near.x + Math.cos(turn) * away, near.z + Math.sin(turn) * away];
      if (!clear(x, z, half + size * 1.35 + 3)) continue;
      dummy.position.set(x, WATER - size * 0.06, z);
      dummy.rotation.set(0, rng.range(0, 6.28), 0);
      dummy.scale.set(size, size * rng.range(0.7, 1.25) * bergs.tall, size * rng.range(0.7, 1.2));
      dummy.updateMatrix();
      spots.push(dummy.matrix.clone());
    }
    const mesh = new THREE.InstancedMesh(g, bergMat, spots.length);
    spots.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  const floe = new THREE.CylinderGeometry(1, 0.92, 0.35, 7);
  const floeMat = new THREE.MeshStandardMaterial({ color: '#e4f3f9', flatShading: true, roughness: 0.6 });
  const floes: THREE.Matrix4[] = [];
  while (floes.length < 420) {
    const near = path[rng.int(path.length)]!,
      size = rng.range(0.5, 2.8);
    const away = half + size + rng.range(1.5, 34),
      turn = rng.range(0, 6.28);
    const [x, z] = [near.x + Math.cos(turn) * away, near.z + Math.sin(turn) * away];
    if (!clear(x, z, half + size + 1.2)) {
      if (rng.next() < 0.002) break;
      continue;
    }
    dummy.position.set(x, WATER + 0.06, z);
    dummy.rotation.set(rng.range(-0.05, 0.05), rng.range(0, 6.28), rng.range(-0.05, 0.05));
    dummy.scale.set(size, 1, size * rng.range(0.6, 1));
    dummy.updateMatrix();
    floes.push(dummy.matrix.clone());
  }
  const floeMesh = new THREE.InstancedMesh(floe, floeMat, floes.length);
  floes.forEach((m, i) => floeMesh.setMatrixAt(i, m));
  floeMesh.frustumCulled = false;
  group.add(floeMesh);

  // 카메라 둘레를 도는 눈발
  const flakes = new THREE.BufferGeometry();
  flakes.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      Array.from({ length: 1500 * 3 }, () => rng.range(-1, 1)),
      3,
    ),
  );
  const snow = new THREE.Points(
    flakes,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...shared, uAt: { value: new THREE.Vector3() }, uWind: { value: 1 } },
      vertexShader: `uniform float uTime; uniform vec3 uAt; varying float vA; void main(){ vec3 box=vec3(34.,16.,34.); vec3 p=position*box+vec3(uTime*-4.,uTime*-3.2,uTime*2.5+sin(uTime+position.x*20.)); p=mod(p-uAt+box,box*2.)-box+uAt; vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(90./-v.z,1.,7.); vA=smoothstep(40.,8.,-v.z)*smoothstep(1.,4.,-v.z); }`,
      fragmentShader:
        'varying float vA; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.),vA*.75*smoothstep(.5,.2,r)); }',
    }),
  );
  snow.frustumCulled = false;
  snow.name = 'snow';
  group.add(snow);

  let night = 0;
  return {
    group,
    fog,
    sun,
    // night: 0(새벽)~1(오로라가 뜬 밤)
    update(dt: number, focus: THREE.Vector3, eye: THREE.Vector3, nightTo: number, time: number) {
      night += (nightTo - night) * Math.min(1, dt * 0.7);
      shared.uTime.value = time;
      shared.uNight.value = night;
      shared.uTop.value.lerpColors(DAWN.top, NIGHT.top, night);
      shared.uMid.value.lerpColors(DAWN.mid, NIGHT.mid, night);
      shared.uLow.value.lerpColors(DAWN.low, NIGHT.low, night);
      shared.uSea.value.lerpColors(DAWN.sea, NIGHT.sea, night);
      fog.color.copy(shared.uLow.value).lerp(shared.uMid.value, 0.7);
      hemi.color.lerpColors(DAWN.sky, NIGHT.sky, night);
      hemi.groundColor.lerpColors(DAWN.ground, NIGHT.ground, night);
      hemi.intensity = DAWN.fill + (NIGHT.fill - DAWN.fill) * night;
      sun.color.lerpColors(DAWN.sun, NIGHT.sun, night);
      sun.intensity = DAWN.power + (NIGHT.power - DAWN.power) * night;
      sun.target.position.copy(focus);
      sun.position.copy(focus).addScaledVector(shared.uSun.value, 120);
      sky.position.copy(eye);
      sea.position.set(eye.x, WATER, eye.z);
      snow.material.uniforms.uAt!.value.copy(eye);
    },
    dispose() {
      group.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
      sun.shadow.map?.dispose();
    },
  };
}
