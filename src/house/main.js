import { bedroom } from './bedroom.js';
import { poseChaser } from '../art/motion.js';
import { floorItem } from './pickups.js';
import { createSawol } from './sawol.js';
import { trackMotion, updateMotionStates, getMotionState } from '../motion-state.js'; // [6-D] 시각 상태
import { animatePet } from '../art/pets.js';
import { installRooms } from './interiors.js';
import { installFurniture } from './furniture.js';
import { bakeStatic } from '../art/kit.js';
import { actor } from '../art/models.js';
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { getConfig } from '../session-config.js';
import { makeRng } from '../maze.js';
import { buildBoxes, deviceBoxes, arrange, ROOMS, RIDES, NPCS, START, PET_DOOR, roomAt, levelOf, LEVELS, STAIRS, W, D } from './layout.js';
import { PHYS, makeWorld, makeBody, step, contextAction, doContext, eyeHeight, removeBox, pathLength, pathPoint, stepRide, frictionAt } from './physics.js';
import { makeChasers, stepChasers, alertNearest, afterHit, backOff, canSee } from './chaser.js';
import { PROTECT } from '../chase-tuning.js';
import { makeGuardHud } from '../guard-hud.js';
import { makeTilt } from './tilt.js';
import { talk } from './npc.js';
import { HOUSE_TRIVIA } from './trivia.js';
import { makeTriviaQuiz } from '../trivia-session.js';
import { dressHouse, hiddenBox, structureMat } from './dress.js';
import { setupGameFrom, answer, tryExit, clues, progress, hurt, MAX_HEARTS, needsAction, sealed, furnitureOf, pick, reward } from '../game.js';
import { setupTouch } from '../touch.js';
import * as sound from '../sound.js';
import { sfx } from '../sound.js';
import { initSoundPanel } from '../sound-panel.js';
import { attachFpsHud } from '../fps-hud.js';
import * as ui from '../ui.js?v=answer-board';

const TOUCH = matchMedia('(pointer: coarse)').matches;
if (TOUCH) document.body.classList.add('touch');
document.body.classList.add('house');
const $ = id => document.getElementById(id);
const cfg = getConfig();
const seed = cfg.seed;
const params = new URLSearchParams(location.search);
const rnd = makeRng(seed ^ 0x51ed);
const arr = arrange(seed);
const game = setupGameFrom(arr.spec, cfg.pack, seed, cfg.diff, { gameTheme: 'house', scope: cfg.scope });
const guideQuiz = makeTriviaQuiz(HOUSE_TRIVIA);
const Wd = makeWorld([...buildBoxes(), ...deviceBoxes(arr.spec)]);
const body = makeBody(START.x, START.y, START.z);
$('hud').textContent = `seed ${seed}`;
const again = s => { const q = new URLSearchParams(location.search); s ? q.set('seed', s) : q.delete('seed'); return `${location.pathname}?${q}`; };

// ---------- 장면 ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
attachFpsHud(renderer); // &fps=1 일 때만 성능 표시
renderer.setPixelRatio(Math.min(devicePixelRatio, TOUCH ? 1.25 : 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbfd8e8);
const camera = new THREE.PerspectiveCamera(75, 1, 0.01, 40);
camera.rotation.order = 'YXZ';
camera.rotation.set(.24, START.yaw, 0);
const hemi = new THREE.HemisphereLight(0xfff6e6, 0x8a7a66, 1.6); scene.add(hemi);
// 지하: 창이 없어 낮빛을 줄이고 천장 전구 두 개로 국소 조명 (보일러실·세탁실) — 6-B
for (const [x, z] of [[3, 2.5], [9, 4.5]]) { const l = new THREE.PointLight(0xffd9a0, 1.4, 6, 1.6); l.position.set(x, -0.45, z); scene.add(l); }
const sun = new THREE.DirectionalLight(0xfff1d6, 1.2); sun.position.set(-4, 10, -3); scene.add(sun);
const near = new THREE.PointLight(0xfff0d8, 0.6, 3, 1.5); scene.add(near); // 몸 둘레를 조금 밝게 (가구 아래가 너무 어둡지 않게)
const mats = new Map(), mat = c => { if (!mats.has(c)) mats.set(c, new THREE.MeshLambertMaterial({ color: c })); return mats.get(c); };
const unit = new THREE.BoxGeometry(1, 1, 1);
const DEFAULT_COLOR = { slab: 0xa47b52, wall: 0xe6d7bd, stair: 0xb38a5e, rail: 0x6e5440, furn: 0x8a6a4e, flap: 0x6a4a32, deco: 0xcccccc };
const boxMesh = {};
const structure = new THREE.Group(); structure.name = 'houseStructure'; scene.add(structure);
for (const b of Wd.boxes) { // 구조물(바닥·벽·계단)과 단서 상자만 상자로 그림, 가구·난간·펫도어는 6-A 모형(dress.js)
  if (b.kind === 'flap') boxMesh.flap = { b };
  if (hiddenBox(b)) continue;
  const m = new THREE.Mesh(new THREE.BoxGeometry(b.x1 - b.x0, Math.max(0.004, b.y1 - b.y0), b.z1 - b.z0), structureMat(b) || mat(b.color ?? DEFAULT_COLOR[b.kind]));
  m.position.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
  structure.add(m);
}
bakeStatic(structure); // 움직이지 않는 상자를 재질별로 합침 (그리기 호출 줄이기, 모양은 그대로)
const dress = dressHouse(scene, Wd);
await installFurniture(scene, dress.petDoor);
const showFloor = await installRooms(scene,dress.petDoor);
const startRoom = bedroom(scene);
// 뒷마당 (펫도어를 지난 뒤 처음 보임)
const yard = new THREE.Group();
const grass = new THREE.Mesh(new THREE.PlaneGeometry(10, 12), new THREE.MeshLambertMaterial({ color: 0x6fae5a }));
grass.rotation.x = -Math.PI / 2; grass.position.set(-5.1, -0.01, 4.5); yard.add(grass);
for (let i = 0; i < 12; i++) { const p = new THREE.Mesh(unit, mat(0xe8dcc0)); p.scale.set(0.08, 1.0, 0.08); p.position.set(-9, 0.5, i - 1); yard.add(p); }
yard.visible = false; scene.add(yard);

// 글자 표지 (역할 표지·기물 이름)
function label(text, color = '#fff3dc', bg = 'rgba(40,30,22,.85)') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d'); g.fillStyle = bg; g.beginPath(); g.roundRect(2, 2, 252, 60, 14); g.fill();
  g.fillStyle = color; g.font = 'bold 30px "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 34);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
  s.scale.set(0.24, 0.06, 1); s.renderOrder = 5;
  return s;
}

