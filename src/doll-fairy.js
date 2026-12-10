import * as THREE from 'three';
import { pad, face, darn } from './doll-shapes.js';

const star = new THREE.Shape();
for (let i = 0; i < 10; i++) {
  const angle = Math.PI / 2 + i * Math.PI / 5;
  const r = i % 2 ? 0.014 : 0.025;
  const x = Math.cos(angle) * r, y = Math.sin(angle) * r;
  if (i === 0) star.moveTo(x, y);
  else star.lineTo(x, y);
}
star.closePath();
const clip = new THREE.ExtrudeGeometry(star, {depth: 0.009, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2});

export function makeFairyDoll(plushMaterial) {
  const doll = new THREE.Group();
  doll.name = 'rainbow-fairy';
  const cream = plushMaterial('#FFF0D5'), pink = plushMaterial('#F89DC2');
  const body = [0, 0.089, 0.008], skirt = [0.089, 0.074, 0.075];
  pad(doll, 'underskirt', cream, [0, 0.055, 0.007], [0.087, 0.036, 0.073]);
  pad(doll, 'mint hem', plushMaterial('#C4EAA8'), [0, 0.069, 0.009], [0.092, 0.035, 0.075]);
  pad(doll, 'yellow dress', plushMaterial('#FFE591'), body, skirt);
  pad(doll, 'petal collar', pink, [0, 0.137, 0.025], [0.064, 0.023, 0.060]);
  for (const s of [-1, 1]) {
    pad(doll, 'foot', cream, [s * 0.047, 0.022, 0.032], [0.034, 0.022, 0.035]);
    pad(doll, 'paw', cream, [s * 0.079, 0.107, 0.028], [0.022, 0.037, 0.022], s * 0.42);
    // Each lock has four overlapping, padded bands, tapering to a mint tip.
    for (const [y, x, radius, color] of [
      [0.253, 0.116, 0.054, '#FFBDCB'], [0.211, 0.133, 0.059, '#FFE28C'],
      [0.169, 0.138, 0.058, '#E2EBA3'], [0.132, 0.135, 0.051, '#A6E2CD'],
    ]) pad(doll, 'pastel hair band', plushMaterial(color), [s * x, y, -0.013], [radius, 0.049, radius], -s * 0.14);
    const pin = new THREE.Mesh(clip, plushMaterial('#A34BAB'));
    pin.name = 'purple star clip';
    pin.position.set(s * 0.092, 0.304, 0.047);
    pin.rotation.set(0, s * 0.38, -s * 0.25);
    doll.add(pin);
  }
  face(doll, 'fairy', cream, [0, 0.230, 0.009], [0.105, 0.095, 0.085]);
  pad(doll, 'pink hair cap', pink, [0, 0.300, -0.012], [0.106, 0.056, 0.084]);
  pad(doll, 'swept fringe', pink, [0.004, 0.306, 0.048], [0.076, 0.050, 0.040], 0.10);
  darn(doll, plushMaterial('#CC8E91'), body, skirt);
  return doll;
}
