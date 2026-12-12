import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const sphere = new THREE.SphereGeometry(1, 24, 16);
const BATON_COLORS = { blue: 0x428edb, pink: 0xe76f9e };
export const ARMOR_HEIGHT = 2.18;

let reflections;
function metal(color, roughness = 0.32, metalness = 0.76) {
  // 넓은 반사광 두 줄로 어두운 복도에서도 둥근 금속 판의 굴곡이 보이게 한다.
  if (!reflections) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const sky = ctx.createLinearGradient(0, 0, 0, 128);
    sky.addColorStop(0, '#cddae9'); sky.addColorStop(0.44, '#7f8a97');
    sky.addColorStop(0.52, '#353a43'); sky.addColorStop(1, '#16181e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 256, 128);
    for (const [x, y, width, color] of [[59, 44, 28, '#fff9ee'], [182, 49, 18, '#d9eeff']]) {
      const light = ctx.createRadialGradient(x, y, 4, x, y, width);
      light.addColorStop(0, color); light.addColorStop(1, 'transparent');
      ctx.fillStyle = light;
      ctx.fillRect(x - width, y - width, width * 2, width * 2);
    }
    reflections = new THREE.CanvasTexture(canvas);
    reflections.mapping = THREE.EquirectangularReflectionMapping;
    reflections.colorSpace = THREE.SRGBColorSpace;
  }
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: reflections, envMapIntensity: 1.1 });
}

function mesh(group, geometry, material, position) {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(...position);
  group.add(part);
  return part;
}
function oval(group, material, position, radii) {
  const part = mesh(group, sphere, material, position);
  part.scale.set(...radii);
  return part;
}
function box(group, material, position, dimensions, radius) {
  return mesh(group, new RoundedBoxGeometry(...dimensions, 2, radius), material, position);
}
function profile(group, material, position, points, depth = 1) {
  const part = mesh(group, new THREE.LatheGeometry(points.map(p => new THREE.Vector2(...p)), 32), material, position);
  part.scale.z = depth;
  return part;
}
function tubing(group, material, points, radius) {
  const line = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  return mesh(group, new THREE.TubeGeometry(line, 16, radius, 8), material, [0, 0, 0]);
}

// 재질별로 합쳐 갑옷 관절과 리벳이 많아도 그리기 호출은 적게 유지한다.
function combine(group) {
  const materials = new Map();
  for (const part of group.children) {
    part.updateMatrix();
    const geometry = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    geometry.applyMatrix4(part.matrix);
    if (!materials.has(part.material)) materials.set(part.material, []);
    materials.get(part.material).push(geometry);
    if (part.geometry !== sphere) part.geometry.dispose();
  }
  group.clear();
  for (const [material, parts] of materials) {
    group.add(new THREE.Mesh(mergeGeometries(parts), material));
    parts.forEach(part => part.dispose());
  }
}