// 비키가 학생을 발견하면 머리 위에 잠깐 느낌표 (멈춰 바라본 뒤 쫓아온다는 신호)
function spotMark() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); g.fillStyle = '#ffd34d'; g.strokeStyle = '#5a3a10'; g.lineWidth = 5; g.beginPath(); g.arc(32, 32, 27, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = '#5a3a10'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 32, 35);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
  s.scale.set(0.3, 0.3, 1); s.visible = false; return s;
}

// ---------- 문제 기물 표시 ----------
const markGeo = new THREE.OctahedronGeometry(0.03);
const markers = {};
const pickupRange = 1.35;
// Measured finish heights above the collision floor, including rugs.
const rugHeight = { wardrobe: .024, tub: .024, washer: .023, dryer: .023, towel: .013 };
for (const o of game.objects) {
  const g = new THREE.Group();
  const part = o.kind === 'furniture';
  if (part) {
    const model = floorItem(o.furnId);
    const surface = rugHeight[o.furnId] ?? (o.room === 'dining' || o.room === 'boiler' ? 0 : .012);
    model.position.y = surface + .007; // bottom of the enamel base touches the floor
    model.rotation.y = Math.atan2(-o.face[0], -o.face[1]);
    g.add(model);
  }
  const gem = new THREE.Mesh(markGeo, new THREE.MeshBasicMaterial({ color: 0x5fd0c4 }));
  gem.position.y = part ? .176 : .26;
  const tag = label(part ? o.item : o.name);
  tag.position.y = gem.position.y + .075;
  tag.material.depthTest = true;
  g.add(gem, tag); g.position.set(o.x, o.y, o.z); scene.add(g);
  markers[o.id] = { g, gem, tag };
}
// 펫도어 표지
const petTag = label('펫도어', '#ffe9a8'); petTag.position.set(0.1, 0.45, 7.0); scene.add(petTag);

// ---------- 캐릭터와 역할 표지 ----------
const npcState = {};
const roles = { helper:'woody', guide:'cosmo', finder:'lisa', nurse:'wanda' };
const npcs = await Promise.all(NPCS.map(async n => {
  const g = new THREE.Group();
  const h = {helper:.40, guide:.55, finder:1.22, nurse:.55}[n.id];
  const shape = await actor(roles[n.id], h);
  const tag = label(n.label, n.required ? '#ffe9a8' : '#fff3dc');
  const fairy = n.id === 'guide' || n.id === 'nurse';
  if (fairy) shape.position.y = .14;
  tag.position.y = h+.08+shape.position.y;
  g.add(shape,tag);
  g.position.set(...n.at);
  scene.add(g);
  npcState[n.id] = {};
  return { ...n, g, shape };
}));

// 길찾기와 모델 높이를 맞춘다.
const chasers = makeChasers(Wd, arr.chasers, rnd, cfg.diff); // 난이도별 속도·감지 거리·포기 시간 (chase-tuning.js)
await Promise.all(chasers.map(async c => {
  c.g = await actor(c.type === 'large' ? 'vicky' : 'american-roach', c.def.h);
  scene.add(c.g);
  if (c.type === 'large') { c.mark = spotMark(); c.mark.position.y = new THREE.Box3().setFromObject(c.g).max.y - c.g.position.y + 0.14; c.g.add(c.mark); c.spotT = 0; c.lastMode = c.mode; } // 발견 신호 (느낌표)
}));
const sawol = await actor('sawol', .56);
const dog = createSawol(Wd,chasers,makeRng(seed^31),(event,at)=>{
  if (Math.abs(at.y-body.y) > .8 || Math.hypot(at.x-body.x,at.z-body.z)>5) return;
  if (event==='bark') sfx.bark();
  else warn('사월이가 바퀴벌레를 쫓아냈어요!', 2);
});
const walkDog = animatePet(sawol,dog,()=>dog.y+.015);
scene.add(sawol);
function petHeart() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.beginPath();
  ctx.moveTo(48,85);
  ctx.bezierCurveTo(40,78,6,56,6,33);
  ctx.bezierCurveTo(6,9,34,3,48,23);
  ctx.bezierCurveTo(62,3,90,9,90,33);
  ctx.bezierCurveTo(90,56,56,78,48,85);
  ctx.fillStyle = '#ff5376';
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#fff9eb';
  ctx.stroke();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const icon = new THREE.Sprite(new THREE.SpriteMaterial({map, depthWrite:false, toneMapped:false}));
  icon.name = 'sawol-pet-heart';
  icon.visible = false;
  icon.position.y = .59;
  icon.scale.setScalar(.115);
  return icon;
}
const heart = petHeart();
sawol.add(heart);
for (const c of chasers) trackMotion(c, 'house-chaser', c.g, { maxSpeed: c.speed }); // [6-D]
trackMotion(dog, 'sawol', sawol, { maxSpeed: 2.1 }); // [6-D]

