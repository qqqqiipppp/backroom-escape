import * as THREE from 'three';

const padding = new THREE.SphereGeometry(1, 32, 20);
// Project the embroidery onto the forward half of the head so the profile stays round.
const embroidery = new THREE.SphereGeometry(1, 16, 20, 0, Math.PI);
const positions = embroidery.attributes.position;
for (let i = 0; i < positions.count; i++) {
  embroidery.attributes.uv.setXY(i, (positions.getX(i) + 1) / 2, (positions.getY(i) + 1) / 2);
}
const faces = new Map();

export function pad(group, name, material, center, radii, tilt = 0, geometry = padding) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(...center);
  mesh.scale.set(...radii);
  mesh.rotation.z = tilt;
  group.add(mesh);
  return mesh;
}

export function face(group, id, fabric, center, radii) {
  pad(group, 'head', fabric, center, radii);
  if (!faces.has(id)) {
    const map = new THREE.TextureLoader().load(`assets/decals/plush-face-${id}.png`);
    map.colorSpace = THREE.SRGBColorSpace;
    faces.set(id, new THREE.MeshStandardMaterial({
      map, transparent: true, depthWrite: false, roughness: 1,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    }));
  }
  pad(group, 'face embroidery', faces.get(id), center, radii, 0, embroidery);
}

// Two short repair stitches follow the surface of the stuffed panel.
export function darn(group, fabric, center, radii) {
  for (const v of [-0.28, -0.12]) {
    const u = 0.57;
    const d = Math.sqrt(1 - u * u - v * v);
    const stitch = pad(group, 'repair stitch', fabric, [
      center[0] + u * radii[0], center[1] + v * radii[1], center[2] + d * radii[2],
    ], [0.007, 0.0014, 0.002], 0.15);
    stitch.rotation.y = 0.5;
  }
}
