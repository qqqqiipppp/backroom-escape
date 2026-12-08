import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { generateLevel, isWall } from './maze.js';
import { move, CELL } from './physics.js';
import { setupTouch } from './touch.js';

const EYE = 1.6, WALK = 3, RUN = 5.5;
// 경사 지붕: z 방향으로 ROOF_P(m)마다 처마(ROOF_LOW)→용마루(ROOF_HIGH)→처마 반복
const ROOF_LOW = 3, ROOF_HIGH = 4.2, ROOF_P = 12;
const WALL_H = ROOF_HIGH + 0.3; // 벽은 지붕까지 닿도록 (지붕 위로 나온 부분은 안 보임)
const BULB_Y = 2.55;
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
scene.background = new THREE.Color(0x1e160d);
scene.fog = new THREE.Fog(0x1e160d, 2, 22);
const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 100);
camera.position.set((lv.start.x + 0.5) * CELL, EYE, (lv.start.y + 0.5) * CELL);

// ---------- 캔버스로 그리는 임시 텍스처 (GPT 텍스처로 교체 예정) ----------
function canvasTex(size, draw, rx = 1, ry = rx) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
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
// 나무 판자 n장 (vertical=true면 세로 판자)
function planks(g, s, n, base, vertical) {
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  const w = s / n;
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * .18})`; // 판자마다 살짝 다른 색
    vertical ? g.fillRect(i * w, 0, w, s) : g.fillRect(0, i * w, s, w);
    for (let k = 0; k < 14; k++) { // 나뭇결
      g.strokeStyle = `rgba(40,25,10,${.08 + Math.random() * .12})`; g.lineWidth = 1;
      const o = i * w + Math.random() * w;
      g.beginPath();
      vertical ? (g.moveTo(o, 0), g.lineTo(o + (Math.random() - .5) * 6, s)) : (g.moveTo(0, o), g.lineTo(s, o + (Math.random() - .5) * 6));
      g.stroke();
    }
    if (Math.random() < .5) { // 옹이
      const p = Math.random() * s, q = i * w + w / 2;
      g.fillStyle = 'rgba(50,30,12,.55)'; g.beginPath();
      vertical ? g.ellipse(q, p, w * .12, w * .2, 0, 0, 7) : g.ellipse(p, q, w * .2, w * .12, 0, 0, 7); g.fill();
    }
    g.fillStyle = 'rgba(20,12,5,.8)'; // 판자 사이 틈
    vertical ? g.fillRect(i * w, 0, 2, s) : g.fillRect(0, i * w, s, 2);
  }
}
const wallTex = canvasTex(256, (g, s) => { planks(g, s, 4, '#8a6a45', true); noise(g, s, 3000, .08); });
const floorTex = canvasTex(256, (g, s) => { planks(g, s, 4, '#6e5232', false); noise(g, s, 6000, .1); }, lv.size);

// ---------- 벽 · 바닥 ----------
const W = lv.size * CELL;
const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, W), new THREE.MeshLambertMaterial({ map: floorTex }));
floor.rotation.x = -Math.PI / 2; floor.position.set(W / 2, 0, W / 2);
scene.add(floor);

// 바닥과 맞닿은 벽 칸만 그림
const visibleWalls = [];
for (let y = 0; y < lv.size; y++)
  for (let x = 0; x < lv.size; x++)
    if (isWall(lv, x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !isWall(lv, x + dx, y + dy)))
      visibleWalls.push([x, y]);
const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL, WALL_H, CELL),
  new THREE.MeshLambertMaterial({ map: wallTex }), visibleWalls.length);
const m = new THREE.Matrix4();
visibleWalls.forEach(([x, y], i) => walls.setMatrixAt(i, m.makeTranslation((x + .5) * CELL, WALL_H / 2, (y + .5) * CELL)));
scene.add(walls);

// ---------- 경사 지붕 + 서까래 + 용마루 ----------
const roofY = z => { const t = (z % ROOF_P) / ROOF_P; return ROOF_LOW + (ROOF_HIGH - ROOF_LOW) * (1 - Math.abs(t * 2 - 1)); };
const RISE = ROOF_HIGH - ROOF_LOW, RUNZ = ROOF_P / 2;
const SLOPE = Math.atan2(RISE, RUNZ), SLOPE_L = Math.hypot(RISE, RUNZ);
const roofTex = canvasTex(256, (g, s) => { planks(g, s, 5, '#5e4630', false); noise(g, s, 3000, .1); }, W / CELL, SLOPE_L / CELL);
const roofMat = new THREE.MeshLambertMaterial({ map: roofTex, side: THREE.DoubleSide });
const roofGeo = new THREE.PlaneGeometry(W, SLOPE_L);
const beamMat = new THREE.MeshLambertMaterial({ color: 0x4a3420 });
const RAFTER_GAP = 1.5;
const periods = Math.ceil(W / ROOF_P);
const rafters = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.16, SLOPE_L), beamMat, periods * 2 * Math.ceil(W / RAFTER_GAP));
const ridgeGeo = new THREE.BoxGeometry(W, 0.22, 0.22);
const e = new THREE.Euler(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
let ri = 0;
for (let p = 0; p < periods; p++) {
  for (const dir of [1, -1]) { // 1: 처마→용마루(오르막), -1: 내리막
    const zMid = p * ROOF_P + (dir === 1 ? RUNZ / 2 : RUNZ * 1.5), yMid = (ROOF_LOW + ROOF_HIGH) / 2;
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.rotation.x = Math.PI / 2 - dir * SLOPE; roof.position.set(W / 2, yMid, zMid);
    scene.add(roof);
    for (let x = RAFTER_GAP / 2; x < W; x += RAFTER_GAP) {
      q.setFromEuler(e.set(-dir * SLOPE, 0, 0));
      rafters.setMatrixAt(ri++, m.compose(v.set(x, yMid - 0.1, zMid), q, one));
    }
  }
  const ridge = new THREE.Mesh(ridgeGeo, beamMat);
  ridge.position.set(W / 2, ROOF_HIGH - 0.12, p * ROOF_P + RUNZ);
  scene.add(ridge);
}
rafters.count = ri;
scene.add(rafters);

// ---------- 백열전구: 바닥 칸 두 개에 하나꼴, 전선에 매달려 흔들림 ----------
const bulbs = [];
for (let y = 1; y < lv.size; y += 2)
  for (let x = 1; x < lv.size; x += 2)
    if (!isWall(lv, x, y)) {
      const bx = (x + .5) * CELL, bz = (y + .5) * CELL, top = roofY(bz);
      bulbs.push({ top: new THREE.Vector3(bx, top, bz), len: top - BULB_Y, ph: Math.random() * 6 });
    }
const cordGeo = new THREE.CylinderGeometry(0.008, 0.008, 1, 4).translate(0, -0.5, 0); // 위쪽 끝이 원점
const cords = new THREE.InstancedMesh(cordGeo, new THREE.MeshBasicMaterial({ color: 0x1a1208 }), bulbs.length);
const bulbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 10, 8),
  new THREE.MeshBasicMaterial({ color: 0xffcf80, fog: false }), bulbs.length);
scene.add(cords, bulbMesh);
const sway = new THREE.Matrix4(), down = new THREE.Matrix4();
function swayBulbs(t) {
  bulbs.forEach((b, i) => {
    q.setFromEuler(e.set(Math.sin(t * 1.1 + b.ph) * 0.05, 0, Math.cos(t * 0.9 + b.ph) * 0.05));
    sway.compose(b.top, q, one);
    cords.setMatrixAt(i, m.copy(sway).multiply(down.makeScale(1, b.len, 1)));
    bulbMesh.setMatrixAt(i, m.copy(sway).multiply(down.makeTranslation(0, -b.len, 0)));
  });
  cords.instanceMatrix.needsUpdate = bulbMesh.instanceMatrix.needsUpdate = true;
}
swayBulbs(0);

// 조명: 어둑한 주황빛 + 플레이어 근처 백열전구 느낌의 점광원
scene.add(new THREE.HemisphereLight(0xffd9a0, 0x6b5030, 0.9));
const headLight = new THREE.PointLight(0xffb866, 12, 13, 1.5);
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
  headLight.intensity = 12 * on;
  headLight.position.set(camera.position.x, BULB_Y, camera.position.z);
  swayBulbs(now / 1000);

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
