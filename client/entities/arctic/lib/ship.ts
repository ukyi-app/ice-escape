import * as THREE from 'three';

export const HIDDEN_Y = -500; // 배가 오기 전에 놓아두는 높이

// 구조선. 뱃머리가 빙판길 끝에 닿고, 갑판에 뽑힌 사람 수만큼 좌석이 있다. +x 가 뱃머리다.
export type Ship = ReturnType<typeof createShip>;
export function createShip(seats: number) {
  // 갑판의 폭 안에 다 들어가게, 자리가 많으면 촘촘히 놓는다. 1등이 가운데이고 나머지는 좌우로 번갈아 앉는다.
  const apart = seats > 3 ? 2.05 : 2.4;
  const shift = seats % 2 ? 0 : 0.5;
  const seatAt = Array.from({ length: seats }, (_, i) => ((i % 2 ? 1 : -1) * Math.ceil(i / 2) - shift) * apart);
  const group = new THREE.Group();
  const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...extra });
  const add = (
    g: THREE.BufferGeometry,
    m: THREE.Material,
    x: number,
    y: number,
    z: number,
    parent: THREE.Object3D = group,
  ) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  const red = mat('#d62828'),
    white = mat('#f4f7f9'),
    dark = mat('#22303c'),
    orange = mat('#ff7b00'),
    lamp = mat('#fff3c4', { emissive: '#ffd36b', emissiveIntensity: 2.6 });
  const hull = (top: number, bottom: number, y0: number, y1: number, m: THREE.Material) => {
    const outline = (w: number, bow: number) =>
      [
        [-17, -w],
        [8, -w],
        [bow, 0],
        [8, w],
        [-17, w],
      ] as const;
    const up = outline(top, 17),
      low = outline(bottom, 13),
      pos: number[] = [];
    const tri = (...p: (readonly [number, number, number])[]) => p.forEach((q) => pos.push(...q));
    up.forEach(([x, z], i) => {
      const [x2, z2] = up[(i + 1) % 5]!,
        [lx, lz] = low[i]!,
        [lx2, lz2] = low[(i + 1) % 5]!;
      tri([x, y1, z], [x2, y1, z2], [lx, y0, lz]);
      tri([x2, y1, z2], [lx2, y0, lz2], [lx, y0, lz]);
    });
    for (let i = 1; i < 4; i++)
      tri([up[0][0], y1, up[0][1]], [up[i + 1]![0], y1, up[i + 1]![1]], [up[i]![0], y1, up[i]![1]]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    m.side = THREE.DoubleSide;
    add(g, m, 0, 0, 0);
  };
  hull(5.4, 4.2, -3, 1.6, red);
  hull(5.7, 5.4, 1.6, 3.4, mat('#f4f7f9'));
  const deck = new THREE.Shape();
  for (const [x, z] of [
    [-16.6, -5.2],
    [7.8, -5.2],
    [15.8, 0],
    [7.8, 5.2],
    [-16.6, 5.2],
  ] as const)
    deck.lineTo(x, z);
  add(
    new THREE.ShapeGeometry(deck).rotateX(-Math.PI / 2),
    mat('#a8703f', { side: THREE.DoubleSide, roughness: 0.8 }),
    0,
    3.46,
    0,
  );
  add(new THREE.BoxGeometry(11, 3.4, 7.6), white, -9, 5.1, 0);
  add(new THREE.BoxGeometry(7, 2.8, 6.4), white, -9.4, 8.1, 0);
  add(new THREE.BoxGeometry(0.2, 1.1, 5.8), dark, -5.85, 8.4, 0);
  for (const z of [-3.25, 3.25]) add(new THREE.BoxGeometry(5.6, 1, 0.2), dark, -9.4, 8.4, z);
  add(new THREE.CylinderGeometry(1.1, 1.3, 3.6, 16), orange, -12.4, 11.2, 0);
  add(new THREE.CylinderGeometry(1.14, 1.14, 0.7, 16), dark, -12.4, 12.8, 0);
  add(new THREE.CylinderGeometry(0.12, 0.16, 6, 8), dark, -7, 12.4, 0);
  for (const z of [-2.4, 0, 2.4]) {
    add(new THREE.SphereGeometry(0.42, 12, 10), lamp, -5.8, 9.9, z);
  }
  seatAt.forEach((z, i) => {
    const h = i ? 0.35 : 1.15;
    add(new THREE.BoxGeometry(2.3, h, 1.9), orange, 4.6, 3.46 + h / 2, z);
    add(new THREE.BoxGeometry(0.3, 1.5, 1.9), orange, 3.4, 3.46 + h + 0.7, z);
  });
  for (let i = 0; i < 6; i++)
    for (const z of [-3.85, 3.85])
      add(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 14).rotateX(Math.PI / 2), dark, -13.4 + i * 1.8, 5.2, z);
  const beams = [-2.4, 2.4].map((z) => {
    const g = new THREE.ConeGeometry(4.2, 46, 24, 1, true).translate(0, -23, 0).rotateZ(Math.PI / 2);
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader:
        'varying float vX; void main(){ vX=position.x/46.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying float vX; void main(){ gl_FragColor=vec4(1.,.88,.6,.13*pow(1.-clamp(vX,0.,1.),1.6)); }',
    });
    const beam = new THREE.Mesh(g, m);
    beam.position.set(-5.6, 9.9, z);
    group.add(beam);
    return beam;
  });
  const glow = new THREE.PointLight('#ffe2b0', 170, 60, 1.8);
  glow.position.set(6, 9, 0);
  group.add(glow);
  // 숨기지 않고 아래에 둔다: 조명의 수가 바뀌면 장면의 모든 셰이더를 다시 만든다.
  group.position.y = HIDDEN_Y;
  return {
    group,
    seat: (i: number) => [4.7, i ? 3.8 : 4.6, seatAt[i] ?? 0] as const,
    lights(on: boolean) {
      for (const b of beams) b.visible = on;
    },
    update(time: number) {
      beams.forEach((b, i) => {
        b.rotation.set(0, Math.sin(time * 0.7 + i * 2) * 0.3, -0.24);
      });
    },
    dispose() {
      group.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
    },
  };
}
