// 구워 둔 모델 파일의 모양. 굽는 쪽(scripts/models.ts)과 화면이 함께 쓴다.
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// paint: 사람마다 다른 색을 곱하는 부분(썰매 몸통과 목도리), fixed: 색이 정해진 부분
export type Slot = 'paint' | 'fixed';
export const SLOTS: readonly Slot[] = ['fixed', 'paint'];
export const KINDS = ['animal', 'sled'] as const;
export type Kind = (typeof KINDS)[number];

// 점은 한 벌만 두고, 그 점을 잇는 면의 목록만 여러 벌 둔다. 가까이서 볼 것부터 차례로 가벼워진다.
export interface Skin {
  position: Float32Array;
  normal: Float32Array;
  color: Float32Array;
  levels: Uint16Array[];
}
export interface Model extends Record<Slot, Skin> {
  // 그림자만 드리우는 모양
  shade: { position: Float32Array; index: Uint16Array };
  // 줄이기 전의 점의 수. 정의에 무언가를 더하거나 빼고 다시 굽지 않은 것을 테스트가 이것으로 알아챈다.
  source: number;
}
export type Models = Record<Kind, Model[]>;

// 정수로 적을 때 곱하는 값. 자리는 1mm 까지 적는다.
const SCALE = { position: 1000, normal: 127, color: 255 };

type Faces = [length: number, bytes: number];
interface Shape {
  source: number;
  shade: [points: number, Faces];
  skins: [points: number, Faces[]][];
}
type Header = Record<Kind, Shape[]>;

// encodeIndex: MeshoptDecoder.decodeIndexBuffer 가 푸는 모양으로 면의 목록을 줄인다.
export function packModels(models: Models, encodeIndex: (index: Uint16Array) => Uint8Array): Uint8Array<ArrayBuffer> {
  const parts: Uint8Array[] = [];
  const add = (part: Uint8Array) => {
    parts.push(part);
    return part.length;
  };
  const addIndex = (index: Uint16Array): Faces => [index.length, add(encodeIndex(index))];
  const pack = ({ source, shade, ...model }: Model): Shape => {
    add(squeeze(shade.position, SCALE.position));
    const shadow: Shape['shade'] = [shade.position.length / 3, addIndex(shade.index)];
    const skins = SLOTS.map((slot): [number, Faces[]] => {
      const { position, normal, color, levels } = model[slot];
      add(squeeze(position, SCALE.position));
      add(squeeze(normal, SCALE.normal));
      add(squeeze(color.map(toScreen), SCALE.color));
      return [position.length / 3, levels.map(addIndex)];
    });
    return { source, shade: shadow, skins };
  };
  const header: Header = { animal: models.animal.map(pack), sled: models.sled.map(pack) };
  const head = new TextEncoder().encode(JSON.stringify(header));
  const length = new Uint8Array(4);
  new DataView(length.buffer).setUint32(0, head.length, true);
  const all = [length, head, ...parts];
  const file = new Uint8Array(all.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of all) {
    file.set(part, at);
    at += part.length;
  }
  return file;
}

export async function unpackModels(file: Uint8Array): Promise<Models> {
  await MeshoptDecoder.ready;
  let at = 0;
  const take = (bytes: number) => file.subarray(at, (at += bytes));
  const length = new DataView(file.buffer, file.byteOffset).getUint32(0, true);
  take(4);
  const header = JSON.parse(new TextDecoder().decode(take(length))) as Header;
  const list = (points: number, scale: number) => stretch(take(points * 6), scale);
  const index = ([count, bytes]: Faces) => {
    const faces = new Uint16Array(count);
    MeshoptDecoder.decodeIndexBuffer(new Uint8Array(faces.buffer), count, 2, take(bytes));
    return faces;
  };
  const unpack = ({ source, shade, skins }: Shape): Model => {
    const shadow = { position: list(shade[0], SCALE.position), index: index(shade[1]) };
    const [fixed, paint] = skins.map(([points, levels]): Skin => ({
      position: list(points, SCALE.position),
      normal: list(points, SCALE.normal),
      color: list(points, SCALE.color).map(toLight),
      levels: levels.map(index),
    })) as [Skin, Skin];
    return { source, shade: shadow, fixed, paint };
  };
  return { animal: header.animal.map(unpack), sled: header.sled.map(unpack) };
}

// xyzxyz… 를 xx…yy…zz… 로 모아 바로 앞과의 차이만 적고, 두 바이트의 아래와 위를 따로 늘어놓는다. 이렇게 하면 gzip 이 훨씬 잘 줄인다.
function squeeze(list: Float32Array, scale: number): Uint8Array {
  const out = new Uint8Array(list.length * 2);
  let i = 0;
  for (let axis = 0; axis < 3; axis++) {
    let last = 0;
    for (let k = axis; k < list.length; k += 3) {
      const value = Math.round(list[k]! * scale);
      const gap = value - last;
      const code = gap < 0 ? -2 * gap - 1 : 2 * gap;
      out[i] = code & 255;
      out[list.length + i++] = code >> 8;
      last = value;
    }
  }
  return out;
}

function stretch(bytes: Uint8Array, scale: number): Float32Array {
  const list = new Float32Array(bytes.length / 2);
  let i = 0;
  for (let axis = 0; axis < 3; axis++) {
    let value = 0;
    for (let k = axis; k < list.length; k += 3) {
      const code = bytes[i]! | (bytes[list.length + i++]! << 8);
      value += code & 1 ? -(code + 1) / 2 : code / 2;
      list[k] = value / scale;
    }
  }
  return list;
}

// 어두운 색은 화면의 밝기(sRGB)로 적어야 한 바이트로도 뭉개지지 않는다.
const tone = new THREE.Color();
const toScreen = (light: number) => tone.setRGB(light, 0, 0).convertLinearToSRGB().r;
const toLight = (screen: number) => tone.setRGB(screen, 0, 0).convertSRGBToLinear().r;
