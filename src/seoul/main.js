// 그 시절 우리 동네 (seoul 테마): 단순한 입체 모형으로 동선·학습·상호작용 완성 (정교한 외형·소리는 추후)
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { getConfig } from '../session-config.js';
import { makeRng } from '../maze.js';
import { TOWN, ROADS, BUILDINGS, byId, INTERIORS, NPCS, START, TREES, LAMPS, LAUNDRY, TRAIN_DOOR, CLUE_ORDER, CHASER_DEF, heightAt, outdoorBoxes, interiorBoxes, arrange, doorPoint, MAIN_SIZE, propBox } from './layout.js';
import { WALK, BIKE, stepWalk, stepBike, hourAt, lightAt, clockText, buildGrid, mountSpot } from './move.js';
import { makeTown, beginTransit, enter, exit, cancelTransit, status, mapName, mainOf, pieces, extraSeal, onReward, talk, tryMount, dismount, makeChaser, onPlayerMoved, stepChaser, sendBack, isSafe, npcsIn, FOLLOW } from './town.js';
import { bakeStatic } from '../art/kit.js';
import { building, poles, walls as townWalls, roads as townRoads, floorMat, wallMat, interiorProp, interiorDecor, ticketPieceTex, TICKET } from './dress.js';
import { setupGameFrom, answer, tryExit, clues, progress, hurt, MAX_HEARTS, needsAction, answerText, sealed, furnitureOf, pick } from '../game.js';
import { setupTouch } from '../touch.js';
import * as sound from '../sound.js';
import { sfx } from '../sound.js';
import * as ui from '../ui.js?v=armor';

const TOUCH = matchMedia('(pointer: coarse)').matches;
if (TOUCH) document.body.classList.add('touch');
document.body.classList.add('seoul');
const $ = id => document.getElementById(id);
const cfg = getConfig();
const seed = cfg.seed;
const params = new URLSearchParams(location.search);
const rnd = makeRng(seed ^ 0x5e01);
const arr = arrange(seed);
const game = setupGameFrom(arr.spec.map(b => ({ ...b, subs: b.subs.map(s => ({ ...s })) })), cfg.pack, seed, cfg.diff, { gameTheme: 'seoul', scope: cfg.scope });
const town = makeTown();
$('hud').textContent = `seed ${seed}`;
const again = s => { const q = new URLSearchParams(location.search); s ? q.set('seed', s) : q.delete('seed'); return `${location.pathname}?${q}`; };
const P = { x: START.x, z: START.z, vx: 0, vz: 0 }; // 플레이어 (지금 장소의 좌표)
const bike = { x: 0, z: 0, yaw: 0, v: 0, lean: 0 };

