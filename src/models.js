// 11-3d-quality.md 부품 제작표(models-data.js)로 모형 만들기 · 괴물 자세
// 좌표: u = x(오른쪽), y = 위, d = z(정면 쪽). 원점 = 밑면 가운데(벽걸이는 등판 뒤 가운데)
import * as THREE from 'three';
import DATA from './models-data.js';
import { makeTeacherHead } from './teacher-head.js';
import { makeJacket } from './teacher-jacket.js';
import { groomGiant } from './giant-fur.js';

const D2R = Math.PI / 180, mats = new Map();
const mat = (color, opacity = 1) => {
  const k = `${color}:${opacity}`;
  if (!mats.has(k)) mats.set(k, new THREE.MeshLambertMaterial({ color, transparent: opacity < 1, opacity }));
  return mats.get(k);
};
// 원기둥·캡슐·원뿔대는 기본이 y축 → 명세의 축으로 돌림. 원뿔대 [음쪽 지름, 양쪽 지름, 길이]
function geometry(p) {
  let g;
  if (p.box) return new THREE.BoxGeometry(...p.box);
  if (p.sph) return new THREE.SphereGeometry(p.sph / 2, 14, 10);
  if (p.ring) { // 고리: 기본 축이 d(z)
    g = new THREE.TorusGeometry((p.ring[0] - p.ring[1]) / 2, p.ring[1] / 2, 8, 24);
    if (p.axis === 'u') g.rotateY(Math.PI / 2); else if (p.axis === 'y') g.rotateX(Math.PI / 2);
    return g;
  }
  if (p.cap) g = new THREE.CapsuleGeometry(p.cap[0] / 2, Math.max(0.001, p.cap[1] - p.cap[0]), 4, 10); // 길이 = 둥근 끝 포함 전체
  else if (p.cyl) g = new THREE.CylinderGeometry(p.cyl[0] / 2, p.cyl[0] / 2, p.cyl[1], 14);
  else g = new THREE.CylinderGeometry(p.cone[1] / 2, p.cone[0] / 2, p.cone[2], 14);
  if (p.axis === 'u') g.rotateZ(-Math.PI / 2); else if (p.axis === 'd') g.rotateX(Math.PI / 2); // 양(+)쪽 끝이 +u · +d
  return g;
}

// 반환: { root, groups: { 그룹 이름: Object3D }, spec }. 그룹은 관절 피벗에 놓이고 부품은 그 안에 상대 위치로
export function buildModel(key) {
  const spec = DATA[key], root = new THREE.Group(), groups = {}, pivot = {};
  const make = name => {
    if (groups[name]) return groups[name];
    const j = spec.joints[name], parent = j.parent ? make(j.parent) : root, pp = j.parent ? pivot[j.parent] : [0, 0, 0];
    const g = new THREE.Group();
    g.position.set(j.pivot[0] - pp[0], j.pivot[1] - pp[1], j.pivot[2] - pp[2]);
    parent.add(g);
    pivot[name] = j.pivot;
    return (groups[name] = g);
  };
  for (const name of Object.keys(spec.joints)) make(name);
  for (const [index, p] of spec.parts.entries()) {
    if (key === 'teacher' && (p.g === '목·머리' || p.g === '허리')) continue;
    const m = new THREE.Mesh(geometry(p), mat(p.color, p.opacity));
    const parent = p.g && groups[p.g] ? groups[p.g] : root, pp = p.g && pivot[p.g] ? pivot[p.g] : [0, 0, 0];
    m.position.set(p.pos[0] - pp[0], p.pos[1] - pp[1], p.pos[2] - pp[2]);
    m.rotation.set(p.rot[0] * D2R, p.rot[1] * D2R, p.rot[2] * D2R);
    if (key === 'teacher' && p.cone && p.g === '오른 팔꿈치') {
      const grip=new THREE.Vector3(.319,.960,.051), tip=new THREE.Vector3(.422,.844,.552);
      const direction=tip.clone().sub(grip);
      m.position.copy(grip).lerp(tip,.5).sub(new THREE.Vector3(...pp));
      m.scale.y=direction.length()/p.cone[2];
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction.normalize());
    }
    if (key === 'teacher' && p.cap && p.g.endsWith('무릎')) m.scale.y=1.05;
    if (key === 'giant') groomGiant(m, p, index);
    parent.add(m);
  }
  if (key === 'teacher') makeJacket(groups['허리']);
  if (key === 'giant') groups['목·머리'].scale.set(1.20,1.03,1.10);
  const head = pivot['목·머리'];
  const setExpression = key === 'teacher' ? makeTeacherHead(groups['목·머리'], head[1], head[2]) : null;
  return { root, groups, spec, setExpression };
}

// 괴물 자세 (11 자세표): state = walk | run | doll, a = sin(위상). 각 관절을 목표 각도로 부드럽게(k: 0~1)
export function poseModel(model, state, a, k) {
  model.setExpression?.(state);
  const b = Math.max(0, a), c = Math.max(0, -a);
  for (const [name, P] of Object.entries(model.spec.poses)) {
    const g = model.groups[name], t = P[state];
    if (!g || !t) continue;
    const [x, y, z] = t.map(([c0, ka, kb, kc]) => (c0 + ka * a + kb * b + kc * c) * D2R);
    g.rotation.x += (x - g.rotation.x) * k; g.rotation.y += (y - g.rotation.y) * k; g.rotation.z += (z - g.rotation.z) * k;
  }
}
