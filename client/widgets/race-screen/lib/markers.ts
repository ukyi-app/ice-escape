import * as THREE from 'three';
import type { Point } from '@/entities/arctic';

const VERTEX =
  'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';

// 탈락선 위에 선 빨간 빛의 장막과, 얼음 위에 깔린 결승선
export type Markers = ReturnType<typeof createMarkers>;
export function createMarkers() {
  const uHeat = { value: 0 };
  const uTime = { value: 0 };
  const curtain = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uHeat, uTime },
      vertexShader: VERTEX,
      fragmentShader: `varying vec2 vUv; uniform float uHeat, uTime;
void main(){
  float base = smoothstep(.09,.0,vUv.y);
  float wall = (.1+.22*uHeat+pow(1.-vUv.y,1.6)*.3)*(.85+.15*sin(vUv.x*70.+uTime*7.));
  float rim = smoothstep(.955,.975,vUv.y);
  gl_FragColor = vec4(mix(vec3(.93,.05,.03),vec3(1.,.3,.2),max(base,rim)), max(max(base,rim)*.95,wall));
}`,
    }),
  );
  const goal = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: VERTEX,
      fragmentShader: `varying vec2 vUv;
void main(){ vec2 k=floor(vUv*vec2(18.,2.)); gl_FragColor=vec4(mix(vec3(1.,.2,.0),vec3(.95),mod(k.x+k.y,2.)),1.); }`,
    }),
  );
  const lay = (mesh: THREE.Mesh, { x, z, dx, dz }: Point, y: number) => {
    mesh.position.set(x, y, z);
    mesh.rotation.set(0, Math.atan2(-dz, dx) + Math.PI / 2, 0);
  };
  return {
    curtain,
    goal,
    // at 이 null 이면 장막을 걷는다. heat 는 0~1.
    setCut(at: Point | null, wide: number, tall: number, heat: number, time: number) {
      curtain.visible = at !== null;
      if (!at) return;
      lay(curtain, at, 0.02);
      curtain.scale.set(wide, tall, 1);
      uHeat.value = heat;
      uTime.value = time;
    },
    setGoal(at: Point | null, wide: number) {
      goal.visible = at !== null;
      if (!at) return;
      lay(goal, at, 0.03);
      goal.scale.set(wide, 1, 1.8);
    },
    dispose() {
      for (const { geometry, material } of [curtain, goal]) {
        geometry.dispose();
        material.dispose();
      }
    },
  };
}
