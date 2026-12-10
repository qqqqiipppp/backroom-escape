import * as THREE from 'three';
import { pad, face, darn } from './doll-shapes.js';

export function makeRabbitDoll(plushMaterial) {
  const doll = new THREE.Group();
  doll.name = 'yellow-rabbit';
  const yellow = plushMaterial('#FFE396');
  const body = [0, 0.081, -0.007], belly = [0.083, 0.079, 0.075];
  pad(doll, 'body', yellow, body, belly);
  for (const s of [-1, 1]) {
    pad(doll, 'foot', yellow, [s * 0.052, 0.023, 0.031], [0.029, 0.023, 0.035]);
    pad(doll, 'paw', yellow, [s * 0.079, 0.107, 0.016], [0.023, 0.036, 0.025], s * 0.38);
    pad(doll, 'upright ear', yellow, [s * 0.047, 0.377, -0.002], [0.030, 0.081, 0.023], -s * 0.10);
    pad(doll, 'pink inner ear', plushMaterial('#FFACBA'), [s * 0.047, 0.379, 0.010], [0.020, 0.066, 0.014], -s * 0.10);
  }
  pad(doll, 'pom tail', yellow, [0, 0.061, -0.071], [0.032, 0.031, 0.033]);
  face(doll, 'rabbit', yellow, [0, 0.227, 0.009], [0.142, 0.113, 0.098]);
  darn(doll, plushMaterial('#BC935E'), body, belly);
  return doll;
}
