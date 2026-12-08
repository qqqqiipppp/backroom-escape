import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { generateLevel, isWall } from './maze.js';
import { move, CELL } from './physics.js';
import { setupTouch } from './touch.js';
import { setupGame, answer, tryExit, clues } from './game.js';
import * as ui from './ui.js';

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
const params = new URLSearchParams(location.search);
const lv = generateLevel(seed);
document.getElementById('hud').textContent = `seed ${seed}`;
// 문제 팩: ?pack=파일이름 (data/ 폴더 안), 기본은 data/questions.json
const pack = await (await fetch(`data/${params.get('pack') || 'questions'}.json`)).json();
const game = setupGame(lv, pack, seed);

// ---------- 렌더러 · 씬 ----------
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('view'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, TOUCH ? 1.25 : 2)); // 태블릿은 해상도를 낮춰 프레임 확보
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2c221b);
scene.fog = new THREE.Fog(0x2c221b, 2, 22);
const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 100);
camera.position.set((lv.start.x + 0.5) * CELL, EYE, (lv.start.y + 0.5) * CELL);

// ---------- 텍스처 (docs/design/01-space.md: 모든 면 3m × 3m마다 1회 반복) ----------
const loader = new THREE.TextureLoader();
function tex(name, rx, ry) {
  const t = loader.load(`assets/textures/${name}.jpg`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const wallTex = tex('wall', 1, WALL_H / CELL); // 벽 한 면 = 가로 3m, 세로 WALL_H → 바닥에서부터 3m마다 반복
const floorTex = tex('floor', lv.size, lv.size);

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
const roofTex = tex('ceiling', W / CELL, SLOPE_L / CELL); // 판자가 경사를 따라 올라감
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
  new THREE.MeshBasicMaterial({ color: 0xffc080, fog: false }), bulbs.length);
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
const headLight = new THREE.PointLight(0xffc080, 12, 13, 1.5);
scene.add(headLight);

// ---------- 방탈출 오브젝트 (임시 모형: docs/design/02-objects.md 색 사용, 크기·위치는 수정 명세가 오면 반영) ----------
const SHAPES = { // [가로, 높이, 깊이, 색, 바닥에서 높이]
  board: [[0.9, 1.0, 0.9, 0x6b4a2e, 0], [0.7, 0.08, 0.7, 0xb89553, 1.0]], // 받침대 + 황동 판
  dial: [[0.9, 0.8, 0.6, 0x403a35, 0.1], [0.8, 0.6, 0.62, 0x524841, 0.2], [0.5, 0.14, 0.66, 0xb89553, 0.5]], // 금고 몸통 + 문 + 다이얼
  arrows: [[0.12, 0.9, 0.12, 0x403a35, 0], [0.7, 0.8, 0.1, 0x403a35, 0.9], [0.2, 0.6, 0.14, 0xb89553, 1.0], [0.6, 0.2, 0.14, 0xb89553, 1.2]], // 기둥 + 뒷판 + 십자 키
  order: [[0.12, 0.9, 0.12, 0x915f3b, 0], [1.0, 0.7, 0.1, 0x915f3b, 0.9], [0.84, 0.5, 0.13, 0xb89553, 1.0]], // 기둥 + 테두리판 + 버튼
  key: [[0.85, 0.41, 0.52, 0x915f3b, 0], [0.85, 0.13, 0.52, 0x75472e, 0.41], [0.08, 0.11, 0.56, 0xb89553, 0.33]], // 상자 + 뚜껑 + 걸쇠
  final: [[1.5, 2.4, 0.3, 0x3a2a1c, 0], [1.1, 2.0, 0.34, 0x5a3e26, 0]], // 문틀 + 문
};
const shapeOf = o => o.kind === 'clue' ? o.mode : o.kind;
const SOLID_R = { board: 0.65, dial: 0.65, arrows: 0.5, order: 0.6, key: 0.6, final: 0.85 };
const GLOW_TARGET = 0x327d78, GLOW_DONE = 0x1e3a10; // 명세: 조사 표시 청록
lv.solids = [];
const objMeshes = game.objects.map(o => {
  const g = new THREE.Group(), x = o.x * CELL, z = o.y * CELL;
  for (const [w, h, d, color, y] of SHAPES[shapeOf(o)]) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
    mesh.position.y = y + h / 2;
    g.add(mesh);
  }
  g.position.set(x, 0, z);
  scene.add(g);
  lv.solids.push({ x, z, r: SOLID_R[shapeOf(o)] });
  return g;
});
const glow = (o, color) => objMeshes[o.id].children.forEach(m => m.material.emissive.setHex(color));
let doorUnlocked = false; // 탈출 문에 열쇠를 썼는지

// ---------- 진행 상태 표시 ----------
const statusEl = document.getElementById('status');
function updateStatus() {
  statusEl.innerHTML = clues(game).map(o => `<div class="clue"><small>${o.no}</small>${o.solved ? o.digit : '?'}</div>`).join('')
    + (game.items.has('key') ? '<span class="item">🔑</span>' : '');
}
updateStatus();