export function makeArmor() {
  const group = new THREE.Group();
  const body = new THREE.Group();
  const head = new THREE.Group();
  const steel = metal(0xbac5d0);
  const edge = metal(0xd4dce2, 0.26);
  const blued = metal(0x607480, 0.4);
  const brass = metal(0xd4ab66, 0.3, 0.62);
  const leather = new THREE.MeshStandardMaterial({ color: 0x292832, roughness: 0.93 });
  const visor = new THREE.MeshStandardMaterial({ color: 0x151d24, roughness: 0.5 });
  const enamel = metal(0x6dacc1, 0.35, 0.33);

  oval(body, leather, [0, 0.98, 0], [0.28, 0.22, 0.16]);
  for (const [y, w] of [[1.06, 0.26], [1.15, 0.276], [1.24, 0.292]]) {
    oval(body, blued, [0, y - 0.02, 0], [w + 0.007, 0.104, 0.189]);
    oval(body, steel, [0, y, 0.01], [w, 0.096, 0.188]);
  }
  profile(body, steel, [0, 1.46, 0], [
    [0, -0.23], [0.15, -0.225], [0.24, -0.19], [0.31, -0.11],
    [0.365, 0.03], [0.369, 0.115], [0.344, 0.18], [0.255, 0.234],
    [0.16, 0.251], [0, 0.254],
  ], 0.64);
  tubing(body, edge, [[-0.292, 1.61, 0.116], [-0.165, 1.677, 0.157],
    [0, 1.686, 0.183], [0.165, 1.677, 0.157], [0.292, 1.61, 0.116]], 0.015);
  // 가슴 중앙의 작은 마름모 장식과 허리 버클은 오래된 황동으로.
  box(body, brass, [0, 1.51, 0.237], [0.09, 0.09, 0.028], 0.014).rotation.z = Math.PI / 4;
  box(body, enamel, [0, 1.51, 0.255], [0.047, 0.047, 0.014], 0.007).rotation.z = Math.PI / 4;
  profile(body, leather, [0, 1.015, 0], [[0, -0.035], [0.257, -0.035], [0.283, -0.022], [0.283, 0.02], [0.26, 0.037], [0, 0.037]], 0.73);
  box(body, brass, [0, 1.018, 0.213], [0.117, 0.084, 0.031], 0.02);
  box(body, leather, [0, 1.018, 0.232], [0.069, 0.038, 0.013], 0.009);
  profile(body, blued, [0, 1.714, 0], [[0, -0.018], [0.165, -0.018], [0.17, 0], [0.143, 0.073], [0, 0.073]]);

  for (const side of [-1, 1]) {
    const x = side * 0.186;
    oval(body, leather, [x, 0.738, 0], [0.134, 0.301, 0.137]);
    oval(body, steel, [x, 0.752, 0.05], [0.141, 0.234, 0.131]).rotation.z = -side * 0.105;
    for (const [i, y] of [0.965, 0.891].entries()) {
      const plate = box(body, i ? blued : steel, [x + side * 0.022, y, 0.142 + i * 0.011], [0.22, 0.12, 0.118], 0.045);
      plate.rotation.z = side * 0.145;
    }
    oval(body, blued, [x + side * 0.02, 0.562, 0.018], [0.14, 0.138, 0.125]);
    oval(body, edge, [x + side * 0.02, 0.56, 0.115], [0.126, 0.112, 0.078]);
    oval(body, leather, [x + side * 0.028, 0.32, -0.008], [0.108, 0.237, 0.106]);
    oval(body, steel, [x + side * 0.032, 0.303, 0.041], [0.111, 0.228, 0.129]).rotation.z = side * 0.045;
    tubing(body, edge, [[x + side * 0.03, 0.12, 0.127], [x + side * 0.038, 0.31, 0.173],
      [x + side * 0.032, 0.487, 0.125]], 0.009);
    box(body, leather, [x + side * 0.035, 0.036, 0.088], [0.235, 0.069, 0.375], 0.033).rotation.y = side * 0.11;
    box(body, steel, [x + side * 0.035, 0.103, 0.08], [0.231, 0.151, 0.345], 0.066).rotation.y = side * 0.11;
    oval(body, edge, [x + side * 0.044, 0.108, 0.202], [0.111, 0.071, 0.08]);

    oval(body, leather, [side * 0.411, 1.365, -0.013], [0.125, 0.223, 0.127]).rotation.z = side * 0.18;
    for (const [i, y] of [1.43, 1.50, 1.57].entries()) {
      const pauldron = oval(body, i === 2 ? steel : blued, [side * (0.45 - i * 0.017), y, 0.002],
        [0.151 + i * 0.017, 0.08 + i * 0.01, 0.171 + i * 0.007]);
      pauldron.rotation.z = -side * 0.35;
    }
    oval(body, brass, [side * 0.388, 1.56, 0.164], [0.031, 0.03, 0.011]);
    oval(body, leather, [side * 0.47, 1.208, -0.038], [0.105, 0.105, 0.107]);
    oval(body, edge, [side * 0.525, 1.208, -0.025], [0.056, 0.093, 0.101]);
    oval(body, steel, [side * 0.487, 1.063, 0.014], [0.113, 0.174, 0.114]).rotation.x = -0.25;
    oval(body, blued, [side * 0.493, 0.962, 0.041], [0.108, 0.078, 0.108]);
    box(body, steel, [side * 0.493, 0.904, 0.058], [0.149, 0.177, 0.123], 0.052);
    oval(body, edge, [side * 0.432, 0.928, 0.105], [0.044, 0.083, 0.048]).rotation.z = -side * 0.34;
  }

  head.position.set(0, ARMOR_HEIGHT - 0.247, 0.01);
  profile(head, steel, [0, 0, 0], [
    [0, -0.196], [0.132, -0.193], [0.188, -0.153], [0.223, -0.075],
    [0.244, 0.025], [0.237, 0.1], [0.207, 0.167], [0.157, 0.216],
    [0.086, 0.242], [0, 0.247],
  ], 0.94);
  head.scale.set(0.92, 1, 0.96);
  body.scale.set(0.8, 1, 0.84);
  const eyeLine = [[-0.202, 0.041, 0.132], [-0.125, 0.009, 0.196],
    [0, 0.026, 0.225], [0.125, 0.009, 0.196], [0.202, 0.041, 0.132]];
  tubing(head, visor, eyeLine, 0.036);
  tubing(head, edge, eyeLine.map(([x, y, z]) => [x, y + 0.04, z - 0.003]), 0.01);
  tubing(head, edge, [[0, 0.074, 0.224], [0, 0.159, 0.177], [0, 0.217, 0.109], [0, 0.243, -0.015], [0, 0.217, -0.113]], 0.012);
  const ivory = new THREE.MeshStandardMaterial({ color: 0xfffdf4, emissive: 0x514e48, roughness: 0.4 });
  box(head, visor, [0, -0.102, 0.199], [0.196, 0.102, 0.056], 0.025);
  for (const column of [-1.5, -0.5, 0.5, 1.5]) {
    for (const row of [-1, 1]) {
      const tooth = box(head, ivory, [column * 0.044, -0.102 + row * 0.021, 0.229 - column ** 2 * 0.003],
        [0.039, 0.036, 0.014], 0.005);
      tooth.rotation.y = column * 0.13;
    }
  }
  for (const s of [-1, 1]) {
    oval(head, brass, [s * 0.228, -0.03, 0.034], [0.021, 0.043, 0.042]);
    oval(head, blued, [s * 0.248, -0.03, 0.034], [0.009, 0.02, 0.02]);
  }

  combine(body);
  combine(head);
  const speechAnchor = new THREE.Object3D();
  speechAnchor.position.y = ARMOR_HEIGHT + 0.07;
  group.add(body, head, speechAnchor);
  return { group, head, speechAnchor };
}

