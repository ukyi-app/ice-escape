import * as THREE from 'three';
import { WATER } from '@/entities/arctic';
import { between } from './math';

const MAX_SHARDS = 700;
const MAX_PUFFS = 2600;
const GRAVITY = 16;

export interface Puff {
  spread?: number;
  up?: number;
  side?: number;
  size?: number;
  life?: number;
  fall?: number;
  drift?: THREE.Vector3;
}

// 튀는 얼음 조각(shard)과, 눈가루·물보라(puff)
export type Particles = ReturnType<typeof createParticles>;
export function createParticles() {
  const shardMesh = new THREE.InstancedMesh(
    new THREE.TetrahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color: '#dff5ff', roughness: 0.3, flatShading: true }),
    MAX_SHARDS,
  );
  shardMesh.frustumCulled = false;
  const shards = Array.from({ length: MAX_SHARDS }, () => ({
    at: new THREE.Vector3(0, -50, 0),
    v: new THREE.Vector3(),
    spin: 0,
    size: 0,
    life: 0,
  }));

  const at = new Float32Array(MAX_PUFFS * 3).fill(-999);
  const look = new Float32Array(MAX_PUFFS * 3);
  const puffs = Array.from({ length: MAX_PUFFS }, () => ({
    v: new THREE.Vector3(),
    life: 0,
    total: 1,
    size: 1,
    fall: 0,
  }));
  const geometry = new THREE.BufferGeometry();
  const atBuffer = new THREE.BufferAttribute(at, 3).setUsage(THREE.DynamicDrawUsage);
  const lookBuffer = new THREE.BufferAttribute(look, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', atBuffer);
  geometry.setAttribute('look', lookBuffer);
  const uScale = { value: 600 };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uScale, uTint: { value: new THREE.Color('#ffffff') } },
    vertexShader: `attribute vec3 look; uniform float uScale; varying float vA;
void main(){ vec4 v=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v;
gl_PointSize=min(look.x*uScale/-v.z,140.); vA=look.y*smoothstep(1.,4.,-v.z); }`,
    fragmentShader: `varying float vA; uniform vec3 uTint;
void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(uTint,vA*smoothstep(.5,.12,r)); }`,
  });
  const puffMesh = new THREE.Points(geometry, material);
  puffMesh.frustumCulled = false;

  const pose = new THREE.Object3D();
  let nextShard = 0;
  let nextPuff = 0;

  return {
    meshes: [shardMesh, puffMesh],
    // 점의 크기는 화면 높이(px)에 비례한다.
    resize(height: number) {
      uScale.value = height * 0.55;
    },
    shard(from: THREE.Vector3, count: number, power = 6, size = 0.3) {
      for (let i = 0; i < count; i++) {
        const s = shards[nextShard++ % MAX_SHARDS]!;
        s.at.set(from.x + between(-0.8, 0.8), from.y + between(0, 0.6), from.z + between(-0.8, 0.8));
        s.v.set(between(-0.6, 0.6) * power, between(0.5, 1.2) * power, between(-0.6, 0.6) * power);
        s.size = size * between(0.4, 1.2);
        s.spin = between(-9, 9);
        s.life = between(0.9, 1.7);
      }
    },
    puff(
      from: THREE.Vector3,
      count: number,
      { spread = 0.5, up = 1.5, side = 1.2, size = 0.5, life = 0.8, fall = 3, drift }: Puff = {},
    ) {
      for (let i = 0; i < count; i++) {
        const k = nextPuff++ % MAX_PUFFS;
        const p = puffs[k]!;
        at[k * 3] = from.x + between(-spread, spread);
        at[k * 3 + 1] = from.y + between(0, spread);
        at[k * 3 + 2] = from.z + between(-spread, spread);
        p.v.set(between(-side, side), between(0.3, 1) * up, between(-side, side));
        if (drift) p.v.add(drift);
        p.life = p.total = life * between(0.6, 1.2);
        p.size = size * between(0.6, 1.3);
        p.fall = fall;
      }
    },
    clear() {
      for (const p of [...shards, ...puffs]) p.life = 0;
    },
    update(dt: number) {
      shards.forEach((s, i) => {
        if (s.life > 0) {
          s.life -= dt;
          s.v.y -= GRAVITY * dt;
          s.at.addScaledVector(s.v, dt);
          if (s.at.y < WATER - 0.4) s.life = 0;
        }
        pose.position.copy(s.at);
        pose.rotation.set(s.spin * s.life, s.spin * 0.7 * s.life, 0);
        pose.scale.setScalar(s.life > 0 ? s.size * Math.min(1, s.life * 3) : 0);
        pose.updateMatrix();
        shardMesh.setMatrixAt(i, pose.matrix);
      });
      shardMesh.instanceMatrix.needsUpdate = true;
      puffs.forEach((p, k) => {
        if (p.life <= 0) {
          // 투명하게만 두면 보이지 않는 네모를 계속 칠한다.
          at[k * 3 + 1] = -999;
          return;
        }
        p.life -= dt;
        p.v.y -= p.fall * dt;
        at[k * 3]! += p.v.x * dt;
        at[k * 3 + 1]! += p.v.y * dt;
        at[k * 3 + 2]! += p.v.z * dt;
        const left = Math.max(0, p.life / p.total);
        look[k * 3] = p.size * (1.7 - left * 0.7);
        look[k * 3 + 1] = left * 0.75;
      });
      atBuffer.needsUpdate = true;
      lookBuffer.needsUpdate = true;
    },
  };
}