// ---------- 진행 상태 ----------
const roomName = id => ROOMS.find(r => r.id === id)?.name || id;
const josa = (w, a = '을', b = '를') => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? a : b);
const warnEl = $('warn'); let warnT = 0;
function warn(text, sec = 2.5) { warnEl.textContent = text; warnEl.style.opacity = 1; warnT = sec; }
function updateStatus() {
  const cs = clues(game);
  $('clueCount').textContent = `단서 ${cs.filter(o => o.solved).length}/${cs.length}`;
  const pg = progress(game);
  $('progText').textContent = `교과 문제 ${pg.done}/${pg.total}`;
  $('clues').innerHTML = cs.map(o => `<div class="c"><small>${o.no}</small>${o.solved ? o.digit : '?'}</div>`).join('')
    + `<div class="key${game.items.has('tool') ? ' has' : ''}" title="잠금 해제 도구"><span class="tool">🔧</span></div>`;
  const hearts = $('hearts');
  hearts.innerHTML = Array.from({ length: MAX_HEARTS }, (_, i) => `<svg viewBox="0 0 24 22" class="${game.hearts >= i + 1 ? 'full' : game.hearts > i ? 'half' : ''}"><path d="M12 21C9 19 1.5 14 1.5 7.5A5.3 5.3 0 0 1 12 5a5.3 5.3 0 0 1 10.5 2.5C22.5 14 15 19 12 21z"/></svg>`).join('');
  if (game.shield) hearts.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" class="shield"><path d="M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5z"/></svg>');
  $('items').innerHTML = '';
  dress.petDoor.lock.material.color.setHex(game.items.has('tool') && game.flags.has('npc') ? 0x5fd07a : 0xe0503a); // 펫도어 잠금 표시
  drawParts();
}
let partsRoom = null;
function drawParts() { // 지금 있는 방의 묶음 재료 칸
  const el = $('parts');
  const mains = game.objects.filter(o => o.kind !== 'furniture' && o.room === partsRoom);
  el.style.display = mains.length ? 'block' : 'none';
  if (!mains.length) return;
  const m = mains[0], fs = furnitureOf(game, m), got = fs.filter(f => f.picked).length;
  el.innerHTML = `<div class="hd"><b>${roomName(m.room)}</b>${got < fs.length ? `<span>재료 ${got}/${fs.length}</span>` : '<span class="ok">봉인 해제 ✓</span>'}</div>
    <div class="slots">${fs.map((f, i) => f.picked ? `<div class="s on" aria-label="${f.item}, 수집 완료">${f.item}<i>✓</i></div>` : `<div class="s" aria-label="${i + 1}번 미수집">${i + 1}</div>`).join('')}</div>`;
}
updateStatus();
ui.setGameBoard(game, {
  roomName: o => roomName(o.room),
  objectName: o => o.kind === 'furniture' ? o.item : '공구 상자',
});
$('boardBtn').addEventListener('click', () => ui.openBoard());
initSoundPanel();

// ---------- 세션 (launcher.js 계약: start · pause · resume · isPlaying · onPause) ----------
const controls = new PointerLockControls(camera, document.body);
const MAX_PITCH = Math.PI / 3; // 작은 몸: 위를 올려다볼 일이 많아 ±60°
controls.minPolarAngle = Math.PI / 2 - MAX_PITCH; controls.maxPolarAngle = Math.PI / 2 + MAX_PITCH;
let playing = false, inUI = false, startTime = 0, pausedAt = 0, last = performance.now(), fridgeHum = null;
const keys = new Set();
const tilt = makeTilt(reason => { rideTouch(reason === 'denied' ? '기울기 권한이 없어 터치로 조작해요.' : '기울기 센서를 쓸 수 없어 터치로 조작해요.'); });
export const session = {
  onPause: null,
  isPlaying: () => !!startTime && !pausedAt && !ui.isOpen() && !game.escaped && game.hearts > 0,
  start() {
    if (startTime) return;
    sound.start('house');
    if (!fridgeHum) { fridgeHum = sound.addEmitter({ kind: 'fridge', x: 11.55, y: 1, z: 1.2, room: 'kitchen', range: 6 }); sound.addEmitter({ kind: 'washer', x: 11.55, y: -2.2, z: 3.35, room: 'laundry', range: 7 }); }
    startTime = performance.now();
    document.body.classList.add('started');
    if (!TOUCH) return controls.lock();
    playing = true;
    document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  },
  pause() {
    if (!startTime || pausedAt || game.escaped || game.hearts <= 0) return;
    pausedAt = performance.now(); playing = false; keys.clear(); lean.l = lean.r = 0;
    if (ride && tilt.active) rideTouch(); // 멈춤 때 센서 구독 해제 (계속하면 터치로)
    if (!TOUCH && controls.isLocked) controls.unlock();
    session.onPause?.();
  },
  resume() {
    if (!pausedAt) return;
    startTime += performance.now() - pausedAt; pausedAt = 0; last = performance.now();
    if (!TOUCH) controls.lock(); else playing = true;
  },
};
controls.addEventListener('unlock', () => { if (!inUI) session.pause(); });
document.addEventListener('pointerlockerror', () => { if (startTime && !pausedAt) { pausedAt = performance.now(); session.onPause?.(); } });
addEventListener('pagehide', () => tilt.stop());
$('restartBtn').addEventListener('click', e => {
  e.stopPropagation();
  if (ui.isOpen()) return;
  openUI();
  ui.message('처음부터 다시', '다시 시작하시겠습니까?\n테마와 난이도부터 다시 골라요.', '예', () => {
    tilt.stop();
    location.href = `${location.pathname}?pack=${encodeURIComponent(cfg.unitId)}`;
  }, ['아니오', () => (pausedAt ? (inUI = false) : closeUI())]);
});
function openUI() { inUI = true; keys.clear(); if (!TOUCH) controls.unlock(); }
function closeUI() {
  inUI = false;
  protectAfterUI();
  if (!TOUCH) controls.lock();
}
const canAct = () => (controls.isLocked || playing) && !!startTime && !pausedAt && !ui.isOpen() && !game.escaped && game.hearts > 0;

// ---------- 피해 ----------
let invuln = 0, wasSheltered = false;
const guardHud = makeGuardHud();
function protectAfterUI() {
  invuln = Math.max(invuln, PROTECT.afterUI);
}
function takeHit(c) {
  invuln = PROTECT.afterHit; afterHit(c, body); // 5초 동안 모든 추격자 피해 막음, 붙잡은 추격자는 걸어서 멀어짐
  if (game.shield) { hurt(game, 1); updateStatus(); return warn('쉴드가 막아 줬어요! 쉴드가 사라졌어요.', 2.4); }
  sfx.hit();
  const left = hurt(game, 1);
  $('hurt').animate([{ opacity: 1 }, { opacity: 0 }], 600);
  updateStatus();
  if (left <= 0) {
    openUI(); tilt.stop();
    ui.result('lose', '하트를 모두 잃었어요', `${c.def.label}에게 너무 많이 붙잡혔어요.\n같은 집에서 다시 도전해요!`, null, '다시 하기', () => (location.href = again(seed)));
  } else warn(`${c.def.label}에게 붙잡혔어요! 하트 1개를 잃었어요.`);
}
// 객관식 오답을 다 골라 정답을 알려 줄 때: 하트 1개 (쉴드가 있으면 쉴드가 대신). 문제 창 안내 문구를 돌려줌
function revealHit() {
  if (game.shield) { hurt(game, 1); updateStatus(); return '쉴드가 대신 막아 줬어요.'; }
  sfx.hit(); const left = hurt(game, 1);
  $('hurt').animate([{ opacity: 1 }, { opacity: 0 }], 600); updateStatus();
  if (left <= 0) setTimeout(() => { openUI(); tilt.stop(); ui.result('lose', '하트를 모두 잃었어요', '문제를 차근차근 생각하며 다시 도전해요!', null, '다시 하기', () => (location.href = again(seed))); }, 1200);
  return '하트 1개가 줄었어요.';
}
const lurk = () => { const c = alertNearest(chasers, body); if (c) warn(`${c.def.label}가 소리를 듣고 다가와요!`, 2.4); };