export function makeBaton(color) {
  const group = new THREE.Group();
  const lacquer = metal(BATON_COLORS[color], 0.29, 0.36);
  const brass = metal(0xe1c28e, 0.28, 0.61);
  const white = new THREE.MeshStandardMaterial({ color: 0xfafaff, roughness: 0.52, emissive: 0x292933 });
  profile(group, white, [0, 0, 0], [
    [0, 0], [0.028, 0], [0.039, 0.006], [0.041, 0.016], [0.041, 0.326], [0, 0.326],
  ]);
  profile(group, lacquer, [0, 0, 0], [
    [0, 0.32], [0.041, 0.32], [0.041, 0.7], [0.048, 0.75], [0, 0.77],
  ]);
  profile(group, brass, [0, 0.32, 0], [[0.041, 0], [0.042, 0.002], [0.042, 0.012], [0.041, 0.014]]);
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.75, 0), new THREE.Vector3(side * 0.11, 0.79, 0),
      new THREE.Vector3(side * 0.155, 0.894, 0), new THREE.Vector3(side * 0.162, 1.014, 0),
      new THREE.Vector3(side * 0.188, 1.079, 0), new THREE.Vector3(side * 0.236, 1.105, 0),
    ]);
    // 양 끝으로 갈수록 가늘어지는 곡선
    const tube = new THREE.TubeGeometry(curve, 32, 0.042, 16);
    const vertices = tube.attributes.position;
    for (let i = 0; i <= 32; i++) {
      const center = curve.getPointAt(i / 32);
      const taper = THREE.MathUtils.smoothstep(i / 32, 0.73, 1);
      for (let j = 0; j <= 16; j++) {
        const index = i * 17 + j;
        const point = new THREE.Vector3().fromBufferAttribute(vertices, index).lerp(center, taper);
        vertices.setXYZ(index, point.x, point.y, point.z);
      }
    }
    tube.computeVertexNormals();
    mesh(group, tube, lacquer, [0, 0, 0]);
    for (const direction of [-1, 1]) {
      for (const u of [0.36, 0.51, 0.66, 0.81]) {
        const tangent = curve.getTangentAt(u);
        const normal = new THREE.Vector3(tangent.y, -tangent.x, 0).multiplyScalar(side * direction);
        const point = curve.getPointAt(u).addScaledVector(normal, 0.058);
        const stud = mesh(group, new THREE.ConeGeometry(0.024, 0.054, 12), white, point.toArray());
        stud.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
      }
    }
  }
  combine(group);
  return group;
}