// ---------- 조작 ----------
const controls = new PointerLockControls(camera, document.body);
const startEl = document.getElementById('start');
let playing = false, inUI = false, startTime = 0; // playing: 터치 기기에서 시작했는지
if (TOUCH) startEl.querySelector('p').innerHTML = '화면을 눌러 시작<br>왼쪽: 누르고 밀어서 이동 (끝까지 밀면 달리기) · 오른쪽: 밀어서 둘러보기<br>물건 앞에서 조사하기 버튼';
else startEl.querySelector('p').innerHTML += ' · 조사하기 E';
startEl.addEventListener('click', () => {
  startTime ||= performance.now();
  if (!TOUCH) return controls.lock();
  playing = true; startEl.style.display = 'none';
  document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
});
controls.addEventListener('lock', () => (startEl.style.display = 'none'));
controls.addEventListener('unlock', () => { if (!inUI) startEl.style.display = 'flex'; });
document.addEventListener('pointerlockerror', () => (startEl.style.display = 'flex'));

// 창을 열 때 PC는 마우스 잠금을 풀고, 닫을 때 다시 잠금
function openUI() { inUI = true; if (!TOUCH) controls.unlock(); }
function closeUI() { inUI = false; if (!TOUCH) controls.lock(); }

function investigate(o) {
  openUI();
  if (o.kind === 'final') {
    if (!game.items.has('key')) return ui.message('탈출 문', '문이 잠겨 있어요.\n열쇠가 필요해요.', '확인', closeUI);
    if (!doorUnlocked) return ui.message('탈출 문', '열쇠 구멍이 있어요.', '🔑 열쇠 사용', () => { doorUnlocked = true; investigate(o); }, ['닫기', closeUI]);
    return ui.askCode('탈출 문', 4, '단서 방에서 모은 숫자를\n1번부터 순서대로 입력하세요.', code => {
      if (tryExit(game, code) === 'wrong') return '비밀번호가 틀렸어요.';
      const t = Math.round((performance.now() - startTime) / 1000);
      ui.message('탈출 성공!', `숨겨진 다락방에서 탈출했어요!\n걸린 시간 ${Math.floor(t / 60)}분 ${t % 60}초 · 틀린 횟수 ${game.wrong}번`,
        '다시 하기', () => (location.href = location.pathname));
      return null;
    }, closeUI);
  }
  const NAMES = { dial: '숫자 자물쇠 금고', arrows: '방향 자물쇠', order: '순서 버튼 판', board: '단서 받침대' };
  const title = o.kind === 'clue' ? `단서 방 ${o.no} · ${NAMES[o.mode]}` : '잠긴 상자';
  const rewardText = () => o.kind === 'clue' ? `단서 ${o.no}번 숫자는 ${o.digit}이에요.` : '열쇠를 얻었어요! 🔑';
  if (o.solved) return ui.message(title, `이미 풀었어요. ${rewardText()}`, '확인', closeUI);
  ui.askQuestion(title, o.question, input => {
    if (!answer(game, o, input)?.ok) return null;
    glow(o, GLOW_DONE);
    updateStatus();
    return rewardText();
  }, closeUI, o.mode);
}

// 바라보고 있는 가까운 오브젝트
const fwd = new THREE.Vector3(), side = new THREE.Vector3(), toObj = new THREE.Vector3();
function targetObject() {
  camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
  let best = null, bestD = 2.2 + 0.6; // 조사 거리 2.2m(명세) + 오브젝트 반지름 정도
  for (const o of game.objects) {
    toObj.set(o.x * CELL - camera.position.x, 0, o.y * CELL - camera.position.z);
    const d = toObj.length();
    if (d < bestD && toObj.normalize().dot(fwd) > 0.5) { best = o; bestD = d; }
  }
  return best;
}
const actBtn = document.getElementById('act'), promptEl = document.getElementById('prompt');
let target = null;
actBtn.addEventListener('click', () => target && investigate(target));

const keys = new Set();
const toggleMap = () => (mapEl.style.display = mapEl.style.display === 'block' ? 'none' : 'block');
addEventListener('keydown', e => {
  keys.add(e.code);
  if (e.code === 'KeyM') toggleMap();
  if (e.code === 'KeyE' && controls.isLocked && target) investigate(target);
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
let last = performance.now(), bob = 0, flicker = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;

  const active = (controls.isLocked || playing) && !ui.isOpen();
  if (!active) pad.lookX = pad.lookY = 0;
  if (active && (pad.lookX || pad.lookY)) { // 터치 시점 회전
    look.setFromQuaternion(camera.quaternion);
    look.y -= pad.lookX * LOOK_SPEED;
    look.x = Math.max(-1.4, Math.min(1.4, look.x - pad.lookY * LOOK_SPEED));
    camera.quaternion.setFromEuler(look);
    pad.lookX = pad.lookY = 0;
  }
  if (active) {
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

  // 조사할 수 있는 오브젝트 표시
  const t = active ? targetObject() : null;
  if (t !== target) {
    if (target && !target.solved) glow(target, 0);
    if (t && !t.solved) glow(t, GLOW_TARGET);
    target = t;
    actBtn.style.display = t && TOUCH ? 'block' : 'none';
    promptEl.style.display = t && !TOUCH ? 'block' : 'none';
  }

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
if (params.has('debug')) window.__dbg = { camera, game, investigate }; // 검증용

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
