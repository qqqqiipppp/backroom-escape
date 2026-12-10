import * as THREE from 'three';

const sphere = new THREE.SphereGeometry(0.5, 16, 12);
const thread = new THREE.MeshLambertMaterial({ color: 0x49302b });
const pinkThread = new THREE.MeshLambertMaterial({ color: 0xb05460 });
const mendingThread = new THREE.MeshLambertMaterial({ color: 0xb17d43 });
const button = new THREE.MeshLambertMaterial({ color: 0x278882 });

const smile = new THREE.QuadraticBezierCurve3(
  new THREE.Vector3(-0.018, 0.223, 0.098),
  new THREE.Vector3(0.002, 0.196, 0.099),
  new THREE.Vector3(0.024, 0.227, 0.097),
);
const smileStitch = new THREE.TubeGeometry(smile, 12, 0.0027, 6, false);

const star = new THREE.Shape();
for (let point = 0; point < 10; point++) {
  const angle = Math.PI / 2 + point * Math.PI / 5;
  const radius = point % 2 === 0 ? 0.026 : 0.013;
  const x = Math.cos(angle) * radius;
  const y = Math.sin(angle) * radius;
  if (point === 0) star.moveTo(x, y);
  else star.lineTo(x, y);
}
star.closePath();
const starButton = new THREE.ExtrudeGeometry(star, {
  depth: 0.003, bevelSize: 0.0018, bevelThickness: 0.0014, bevelSegments: 1,
});
starButton.rotateZ(-0.15);

const bibSize = [0.164, 0.126, 0.076];
const bibCenter = [0, 0.085, 0.066];
function bibFront(x, y) {
  const u = (x - bibCenter[0]) / (bibSize[0] / 2);
  const v = (y - bibCenter[1]) / (bibSize[1] / 2);
  return (bibSize[2] / 2) * Math.sqrt(Math.max(0, 1 - u ** 2 - v ** 2));
}

const buttonCenter = [0.026, 0.108, bibCenter[2]];
// 별 단추의 뒷면을 앞가슴 곡면에 맞춰 옆에서 봐도 가장자리가 뜨지 않는다.
const buttonVertices = starButton.attributes.position;
for (let index = 0; index < buttonVertices.count; index++) {
  const front = bibFront(buttonVertices.getX(index) + buttonCenter[0], buttonVertices.getY(index) + buttonCenter[1]);
  buttonVertices.setZ(index, front + buttonVertices.getZ(index));
}
starButton.computeVertexNormals();

// 헌 앞가슴의 한쪽은 금빛 실로 세 번 기웠다.
const repairPoints = [
  [-0.052, 0.097], [-0.044, 0.092], [-0.058, 0.086], [-0.050, 0.081],
  [-0.063, 0.075], [-0.055, 0.070], [-0.066, 0.064],
];
const repairPath = new THREE.CatmullRomCurve3(repairPoints.map(([x, y]) => (
  new THREE.Vector3(x, y, bibCenter[2] + bibFront(x, y) - 0.0005)
)));
const repairStitch = new THREE.TubeGeometry(repairPath, 24, 0.0017, 6, false);

export function makeRabbitDoll(plushMaterial) {
  const doll = new THREE.Group();
  const yellow = plushMaterial(0xf7c348);
  const golden = plushMaterial(0xeaaa34);
  const cream = plushMaterial(0xffe3a1);
  const pink = plushMaterial(0xf495ab);

  function addPlush(material, size, center, tilt = 0) {
    const mesh = new THREE.Mesh(sphere, material);
    mesh.scale.set(...size);
    mesh.position.set(...center);
    mesh.rotation.z = tilt;
    doll.add(mesh);
  }

  // 발과 엉덩이는 바닥에 닿고, 팔과 꼬리는 몸통에 겹쳐 봉제 이음처럼 보인다.
  addPlush(yellow, [0.232, 0.207, 0.190], [0, 0.1035, -0.011]);
  addPlush(cream, bibSize, bibCenter);
  addPlush(cream, [0.081, 0.080, 0.080], [0, 0.077, -0.101]);
  for (const side of [-1, 1]) {
    addPlush(golden, [0.065, 0.119, 0.072], [side * 0.103, 0.131, 0.018], side * 0.37);
    addPlush(yellow, [0.103, 0.050, 0.131], [side * 0.061, 0.025, 0.061]);
  }

  addPlush(yellow, [0.269, 0.201, 0.183], [0, 0.249, 0.012]);
  // 오른쪽 귀는 끝이 옆으로 접히고, 왼쪽 귀는 위로 솟는다.
  addPlush(yellow, [0.066, 0.155, 0.050], [-0.054, 0.387, 0], 0.24);
  addPlush(pink, [0.035, 0.121, 0.020], [-0.055, 0.391, 0.016], 0.24);
  addPlush(yellow, [0.062, 0.126, 0.046], [0.050, 0.355, -0.001], -0.42);
  addPlush(pink, [0.035, 0.091, 0.021], [0.051, 0.357, 0.015], -0.42);
  addPlush(yellow, [0.061, 0.092, 0.049], [0.100, 0.393, 0.006], -1.34);
  addPlush(pink, [0.034, 0.065, 0.022], [0.101, 0.393, 0.023], -1.34);

  addPlush(thread, [0.025, 0.031, 0.015], [-0.045, 0.252, 0.096], -0.10);
  addPlush(thread, [0.025, 0.031, 0.015], [0.045, 0.256, 0.096], 0.12);
  addPlush(pinkThread, [0.025, 0.014, 0.014], [0.003, 0.231, 0.102], -0.06);
  doll.add(new THREE.Mesh(smileStitch, thread));

  const badge = new THREE.Mesh(starButton, button);
  badge.position.set(...buttonCenter);
  doll.add(badge);
  doll.add(new THREE.Mesh(repairStitch, mendingThread));
  return doll;
}