// ---------- 장면 ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: !TOUCH });
renderer.setPixelRatio(Math.min(devicePixelRatio, TOUCH ? 1.25 : 2));
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x9cc8ec, 30, 110);
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 160) // near를 키워 태블릿 깊이 정밀도 확보 (먼 판 깜빡임 방지);
camera.rotation.order = 'YXZ';
const hemi = new THREE.HemisphereLight(0xffffff, 0x7a6a5a, 1.3); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d8, 1.6); sun.position.set(-30, 40, 10); scene.add(sun);
const mats = new Map(), mat = c => { if (!mats.has(c)) mats.set(c, new THREE.MeshLambertMaterial({ color: c })); return mats.get(c); };
const unit = new THREE.BoxGeometry(1, 1, 1);
const boxAt = (g, x0, x1, y0, y1, z0, z1, m) => { const o = new THREE.Mesh(unit, m); o.scale.set(x1 - x0, y1 - y0, z1 - z0); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.add(o); return o; };
function signTex(text, fg = '#fff3dc', bg = '#7a2a2a', w = 512, h = 128, font = 64) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = fg; g.font = `bold ${font}px "Noto Sans KR", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4);
  return new THREE.CanvasTexture(c);
}
function label(text, color = '#fff3dc') {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex(text, color, 'rgba(40,30,22,.85)', 256, 64, 30), depthTest: false, transparent: true }));
  s.scale.set(0.9, 0.22, 1); s.renderOrder = 5; return s;
}

// 바깥 (도로·건물 20채·가로등·나무·빨래)
const outdoor = new THREE.Group(); scene.add(outdoor);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(TOWN.w, TOWN.d), mat(0xb8a888)); ground.rotation.x = -Math.PI / 2; ground.position.set(TOWN.w / 2, -0.01, TOWN.d / 2); outdoor.add(ground);
townRoads(outdoor); townWalls(outdoor); // 6-A: 아스팔트·중앙선·연석, 둘레 담벼락·고무대야·평상·장독
const hill = new THREE.Mesh(new THREE.PlaneGeometry(4, Math.hypot(16, 2)), mat(0x8a8478)); hill.rotation.x = -Math.PI / 2 + Math.atan2(2, 16); hill.position.set(45, 1.0, 52); outdoor.add(hill);
const windowMats = [];
const doors = {};
const SIGN_BG = { home: '#6a5a4a', stationery: '#3d6a8a', photo: '#5a5a6a', arcade: '#4a3a6a', chinese: '#af4939', station: '#2a4a6a', school: '#2f5a3a', hospital: '#2f8f4a', store: '#3a6a4a', bath: '#3a5a7a' }; // 바랜 간판색
for (const b of BUILDINGS) {
  const g = new THREE.Group(); outdoor.add(g);
  building(g, b, windowMats); // 6-A: 외벽 재질·지붕·창틀·물탱크·대문 (dress.js)
  const fz = b.front === 's' ? b.z0 - 0.02 : b.front === 'n' ? b.z1 + 0.02 : (b.z0 > 30 ? b.z0 - 0.02 : b.z1 + 0.02), out = fz < (b.z0 + b.z1) / 2 ? -1 : 1;
  if (!b.enter) continue;
  // 입장 가능: 문(경첩으로 돎) + 손잡이 + 간판
  const pivot = new THREE.Group(); pivot.position.set(b.door - 0.6, 0, fz + out * 0.03); g.add(pivot);
  const panel = boxAt(pivot, 0, 1.2, 0, 2.1, -0.04, 0.04, mat(b.safe ? 0x42767b : 0x6a4a32));
  const knob = boxAt(pivot, 1.0, 1.1, 1.0, 1.1, out * 0.06 - 0.03, out * 0.06 + 0.03, mat(0xd8b860));
  boxAt(pivot, 0.15, 1.05, 1.25, 1.95, out * 0.045 - 0.005, out * 0.045 + 0.005, new THREE.MeshPhongMaterial({ color: 0xbcd4dc, shininess: 90, transparent: true, opacity: 0.55 })); // 유리 (문짝과 함께 돎)
  boxAt(pivot, 0.05, 1.15, 0.05, 0.3, out * 0.045 - 0.005, out * 0.045 + 0.005, mat(0xa8acb0)); // 아래 금속판
  for (const y of [0.3, 1.8]) boxAt(pivot, -0.02, 0.04, y, y + 0.14, -0.05, 0.05, mat(0x8a8a8a)); // 경첩
  void panel;
  doors[b.id] = { pivot, knob, open: 0, out };
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.1), new THREE.MeshBasicMaterial({ color: 0x1a1410 })); dark.position.set(b.door, 1.05, fz + out * 0.004); dark.rotation.y = out < 0 ? Math.PI : 0; g.add(dark); // 문이 열리면 보이는 어두운 문간
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(4, b.x1 - b.x0 - 0.4), 0.9), new THREE.MeshLambertMaterial({ map: signTex(b.name, '#f6efdc', SIGN_BG[b.id] || '#af4939') }));
  sign.position.set(b.door, 2.7, fz + out * 0.05); sign.rotation.y = out < 0 ? Math.PI : 0; g.add(sign);
}
const lampMats = [], lampLights = [];
poles(outdoor, lampMats); // 6-A: 전봇대(가로등 충돌 자리 그대로) + 처진 전선
for (const [x, z] of LAMPS.filter((_, i) => i % 2 === 0)) { const l = new THREE.PointLight(0xffd890, 0, 18, 1.5); l.position.set(x, 4, z); outdoor.add(l); lampLights.push(l); }
const sway = [];
for (const [x, z] of TREES) {
  boxAt(outdoor, x - 0.15, x + 0.15, 0, 2.2, z - 0.15, z + 0.15, mat(0x6a4a2a));
  const leaf = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.6, 8), mat(0x4a7a3a)); leaf.position.set(x, 3.4, z); outdoor.add(leaf); sway.push({ m: leaf, k: x + z, a: 0.04 });
}
for (const [x0, z0, x1, z1] of LAUNDRY) {
  const line = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(x1 - x0, z1 - z0), 0.02, 0.02), mat(0x333333)); line.position.set((x0 + x1) / 2, 2.6, (z0 + z1) / 2); outdoor.add(line);
  for (let i = 0; i < 3; i++) {
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.7), new THREE.MeshLambertMaterial({ color: [0xe8e8f0, 0x8ab0d8, 0xe0a0a0][i], side: THREE.DoubleSide }));
    const pv = new THREE.Group(); pv.position.set(x0 + (x1 - x0) * (i + 1) / 4, 2.6, z0 + (z1 - z0) * (i + 1) / 4); cloth.position.y = -0.35; pv.add(cloth); outdoor.add(pv); sway.push({ m: pv, k: i * 1.7 + x0, a: 0.12, axis: 'x' });
  }
}

{ // 6-A: 움직이지 않는 바깥 장식을 재질별로 합침 (문짝·흔들리는 나무·빨래는 그대로)
  const keep = new Set([...Object.values(doors).map(d => d.pivot), ...sway.map(s => s.m)]);
  bakeStatic(outdoor, o => keep.has(o));
}
// 실내: 처음 들어갈 때 만듦 (필요할 때 불러옴)
const interiors = {};
const chosenSubs = id => game.objects.filter(o => o.room === id && o.kind === 'furniture');
const mainsIn = id => game.objects.filter(o => o.room === id && o.kind !== 'furniture');
const markers = {};
function buildInterior(id) {
  if (interiors[id]) return interiors[id];
  const I = INTERIORS[id];
  if (!I) throw new Error(`실내 없음: ${id}`);
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(I.w, I.d), floorMat(id, I)); /* 6-A 바닥 재질 */ floor.rotation.x = -Math.PI / 2; floor.position.set(I.w / 2, 0, I.d / 2); g.add(floor);
  boxAt(g, -0.2, I.w + 0.2, 3.0, 3.1, -0.2, I.d + 0.2, mat(0xf0ece0));
  const boxes = [...interiorBoxes(id, chosenSubs(id).map(o => ({ x: o.x, z: o.z, size: o.size, name: o.name }))), ...mainsIn(id).map(o => ({ x0: o.x - MAIN_SIZE / 2, x1: o.x + MAIN_SIZE / 2, z0: o.z - MAIN_SIZE / 2, z1: o.z + MAIN_SIZE / 2, kind: 'main' }))];
  let exitDoor = null;
  for (const b of boxes) { // 6-A: 벽 회벽, 문은 경첩 축으로 도는 문짝(손잡이·유리 함께), 가구·기물은 이름별 모형 (dress.js)
    if (b.kind === 'wall') { boxAt(g, b.x0, b.x1, 0, 3, b.z0, b.z1, wallMat(I, Math.max(b.x1 - b.x0, b.z1 - b.z0), 3)); continue; }
    if (b.kind === 'door') {
      exitDoor = new THREE.Group(); exitDoor.position.set(b.x0, 0, (b.z0 + b.z1) / 2); g.add(exitDoor);
      boxAt(exitDoor, 0, b.x1 - b.x0, 0, 2.1, -0.04, 0.04, mat(0x6a4a32)); boxAt(exitDoor, 0.15, b.x1 - b.x0 - 0.15, 1.25, 1.95, 0.04, 0.05, new THREE.MeshPhongMaterial({ color: 0xbcd4dc, shininess: 90, transparent: true, opacity: 0.55 }));
      boxAt(exitDoor, b.x1 - b.x0 - 0.2, b.x1 - b.x0 - 0.1, 1.0, 1.1, 0.05, 0.11, mat(0xd8b860)); boxAt(g, b.x0 - 0.12, b.x0, 0, 2.25, b.z0 - 0.02, b.z1 + 0.12, mat(0x5a4434)); boxAt(g, b.x1, b.x1 + 0.12, 0, 2.25, b.z0 - 0.02, b.z1 + 0.12, mat(0x5a4434)); boxAt(g, b.x0 - 0.12, b.x1 + 0.12, 2.1, 2.25, b.z0 - 0.02, b.z1 + 0.12, mat(0x5a4434));
      const ex = label('나가는 문', '#ffe9a8'); ex.position.set((b.x0 + b.x1) / 2, 2.45, 0.2); g.add(ex); continue;
    }
    if (b.kind === 'main') { mainStand(g, b, id); continue; }
    interiorProp(g, b, b.name);
  }
  interiorDecor(g, id, I);
  if (I.dark) { const red = new THREE.PointLight(0xff4a3a, 1.2, 6); red.position.set(7.2, 2.6, 3); g.add(red); }
  const lamp = new THREE.PointLight(0xfff0d8, I.dark ? 0.4 : 1.1, 18, 1.2); lamp.position.set(I.w / 2, 2.8, I.d / 2); g.add(lamp);
  if (I.fan) { const fan = new THREE.Group(); fan.position.set(I.fan[0], 2.9, I.fan[1]); for (let k = 0; k < 3; k++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.02, 0.14), mat(0xd8d0c0)); bl.rotation.y = k * Math.PI * 2 / 3; bl.position.set(Math.cos(k * 2.094) * 0.0, 0, 0); fan.add(bl); } g.add(fan); sway.push({ m: fan, spin: 3 }); }
  for (const o of game.objects.filter(o => o.room === id)) { // 문제 기물 표지
    const mk = new THREE.Group(); mk.position.set(o.x, 0, o.z);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), new THREE.MeshBasicMaterial({ color: 0x5fd0c4 })); gem.position.y = (o.kind === 'furniture' ? o.size[2] : 0.75) + 0.35;
    const tag = label(o.name); tag.position.y = gem.position.y + 0.3;
    mk.add(gem, tag); g.add(mk); markers[o.id] = { g: mk, gem, tag };
    if (id === 'photo' && o.kind === 'clue') { // 인화지: 정답 뒤 조각이 서서히 나타남
      const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.21), new THREE.MeshBasicMaterial({ map: ticketPieceTex(o.no), transparent: true, opacity: 0 })); // 같은 기차표의 조각이 서서히
      paper.rotation.x = -Math.PI / 2; paper.position.set(o.x, 0.77, o.z); g.add(paper); markers[o.id].paper = paper;
    }
  }
  const npcs = npcsIn(id).map(n => {
    const m = mat(n.color);
    const shape = n.shape === 'sphere' ? new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), m) : n.shape === 'box' ? new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.3, 0.5), m) : new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.9, 6, 12), m);
    shape.position.set(n.at[0], n.shape === 'sphere' ? 0.9 : 0.75, n.at[1]);
    const tag = label(n.label, n.required ? '#ffe9a8' : '#fff3dc'); tag.position.set(n.at[0], 1.9, n.at[1]);
    g.add(shape, tag);
    return n;
  });
  let trainDoor = null;
  if (I.train) { trainDoor = boxAt(g, 14.15, 14.2, 0.3, 2.3, 4.4, 5.6, mat(0xd8d0a0)); const t = label('기차 타는 문', '#ffe9a8'); t.position.set(13.8, 2.6, 5); g.add(t); }
  const keep = new Set([exitDoor, trainDoor, ...game.objects.filter(o => o.room === id).flatMap(o => [markers[o.id]?.g, markers[o.id]?.paper]), ...sway.map(s => s.m)]);
  bakeStatic(g, o => keep.has(o)); // 6-A: 움직이지 않는 실내 장식 합침
  return (interiors[id] = { g, boxes, npcs, exitDoor, trainDoor, w: I.w, d: I.d, grid: null });
}
const outBoxes = outdoorBoxes();
const grids = { out: buildGrid(outBoxes, TOWN.w, TOWN.d, 0.5, CHASER_DEF.r) };
const gridOf = place => place === 'out' ? grids.out : (interiors[place].grid ||= buildGrid(interiors[place].boxes, interiors[place].w, interiors[place].d, 0.25, CHASER_DEF.r));
const boxesHere = () => town.place === 'out' ? outBoxes : interiors[town.place].boxes;

// 추격자 (최소 더미: 수는 layout.CHASERS)
const chasers = arr.chasers.map(c => { const ch = makeChaser(grids.out, c.at); const m = new THREE.Mesh(new THREE.CapsuleGeometry(CHASER_DEF.r * 0.8, CHASER_DEF.h - CHASER_DEF.r * 1.6, 6, 10), mat(CHASER_DEF.color)); scene.add(m); ch.mesh = m; return ch; });

// ---------- 진행 상태 ----------
const warnEl = $('warn'); let warnT = 0;
function warn(text, sec = 2.5) { warnEl.textContent = text; warnEl.style.opacity = 1; warnT = sec; }
const josa = (w, a = '을', b = '를') => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? a : b);
const placeName = id => id === 'out' ? '동네' : byId(id).name;
function updateStatus() {
  const cs = clues(game);
  $('clueCount').textContent = `기차표 조각 ${pieces(game)}/${cs.length}`;
  const pg = progress(game); $('progText').textContent = `교과 문제 ${pg.done}/${pg.total}`;
  $('clues').innerHTML = cs.map(o => `<div class="c${o.solved ? ' got' : ''}" title="기차표 조각 ${o.no}"><small>${o.no}</small>${o.solved ? `<i>${TICKET[o.no - 1]}</i>` : '?'}</div>`).join('') // 8조각이 한 장의 기차표
    + `<div class="key${game.flags.has('npc') ? ' has' : ''}" title="기차표"><span class="tool">🎫</span></div>`;
  const hearts = $('hearts');
  hearts.innerHTML = Array.from({ length: MAX_HEARTS }, (_, i) => `<svg viewBox="0 0 24 22" class="${game.hearts >= i + 1 ? 'full' : game.hearts > i ? 'half' : ''}"><path d="M12 21C9 19 1.5 14 1.5 7.5A5.3 5.3 0 0 1 12 5a5.3 5.3 0 0 1 10.5 2.5C22.5 14 15 19 12 21z"/></svg>`).join('');
  if (game.shield) hearts.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" class="shield"><path d="M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5z"/></svg>');
  $('items').innerHTML = '';
  if (town.bike.owned) { const b = document.createElement('button'); b.className = 'bike' + (town.bike.riding ? ' on' : ''); b.innerHTML = `<span class="ico">🚲</span><span>${town.bike.riding ? '내리기' : '자전거'}<small class="hotkey"> (B)</small></span>`; b.onclick = e => { e.stopPropagation(); toggleBike(); }; $('items').append(b); }
  drawParts();
}
function drawParts() {
  const el = $('parts'), m = town.place === 'out' ? null : mainsIn(town.place)[0];
  el.style.display = m ? 'block' : 'none'; if (!m) return;
  const fs = furnitureOf(game, m), got = fs.filter(f => f.picked).length;
  el.innerHTML = `<div class="hd"><b>${byId(m.room).name}</b>${got < fs.length ? `<span>재료 ${got}/${fs.length}</span>` : '<span class="ok">봉인 해제 ✓</span>'}</div>
    <div class="slots">${fs.map((f, i) => f.picked ? `<div class="s on">${f.item}<i>✓</i></div>` : `<div class="s">${i + 1}</div>`).join('')}</div>`;
}
updateStatus();
ui.setBoard(() => game.objects.filter(o => o.question).flatMap(o => {
  const nm = byId(o.room).name;
  const row = { room: o.kind === 'furniture' ? `${nm} ${o.name}` : o.kind === 'clue' ? `${nm} (조각 ${o.no})` : `${nm} 승차 준비`, answer: answerText(o),
    digit: !o.solved ? (o.baseDone ? '복습' : '?') : o.kind === 'furniture' ? (o.picked ? o.item : '열림') : o.kind === 'clue' ? `조각 ${o.no} '${TICKET[o.no - 1]}'` : '준비 완료' };
  if (!o.review) return [row];
  const rv = o.review;
  return [row, { room: `${row.room} · 복습`, answer: answerText({ question: rv.question, mode: rv.mode === 'keys' ? 'quiz' : rv.mode, answered: rv.answered }), digit: rv.answered ? '✓' : '?' }];
}));
$('boardBtn').addEventListener('click', () => ui.openBoard());
const soundBtn = $('soundBtn'), soundLabel = () => (soundBtn.textContent = sound.isMuted() ? '🔇 소리 꺼짐' : '🔊 소리 켜짐');
soundLabel(); soundBtn.addEventListener('click', e => { e.stopPropagation(); sound.toggleMute(); soundLabel(); });

// ---------- 세션 ----------
const controls = new PointerLockControls(camera, document.body);
const MAX_PITCH = Math.PI / 4;
controls.minPolarAngle = Math.PI / 2 - MAX_PITCH; controls.maxPolarAngle = Math.PI / 2 + MAX_PITCH;
let playing = false, inUI = false, startTime = 0, pausedAt = 0, last = performance.now();
const keys = new Set();
export const session = {
  onPause: null,
  isPlaying: () => !!startTime && !pausedAt && !ui.isOpen() && !game.escaped && game.hearts > 0,
  start() {
    if (startTime) return;
    sound.start(); startTime = performance.now(); document.body.classList.add('started');
    if (!TOUCH) return controls.lock();
    playing = true;
    document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  },
  pause() {
    if (!startTime || pausedAt || game.escaped || game.hearts <= 0) return;
    pausedAt = performance.now(); playing = false; keys.clear();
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
$('restartBtn').addEventListener('click', e => {
  e.stopPropagation();
  if (ui.isOpen()) return;
  openUI();
  ui.message('처음부터 다시', '다시 시작하시겠습니까?\n테마와 난이도부터 다시 골라요.', '예', () => { location.href = `${location.pathname}?pack=${encodeURIComponent(cfg.unitId)}`; }, ['아니오', () => (pausedAt ? (inUI = false) : closeUI())]);
});
function openUI() { inUI = true; keys.clear(); if (!TOUCH) controls.unlock(); }
function closeUI() { inUI = false; if (!TOUCH) controls.lock(); }
const canAct = () => (controls.isLocked || playing) && !!startTime && !pausedAt && !ui.isOpen() && !game.escaped && game.hearts > 0 && !town.transit && !ending;
const playMinutes = now => startTime ? ((pausedAt || now) - startTime) / 60000 : 0;

// ---------- 출입 (문 움직임 + 0.4초 전환) ----------
const fade = document.createElement('div');
fade.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .2s;z-index:4';
document.body.append(fade);
let invuln = 0;
function showPlace() {
  outdoor.visible = town.place === 'out';
  for (const [id, it] of Object.entries(interiors)) it.g.visible = id === town.place;
  scene.background = town.place === 'out' ? scene.background : new THREE.Color(0x2a2420);
  scene.fog.far = town.place === 'out' ? 110 : 60;
}
function go(to) { // to = 건물 id(들어가기) 또는 'out'(나가기)
  if (!beginTransit(town)) return; // 전환 중 중복 입력 막음
  const from = town.place, before = { x: P.x, z: P.z };
  const d = to === 'out' ? null : doors[to];
  if (d) d.open = 1;
  if (to === 'out' && interiors[from]?.exitDoor) interiors[from].exitDoor.rotation.y = 1.0; // 경첩 축으로 바깥쪽(-z)으로 열림
  sfx.open();
  fade.style.opacity = 1;
  setTimeout(() => {
    try {
      let np;
      if (to === 'out') np = exit(town);
      else { buildInterior(to); np = enter(town, to); }
      P.x = np.x; P.z = np.z; P.vx = P.vz = 0;
      setLook(np.yaw);
      if (interiors[from]?.exitDoor) interiors[from].exitDoor.rotation.y = 0;
      for (const c of chasers) onPlayerMoved(c, from, town.place);
      invuln = Math.max(invuln, FOLLOW.protect); // 출입 직후 잠깐 보호
      if (isSafe(town.place)) warn(`${byId(town.place).name}은 안전한 곳이에요.`, 2);
      showPlace(); updateStatus();
    } catch (err) { // 불러오기 실패 → 출입 전 안전한 자리로
      console.error(err); cancelTransit(town); P.x = before.x; P.z = before.z; warn('들어갈 수 없어요. 다시 해 봐요.', 2);
    }
    if (d) setTimeout(() => (d.open = 0), 400);
    fade.style.opacity = 0;
  }, 400);
}

// ---------- 문제 기물 (다락방과 같은 2단계 + 복습) ----------
const lurk = () => { const c = chasers.find(c => c.place === town.place); if (c) { c.alertT = 8; c.retargetT = 0; warn('누군가 소리를 듣고 다가와요!', 2.2); } };
function pickPart(f) {
  if (!pick(game, f)) return;
  sfx.pick(); updateStatus();
  const main = game.objects.find(o => o.bundle === f.bundle && o.kind !== 'furniture');
  if (sealed(game, main)) return warn(`재료를 주웠어요: ${f.item}`, 3);
  sfx.unseal(); warn(`봉인이 풀렸어요! 이제 ${main.name}${josa(main.name)} 살펴봐요.`, 2.6);
}
function investigate(o) {
  if (o.kind === 'furniture' && o.solved && !o.picked) return pickPart(o);
  openUI();
  const title = `${byId(o.room).name} · ${o.name}`;
  const rewardText = () => o.kind === 'furniture' ? (o.picked ? `${o.item}${josa(o.item)} 주웠어요.` : `안에 ${o.item}${josa(o.item, '이', '가')} 있어요. 재료 줍기를 눌러 주워요.`)
    : o.kind === 'clue' ? `기차표 조각 ${o.no}번을 얻었어요! (정답판에 기록)` : '승차 준비를 마쳤어요! 발권 담당에게 표를 받아요.';
  if (o.solved) return ui.message(title, `이미 풀었어요. ${rewardText()}`, '확인', closeUI);
  if (sealed(game, o)) { const left = furnitureOf(game, o).filter(f => !f.picked).length; return ui.message(title, `봉인되어 있어요.\n이 건물 재료를 먼저 모아요. ${left}개 남았어요.`, '확인', closeUI); }
  if (extraSeal(game, o)) return ui.message(title, '암실은 함부로 쓰면 안 돼요.\n인화 담당에게 먼저 말을 걸어요.', '확인', closeUI);
  const solved = r => {
    sfx.open(); onReward(game, o, r); updateStatus();
    if (o.kind === 'furniture') setTimeout(() => warn(`${o.item}${josa(o.item)} 주워요!`, 2), 400);
    if (markers[o.id]?.paper) developT = { m: markers[o.id].paper, t: 0 };
  };
  const reviewNext = () => { updateStatus(); return { ok: true, reward: '복습 문제가 하나 더 있어요.', then: ['복습 문제 풀기', reviewQuiz] }; };
  function reviewQuiz() {
    openUI();
    ui.askQuiz(`${title} · 복습 문제`, o.review.question, { choices: o.review.choices, lettered: false, twoStep: false }, input => {
      const r = answer(game, o, input);
      if (!r?.ok) { lurk(); return { ok: false }; }
      solved(r); return { ok: true, reward: rewardText() };
    }, closeUI);
  }
  const action = () => {
    openUI();
    const PROMPT = { dial: '다이얼을 돌려 숫자를 맞춰요.', word: '글자 바퀴를 돌려 단어를 맞춰요.', keys: '정답 열쇠가 꽂혔어요.\n바늘이 금색 칸에 들어가 "딸깍!" 할 때 눌러서 돌려요.', order: '정답 순서대로 꽂아요.' };
    ui.askAction(title, o.mode === 'keys' ? PROMPT.keys : `정답판을 보고 답을 장치에 옮겨 넣어요.\n${PROMPT[o.mode] || ''}`, o.mode, { q: o.question, wheels: o.wheels, onMiss: lurk }, input => {
      const r = answer(game, o, input);
      if (!r?.ok) return { ok: false };
      if (r.review) return reviewNext();
      solved(r); return { ok: true, reward: rewardText() };
    }, closeUI);
  };
  if (o.baseDone) return reviewQuiz();
  if (o.answered) return action();
  ui.askQuiz(title, o.question, { choices: o.choices, lettered: o.mode === 'keys', twoStep: needsAction(o) }, input => {
    const r = answer(game, o, input);
    if (!r?.ok) { lurk(); return { ok: false }; }
    if (r.review) return reviewNext();
    if (!r.next) solved(r);
    return { ok: true, next: r.next, reward: rewardText() };
  }, closeUI, action);
}
let developT = null;
// 메인 기물 받침 (충돌 0.5 × 0.5, 높이 0.75): 나무 받침 + 상자. 사진관은 인화지가 놓이는 현상대
function mainStand(g, b, id) {
  const cxm = (b.x0 + b.x1) / 2, czm = (b.z0 + b.z1) / 2, wd = new THREE.MeshLambertMaterial({ color: 0x8a6a4a });
  boxAt(g, b.x0, b.x1, 0.68, 0.75, b.z0, b.z1, wd); for (const [x, z] of [[b.x0 + 0.04, b.z0 + 0.04], [b.x1 - 0.04, b.z0 + 0.04], [b.x0 + 0.04, b.z1 - 0.04], [b.x1 - 0.04, b.z1 - 0.04]]) boxAt(g, x - 0.025, x + 0.025, 0, 0.68, z - 0.025, z + 0.025, wd);
  if (id === 'photo') { boxAt(g, cxm - 0.22, cxm + 0.22, 0.75, 0.77, czm - 0.17, czm + 0.17, mat(0xd8d8d0)); return; }
  boxAt(g, cxm - 0.17, cxm + 0.17, 0.75, 0.97, czm - 0.13, czm + 0.13, mat(id === 'station' ? 0x6a7a5a : 0x9a6a3a)); boxAt(g, cxm - 0.18, cxm + 0.18, 0.95, 1.0, czm - 0.14, czm + 0.14, mat(id === 'station' ? 0x5a6a4a : 0x7a4a2a)); boxAt(g, cxm - 0.03, cxm + 0.03, 0.88, 0.95, czm - 0.15, czm - 0.13, mat(0xd8b860));
}

// ---------- 기차 탑승 · 마무리 ----------
const BOARD_TEXT = { 'need-clues': n => `기차표 조각 ${n}/8개예요. 서로 다른 조각 8개가 필요해요.`, 'need-flag:finalPrep': () => '역 안의 승차 준비 서류함을 먼저 정리해요.', 'need-flag:npc': () => '아직 표가 없어요. 매표소의 발권 담당에게 표를 받아요.' };
let ending = null;
function board() {
  const r = tryExit(game);
  if (r !== 'escaped') { openUI(); return ui.message('기차', (BOARD_TEXT[r] || (() => '아직 탈 수 없어요.'))(pieces(game)), '확인', closeUI); }
  sfx.open();
  ending = { t: 0, t0: performance.now() };
}
function endingStep(dt) { // 문이 닫히고 → 창밖 마을이 멀어짐
  ending.t += dt;
  const it = interiors.station;
  if (ending.t < 1.2) { it.trainDoor.position.z = 5 + Math.min(1, ending.t / 0.8) * 0; it.trainDoor.scale.z = Math.max(0.05, 1.2 * (1 - ending.t / 1.0)); return; }
  if (!ending.outside) {
    ending.outside = true; it.g.visible = false; outdoor.visible = true; scene.background = new THREE.Color(lightAt(hourAt(playMinutes(performance.now()))).sky);
    $('trainWindow').classList.add('on');
  }
  const k = Math.min(1, (ending.t - 1.2) / 3.5);
  camera.position.set(88 + k * 30, 2.4 + k * 3, 42 + k * 4); camera.rotation.set(-0.05, Math.PI / 2 - 0.15, 0);
  if (k >= 1 && !ending.done) {
    ending.done = true;
    const s = Math.round((ending.t0 - startTime) / 1000);
    ui.result('win', '기차를 타고 동네를 떠났어요!', '여름방학 동네 탐험 성공!', [['걸린 시간', `${Math.floor(s / 60)}분 ${s % 60}초`], ['틀린 횟수', `${game.wrong}회`]], '다시 하기', () => (location.href = again()));
  }
}

// ---------- 자전거 ----------
function toggleBike() {
  if (!canAct()) return;
  if (town.bike.riding) { dismount(town); P.x = bike.x; P.z = bike.z; P.vx = P.vz = 0; warn('자전거에서 내렸어요. (보관)', 1.6); return updateStatus(); }
  const r = tryMount(town, outBoxes, P.x, P.z);
  if (r.ok) { Object.assign(bike, { x: P.x, z: P.z, yaw: camera.rotation.y, v: 0, lean: 0 }); warn('자전거를 탔어요! 앞으로 밀면 페달, 뒤로 당기면 브레이크', 2.4); return updateStatus(); }
  if (r.reason === 'inside') warn('자전거는 밖에서만 탈 수 있어요.', 1.8);
  else if (r.reason === 'narrow') warn(r.spot ? `여기는 좁아요. ${Math.round(Math.hypot(r.spot.x - P.x, r.spot.z - P.z) * 10) / 10}m쯤 넓은 곳에서 타요.` : '여기는 좁아서 탈 수 없어요.', 2.2);
}

// ---------- 바라보는 대상 ----------
const face = () => { const y = camera.rotation.y; return [-Math.sin(y), -Math.cos(y)]; };
function lookTarget() {
  const [fx, fz] = face(); let best = null, bd = Infinity;
  const consider = (t, x, z, range) => { const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz); if (d < range && d < bd && (d < 0.5 || (dx * fx + dz * fz) / d > 0.6)) { best = t; bd = d; } };
  if (town.place === 'out') {
    if (town.bike.riding) return null;
    for (const b of BUILDINGS) if (b.enter) { const p = doorPoint(b); consider({ kind: 'door', b }, p.x, p.z, 2.0); }
    return best;
  }
  const I = INTERIORS[town.place];
  consider({ kind: 'exit' }, I.door, 0, 1.6);
  for (const o of game.objects) if (o.room === town.place && !(o.kind === 'furniture' ? o.picked : o.solved)) consider(o, o.x, o.z, o.kind === 'furniture' ? 1.4 + Math.max(o.size[0], o.size[1]) / 2 : 1.4);
  for (const n of npcsIn(town.place)) consider(n, n.at[0], n.at[1], 2.0);
  if (I.train) consider({ kind: 'train' }, TRAIN_DOOR.x, TRAIN_DOOR.z, 1.6);
  return best;
}
function interact() {
  if (!canAct()) return;
  const t = lookTarget(); if (!t) return;
  if (t.kind === 'door') return go(t.b.id);
  if (t.kind === 'exit') return go('out');
  if (t.kind === 'train') return board();
  if (t.role) { openUI(); const r = talk(t, game, town); updateStatus(); return ui.message(r.title, r.text, '확인', closeUI); }
  investigate(t);
}
$('act').addEventListener('click', e => { e.stopPropagation(); interact(); });
addEventListener('keydown', e => {
  keys.add(e.code);
  if (!controls.isLocked) return;
  if (e.code === 'KeyE' && !e.repeat) interact();
  if (e.code === 'KeyB' && !e.repeat) toggleBike();
});
addEventListener('keyup', e => keys.delete(e.code));
const pad = setupTouch(renderer.domElement, $('stick'), $('knob'));
let yawT = START.yaw, pitchT = 0;
const setLook = (yaw, pitch = 0) => { yawT = yaw; pitchT = pitch; camera.rotation.set(pitch, yaw, 0); };
setLook(START.yaw);

// ---------- 지도 (도로·윤곽·위치는 처음부터, 이름은 들어간 건물만, 도장) ----------
const mapEl = $('map'), MS = 240 / TOWN.w; mapEl.width = 240; mapEl.height = Math.round(TOWN.d * MS);
const mg = mapEl.getContext('2d');
function drawMap() {
  mg.fillStyle = '#3a3226'; mg.fillRect(0, 0, mapEl.width, mapEl.height);
  mg.fillStyle = '#8a8070'; for (const r of ROADS) mg.fillRect(r.x0 * MS, r.z0 * MS, (r.x1 - r.x0) * MS, (r.z1 - r.z0) * MS);
  mg.font = 'bold 10px "Noto Sans KR", sans-serif'; mg.textAlign = 'center'; mg.textBaseline = 'middle';
  for (const b of BUILDINGS) {
    const st = status(game, town, b.id);
    mg.fillStyle = st === 'facade' ? '#5a5046' : st === 'unknown' ? '#7a6a4e' : st === 'done' ? '#4a6a4e' : '#8a6a3e';
    mg.fillRect(b.x0 * MS, b.z0 * MS, (b.x1 - b.x0) * MS, (b.z1 - b.z0) * MS);
    mg.strokeStyle = '#211811'; mg.lineWidth = 1; mg.strokeRect(b.x0 * MS, b.z0 * MS, (b.x1 - b.x0) * MS, (b.z1 - b.z0) * MS);
    if (st === 'facade') continue;
    const cx = (b.x0 + b.x1) / 2 * MS, cz = (b.z0 + b.z1) / 2 * MS;
    mg.fillStyle = '#fff3dc'; mg.fillText(mapName(game, town, b.id), cx, cz);
    if (st === 'done') { mg.beginPath(); mg.arc(cx + 9, cz - 7, 6, 0, 7); mg.strokeStyle = '#e05a4a'; mg.lineWidth = 2; mg.stroke(); }
    const dp = doorPoint(b); mg.fillStyle = '#ffe9a8'; mg.fillRect(dp.x * MS - 2, dp.z * MS - 1, 4, 2);
  }
  const pos = town.place === 'out' ? (town.bike.riding ? bike : P) : doorPoint(byId(town.place));
  mg.save(); mg.translate(pos.x * MS, pos.z * MS); mg.rotate(-camera.rotation.y);
  mg.beginPath(); mg.moveTo(0, -8); mg.lineTo(6, 6); mg.lineTo(-6, 6); mg.closePath(); mg.fillStyle = '#fff3dc'; mg.strokeStyle = '#2c2017'; mg.lineWidth = 2; mg.stroke(); mg.fill(); mg.restore();
}

// ---------- 시간대 ----------
let lightT = 0;
function applyLight(now) {
  const L = lightAt(hourAt(playMinutes(now)));
  if (town.place === 'out' || ending?.outside) { scene.background = new THREE.Color(L.sky); scene.fog.color.setHex(L.sky); }
  sun.intensity = L.sun; sun.color.setHex(L.sunColor); hemi.intensity = L.amb;
  for (const m of lampMats) m.emissiveIntensity = L.lamps * 1.5;
  for (const l of lampLights) l.intensity = L.lamps * 6;
  for (const m of windowMats) m.emissiveIntensity = L.lamps * 0.8;
  return L;
}

// ---------- 루프 ----------
const actBtn = $('act'), promptEl = $('prompt'), timeEl = $('timeText');
let mapT = 0, bob = 0;
function frame(now) {
  const dt = Math.max(0, Math.min(WALK.maxDt, (now - last) / 1000)); last = now; // 계속하기 직후 rAF 시각이 더 이를 수 있음 → 음수 방지
  const active = canAct();
  const riding = town.bike.riding && town.place === 'out';
  if (TOUCH) {
    if (active) { yawT -= pad.lookX * 0.005; pitchT = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pitchT - pad.lookY * 0.005)); }
    pad.lookX = pad.lookY = 0;
    const k = 1 - Math.exp(-14 * dt);
    if (!riding) camera.rotation.y += (yawT - camera.rotation.y) * k;
    camera.rotation.x += (pitchT - camera.rotation.x) * k;
  }
  let ix = (keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft'));
  let iz = (keys.has('KeyW') || keys.has('ArrowUp')) - (keys.has('KeyS') || keys.has('ArrowDown'));
  let run = keys.has('ShiftLeft') || keys.has('ShiftRight');
  if (pad.x || pad.y) { ix = pad.x; iz = -pad.y; run = pad.run; }
  if (ending) endingStep(dt);
  else if (active && riding) {
    stepBike(outBoxes, bike, { pedal: iz, steer: ix }, dt, heightAt);
    camera.rotation.y = bike.yaw; yawT = bike.yaw; camera.rotation.z = bike.lean;
    P.x = bike.x; P.z = bike.z;
  } else if (active) {
    camera.rotation.z = 0;
    const [fx, fz] = face(), rx = -fz, rz = fx;
    const mx = fx * iz + rx * ix, mz = fz * iz + rz * ix, m = Math.hypot(mx, mz);
    stepWalk(boxesHere(), P, { mx: m > 1 ? mx / m : mx, mz: m > 1 ? mz / m : mz, run }, dt);
    bob += Math.hypot(P.vx, P.vz) * dt * 5;
  }
  if (!ending) {
    const y = town.place === 'out' ? heightAt(P.x, P.z) : 0;
    camera.position.set(P.x, y + (riding ? BIKE.eye : WALK.eye) + (riding ? 0 : Math.sin(bob) * 0.025), P.z);
  }
  // 문 움직임 · 가벼운 연출
  for (const d of Object.values(doors)) { d.pivot.rotation.y += ((d.open ? -1.2 * d.out : 0) - d.pivot.rotation.y) * Math.min(1, dt * 10); d.knob.rotation.z = d.open ? -0.6 : 0; }
  for (const s of sway) { if (s.spin) s.m.rotation.y += s.spin * dt; else if (s.axis === 'x') s.m.rotation.x = Math.sin(now / 700 + s.k) * s.a; else s.m.rotation.z = Math.sin(now / 1100 + s.k) * s.a; }
  if (developT) { developT.t += dt; developT.m.material.opacity = Math.min(1, developT.t / 3); if (developT.t > 3) developT = null; }
  // 추격 (문제·대화 중 감지·피해 없음, 안전지대 제외, 출입 직후 보호)
  if (startTime && !pausedAt && !game.escaped && game.hearts > 0 && !town.transit && !ending) {
    const sheltered = ui.isOpen();
    invuln = Math.max(0, invuln - dt);
    if (!sheltered) for (const c of chasers) {
      const hit = stepChaser(c, { player: { place: town.place, x: P.x, z: P.z }, grid: gridOf, rnd, sheltered }, dt);
      if (hit && invuln <= 0) takeHit(c);
    }
  }
  for (const c of chasers) { c.mesh.visible = c.place === town.place && !c.follow && !ending; c.mesh.position.set(c.x, (c.place === 'out' ? heightAt(c.x, c.z) : 0) + CHASER_DEF.h / 2, c.z); }
  // 표시
  const t = active ? lookTarget() : null;
  for (const o of game.objects) { const mk = markers[o.id]; if (!mk) continue; mk.g.visible = !(o.kind === 'furniture' ? o.picked : o.solved); mk.gem.material.color.setHex(o.kind === 'furniture' && o.solved ? 0xffd27a : sealed(game, o) || extraSeal(game, o) ? 0x8a8a8a : 0x5fd0c4); mk.gem.rotation.y = now / 600; mk.tag.visible = Math.hypot(o.x - P.x, o.z - P.z) < 4; }
  let label = '조사하기';
  if (t?.kind === 'door') label = `들어가기`; else if (t?.kind === 'exit') label = '나가기'; else if (t?.kind === 'train') label = '기차 타기'; else if (t?.role) label = '말 걸기'; else if (t?.kind === 'furniture' && t.solved && !t.picked) label = '재료 줍기';
  actBtn.textContent = label; actBtn.style.display = t && TOUCH ? 'block' : 'none';
  const hint = t ? `E · ${label}${t.kind === 'door' ? ` (${t.b.name})` : ''}` : '';
  promptEl.textContent = hint; promptEl.style.display = hint && !TOUCH ? 'block' : 'none';
  if (warnT > 0 && (warnT -= dt) <= 0) warnEl.style.opacity = 0;
  if (startTime && (lightT -= dt) <= 0) { lightT = 0.5; const L = applyLight(now); $('floorTag').textContent = `${clockText(hourAt(playMinutes(now)))} · ${placeName(town.place)}`; void L; }
  if (startTime && (mapT -= dt) <= 0) { mapT = 0.15; drawMap(); }
  if (startTime && !game.escaped && game.hearts > 0) { const s = Math.floor(((pausedAt || now) - startTime) / 1000); timeEl.textContent = `탐색 시간 ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  if (!NORENDER) renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
function takeHit(c) {
  invuln = 2; sendBack(c, grids.out);
  if (game.shield) { hurt(game, 1); updateStatus(); return warn('쉴드가 막아 줬어요! 쉴드가 사라졌어요.', 2.4); }
  sfx.hit(); const left = hurt(game, 1);
  $('hurt').animate([{ opacity: 1 }, { opacity: 0 }], 600); updateStatus();
  if (left <= 0) { openUI(); ui.result('lose', '하트를 모두 잃었어요', '너무 많이 붙잡혔어요.\n같은 동네에서 다시 도전해요!', null, '다시 하기', () => (location.href = again(seed))); }
  else warn('붙잡혔어요! 하트 1개를 잃었어요.');
}
buildInterior(START.place); showPlace(); applyLight(performance.now());
const NORENDER = params.has('debug') && params.has('norender');
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
