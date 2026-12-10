import * as THREE from 'three';
import { pad, face, darn } from './doll-shapes.js';

export function makeSquirrelDoll(plushMaterial) {
  const doll = new THREE.Group();
  doll.name = 'flying-squirrel-doll';
  const cream = plushMaterial('#FFF8E9'), sky = plushMaterial('#ABDFF5');
  const body = [0, 0.083, 0], belly = [0.099, 0.081, 0.078];
  pad(doll, 'plume tail', sky, [0.103, 0.112, -0.082], [0.060, 0.106, 0.053], -0.35);
  pad(doll, 'body', cream, body, belly);
  for (const s of [-1, 1]) {
    pad(doll, 'foot', cream, [s * 0.054, 0.021, 0.040], [0.032, 0.021, 0.040]);
    pad(doll, 'gliding membrane', cream, [s * 0.086, 0.093, 0], [0.030, 0.059, 0.025], -s * 0.43);
    pad(doll, 'outstretched paw', cream, [s * 0.099, 0.129, 0.017], [0.044, 0.022, 0.029], s * 0.28);
    pad(doll, 'ear', sky, [s * 0.088, 0.325, -0.003], [0.037, 0.050, 0.027], -s * 0.46);
    pad(doll, 'ear lining', cream, [s * 0.083, 0.327, 0.010], [0.020, 0.037, 0.018], -s * 0.46);
    pad(doll, 'cheek fluff', cream, [s * 0.136, 0.215, 0], [0.035, 0.047, 0.050], s * 0.22);
  }
  face(doll, 'squirrel', cream, [0, 0.231, 0.012], [0.149, 0.110, 0.103]);
  darn(doll, plushMaterial('#C4B49B'), body, belly);
  return doll;
}
