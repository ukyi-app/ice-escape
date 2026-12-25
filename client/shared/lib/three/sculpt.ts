import * as THREE from 'three';

export type V3 = readonly [number, number, number];

// 덩어리 하나. 타원체이고, round 를 주면 모서리가 그만큼 둥근 상자다.
export interface Lump {
  at: V3;
  size: V3; // 반지름, 또는 상자의 가로·세로·높이의 절반
  color: string;
  turn?: V3;
  round?: number;
  // paint: 모양은 그대로 두고 겹치는 겉면의 색만 바꾼다. carve: 겹치는 부분을 파낸다.
  as?: 'paint' | 'carve';
}

interface Options {
  cell: number; // 표면을 나누는 간격(m). 작을수록 매끈하고 무겁다.
  melt: number; // 덩어리끼리 녹아 붙는 정도(m)
}

const EDGE = 0.02; // 칠한 곳의 가장자리가 번지는 폭(m)

function distanceTo({ at, size, turn, round }: Lump) {
  const back = new THREE.Matrix4()
    .compose(
      new THREE.Vector3(...at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(turn ?? [0, 0, 0]))),
      new THREE.Vector3(1, 1, 1),
    )
    .invert().elements;
  const [a, b, c] = size;
  return (x: number, y: number, z: number): number => {
    const px = back[0] * x + back[4] * y + back[8] * z + back[12];
    const py = back[1] * x + back[5] * y + back[9] * z + back[13];
    const pz = back[2] * x + back[6] * y + back[10] * z + back[14];
    if (round !== undefined) {
      const qx = Math.abs(px) - a + round;
      const qy = Math.abs(py) - b + round;
      const qz = Math.abs(pz) - c + round;
      const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0));
      return outside + Math.min(Math.max(qx, qy, qz), 0) - round;
    }
    const near = Math.hypot(px / a, py / b, pz / c);
    const steep = Math.hypot(px / (a * a), py / (b * b), pz / (c * c));
    return steep === 0 ? -Math.min(a, b, c) : (near * (near - 1)) / steep;
  };
}

// 여러 덩어리를 이음매 없이 한 몸으로 녹여 붙인 도형을 만든다(부호 거리 함수 + surface nets).
export function sculpt(lumps: readonly Lump[], { cell, melt }: Options): THREE.BufferGeometry {
  const parts = lumps.map((lump) => ({ far: distanceTo(lump), tone: new THREE.Color(lump.color), as: lump.as }));
  const solids = parts.filter((p) => !p.as);
  const holes = parts.filter((p) => p.as === 'carve');
  const paints = parts.filter((p) => p.as === 'paint');

  const field = (x: number, y: number, z: number): number => {
    let d = Infinity;
    for (const { far } of solids) {
      const e = far(x, y, z);
      const h = Math.max(melt - Math.abs(d - e), 0) / melt;
      d = Math.min(d, e) - (d === Infinity ? 0 : (h * h * melt) / 4);
    }
    for (const { far } of holes) {
      const e = -far(x, y, z);
      const h = Math.max(melt / 2 - Math.abs(d - e), 0) / (melt / 2);
      d = Math.max(d, e) + (h * h * melt) / 8;
    }
    return d;
  };

  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const { at, size, as } of lumps) {
    if (as) continue;
    const reach = Math.max(...size);
    for (const i of [0, 1, 2]) {
      lo[i] = Math.min(lo[i]!, at[i]! - reach - cell * 2);
      hi[i] = Math.max(hi[i]!, at[i]! + reach + cell * 2);
    }
  }
  const [nx, ny, nz] = lo.map((from, i) => Math.ceil((hi[i]! - from) / cell) + 1) as [number, number, number];
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const grid = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) grid[at(i, j, k)] = field(lo[0]! + i * cell, lo[1]! + j * cell, lo[2]! + k * cell);
    }
  }

  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const index: number[] = [];
  const vertexOf = new Int32Array(grid.length).fill(-1);
  const color = new THREE.Color();

  const addVertex = (start: V3): number => {
    let [x, y, z] = start;
    let n = [0, 1, 0];
    // 격자로 어림한 점을 실제 표면 위로 옮긴다.
    for (let round = 0; round < 3; round++) {
      const e = cell * 0.2;
      const g = [
        field(x + e, y, z) - field(x - e, y, z),
        field(x, y + e, z) - field(x, y - e, z),
        field(x, y, z + e) - field(x, y, z - e),
      ];
      const steep = Math.hypot(...g) || 1;
      n = g.map((v) => v / steep);
      if (round === 2) break;
      const d = Math.max(-cell, Math.min(cell, (field(x, y, z) * 2 * e) / steep));
      x -= n[0]! * d;
      y -= n[1]! * d;
      z -= n[2]! * d;
    }
    // 가까운 덩어리일수록 색을 많이 나눠 준다.
    let total = 0;
    color.setRGB(0, 0, 0);
    const nears = solids.map(({ far }) => far(x, y, z));
    const nearest = Math.min(...nears);
    solids.forEach(({ tone }, i) => {
      const share = Math.exp(-(nears[i]! - nearest) / EDGE);
      total += share;
      color.r += tone.r * share;
      color.g += tone.g * share;
      color.b += tone.b * share;
    });
    color.multiplyScalar(1 / total);
    for (const { far, tone } of paints) {
      color.lerp(tone, Math.min(1, Math.max(0, 0.5 - far(x, y, z) / (EDGE * 2))));
    }
    pos.push(x, y, z);
    nor.push(...n);
    col.push(color.r, color.g, color.b);
    return pos.length / 3 - 1;
  };

  const step = [1, nx, nx * ny];
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const here = at(i, j, k);
        let crossed = 0;
        let sx = 0;
        let sy = 0;
        let sz = 0;
        for (let axis = 0; axis < 3; axis++) {
          const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
          for (let corner = 0; corner < 4; corner++) {
            const offset = [0, 0, 0];
            offset[u] = corner & 1;
            offset[v] = corner >> 1;
            const from = here + offset[0]! + offset[1]! * nx + offset[2]! * nx * ny;
            const a = grid[from]!;
            const b = grid[from + step[axis]!]!;
            if (a < 0 === b < 0) continue;
            offset[axis] = a / (a - b);
            crossed++;
            sx += offset[0]!;
            sy += offset[1]!;
            sz += offset[2]!;
          }
        }
        if (!crossed) continue;
        vertexOf[here] = addVertex([
          lo[0]! + (i + sx / crossed) * cell,
          lo[1]! + (j + sy / crossed) * cell,
          lo[2]! + (k + sz / crossed) * cell,
        ]);
        // 격자 변이 표면을 지날 때마다, 그 변을 둘러싼 네 칸의 점을 사각형으로 잇는다.
        const spot = [i, j, k];
        for (let axis = 0; axis < 3; axis++) {
          const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
          if (!spot[u] || !spot[v]) continue;
          const a = grid[here]! < 0;
          if (a === grid[here + step[axis]!]! < 0) continue;
          const quad = [here, here - step[u]!, here - step[u]! - step[v]!, here - step[v]!].map((c) => vertexOf[c]!);
          const [p, q, r, s] = a ? quad : quad.toReversed();
          index.push(p!, q!, r!, p!, r!, s!);
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geometry.setIndex(index);
  return geometry;
}
