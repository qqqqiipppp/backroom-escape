import * as THREE from 'three';

const padding = new THREE.SphereGeometry(0.5, 16, 12);
const dressSize = [0.174, 0.148, 0.142];
const dressCenter = [0, 0.106, 0];

const COLOR = {
  skin: '#FFE0B0',
  cheek: '#ECA1A6',
  thread: '#56343F',
  cap: '#ED83B1',
  fringe: '#F5A6C9',
  dress: '#AD84DE',
  repair: '#795B9A',
  shoes: '#8962B9',
  wing: '#68C8B2',
  wingLight: '#9DDFC7',
  flower: '#FFC960',
  flowerCenter: '#E89555',
};

function makeFlowerButton() {
  const outline = new THREE.Shape();
  // Scalloped outline makes the five sewn petals read as one padded button.
  for (let step = 0; step <= 40; step++) {
    const angle = Math.PI * 2 * step / 40 + Math.PI / 2;
    const radius = 0.018 + 0.003 * Math.cos(5 * (angle - Math.PI / 2));
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (step === 0) outline.moveTo(x, y);
    else outline.lineTo(x, y);
  }
  return new THREE.ExtrudeGeometry(outline, {
    depth: 0.003,
    bevelEnabled: true,
    bevelThickness: 0.0015,
    bevelSize: 0.0015,
    bevelSegments: 1,
  });
}

const flowerButton = makeFlowerButton();

function repairPoint(x, y, lift) {
  const u = (x - dressCenter[0]) * 2 / dressSize[0];
  const v = (y - dressCenter[1]) * 2 / dressSize[1];
  const z = dressSize[2] / 2 * Math.sqrt(1 - u * u - v * v);
  return new THREE.Vector3(x, y, z + lift);
}

const hemRepairs = [
  [[0.044, 0.078], [0.052, 0.069]],
  [[0.053, 0.084], [0.061, 0.075]],
].map(([start, end]) => {
  const arch = repairPoint((start[0] + end[0]) / 2, (start[1] + end[1]) / 2, 0.0029);
  const curve = new THREE.QuadraticBezierCurve3(repairPoint(...start, 0.001), arch, repairPoint(...end, 0.001));
  return new THREE.TubeGeometry(curve, 6, 0.0017, 5, false);
});

export function makeFairyDoll(plushMaterial) {
  const doll = new THREE.Group();
  doll.name = 'petal-wing-fairy';

  function pad(name, color, size, center, spin = 0, turn = 0) {
    const mesh = new THREE.Mesh(padding, plushMaterial(color));
    mesh.name = name;
    mesh.scale.set(...size);
    mesh.position.set(...center);
    mesh.rotation.set(0, turn, spin);
    doll.add(mesh);
  }

  pad('padded dress', COLOR.dress, dressSize, dressCenter);
  pad('face', COLOR.skin, [0.189, 0.158, 0.148], [0, 0.233, 0.004]);
  pad('cloud cap', COLOR.cap, [0.192, 0.101, 0.144], [0, 0.288, -0.009], 0.11);
  pad('swept fringe', COLOR.fringe, [0.147, 0.053, 0.063], [-0.027, 0.283, 0.053], 0.23);
  pad('cloud bun', COLOR.cap, [0.102, 0.099, 0.097], [0.058, 0.327, -0.043], -0.27);

  for (const side of [-1, 1]) {
    pad('bootie', COLOR.shoes, [0.066, 0.047, 0.071], [side * 0.038, 0.0235, 0.027], -side * 0.12);
    pad('mitten', COLOR.skin, [0.052, 0.076, 0.057], [side * 0.086, 0.112, 0.012], side * 0.68);
    pad('upper petal wing', COLOR.wing, [0.142, 0.071, 0.039], [side * 0.099, 0.165, -0.033], side * 0.54, -side * 0.42);
    pad('lower petal wing', COLOR.wingLight, [0.117, 0.059, 0.037], [side * 0.094, 0.103, -0.043], -side * 0.42, -side * 0.32);
    pad('embroidered eye', COLOR.thread, [0.012, 0.020, 0.008], [side * 0.038, 0.231, 0.072], side * 0.10, side * 0.31);
    pad('blush stitch', COLOR.cheek, [0.024, 0.012, 0.006], [side * 0.057, 0.213, 0.061], side * 0.10, side * 0.42);
  }

  const smileShape = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.013, 0.214, 0.076),
    new THREE.Vector3(0, 0.198, 0.077),
    new THREE.Vector3(0.013, 0.214, 0.076),
  );
  const smile = new THREE.Mesh(new THREE.TubeGeometry(smileShape, 10, 0.0025, 6, false), plushMaterial(COLOR.thread));
  smile.name = 'embroidered smile';
  doll.add(smile);

  const flower = new THREE.Mesh(flowerButton, plushMaterial(COLOR.flower));
  flower.name = 'padded flower button';
  flower.position.set(0, 0.125, 0.068);
  doll.add(flower);
  pad('flower stitch center', COLOR.flowerCenter, [0.012, 0.012, 0.008], [0, 0.125, 0.074]);
  for (const geometry of hemRepairs) {
    const stitch = new THREE.Mesh(geometry, plushMaterial(COLOR.repair));
    stitch.name = 'hand-sewn hem repair';
    doll.add(stitch);
  }

  return doll;
}