// ---------- 문제 기물 조사 (다락방과 같은 2단계 + 복습) ----------
function pickPart(f) {
  if (!pick(game, f)) return;
  sfx.pick();
  const main = game.objects.find(o => o.bundle === f.bundle && o.kind !== 'furniture');
  updateStatus();
  if (sealed(game, main)) return warn(`재료를 주웠어요: ${f.item}`, 3);
  sfx.unseal();
  warn(`봉인이 풀렸어요! 이제 ${main.name}${josa(main.name)} 열어 봐요.`, 2.6);
}
function investigate(o) {
  if (o.kind === 'furniture' && o.solved && !o.picked) return pickPart(o);
  openUI();
  const title = `${roomName(o.room)} · ${o.kind === 'furniture' ? o.item : o.name}`;
  const rewardText = () => o.kind === 'furniture' ? (o.picked ? `${o.item}${josa(o.item)} 주웠어요.` : `바닥에 있는 ${o.item}${josa(o.item)} 주울 수 있어요. 재료 줍기를 눌러요.`)
    : o.kind === 'clue' ? `단서를 얻었어요. 단서 ${o.no}번 숫자는 ${o.digit}${'2459'.includes(o.digit) ? '예요' : '이에요'}.` : '잠금 해제 도구를 얻었어요! 지하실 도우미에게 사용법을 물어봐요.';
  if (o.solved) return ui.message(title, `이미 풀었어요. ${rewardText()}`, '확인', closeUI);
  if (sealed(game, o)) {
    const left = furnitureOf(game, o).filter(f => !f.picked).length;
    return ui.message(title, `봉인되어 있어요.\n이 묶음의 재료를 먼저 모아요. ${left}개 남았어요.`, '확인', closeUI);
  }
  const solved = () => { sfx.open(); updateStatus(); if (o.kind === 'furniture') setTimeout(() => warn(`${o.item}${josa(o.item)} 주워요!`, 2), 400); };
  const reviewNext = () => { updateStatus(); return { ok: true, reward: '복습 문제가 하나 더 있어요.', then: ['복습 문제 풀기', reviewQuiz] }; };
  function reviewQuiz() {
    openUI();
    const rv = o.review;
    ui.askQuiz(`${title} · 복습 문제`, rv.question, { choices: rv.choices, lettered: false, twoStep: false }, input => {
      const r = answer(game, o, input);
      if (r?.revealed) ui.markRevealed(revealHit());
      if (!r?.ok) { lurk(); return { ok: false }; }
      solved();
      return { ok: true, reward: rewardText() };
    }, closeUI);
  }
  const action = () => {
    openUI();
    const PROMPT = { dial: '다이얼을 돌려 숫자를 맞춰요.', word: '글자 바퀴를 돌려 단어를 맞춰요.', keys: '정답 열쇠가 꽂혔어요.\n바늘이 금색 칸에 들어가 "딸깍!" 할 때 눌러서 돌려요.', order: '정답 순서대로 꽂아요.' };
    ui.askAction(title, o.mode === 'keys' ? PROMPT.keys : `정답판을 보고 답을 장치에 옮겨 넣어요.\n${PROMPT[o.mode] || ''}`, o.mode, { q: o.question, wheels: o.wheels, onMiss: lurk }, input => {
      const r = answer(game, o, input);
      if (!r?.ok) return { ok: false };
      if (r.review) return reviewNext();
      solved();
      return { ok: true, reward: rewardText() };
    }, closeUI);
  };
  if (o.baseDone) return reviewQuiz();
  if (o.answered) return action();
  ui.askQuiz(title, o.question, { choices: o.choices, lettered: o.mode === 'keys', twoStep: needsAction(o) }, input => {
    const r = answer(game, o, input);
    if (r?.revealed) ui.markRevealed(revealHit());
    if (!r?.ok) { lurk(); return { ok: false }; }
    if (r.review) return reviewNext();
    if (!r.next) solved();
    return { ok: true, next: r.next, reward: rewardText() };
  }, closeUI, action);
}

// ---------- 펫도어 (탈출) ----------
const EXIT_TEXT = {
  'need-item:tool': '펫도어 잠금장치가 단단히 잠겨 있어요.\n지하 보일러실의 공구 상자에서 도구를 찾아요.',
  'need-flag:npc': '도구는 있지만 쓰는 법을 몰라요.\n지하 복도의 도구 도우미에게 물어봐요.',
};
function petDoor() {
  openUI();
  const r = tryExit(game, null);
  if (r === 'need-clues') { const got = clues(game).filter(c => c.solved).length; return ui.message('펫도어', `단서 ${clues(game).length}개를 모두 모아야 암호를 넣을 수 있어요.\n지금 모은 단서: ${got}개`, '확인', closeUI); }
  if (r !== 'wrong') return ui.message('펫도어', EXIT_TEXT[r] || '아직 열 수 없어요.', '확인', closeUI);
  ui.askCode('펫도어 · 암호', game.code.length, `도구로 잠금장치를 풀었어요. 단서 1~${clues(game).length}번 숫자를 순서대로 넣어요.\n(정답판 버튼으로 단서를 다시 볼 수 있어요)`, code => {
    if (tryExit(game, code) === 'wrong') return '암호가 맞지 않아요. 단서 순서를 다시 확인해 봐요.';
    ui.close();
    escape();
    return null;
  }, closeUI);
}
let clearAnim = null, petSwing = 0;
function escape() {
  tilt.stop();
  removeBox(Wd, boxMesh.flap.b); petSwing = -1.3; dress.petDoor.lock.material.color.setHex(0x5fd07a); // 위쪽 경첩으로 열림 (루프에서 부드럽게)
  yard.visible = true;
  const t = Math.round((performance.now() - startTime) / 1000);
  clearAnim = { t: 0, from: { x: body.x, z: body.z } };
  sfx.hinge();
  setTimeout(() => ui.result('win', '작아진 우리 집을 탈출했어요!', '펫도어를 지나 뒷마당으로 나왔어요.', [['걸린 시간', `${Math.floor(t / 60)}분 ${t % 60}초`], ['틀린 횟수', `${game.wrong}회`]], '다시 하기', () => (location.href = again())), 2200);
}

