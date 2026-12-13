import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); // 모델 꼭짓점은 meshopt로 압축해 둠 (tools/compress-glb.mjs)
const cache = new Map();
export function loadModel(path) {
  if (!cache.has(path)) {
    const url = new URL('../../assets/' + path + '.glb', import.meta.url);
    cache.set(path, loader.loadAsync(url.href).catch(e => { cache.delete(path); throw e; }));
  }
  return cache.get(path);
}

// The origin stays at the actor's feet. Only the visual model rotates and moves.
export async function actor(name, height) {
  const asset = await loadModel('cast/' + name);
  const root = new THREE.Group(), model = asset.scene.clone();
  const bounds = new THREE.Box3().setFromObject(model);
  const scale = height / (bounds.max.y - bounds.min.y);
  model.scale.multiplyScalar(scale);
  model.position.y -= bounds.min.y * scale;
  root.add(model);
  root.name = name;
  const mixer = new THREE.AnimationMixer(model);
  if (asset.animations.length) mixer.clipAction(asset.animations[0]).play();
  root.tick = (dt, target) => {
    if (target) root.rotation.y = Math.atan2(target.x-root.position.x, target.z-root.position.z);
    mixer.update(dt);
  };
  return root;
}
