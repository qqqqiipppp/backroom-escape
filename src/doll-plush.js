import * as THREE from 'three';

const materials = new Map();
let fleece;

export function plushMaterial(color) {
  if (!fleece) {
    fleece = new THREE.TextureLoader().load('assets/textures/doll-fleece.png');
    fleece.colorSpace = THREE.SRGBColorSpace;
    fleece.wrapS = THREE.RepeatWrapping;
  }
  if (!materials.has(color)) {
    materials.set(color, new THREE.MeshStandardMaterial({
      color, map: fleece, bumpMap: fleece, bumpScale: 0.0015, roughness: 0.98,
    }));
  }
  return materials.get(color);
}
