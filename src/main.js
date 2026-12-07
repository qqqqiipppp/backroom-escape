import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { generateLevel, isWall } from './maze.js';
import { move, CELL } from './physics.js';
import { setupTouch } from './touch.js';

const WALL_H = 3, EYE = 1.6, WALK = 3, RUN = 5.5;
const TOUCH = matchMedia('(pointer: coarse)').matches; // 태블릿·휴대폰
const LOOK_SPEED = 0.005; // 터치 드래그 1px당 회전(rad)
if (TOUCH) document.body.classList.add('touch');

// ?seed=123 으로 같은 맵 재현
const seed = Number(new URLSearchParams(location.search).get('seed')) || (Math.random() * 1e9 | 0);
const lv = generateLevel(seed);
document.getElementById('hud').textContent = `seed ${seed}`;

// ---------- 렌더러 · 씬 ----------
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('view'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, TOUCH ? 1.25 : 2)); // 태블릿은 해상도를 낮춰 프레임 확보
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2a2510);
scene.fog = new THREE.Fog(0x2a2510, 3, 26);
const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 100);
camera.position.set((lv.start.x + 0.5) * CELL, EYE, (lv.start.y + 0.5) * CELL);

// ---------- 캔버스로 그리는 텍스처 ----------
function canvasTex(size, draw, repeat = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const noise = (g, s, n, a) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * a})`;
    g.fillRect(Math.random() * s, Math.random() * s, 2, 2);
  }
};
const wallpaper = canvasTex(256, (g, s) => {
  g.fillStyle = '#c4ad55'; g.fillRect(0, 0, s, s);
  for (let x = 0; x < s; x += 32) { g.fillStyle = '#b39c46'; g.fillRect(x + 14, 0, 4, s); } // 세로 줄무늬
  for (let y = 0; y < s; y += 32) for (let x = 0; x < s; x += 32) { // 작은 무늬
    g.fillStyle = '#a8913e'; g.fillRect(x + 4, y + 10, 6, 6);
  }
  noise(g, s, 4000, .08);
  const grad = g.createLinearGradient(0, s * .75, 0, s); // 아래쪽 얼룩
  grad.addColorStop(0, 'rgba(70,55,10,0)'); grad.addColorStop(1, 'rgba(70,55,10,.35)');
  g.fillStyle = grad; g.fillRect(0, 0, s, s);
});
const carpet = canvasTex(256, (g, s) => {
  g.fillStyle = '#7d6c37'; g.fillRect(0, 0, s, s);
  noise(g, s, 12000, .12);
}, lv.size);
const ceiling = canvasTex(128, (g, s) => {
  g.fillStyle = '#d4cba0'; g.fillRect(0, 0, s, s);
  g.strokeStyle = '#9c946c'; g.lineWidth = 3; g.strokeRect(0, 0, s, s);
  noise(g, s, 1500, .1);
}, lv.size * 2);

// ---------- 벽 · 바닥 · 천장 ----------
const W = lv.size * CELL;
const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, W), new THREE.MeshLambertMaterial({ map: carpet }));
floor.rotation.x = -Math.PI / 2; floor.position.set(W / 2, 0, W / 2);
const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, W), new THREE.MeshLambertMaterial({ map: ceiling }));
ceil.rotation.x = Math.PI / 2; ceil.position.set(W / 2, WALL_H, W / 2);
scene.add(floor, ceil);

// 바닥과 맞닿은 벽 칸만 그림
const visibleWalls = [];
for (let y = 0; y < lv.size; y++)
  for (let x = 0; x < lv.size; x++)
    if (isWall(lv, x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !isWall(lv, x + dx, y + dy)))
      visibleWalls.push([x, y]);
const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL, WALL_H, CELL),
  new THREE.MeshLambertMaterial({ map: wallpaper }), visibleWalls.length);
const m = new THREE.Matrix4();
visibleWalls.forEach(([x, y], i) => walls.setMatrixAt(i, m.makeTranslation((x + .5) * CELL, WALL_H / 2, (y + .5) * CELL)));
scene.add(walls);

// 형광등: 바닥 칸 두 개에 하나꼴로 천장 패널
const lamps = [];
for (let y = 1; y < lv.size; y += 2)
  for (let x = 1; x < lv.size; x += 2)
    if (!isWall(lv, x, y)) lamps.push([x, y]);
const lampMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.2, 0.5),
  new THREE.MeshBasicMaterial({ color: 0xfff6d0, fog: false }), lamps.length);
lamps.forEach(([x, y], i) => {
  m.makeRotationX(Math.PI / 2).setPosition((x + .5) * CELL, WALL_H - 0.01, (y + .5) * CELL);
  lampMesh.setMatrixAt(i, m);
});
scene.add(lampMesh);

// 조명: 전체적으로 흐린 노란빛 + 플레이어 머리 위 형광등 느낌의 점광원
scene.add(new THREE.HemisphereLight(0xfff2c0, 0xb8a868, 1.2));
const headLight = new THREE.PointLight(0xfff0c0, 9, 14, 1.6);
scene.add(headLight);

// ---------- 조작 ----------
const controls = new PointerLockControls(camera, document.body);
const startEl = document.getElementById('start');
let playing = false; // 터치 기기에서 시작했는지
if (TOUCH) startEl.querySelector('p').innerHTML = '화면을 눌러 시작<br>왼쪽: 누르고 밀어서 이동 (끝까지 밀면 달리기) · 오른쪽: 밀어서 둘러보기';
startEl.addEventListener('click', () => {
  if (!TOUCH) return controls.lock();
  playing = true; startEl.style.display = 'none';
  document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
});
controls.addEventListener('lock', () => (startEl.style.display = 'none'));
controls.addEventListener('unlock', () => (startEl.style.display = 'flex'));

const keys = new Set();
const toggleMap = () => (mapEl.style.display = mapEl.style.display === 'block' ? 'none' : 'block');
addEventListener('keydown', e => {
  keys.add(e.code);
  if (e.code === 'KeyM') toggleMap();
});
addEventListener('keyup', e => keys.delete(e.code));
document.getElementById('mapBtn').addEventListener('click', toggleMap);
const pad = setupTouch(renderer.domElement, document.getElementById('stick'), document.getElementById('knob'));
const look = new THREE.Euler(0, 0, 0, 'YXZ');

// ---------- 지도 (확인용) ----------
const ROOM_COLOR = { start: '#4caf50', clue: '#3f8fd8', key: '#e0b030', final: '#e04040' };
const mapEl = document.getElementById('map');
mapEl.width = mapEl.height = lv.size;
const mg = mapEl.getContext('2d');
function drawMap() {
  mg.fillStyle = '#000'; mg.fillRect(0, 0, lv.size, lv.size);
  for (let y = 0; y < lv.size; y++)
    for (let x = 0; x < lv.size; x++) {
      if (isWall(lv, x, y)) continue;
      const r = lv.roomOf[y * lv.size + x];
      mg.fillStyle = r >= 0 ? ROOM_COLOR[lv.rooms[r].type] : '#8a7a3a';
      mg.fillRect(x, y, 1, 1);
    }
  mg.fillStyle = '#fff';
  mg.fillRect(Math.floor(camera.position.x / CELL), Math.floor(camera.position.z / CELL), 1, 1);
}

// ---------- 루프 ----------
const fwd = new THREE.Vector3(), side = new THREE.Vector3();
let last = performance.now(), bob = 0, flicker = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;

  if (playing && (pad.lookX || pad.lookY)) { // 터치 시점 회전
    look.setFromQuaternion(camera.quaternion);
    look.y -= pad.lookX * LOOK_SPEED;
    look.x = Math.max(-1.4, Math.min(1.4, look.x - pad.lookY * LOOK_SPEED));
    camera.quaternion.setFromEuler(look);
    pad.lookX = pad.lookY = 0;
  }
  if (controls.isLocked || playing) {
    let ix = (keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft'));
    let iz = (keys.has('KeyW') || keys.has('ArrowUp')) - (keys.has('KeyS') || keys.has('ArrowDown'));
    let mag = Math.hypot(ix, iz), run = keys.has('ShiftLeft') || keys.has('ShiftRight');
    if (pad.x || pad.y) { ix = pad.x; iz = -pad.y; mag = 1; run = pad.run; } // 조이스틱: 민 만큼 속도
    if (ix || iz) {
      camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
      side.crossVectors(fwd, camera.up);
      const speed = (run ? RUN : WALK) * dt / mag;
      const dx = (fwd.x * iz + side.x * ix) * speed, dz = (fwd.z * iz + side.z * ix) * speed;
      [camera.position.x, camera.position.z] = move(lv, camera.position.x, camera.position.z, dx, dz);
      bob += speed * 2.2;
    }
  }
  camera.position.y = EYE + Math.sin(bob) * 0.04;

  // 가끔 형광등이 깜빡임
  if (flicker > 0) flicker -= dt; else if (Math.random() < dt * 0.08) flicker = 0.25;
  const on = flicker > 0 ? (Math.random() < .5 ? .3 : 1) : 1;
  headLight.intensity = 9 * on;
  headLight.position.set(camera.position.x, WALL_H - 0.2, camera.position.z);

  if (mapEl.style.display === 'block') drawMap();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