// ---------- 지름길 (기울기·터치·방향키) ----------
let ride = null;
const chuteEl = Object.assign(document.createElement('div'), { id: 'chuteDark' }); document.body.append(chuteEl);
const lean = { l: 0, r: 0 };
const tiltBox = $('tiltBox');
function rideStart(def, fromEnd) {
  const L = pathLength(def.path);
  ride = { def, kind: def.id === 'slide' ? 'slide' : def.id === 'rope' ? 'rope' : 'chute', L, s: fromEnd ? L : 0, v: 0, oneWay: def.oneWay };
  body.crouch = false; body.vx = body.vz = 0;
  if (ride.kind === 'rope') {
    ride.up = fromEnd;
    ride.elapsed = 0;
    ride.origin = [body.x, body.y, body.z];
    return;
  }
  if (def.tilt) {
    tiltBox.classList.add('on');
    const [l, r] = ['◀ 천천히', '빠르게 ▶'];
    $('leanL').textContent = l; $('leanR').textContent = r;
    if (TOUCH) { tiltBox.classList.remove('touchmode'); tiltBox.querySelector('.tt').textContent = '태블릿을 좌우로 기울여 보세요!'; tilt.start(); } // 사용자 입력(버튼) 안에서 권한 요청
    else { tiltBox.classList.add('touchmode', 'pc'); tiltBox.querySelector('.tt').textContent = '← → 방향키로 조절해요'; }
  }
  warn(`${def.name}${josa(def.name, '을', '를')} 타요!`, 1.6);
}
function rideTouch(msg) { // 센서 대신 터치 (언제든 바꿀 수 있음, 경로·보상은 같음)
  tilt.stop();
  if (!ride) return;
  tiltBox.classList.add('touchmode');
  tiltBox.querySelector('.tt').textContent = msg || '◀ ▶ 버튼을 눌러 조절해요';
}
function rideEnd(atStart) {
  const p = atStart ? ride.def.path[0] : ride.def.path[ride.def.path.length - 1];
  Object.assign(body, { x: p[0], y: p[1], z: p[2], vx: 0, vz: 0, vy: 0, ground: true, climb: null, lastSafe: { x: p[0], y: p[1], z: p[2] } });
  ride = null; tilt.stop(); tiltBox.classList.remove('on', 'touchmode', 'pc'); chuteEl.classList.remove('on');
}
$('tiltTouch').addEventListener('click', e => { e.stopPropagation(); rideTouch(); });
for (const [id, k] of [['leanL', 'l'], ['leanR', 'r']]) {
  const b = $(id);
  b.addEventListener('pointerdown', e => { e.stopPropagation(); lean[k] = 1; });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => (lean[k] = 0));
}
function leanValue() {
  const keyLean = (keys.has('ArrowRight') || keys.has('KeyD')) - (keys.has('ArrowLeft') || keys.has('KeyA'));
  return Math.max(-1, Math.min(1, tilt.value + lean.r - lean.l + keyLean));
}

// ---------- 바라보는 대상 · 상황 버튼 ----------
const face = () => { const y = camera.rotation.y; return [-Math.sin(y), -Math.cos(y)]; };
function lookTarget() {
  const [fx, fz] = face();
  let best = null, bd = 0.6;
  const consider = (t, x, y, z, range = 0.6) => {
    if (Math.abs(y - body.y) > 0.3) return;
    const dx = x - body.x, dz = z - body.z, d = Math.hypot(dx, dz);
    if (d < range && d < bd && (d < 0.15 || (dx * fx + dz * fz) / d > 0.7)) { best = t; bd = d; }
  };
  for (const o of game.objects) { if (o.kind === 'furniture' ? o.picked : o.solved) continue; consider(o, o.x, o.y, o.z, 0.55); }
  for (const n of npcs) consider(n, n.at[0], n.at[1], n.at[2], 0.6);
  consider({ kind: 'pet' }, PET_DOOR.front[0], PET_DOOR.y, PET_DOOR.front[1], 0.5);
  if (!best && dog.canPet(body)) {
    bd = 1.3;
    consider({ kind:'sawol' }, dog.x, dog.y, dog.z, 1.3);
  }
  return best;
}
function rideHere() { // 지름길 출발점 (줄은 양쪽 끝)
  for (const r of RIDES) {
    const a = r.path[0], b = r.path[r.path.length - 1];
    if (Math.abs(a[1] - body.y) < 0.15 && Math.hypot(a[0] - body.x, a[2] - body.z) < 0.4) return { r, fromEnd: false };
    if (!r.oneWay && Math.abs(b[1] - body.y) < 0.15 && Math.hypot(b[0] - body.x, b[2] - body.z) < 0.4) return { r, fromEnd: true };
  }
  return null;
}
let ctx = null, target = null;
function currentContext() {
  if (ride || body.climb) return null;
  const rh = rideHere();
  if (rh) return { type: 'ride', label: rh.r.id === 'rope' ? '봉 잡기' : rh.r.label, ...rh };
  return contextAction(Wd, body, face());
}
function takeRide({ r, fromEnd }) {
  if (r.id !== 'rope') return rideStart(r, fromEnd);
  openUI();
  ui.chooseFloor(fromEnd, () => { rideStart(r, fromEnd); closeUI(); }, closeUI);
}

