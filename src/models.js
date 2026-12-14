import {dress} from './anatomy.js';
// 11-3d-quality.md 부품 제작표(models-data.js)로 모형 만들기 · 괴물 자세
// 좌표: u = x(오른쪽), y = 위, d = z(정면 쪽). 원점 = 밑면 가운데(벽걸이는 등판 뒤 가운데)
import * as THREE from 'three';
import { carryTextbook } from './textbook.js';
import { contactShadow, oval } from './character-detail.js';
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
    if (key === 'teacher' && ['목·머리','허리','오른 어깨','오른 팔꿈치'].includes(p.g)) continue;
    if (key==='teacher'||key==='giant') {
      if (/고관절|무릎|어깨/.test(p.g) || p.g==='골반') continue;
      if (p.g.endsWith('팔꿈치') && p.pos[1] > (key==='teacher'?1.01:.56)) continue;
      if (key==='giant' && p.g==='허리') continue;
    }
    const m = new THREE.Mesh(geometry(p), mat(p.color, p.opacity));
    const parent = p.g && groups[p.g] ? groups[p.g] : root, pp = p.g && pivot[p.g] ? pivot[p.g] : [0, 0, 0];
    m.position.set(p.pos[0] - pp[0], p.pos[1] - pp[1], p.pos[2] - pp[2]);
    m.rotation.set(p.rot[0] * D2R, p.rot[1] * D2R, p.rot[2] * D2R);
    if (key === 'giant') groomGiant(m, p, index);
    parent.add(m);
  }
  if (key === 'teacher') makeJacket(groups['허리']);
  const carry = key === 'teacher' ? carryTextbook(groups['허리']) : null;
  if (carry) {
    contactShadow(root,1.11,.72);
    carry(0,0);
  }
  if (key === 'giant') {
    contactShadow(root,1.85,1.14);
    const skull = groups['목·머리'];
    for (const side of ["왼 발목","오른 발목"]) groups[side].scale.set(1.25,1.05,1.25);
    skull.scale.set(1.25,1.08,1.17);
    for (const side of [-1,1]) {
      oval(skull,mat(0xfff0c2),[side*.075,.222,.269],[.005,.005,.004]);
    }
  }
  if (key==='teacher'||key==='giant') dress(root,groups,key==='giant');
  const head = pivot['목·머리'];
  const setExpression = key === 'teacher' ? makeTeacherHead(groups['목·머리'], head[1], head[2]) : null;
  return { root, groups, spec, setExpression, carry, time: 0, effort: 0, weight: 0 };
}

// Plant one foot while bending the opposite knee on the return swing.
export function poseModel(model, state, phase, dt, moving, action = state) {
  if (dt <= 0) return;
  if (model.action !== action) {
    model.alert = (action === 'chase' && model.action !== 'notice') || action === 'notice' ? .52 : 0;
    model.action = action;
  }
  model.alert = Math.max(0, model.alert - dt);
  const alert = Math.sin(Math.PI * model.alert / .52);
  const giant = !model.carry;
  const scan = action === 'search' || action === 'lurk';
  const wince = action === 'repelled' || action === 'stunned';
  model.time += dt;
  model.weight = THREE.MathUtils.damp(model.weight, moving ? 1 : 0, 14, dt);
  model.effort = THREE.MathUtils.damp(model.effort, state === 'run' ? 1 : 0, 9, dt);
  const {weight, effort, groups, time} = model;
  const a = Math.sin(phase) * weight, k = 1 - Math.exp(-15 * dt);
  model.setExpression?.(state,time,effort);
  model.carry?.(effort,a);
  const b = Math.max(0, a), c = Math.max(0, -a);
  for (const [name, P] of Object.entries(model.spec.poses)) {
    const g = model.groups[name], t = P[state];
    if (!g || !t) continue;
    let [x, y, z] = t.map(([c0, ka, kb, kc]) => (c0 + ka * a + kb * b + kc * c) * D2R);
    if (name === '허리') {
      x += (giant ? .16 : .09)*effort - .19*alert - (wince ? .24 : 0);
      y += (giant ? .14 : .08)*a;
    }
    if (name === '목·머리') {
      x += .10*alert + (wince ? .34 : 0);
      if (scan) y += .56*Math.sin(time*(giant ? 1.8 : 2.7));
    }
    g.rotation.x += (x - g.rotation.x) * k; g.rotation.y += (y - g.rotation.y) * k; g.rotation.z += (z - g.rotation.z) * k;
  }

  const pelvis = groups['골반'];
  const sway = Math.cos(phase) * weight;
  pelvis.position.x = -sway * (giant ? .048 : .026);
  pelvis.position.y = model.spec.joints['골반'].pivot[1] + sway*sway*(.027+.025*effort) - .02*weight;
  groups['허리'].rotation.z = sway*(giant ? .061 : .035);
  groups['허리'].position.y = .005*Math.sin(time*3);
  groups['목·머리'].rotation.z = -sway*.029;
  for (const side of [-1,1]) {
    const prefix = side === 1 ? '오른 ' : '왼 ';
    const lift = Math.max(0,-side*sway);
    const hip = groups[prefix+'고관절'], knee = groups[prefix+'무릎'];
    hip.rotation.x = side*a*(.38+.27*effort) - lift*(.25+.25*effort) - .065;
    knee.rotation.x = .13 + lift*(.54+.61*effort);
    groups[prefix+'발목'].rotation.x = -hip.rotation.x-knee.rotation.x+.32*lift;
    const reach = giant ? .34*effort*(1+.6*side*sway) : side===-1 ? .23*effort : 0;
    groups[prefix+'어깨'].rotation.x = -side*a*(giant ? .45 : .51) - .08 - reach - alert*(giant ? .66 : .38);
    groups[prefix+'팔꿈치'].rotation.x = -.23-effort*.55+.11*side*sway;
  }
}
