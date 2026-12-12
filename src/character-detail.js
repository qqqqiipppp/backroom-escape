import * as THREE from 'three';
import { makeRng } from './maze.js';

const ball = new THREE.SphereGeometry(1, 20, 14);
export function oval(parent, material, position, radii, roll = 0) {
  const part = new THREE.Mesh(ball, material);
  part.position.set(...position);
  part.scale.set(...radii);
  part.rotation.z = roll;
  parent.add(part);
  return part;
}

// Short, tapered fibres share one mesh. Keep the front clear for expressions.
export function fluff(parent, color, center, radii, length, count, seed) {
  const random = makeRng(seed);
  const vertices = [], normals = [], shades = [];
  const normal = new THREE.Vector3(), tangent = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const y = random() * 2 - 1, angle = random() * Math.PI * 2;
    const radius = Math.sqrt(1 - y * y);
    normal.set(radius * Math.cos(angle), y, radius * Math.sin(angle));
    if (normal.z > .72 && y < .52) continue;
    tangent.set(-normal.z, 0, normal.x).normalize();
    const base = normal.clone().multiply(radii).add(center);
    const size = length * (.4 + random() * .85);
    const tip = base.clone().addScaledVector(normal, size).addScaledVector(tangent, size * (random() - .5));
    tip.y -= size * .38;
    const tone = .65 + .48 * random();
    for (const side of [-1, 1, 0]) {
      const point = side ? base.clone().addScaledVector(tangent, side * Math.min(length * .105,.005)) : tip;
      const value = side ? tone * .78 : tone * 1.22;
      vertices.push(point.x, point.y, point.z);
      normals.push(normal.x, normal.y, normal.z);
      shades.push(value, value, value);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [key, data] of [['position', vertices], ['normal', normals], ['color', shades]]) {
    g.setAttribute(key, new THREE.Float32BufferAttribute(data, 3));
  }
  parent.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.FrontSide })));
}

let shadowMap;
export function contactShadow(parent, width, depth) {
  if (!shadowMap) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, '#170e09ae');
    gradient.addColorStop(.52, '#170e0950');
    gradient.addColorStop(1, '#170e0900');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    shadowMap = new THREE.CanvasTexture(canvas);
  }
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = .006;
  parent.add(shadow);
}

export function blink(eyes, time) {
  const open = 1 - .95 * Math.max(0, 1 - Math.abs(time % 3.7 - 2.5) / .095);
  for (const eye of eyes) eye.scale.y = open;
}