function useContext() {
  if (!canAct() || !ctx) return;
  if (ctx.type === 'ride') return takeRide(ctx);
  if (!doContext(Wd, body, ctx)) warn('여기서는 일어설 수 없어요.', 1.6);
}
function interact() {
  if (!canAct() || ride) return;
  const t = lookTarget();
  if (!t && ctx?.r?.id === 'rope') return takeRide(ctx);
  if (!t) return;
  if (t.kind === 'sawol') {
    const message = dog.pet(body);
    if (message) warn(message);
    return;
  }
  if (t.kind === 'pet') return petDoor();
  if (t.role) return talkToHouseNpc(t);
  investigate(t);
}
function talkToHouseNpc(npc) {
  openUI();
  const { title, text } = talk(npc, game, npcState[npc.id]);
  updateStatus();
  if (npc.id !== 'guide' || guideQuiz.passed) return ui.message(title, text, '확인', closeUI);
  const offer = text + '\n\n상식 퀴즈 두 문제를 맞히면 보상을 받을 수 있어요.';
  return ui.message(title, offer, '상식 퀴즈', () => ui.askExhibitQuiz({
    title: '코스모 · 상식 퀴즈',
    quiz: guideQuiz,
    onClose: closeUI,
    onPass: () => {
      const result = reward(game);
      updateStatus();
      if (result === 'heart') return '두 문제를 맞혀 하트 1개를 받았어요!';
      if (result === 'shield') return '두 문제를 맞혀 쉴드를 얻었어요!';
      return '두 문제를 맞혔어요! 하트와 쉴드가 이미 가득 차 있어요.';
    },
  }), ['닫기', closeUI]);
}
$('act').addEventListener('click', e => { e.stopPropagation(); interact(); });
$('ctxBtn').addEventListener('click', e => { e.stopPropagation(); useContext(); });
let jumpReq = false;
$('jumpBtn').addEventListener('pointerdown', e => { e.stopPropagation(); if (canAct()) jumpReq = true; });
addEventListener('keydown', e => {
  keys.add(e.code);
  if (!controls.isLocked) return;
  if (e.code === 'KeyE' && !e.repeat) interact();
  if ((e.code === 'KeyQ' || e.code === 'KeyC') && !e.repeat) useContext();
  if (e.code === 'Space' && !e.repeat) jumpReq = true;
});
addEventListener('keyup', e => keys.delete(e.code));
const pad = setupTouch(renderer.domElement, $('stick'), $('knob'));
const LOOK = 0.005;
let yawT = START.yaw, pitchT = .24;
const setLook = (yaw, pitch = 0) => { yawT = yaw; pitchT = pitch; camera.rotation.set(pitch, yaw, 0); }; // 검증·연출용

// ---------- 지도 (지금 층) ----------
const mapEl = $('map'), MS = 20; mapEl.width = W * MS; mapEl.height = D * MS;
const mg = mapEl.getContext('2d');
function drawMap() {
  const lv = levelOf(body.y), y = LEVELS[lv];
  mg.fillStyle = '#211811'; mg.fillRect(0, 0, mapEl.width, mapEl.height);
  for (const r of ROOMS.filter(r => r.level === lv)) { mg.fillStyle = r.safe ? '#327d78' : r.closed ? '#3a3029' : '#6b4a2e'; mg.fillRect(r.x0 * MS, r.z0 * MS, (r.x1 - r.x0) * MS, (r.z1 - r.z0) * MS); }
  mg.fillStyle = '#d8c7a6';
  for (const b of Wd.boxes) if (b.kind === 'wall' && b.y0 <= y + 0.1 && b.y1 > y + 0.5) mg.fillRect(b.x0 * MS, b.z0 * MS, Math.max(2, (b.x1 - b.x0) * MS), Math.max(2, (b.z1 - b.z0) * MS));
  mg.fillStyle = '#b89a6a';
  for (const s of STAIRS) mg.fillRect(Math.min(s.xb, s.xb + s.dir * s.n * s.run) * MS, s.z0 * MS, s.n * s.run * MS, (s.z1 - s.z0) * MS);
  for (const o of game.objects) {
    if (levelOf(o.y) !== lv || o.kind === 'furniture') continue;
    mg.beginPath(); mg.arc(o.x * MS, o.z * MS, 7, 0, 7); mg.fillStyle = o.solved ? '#9bd3a2' : o.kind === 'key' ? '#e06a5a' : '#5fd0c4'; mg.fill();
  }
  for (const n of npcs) if (levelOf(n.at[1]) === lv) { mg.beginPath(); mg.arc(n.at[0] * MS, n.at[2] * MS, 5, 0, 7); mg.fillStyle = n.required ? '#ffe9a8' : '#c8d0ff'; mg.fill(); }
  if (lv === 'G') { mg.fillStyle = '#ffe9a8'; mg.fillRect(0, 6.8 * MS, 6, 0.4 * MS); }
  mg.save(); mg.translate(body.x * MS, body.z * MS); mg.rotate(-camera.rotation.y);
  mg.beginPath(); mg.moveTo(0, -12); mg.lineTo(10, 10); mg.lineTo(-10, 10); mg.closePath();
  mg.fillStyle = '#fff3dc'; mg.strokeStyle = '#2c2017'; mg.lineWidth = 3; mg.stroke(); mg.fill(); mg.restore();
  $('floorTag').textContent = { B: '지하', G: '1층', U: '2층' }[lv] + (roomAt(body.x, body.y, body.z) ? ` · ${roomAt(body.x, body.y, body.z).name}` : '');
}

// 바퀴벌레 접근 알림: 움직일 때만 사각사각(가까울수록 크게·좌우·벽/다른 층이면 작게), 아주 가까우면 작은 글자 (무음 대비)
const scuttleEl = Object.assign(document.createElement('div'), { id: 'scuttle', textContent: '사각사각… 가까이에 바퀴벌레가 있어요' });
document.body.append(scuttleEl);
let scuttleSnd = null;
function scuttleCue(dt) {
  const c = chasers.find(c => c.type === 'small'); if (!c) return;
  scuttleSnd ||= sound.addEmitter({ kind: 'scuttle', x: c.x, y: c.y, z: c.z, range: 2.5, vol: 0 });
  const moving = c.stunT <= 0 && !!c.dist && c.next >= 0 && startTime && !pausedAt && !ui.isOpen() && !game.escaped && game.hearts > 0;
  const sameFloor = Math.abs(body.y - c.y) < 1.2, wall = !sameFloor || !canSee(c, body);
  if (scuttleSnd) Object.assign(scuttleSnd, { x: c.x, y: c.y, z: c.z, vol: moving ? 1 : 0, blocked: wall });
  const d = Math.hypot(body.x - c.x, body.z - c.z);
  scuttleEl.classList.toggle('on', !!moving && sameFloor && d < 0.9);
}

