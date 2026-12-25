import { ANIMAL_NAMES, type Look, SLED_NAMES } from '@core/animals';
import * as THREE from 'three';
import { animalMaterials, loadModels, modelShape } from './animal-geometry';
import type { Kind } from './model-file';

const closeUp = (kind: Kind, i: number) => modelShape(kind, i).levels[0]!;

function createStudio() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(480, 400, false);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#7fb3cc', 2.2));
  const sun = new THREE.DirectionalLight('#fff4e0', 2.6);
  sun.position.set(3, 6, 4);
  scene.add(sun);
  return { renderer, scene, camera: new THREE.PerspectiveCamera(24, 1.2, 0.1, 60) };
}

let studio: ReturnType<typeof createStudio> | undefined;

// 사진기를 미리 켜 둔다. 그래픽 카드는 처음 그리는 도형마다 멈칫하므로 동물과 썰매를 모두 한 번씩 그려 둔다.
export function openStudio() {
  if (studio) return;
  const { renderer, scene, camera } = (studio = createStudio());
  const materials = animalMaterials();
  const figure = new THREE.Group();
  for (const { fixed, paint } of [
    ...ANIMAL_NAMES.map((_, animal) => closeUp('animal', animal)),
    ...SLED_NAMES.map((_, sled) => closeUp('sled', sled)),
  ])
    figure.add(new THREE.Mesh(fixed, materials.fixed), new THREE.Mesh(paint, materials.paint));
  scene.add(figure);
  camera.position.set(0, 2, 12);
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
  scene.remove(figure);
}

const photos = new Map<string, Promise<ImageBitmap>>();

// 동물 고르기와 결과 화면에 쓰는 투명 배경 사진
export function portrait(look: Look): Promise<ImageBitmap> {
  const key = [look.animal, look.sled, look.paint].join();
  const taken = photos.get(key);
  if (taken) return taken;
  const photo = loadModels().then(() => shoot(look));
  photos.set(key, photo);
  // 모델을 받지 못했으면 다음에 다시 찍는다.
  photo.catch(() => photos.delete(key));
  return photo;
}

// 그래픽 카드에 둔 채로 넘긴다. 파일 모양(PNG)으로 바꾸면 그리던 일이 모두 끝날 때까지 화면이 멈춘다.
function shoot({ animal, sled, paint }: Look): Promise<ImageBitmap> {
  const { renderer, scene, camera } = (studio ??= createStudio());
  const materials = animalMaterials();
  const painted = materials.paint.clone();
  painted.color.set(paint);
  const figure = new THREE.Group();
  for (const parts of [closeUp('animal', animal), closeUp('sled', sled)])
    figure.add(new THREE.Mesh(parts.fixed, materials.fixed), new THREE.Mesh(parts.paint, painted));
  scene.add(figure);
  const bounds = new THREE.Box3().setFromObject(figure).getBoundingSphere(new THREE.Sphere());
  camera.position
    .copy(bounds.center)
    .add(new THREE.Vector3(0.75, 0.5, 0.95).normalize().multiplyScalar(bounds.radius * 4.6));
  camera.lookAt(bounds.center);
  renderer.render(scene, camera);
  const photo = createImageBitmap(renderer.domElement);
  scene.remove(figure);
  painted.dispose();
  return photo;
}
