import * as THREE from 'three';

const ovalGeometry = new THREE.SphereGeometry(1, 24, 16);

function oval(group, material, name, center, radii, tilt = 0) {
  const part = new THREE.Mesh(ovalGeometry, material);
  part.name = name;
  part.position.set(...center);
  part.scale.set(...radii);
  part.rotation.z = tilt;
  group.add(part);
}

function tailGeometry() {
  const geometry = new THREE.SphereGeometry(1, 24, 18);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const height = (positions.getY(i) + 1) / 2;
    const u = 0.035 + 0.128 * Math.sin(height * Math.PI * 0.8);
    const d = -0.046 - 0.045 * Math.sin(height * Math.PI * 0.83) + 0.017 * height;
    positions.setXYZ(
      i,
      u + positions.getX(i) * (0.057 + 0.017 * height),
      0.044 + height * 0.299,
      d + positions.getZ(i) * 0.053,
    );
  }
  geometry.computeVertexNormals();
  return geometry;
}

function crescentGeometry() {
  const moon = new THREE.Shape();
  moon.moveTo(0.008, 0.020);
  moon.bezierCurveTo(-0.005, 0.022, -0.020, 0.011, -0.018, -0.003);
  moon.bezierCurveTo(-0.016, -0.020, 0.007, -0.025, 0.018, -0.011);
  moon.bezierCurveTo(0.005, -0.014, -0.004, -0.006, -0.003, 0.004);
  moon.bezierCurveTo(-0.003, 0.012, 0.001, 0.017, 0.008, 0.020);
  return new THREE.ExtrudeGeometry(moon, {
    depth: 0.002, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 2, curveSegments: 8,
  });
}

const tail = tailGeometry();
const crescent = crescentGeometry();
const smileCurve = new THREE.QuadraticBezierCurve3(
  new THREE.Vector3(-0.020, 0.194, 0.119),
  new THREE.Vector3(0, 0.174, 0.126),
  new THREE.Vector3(0.020, 0.194, 0.119),
);
const smile = new THREE.TubeGeometry(smileCurve, 14, 0.0025, 6);

export function makeSquirrelDoll(plushMaterial) {
  const doll = new THREE.Group();
  doll.name = 'flying-squirrel-doll';
  const cream = plushMaterial('#F8E8CB');
  const ivory = plushMaterial('#FFF3DD');
  const blue = plushMaterial('#72CDEA');
  const paleBlue = plushMaterial('#ABDFF1');
  const thread = plushMaterial('#3C2B2C');

  const curledTail = new THREE.Mesh(tail, blue);
  curledTail.name = 'curled-tail';
  doll.add(curledTail);

  oval(doll, cream, 'body', [0, 0.105, 0], [0.104, 0.100, 0.077]);
  oval(doll, ivory, 'belly-panel', [0, 0.101, 0.044], [0.072, 0.076, 0.044]);
  for (const side of [-1, 1]) {
    oval(doll, paleBlue, 'folded-membrane', [side * 0.095, 0.112, 0.002], [0.048, 0.073, 0.025], -side * 0.45);
    oval(doll, cream, 'embroidered-paw', [side * 0.119, 0.160, 0.035], [0.026, 0.038, 0.027], -side * 0.55);
    oval(doll, cream, 'foot', [side * 0.063, 0.027, 0.058], [0.035, 0.027, 0.044]);
    oval(doll, cream, 'ear', [side * 0.087, 0.308, 0.022], [0.038, 0.037, 0.028], -side * 0.36);
    oval(doll, paleBlue, 'inner-ear', [side * 0.090, 0.316, 0.043], [0.022, 0.024, 0.012], -side * 0.36);
  }

  oval(doll, cream, 'head', [0, 0.223, 0.035], [0.119, 0.097, 0.089]);
  oval(doll, ivory, 'forelock', [-0.023, 0.304, 0.059], [0.032, 0.032, 0.031], 0.58);
  for (const side of [-1, 1]) {
    oval(doll, thread, 'embroidered-eye', [side * 0.044, 0.238, 0.116], [0.011, 0.014, 0.007], -side * 0.12);
  }
  oval(doll, thread, 'embroidered-nose', [0, 0.211, 0.122], [0.011, 0.006, 0.005]);

  const embroidery = new THREE.Mesh(smile, thread);
  embroidery.name = 'embroidered-smile';
  doll.add(embroidery);

  const patch = new THREE.Mesh(crescent, plushMaterial('#B99AE7'));
  patch.name = 'lilac-crescent-patch';
  patch.position.set(0.010, 0.118, 0.086);
  doll.add(patch);
  const repairThread = plushMaterial('#795E89');
  oval(doll, repairThread, 'repair-stitch', [-0.003, 0.124, 0.089], [0.0036, 0.0010, 0.0015], 0.22);
  oval(doll, repairThread, 'repair-stitch', [-0.002, 0.112, 0.089], [0.0036, 0.0010, 0.0015], -0.32);
  oval(doll, repairThread, 'repair-stitch', [0.007, 0.103, 0.089], [0.0034, 0.0010, 0.0015], -0.97);
  return doll;
}