// 계단·줄 구멍 가까이면 구멍 너머 다른 층 방이 보임 → 그 방만 함께 그림 (빨래 투입구는 막힌 통로라 제외)
const box = (xs, zs, ys, m) => ({ x0: Math.min(...xs) - m, x1: Math.max(...xs) + m, z0: Math.min(...zs) - m, z1: Math.max(...zs) + m, y0: Math.min(...ys) - 0.3, y1: Math.max(...ys) + 0.3 });
const OPENINGS = [
  ...STAIRS.map(st => ({ ...box([st.xb, st.xb + st.dir * st.n * st.run], [st.z0, st.z1], [st.yb, st.yb + st.n * st.rise], 1.2), show: st.id === 'up' ? ['entry', 'family'] : ['entry'] })),
  ...RIDES.filter(r => r.id !== 'chute').map(r => ({ ...box(r.path.map(p => p[0]), r.path.map(p => p[2]), r.path.map(p => p[1]), 1), show: r.id === 'rope' ? ['kitchen', 'laundry'] : ['entry', 'family'] })),
];
const seenRooms = p => OPENINGS.filter(o => p.x > o.x0 && p.x < o.x1 && p.z > o.z0 && p.z < o.z1 && p.y > o.y0 && p.y < o.y1).flatMap(o => o.show);

// 발밑 재질 → 발소리 (욕실 타일 = 짧은 잔향, 러그 = 부드럽게)
const surfaceAt = () => { const mu = frictionAt(Wd, body.x, body.z, body.y); return mu < 0.8 ? 'tile' : mu > 1.1 ? 'carpet' : 'wood'; };

// ---------- 루프 ----------
const actBtn = $('act'), ctxBtn = $('ctxBtn'), promptEl = $('prompt');
const timeEl = $('timeText');
let mapT = 0, bob = 0, dip = 0, ropeT = 0; // dip: 착지 직후 시점이 잠깐 낮아짐
function frame(now) {
  const dt = Math.max(0, Math.min(PHYS.maxDt, (now - last) / 1000)); last = now; // 계속하기 직후 rAF 시각이 더 이를 수 있음 → 음수 방지
  const active = canAct();
  // 시점: 터치는 회전 관성(PHYS.turnSmooth), PC는 포인터 잠금이 바로 돌림
  if (TOUCH) {
    if (active) { yawT -= pad.lookX * LOOK; pitchT = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pitchT - pad.lookY * LOOK)); }
    pad.lookX = pad.lookY = 0;
    const k = 1 - Math.exp(-PHYS.turnSmooth * dt);
    camera.rotation.y += (yawT - camera.rotation.y) * k; camera.rotation.x += (pitchT - camera.rotation.x) * k;
  }
  if (clearAnim) { // 클리어 연출: 펫도어를 지나 마당으로
    clearAnim.t += dt;
    const t = Math.min(1, clearAnim.t / 1.8);
    body.x = clearAnim.from.x + (-1.2 - clearAnim.from.x) * t; body.z = clearAnim.from.z + (7.0 - clearAnim.from.z) * t;
    camera.rotation.y += (Math.PI / 2 - camera.rotation.y) * Math.min(1, dt * 3);
  } else if (ride && active) {
    let res, p;
    if (ride.kind === 'rope') {
      // 봉에 다가가기, 수직 이동, 안전한 바닥으로 내리기
      const path = ride.def.path, up = ride.up;
      const points = [ride.origin, path[up ? 2 : 1], path[up ? 1 : 2], path[up ? 0 : 3]];
      const t = ride.elapsed = Math.min(3, ride.elapsed + dt);
      const i = t < .5 ? 0 : t < 2.5 ? 1 : 2;
      const u = i === 0 ? t * 2 : i === 1 ? (t - .5) / 2 : (t - 2.5) * 2;
      p = points[i].map((v, j) => v + (points[i + 1][j] - v) * u * u * (3 - 2 * u));
      ride.v = i === 1 ? 1 : 0;
      if (t >= 3) res = up ? 'start' : 'end';
    } else {
      res = stepRide(ride, ride.def.tilt ? leanValue() : 0, dt);
      p = pathPoint(ride.def.path, ride.s);
    }
    body.x = p[0]; body.y = p[1]; body.z = p[2];
    if (ride.kind === 'chute') { const P = ride.def.path, a = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]), b = a + Math.abs(P[2][1] - P[1][1]); chuteEl.classList.toggle('on', ride.s > a + 0.05 && ride.s < b - 0.05); } // 투입구 안(층 사이)은 어둡게: 바닥 속을 보이지 않게
    if (ride?.kind === 'rope' && Math.abs(ride.v) > 0.05 && (ropeT -= dt) <= 0) { ropeT = 0.35; sfx.rope(); } // 줄 마찰
    if (res === 'end') rideEnd(false); else if (res === 'start') rideEnd(true);
  } else if (active) {
    let ix = (keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft'));
    let iz = (keys.has('KeyW') || keys.has('ArrowUp')) - (keys.has('KeyS') || keys.has('ArrowDown'));
    let run = keys.has('ShiftLeft') || keys.has('ShiftRight');
    if (pad.x || pad.y) { ix = pad.x; iz = -pad.y; run = pad.run; }
    const [fx, fz] = face(), rx = -fz, rz = fx;
    const mx = fx * iz + rx * ix, mz = fz * iz + rz * ix, m = Math.hypot(mx, mz);
    const ev = step(Wd, body, { mx: m > 1 ? mx / m : mx, mz: m > 1 ? mz / m : mz, run, jump: jumpReq, face: [fx, fz] }, dt);
    if (ev.includes('jump-low')) warn('머리 위가 낮아서 뛸 수 없어요.', 1.4);
    if (ev.includes('recovered')) warn('안전한 곳으로 돌아왔어요.', 1.6);
    if (ev.includes('landed')) { dip = 0.03; sfx.footstep(surfaceAt(), 0.8); }
    if (body.ground && !body.climb) { // 실제 속도(벽에 막히면 0)만큼 흔들림·발소리
      const was = Math.floor(bob / Math.PI);
      bob += body.moving * dt * 12;
      if (Math.floor(bob / Math.PI) !== was) sfx.footstep(surfaceAt(), run ? 0.7 : 0.45);
    }
  }
  jumpReq = false;
  dip *= Math.exp(-8 * dt);
  { const under = body.y < -1, k = Math.min(1, dt * 2); hemi.intensity += ((under ? 0.8 : 1.6) - hemi.intensity) * k; sun.intensity += ((under ? 0.25 : 1.2) - sun.intensity) * k; }
  const pd = dress.petDoor.pivot.rotation; pd.z += (petSwing - pd.z) * Math.min(1, dt * 5);
  camera.position.set(body.x, body.y + eyeHeight(body) - dip + Math.sin(bob) * PHYS.shake, body.z);
  startRoom.visible = camera.position.y > LEVELS.U-.12;
  showFloor(camera.position.y, seenRooms(body));
  near.position.copy(camera.position);
  if (active) dog.step(dt, ride ? null : body);
  // 추격자 · 피해 (창이 열린 동안은 감지·피해 없음, 닫은 뒤 잠깐 보호)
  if (startTime && !pausedAt && !game.escaped && game.hearts > 0) {
    const sheltered = ui.isOpen();
    if (!wasSheltered && sheltered) backOff(chasers, body); // 문제·대화 창 열림 → 쫓던 추격자 물러남
    if (wasSheltered && !sheltered) protectAfterUI(); // 정답판처럼 closeUI를 거치지 않는 창도 포함
    wasSheltered = sheltered;
    if (active) {
      // PC 포인터 잠금이 돌아올 때까지 추격과 보호 시간은 멈춰 둠
      const room = roomAt(body.x, body.y, body.z);
      const hit = stepChasers(chasers, { x: body.x, y: body.y, z: body.z, hidden: !!ride || room?.safe }, dt);
      if (hit && invuln <= 0 && !ride && !room?.safe) takeHit(hit);
      else invuln = Math.max(0, invuln - dt);
    }
    guardHud(invuln); // 붙잡힌 뒤·문제 창 닫은 뒤 보호 표시
  }
  scuttleCue(dt);
  for (const n of npcs) {
    n.shape.tick(dt);
    if (n.id === 'guide' || n.id === 'nurse') n.shape.position.y = .14 + .022*Math.sin(now/430);
    n.g.rotation.y = Math.atan2(body.x-n.g.position.x, body.z-n.g.position.z);
  }

  updateMotionStates(active ? dt : 0);
  walkDog(active ? dt : 0,getMotionState(dog));
  for (const c of chasers) {
    // Lift the insect above the model's floor and rug, which sit above the physics plane.
    const surface = Math.abs(c.y)<.01 || Math.abs(c.y-LEVELS.U)<.01 || Math.abs(c.y-LEVELS.B)<.01;
    c.g.position.set(c.x, c.y + (surface && c.type==='small' ? .023 : 0), c.z); if (c.yaw !== undefined) c.g.rotation.y = c.yaw;
    poseChaser(c,active ? dt : 0,body,getMotionState(c));
    if (c.mark) {
      if (c.mode === 'chase' && c.lastMode !== 'chase') { c.spotT = 1.6; if (Math.abs(c.y - body.y) < 1.2) sfx.spotted(); }
      c.lastMode = c.mode; c.spotT = Math.max(0, c.spotT - dt);
      c.mark.visible = c.noticeT > 0 || c.spotT > 0;
    }
  }
  // 표시: 기물 표지(가까운 것만), 버튼 글자
  const t = active && !ride ? lookTarget() : null;
  for (const o of game.objects) {
    const mk = markers[o.id], done = o.kind === 'furniture' ? o.picked : o.solved;
    const d = Math.hypot(mk.g.position.x - body.x, mk.g.position.z - body.z);
    mk.g.visible = !done && Math.abs(o.y - body.y) < 1.2 && d < 4;
    if (!mk.g.visible) continue;
    const part = o.kind === 'furniture';
    mk.gem.visible = !part || d < pickupRange;
    if (part && mk.gem.visible) {
      const pulse = Math.sin(now / 310 + o.id);
      mk.gem.scale.setScalar(.74 + .18 * pulse);
      mk.gem.position.y = .176 + .009 * pulse;
    }
    mk.gem.material.color.setHex(o.kind === 'furniture' && o.solved ? 0xffd27a : sealed(game, o) ? 0x8a8a8a : 0x5fd0c4);
    mk.gem.rotation.y = now / 600;
    mk.tag.visible = part ? d < 1.05 && d > .2 : d < 1.6;
  }
  ctx = active ? currentContext() : null;
  let label = '조사하기';
  heart.visible = t?.kind === 'sawol' || dog.petT > 0;
  if (heart.visible) heart.position.y = (dog.petT > 0 ? .5 : .65) + .016*Math.sin(now*.005);
  if (t?.kind === 'sawol') label = '쓰다듬기';
  else if (t?.role) label = '말 걸기'; else if (t?.kind === 'pet') label = '펫도어'; else if (t?.kind === 'furniture' && t.solved && !t.picked) label = '재료 줍기';
  actBtn.textContent = label;
  actBtn.style.display = t && TOUCH ? 'block' : 'none';
  ctxBtn.textContent = ctx?.label || '';
  ctxBtn.style.display = ctx && TOUCH ? 'block' : 'none';
  $('jumpBtn').style.display = TOUCH && active && !ride ? 'block' : 'none';
  const hint = [t && `E · ${label}`, ctx && `${!t && ctx.r?.id === "rope" ? "E" : "Q"} · ${ctx.label}`].filter(Boolean).join('   ');
  promptEl.textContent = hint; promptEl.style.display = hint && !TOUCH ? 'block' : 'none';
  if (warnT > 0 && (warnT -= dt) <= 0) warnEl.style.opacity = 0;
  sound.update({
    phase: !startTime ? 'idle' : game.escaped || game.hearts <= 0 ? 'ended' : pausedAt ? 'paused' : 'play',
    ui: ui.isOpen(), chase: chasers.some(c => c.mode === 'chase'),
    listener: { x: body.x, y: body.y + 0.2, z: body.z, yaw: camera.rotation.y, room: roomAt(body.x, body.y, body.z)?.id },
  });
  if (startTime && (mapT -= dt) <= 0) {
    mapT = 0.1; drawMap();
    const r = roomAt(body.x, body.y, body.z)?.id ?? null;
    if (r !== partsRoom) { partsRoom = r; drawParts(); }
  }
  if (startTime && !game.escaped && game.hearts > 0) {
    const s = Math.floor(((pausedAt || now) - startTime) / 1000);
    timeEl.textContent = `탐색 시간 ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  if (!NORENDER) renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
const NORENDER = params.has('debug') && params.has('norender');
if (params.has('debug')) window.__h = { dog, scene, renderer, game, body, Wd, chasers, npcs, arr, investigate, petDoor, rideStart, useContext, interact, tilt, get ride() { return ride; }, camera, lean, keys, setLook, session };
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
