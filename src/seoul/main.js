import { landscape } from './landscape.js';
import { summerStreet,summerRoom,syncClocks,updateClocks } from './summer88.js';
import { alley } from './alley88.js';
import {seoulStation,departureBoard,sambo,arcadeSign,gupo,marketSign} from './facades.js';
import {stationery,stationeryFront,market,marketFront,arcade} from './shops.js';
import { neighborsOutside, dropPoint } from './street.js';
import { enlargeCart, prize, asawon, schoolPosters } from './details.js';
import { poseChaser } from '../art/motion.js';
import { animatePet } from '../art/pets.js';
import { createEve, EVE } from './eve.js'; // [6-D] 이브 조력자 AI
import { trackMotion, updateMotionStates, getMotionState } from '../motion-state.js'; // [6-D] 시각 상태
// 서울 1980년대 여름방학
import { actor, loadModel } from '../art/models.js';
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { getConfig } from '../session-config.js';
import { makeRng } from '../maze.js';
import { TOWN, ROADS, BUILDINGS, byId, INTERIORS, NPCS, START, sameSpace, TRAIN_DOOR, CLUE_ORDER, CHASER_DEF, heightAt, outdoorBoxes, interiorBoxes, arrange, doorPoint, doorOutside, interiorSpawn } from './layout.js';
import { WALK, BIKE, stepWalk, stepBike, hourAt, lightAt, clockText, buildGrid, mountSpot } from './move.js';
import { makeTown, beginTransit, enter, exit, cancelTransit, status, mapName, mainOf, pieces, onReward, talk, nextTrivia, answerTrivia, tryMount, dismount, makeChaser, onPlayerMoved, stepChaser, sendBack, backOff, isSafe, npcsIn, FOLLOW } from './town.js';
import { ticketPieceTex, TICKET } from './dress.js';

import { setupGameFrom, answer, tryExit, clues, progress, hurt, MAX_HEARTS, needsAction, answerText, sealed, furnitureOf, pick } from '../game.js';
import { setupTouch } from '../touch.js';
import * as sound from '../sound.js';
import { sfx } from '../sound.js';
import { PROTECT } from '../chase-tuning.js';
import { makeGuardHud } from '../guard-hud.js';
import { initSoundPanel } from '../sound-panel.js';
import { attachFpsHud } from '../fps-hud.js';
import * as ui from '../ui.js?v=armor';
import { rollSack } from './sack.js'; // [12-14] 망태 탈출 미니게임
import { createSackUI } from './sack-ui.js';
import { lureTo } from './town.js';
import { makeTilt } from '../house/tilt.js';
import { createBriquette } from './briquette.js'; // [12-14] 연탄 괴물 · 검댕
import { createSootUI } from './soot-ui.js';
import { isEvening } from './night.js';
import { TIFFIN, canDrop, placeSpot, dropTiffin, nearTiffin, pickTiffin, tickTiffin, keepReachable } from './tiffin.js'; // [12-14] 철가방
import { tiffinModel, wispLure } from './props.js';
import { createWisp, WISP } from './wisp.js'; // [12-14] 도깨비불
import { createFriend, friendTalk, FRIEND_NPC } from './friend.js'; // [12-14] 동네 친구 철수
import { furnish } from './interiors88.js';
import { setTables } from './tables.js';
import { makeCheolsu, makeMother, makeClerk } from '../art/cheolsu.js';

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
// 탄 자전거 (내려다보면 보임): 핸들·앞뒤 바퀴. 바퀴는 실제 이동 거리만큼 돎
const BIKE_WHEEL_R = 0.33;
const bikeG = (() => {
  const g = new THREE.Group(), metal = new THREE.MeshPhongMaterial({ color: 0x2a6a9a, shininess: 90 }), rubber = new THREE.MeshLambertMaterial({ color: 0x222222 }), grip = new THREE.MeshLambertMaterial({ color: 0x5a3a2a });
  const tube = (len, x, y, z, rx, rz = 0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, len, 8), metal); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); g.add(m); };
  g.wheels = [0.55, -0.5].map(z => {
    const w = new THREE.Group(); w.position.set(0, BIKE_WHEEL_R, -z);
    w.add(new THREE.Mesh(new THREE.TorusGeometry(BIKE_WHEEL_R - 0.02, 0.025, 8, 28).rotateY(Math.PI / 2), rubber));
    for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.01, BIKE_WHEEL_R * 2 - 0.06, 0.01), metal); sp.rotation.x = i * Math.PI / 4; w.add(sp); }
    g.add(w); return w;
  });
  tube(0.95, 0, 0.62, -0.02, Math.PI / 2 - 0.25); // 몸통
  tube(0.75, 0, 0.75, -0.48, 0.3); // 앞 포크
  tube(0.5, 0, 1.08, -0.42, 0, Math.PI / 2); // 핸들
  for (const x of [-0.25, 0.25]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.1, 8), grip); m.position.set(x, 1.08, -0.42); m.rotation.z = Math.PI / 2; g.add(m); }
  g.visible = false; return g;
})();
const bike = { x: 0, z: 0, yaw: 0, v: 0, lean: 0 };

// ---------- 장면 ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: !TOUCH });
attachFpsHud(renderer); // &fps=1 일 때만 성능 표시
renderer.setPixelRatio(Math.min(devicePixelRatio, TOUCH ? 1.25 : 2));
const scene = new THREE.Scene();
scene.add(bikeG);
scene.fog = new THREE.Fog(0x9cc8ec, 30, 110);
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 160) // near를 키워 태블릿 깊이 정밀도 확보 (먼 판 깜빡임 방지);
camera.rotation.order = 'YXZ';
const hemi = new THREE.HemisphereLight(0xffffff, 0x7a6a5a, 1.3); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d8, 1.6); sun.position.set(-30, 40, 10); scene.add(sun);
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
const city = (await loadModel('seoul/seoul-town')).scene;
city.position.set(TOWN.x,0,TOWN.z);
asawon(city);
seoulStation(city);
landscape(city);
outdoor.add(city);
const updateShop = stationeryFront(outdoor,city);
marketFront(outdoor,city);
sambo(outdoor,city);
gupo(outdoor,city);
const neighbors = await Promise.all([
  ['eve', .35, 28.6, 10.9], ...neighborsOutside.map(n=>[n.id,n.height,...n.at]),
].map(async ([name,h,x,z]) => {
  const m = await actor(name,h);
  m.position.set(x,heightAt(x,z),z);
  outdoor.add(m);
  return m;
}));
enlargeCart(neighbors[1]);
neighbors[1].rotation.y = Math.PI/2; // Keep the wheels aligned along the pavement.
const streetLabels = neighborsOutside.map((n,i)=>{
  const tag=label(n.label);
  tag.position.y=n.height+.18;
  neighbors[i+1].add(tag);
  return tag;
});
const streetMaterials = new Set();
city.traverse(m => { if (m.isMesh) streetMaterials.add(m.material); });
alley(city);
summerStreet(city);
syncClocks(city);
const interiors = {};
const people = {
  mom:[null,1.48], grocer:['granny',1.48],
  ticket:['ticket',1.62], guide:['stationer',1.65], cook:['delivery',1.75], doctor:['nurse',1.81],
};
const markers = {};
async function buildInterior(id) {
  if (interiors[id]) return interiors[id];
  const I = INTERIORS[id], npcs = npcsIn(id);
  const [model, ...actors] = await Promise.all([
    loadModel('seoul/' + I.model), ...npcs.map(n => n.id==='mom'?makeMother():n.id==='ticket'?actor(...people[n.id]).then(makeClerk):actor(...people[n.id])),
  ]);
  const g = new THREE.Group();
  const room = model.scene;
  if (id === 'school') await schoolPosters(room);
  if (id==='chinese') asawon(room,true);
  const updateSteam=id==='chinese'?setTables(room):null;
  if(id==='station') departureBoard(room);
  if(id==='stationery') stationery(room);
  if(id==='store'){market(room);marketSign(room);}
  const updateArcade=id==="arcade" ? arcade(room) : null;
  if(id==='arcade') arcadeSign(room);
  const fan=furnish(room,id);
  summerRoom(room,id);
  syncClocks(room);
  room.position.set(I.w / 2,0,I.d / 2);
  g.add(room);
  const prop = room.getObjectByName(I.action);
  const start = prop.position.clone();
  const trainDoor = room.getObjectByName('TrainDoor');
  const lamp = new THREE.PointLight(0xfff0d8, 1.1, 18, 1.2);
  lamp.position.set(I.w / 2,2.8,I.d / 2);
  g.add(lamp);
  for (const o of game.objects.filter(o => o.room === id)) { // 문제 기물 표지
    const mk = new THREE.Group(); mk.position.set(o.x, 0, o.z);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), new THREE.MeshBasicMaterial({ color: 0x5fd0c4 })); gem.position.y = (o.kind === 'furniture' ? o.size[2] : id === 'bath' ? 1.48 : 1.03) + 0.35;
    if(id==='arcade' && o.kind==='clue') gem.position.y=1.62;
    const tag = label(o.name); tag.position.y = gem.position.y + 0.3;
    mk.add(gem, tag); g.add(mk); markers[o.id] = { g: mk, gem, tag };
    if (id === 'photo' && o.kind === 'clue') { // 인화지: 정답 뒤 조각이 서서히 나타남
      const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.21), new THREE.MeshBasicMaterial({ map: ticketPieceTex(o.no), transparent: true, opacity: 0 })); // 같은 기차표의 조각이 서서히
      paper.rotation.x = -Math.PI / 2; paper.position.set(o.x, .989, o.z - .44); g.add(paper); markers[o.id].paper = paper;
    }
  }
  const labels = npcs.map((n,i) => {
    const shape = actors[i], tag = label(n.label, n.required ? '#ffe9a8' : '#fff3dc');
    shape.position.set(n.at[0], 0, n.at[1]);
    tag.position.set(n.at[0], people[n.id][1]+.22, n.at[1]);
    g.add(shape, tag);
    return tag;
  });
  if (trainDoor) {
    const t = label('기차 타는 문','#ffe9a8');
    t.position.set(13.85,2.15,5); g.add(t);
  }
  const goal = mainOf(game,id);
  let phase = 0;
  function animate(dt) {
    updateArcade?.(dt);
    updateSteam?.(dt,P);
    if(fan)fan.rotation.z-=dt*7;
    actors.forEach((m,i) => {
      m.tick(dt,P);
      labels[i].visible = sameSpace(I,P,m.position.x,m.position.z);
    });
    const opened = goal ? goal.solved : Math.hypot(P.x-I.mains[0][0],P.z-I.mains[0][1]) < 1.53;
    phase = THREE.MathUtils.damp(phase, opened ? 1 : 0, 6, dt);
    const {axis,angle} = prop.userData;
    if (axis.startsWith('t')) prop.position[axis[1]] = start[axis[1]] + phase*angle;
    else prop.rotation[axis] = phase*angle;
  }
  g.visible = false; scene.add(g);
  return (interiors[id] = { g, boxes:interiorBoxes(id), npcs, trainDoor, w:I.w, d:I.d, grid:null, animate });
}
const outBoxes = outdoorBoxes();
const grids = { out: buildGrid(outBoxes, TOWN.w, TOWN.d, 0.5, CHASER_DEF.r) };
const gridOf = place => place === 'out' ? grids.out : (interiors[place].grid ||= buildGrid(interiors[place].boxes, interiors[place].w, interiors[place].d, 0.25, CHASER_DEF.r));
const boxesHere = () => town.place === 'out' ? outBoxes : interiors[town.place].boxes;

const chasers = await Promise.all(arr.chasers.map(async c => {
  const ch = makeChaser(grids.out,c.at,true,cfg.diff); // 난이도별 속도·감지·실내 진입 확률 (chase-tuning.js)
  ch.mesh = await actor('mangtae',1.85);
  scene.add(ch.mesh);
  return ch;
}));
// [6-D] 이브: 자율 이동(기존과 같은 경로·속도) + 쓰다듬기·동행·위험 감지·시선 분산. 모형 움직임은 animatePet 그대로
const eve = createEve(grids.out, makeRng(seed^55), { player: () => ({ x: P.x, z: P.z, place: town.place, riding: town.bike.riding }), chasers, busy: () => ui.isOpen(), say: t => warn(t, 2.6) });
// Keep the icon on the same target as the touch button and keyboard prompt.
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
  icon.name = 'eve-pet-heart';
  icon.visible = false;
  icon.position.y = .59;
  icon.scale.setScalar(.115);
  return icon;
}
const heart = petHeart();
neighbors[0].add(heart);
const walkCat = animatePet(neighbors[0], eve, heightAt);
for (const c of chasers) trackMotion(c, 'mangtae', c.mesh, { maxSpeed: c.speed });
// [12-14] 연탄 괴물: 낮에만 골목을 돌아다님, 부딪히면 검댕 (체력 피해 없음). 모형은 assets/cast/briquette.glb 그대로
const briq = createBriquette(grids.out, makeRng(seed ^ 0xb71c));
const briqMesh = await actor('briquette', 1.35); outdoor.add(briqMesh);
const briqMats = []; briqMesh.traverse(m => { if (m.isMesh) briqMats.push(m.material); });
const tiffinMesh = tiffinModel(); tiffinMesh.visible = false; scene.add(tiffinMesh);
// [12-14] 도깨비불: 저녁(오후 8시~)에만, 가짜 기차표 조각으로 유인 → 정체를 드러내면 근처 망태할배가 그 자리를 수색. 모형은 assets/cast/wisp.glb
const wisp = createWisp(grids.out, makeRng(seed ^ 0x3157), ['home', 'hospital', 'station'].map(id => doorOutside(byId(id))));
const wispMesh = await actor('wisp', 0.6), wispFx = wispLure(TICKET[Math.floor(makeRng(seed ^ 9)() * TICKET.length)]);
wispMesh.add(wispFx); wispMesh.visible = false; outdoor.add(wispMesh);
const wispMats = []; wispMesh.traverse(m => { if (m.material && !wispMats.includes(m.material)) wispMats.push(m.material); });
for (const m of wispMats) { m.transparent = true; m.depthWrite = false; }
// [12-14] 동네 친구 철수: 주택가 골목을 천천히 돌아다니는 선택 NPC (모형은 Three.js 모듈, 나중에 GLB로 교체 가능)
const friend = createFriend(grids.out, makeRng(seed ^ 0xc501)), cheolsu = makeCheolsu();
outdoor.add(cheolsu.root);
const friendTag = label(FRIEND_NPC.label); friendTag.position.y = 1.52; cheolsu.root.add(friendTag);
trackMotion(eve, 'eve', neighbors[0], { maxSpeed: 2.6 });

let hitGuard = 0, invuln = 0, wasSheltered = false; const guardHud = makeGuardHud();
function protectAfterUI() {
  invuln = Math.max(invuln, PROTECT.afterUI);
  hitGuard = Math.max(hitGuard, PROTECT.afterUI);
}
const sackRnd = makeRng(seed ^ 0x5ac4); // 망태할배 피격 분기 (시드 난수)
const stats = { hits: 0, normal: 0, sack: 0, sackWin: 0, sackLose: 0, shield: 0, eveSaves: 0, soot: 0, tiffin: 0, talks: 0, wisp: 0 }; // 한 판 기록 (QA·디버그 __s.stats)
// ---------- 진행 상태 ----------
const warnEl = $('warn'); let warnT = 0;
function warn(text, sec = 2.5) { warnEl.textContent = text; warnEl.style.opacity = 1; warnT = sec; }
const sack = createSackUI({ touch: TOUCH, makeTilt, sfx, onEnd: endSack });
let wipeMode = false; // PC: 검댕 닦기 모드 (마우스 커서로 문지름, 이동은 그대로)
const soot = createSootUI({ view: $('view'), rnd: makeRng(seed ^ 0x5007), sfx, busy: () => ui.isOpen() || sack.active || !!pausedAt || !startTime,
  onWipeMode: on => { wipeMode = on; document.body.classList.toggle('wiping', on); if (on) { if (!TOUCH) controls.unlock(); warn('마우스로 검댕을 문질러 닦아요. 다 닦거나 Q를 다시 누르면 돌아와요.', 2.6); } else if (!TOUCH && !inUI && !pausedAt && startTime) controls.lock(); updateStatus(); },
  onClear: () => { warn('검댕을 깨끗이 닦았어요!', 1.8); updateStatus(); } });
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
  const tf = town.tiffin;
  if (tf.owned) { const b = document.createElement('button'); b.className = 'tiffin' + (tf.at ? ' away' : ''); b.innerHTML = `<span class="ico"><svg viewBox="0 0 32 32" width="34" height="34"><path d="M8 10V5H24V10" stroke="#bdbcb3" fill="none" stroke-width="3"/><rect x="3" y="9" width="26" height="22" fill="#d4d0c0" stroke="#80817a" stroke-width="2"/><g font-size="9" font-weight="bold" fill="#9e221c"><text x="6" y="18">신</text><text x="6" y="27">속</text><text x="17" y="20">배</text><text x="17" y="29">달</text></g></svg></span><span>${tf.at ? '놓아둠' : '철가방'}<small class="hotkey"> (G)</small></span>`; b.onclick = e => { e.stopPropagation(); useTiffin(); }; $('items').append(b); }
  if (soot.active && !TOUCH) { const b = document.createElement('button'); b.className = 'wipe' + (wipeMode ? ' on' : ''); b.innerHTML = `<span class="ico">🧽</span><span>${wipeMode ? '그만' : '닦기'}<small class="hotkey"> (Q)</small></span>`; b.onclick = e => { e.stopPropagation(); soot.togglePc(); }; $('items').append(b); }
  drawParts();
}
function drawParts() {
  const el = $('parts'), m = town.place === 'out' ? null : mainOf(game,town.place);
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
initSoundPanel();

// ---------- 세션 ----------
const controls = new PointerLockControls(camera, document.body);
const MAX_PITCH = Math.PI / 4;
controls.minPolarAngle = Math.PI / 2 - MAX_PITCH; controls.maxPolarAngle = Math.PI / 2 + MAX_PITCH;
let playing = false, inUI = false, startTime = 0, pausedAt = 0, last = performance.now(), trainHum = null;
const keys = new Set();
export const session = {
  onPause: null,
  isPlaying: () => !!startTime && !pausedAt && !ui.isOpen() && !game.escaped && game.hearts > 0,
  start() {
    if (startTime) return;
    sound.start('seoul'); startTime = performance.now(); document.body.classList.add('started');
    if (!trainHum) { trainHum = sound.addEmitter({ kind: 'train', x: 88, y: 2, z: 43, room: 'out', range: 45, vol: 0 }); sound.addEmitter({ kind: 'fan', x: 3.2, y: 2.6, z: 3.5, room: 'chinese', range: 5 }); }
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
controls.addEventListener('unlock', () => { if (!inUI && !wipeMode) session.pause(); });
document.addEventListener('pointerlockerror', () => { if (startTime && !pausedAt) { pausedAt = performance.now(); session.onPause?.(); } });
$('restartBtn').addEventListener('click', e => {
  e.stopPropagation();
  if (ui.isOpen()) return;
  openUI();
  ui.message('처음부터 다시', '다시 시작하시겠습니까?\n테마와 난이도부터 다시 골라요.', '예', () => { location.href = `${location.pathname}?pack=${encodeURIComponent(cfg.unitId)}`; }, ['아니오', () => (pausedAt ? (inUI = false) : closeUI())]);
});
function openUI() { inUI = true; keys.clear(); if (!TOUCH) controls.unlock(); }
function closeUI() {
  inUI = false;
  protectAfterUI();
  if (!TOUCH) controls.lock();
}
const canAct = () => (controls.isLocked || playing || wipeMode) && !!startTime && !pausedAt && !ui.isOpen() && !sack.active && !game.escaped && game.hearts > 0 && !town.transit && !ending;
const playMinutes = now => startTime ? ((pausedAt || now) - startTime) / 60000 : 0;

// ---------- 출입 (문 움직임 + 0.4초 전환) ----------
const fade = document.createElement('div');
fade.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .2s;z-index:4';
document.body.append(fade);
function showPlace() {
  outdoor.visible = town.place === 'out';
  for (const [id, it] of Object.entries(interiors)) it.g.visible = id === town.place;
  if (outdoor.visible) applyLight(performance.now());
  else scene.background = new THREE.Color(0x2a2420);
  scene.fog.far = town.place === 'out' ? 110 : 60;
  const at = town.tiffin.at; if (at && (at.place === 'out' || interiors[at.place])) keepReachable(town.tiffin, pl => pl === 'out' ? outBoxes : interiors[pl].boxes, entrance, pl => pl === 'out' ? TOWN : INTERIORS[pl]); // 손 닿지 않는 곳이면 입구로
}
function go(to) { // to = 건물 id(들어가기) 또는 'out'(나가기)
  if (!beginTransit(town)) return; // 전환 중 중복 입력 막음
  const from = town.place, before = { x: P.x, z: P.z };
  sfx.open();
  fade.style.opacity = 1;
  setTimeout(async () => {
    try {
      let np;
      if (to === 'out') np = exit(town);
      else { await buildInterior(to); np = enter(town, to); }
      P.x = np.x; P.z = np.z; P.vx = P.vz = 0;
      setLook(np.yaw);
      for (const c of chasers) onPlayerMoved(c, from, town.place, { rnd, grid: gridOf, at: before }); // 진입 이벤트당 한 번 판단
      invuln = Math.max(invuln, town.place === 'out' ? FOLLOW.protectExit : FOLLOW.protect); // 출입 직후 보호 (나간 직후는 조금 더)
      if (isSafe(town.place)) warn(`${byId(town.place).name}은 안전한 곳이에요.`, 2);
      showPlace(); updateStatus();
    } catch (err) { // 불러오기 실패 → 출입 전 안전한 자리로
      console.error(err); cancelTransit(town); P.x = before.x; P.z = before.z; warn('들어갈 수 없어요. 다시 해 봐요.', 2);
    }
    fade.style.opacity = 0;
  }, 400);
}

// ---------- 문제 기물 (다락방과 같은 2단계 + 복습) ----------
const lurk = () => { const c = chasers.find(c => c.place === town.place); if (c) { c.alertT = 8; c.retargetT = 0; warn('누군가 소리를 듣고 다가와요!', 2.2); } };
function updateMarkers(now) {
  for(const o of game.objects){
    const mk=markers[o.id];
    if(!mk)continue;
    const here=o.room===town.place && sameSpace(INTERIORS[o.room],P,o.x,o.z);
    mk.g.visible=here && !o.solved;
    if(mk.g.visible){
      mk.gem.material.color.setHex(sealed(game,o)?0x8a8a8a:0x5fd0c4);
      mk.gem.rotation.y=now/600;
      mk.tag.visible=Math.hypot(o.x-P.x,o.z-P.z)<4;
    }
    if(o.kind!=='furniture'||!o.solved)continue;
    if(here && !o.picked && !mk.token){
      const interior=interiors[o.room];
      const at=dropPoint(o,P,INTERIORS[o.room],interior.boxes);
      mk.token=prize(o.item,label);
      mk.token.position.set(at.x,.055,at.z);
      interior.g.add(mk.token);
    }
    if(mk.token){
      mk.token.visible=here && !o.picked;
      if(mk.token.visible){mk.token.position.y=.055+.015*Math.sin(now*.004);mk.token.pulse(now);}
    }
  }
}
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
  const rewardText = () => o.kind === 'furniture' ? (o.picked ? `${o.item}${josa(o.item)} 주웠어요.` : `바닥에 ${o.item}${josa(o.item, '이', '가')} 떨어졌어요. 아래를 보고 주워요.`)
    : o.kind === 'clue' ? `기차표 조각 ${o.no}번을 얻었어요! (정답판에 기록)` : '승차 준비를 마쳤어요! 매표원에게 표를 받아요.';
  if (o.solved) return ui.message(title, `이미 풀었어요. ${rewardText()}`, '확인', closeUI);
  if (sealed(game, o)) { const left = furnitureOf(game, o).filter(f => !f.picked).length; return ui.message(title, `봉인되어 있어요.\n이 건물 재료를 먼저 모아요. ${left}개 남았어요.`, '확인', closeUI); }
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
      if (r?.revealed) ui.markRevealed(revealHit());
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
    if (r?.revealed) ui.markRevealed(revealHit());
    if (!r?.ok) { lurk(); return { ok: false }; }
    if (r.review) return reviewNext();
    if (!r.next) solved(r);
    return { ok: true, next: r.next, reward: rewardText() };
  }, closeUI, action);
}
let developT = null;
// ---------- 기차 탑승 · 마무리 ----------
const BOARD_TEXT = { 'need-clues': n => `기차표 조각 ${n}/8개예요. 서로 다른 조각 8개가 필요해요.`, 'need-flag:finalPrep': () => '역 안의 승차 준비 서류함을 먼저 정리해요.', 'need-flag:npc': () => '아직 표가 없어요. 매표소의 매표원에게 표를 받아요.' };
let ending = null;
function board() {
  const r = tryExit(game);
  if (r !== 'escaped') { openUI(); return ui.message('기차', (BOARD_TEXT[r] || (() => '아직 탈 수 없어요.'))(pieces(game)), '확인', closeUI); }
  sfx.open(); sfx.train(); // 문 닫힘 → 기적·출발 (한 번)
  ending = { t: 0, t0: performance.now() };
}
function endingStep(dt) { // 문이 닫히고 → 창밖 마을이 멀어짐
  ending.t += dt;
  const it = interiors.station;
  if (ending.t < 1.2) {
    it.trainDoor.position.z = 1.32 * Math.min(1, ending.t / .82);
    return;
  }
  if (!ending.outside) {
    ending.outside = true; it.g.visible = false; outdoor.visible = true; scene.background = new THREE.Color(lightAt(hourAt(playMinutes(performance.now()))).sky);
    $('trainWindow').classList.add('on');
  }
  const k = Math.min(1, (ending.t - 1.2) / 3.5);
  camera.position.set(56 + k * 6, 3 + k * 11, 41 + k * 8); camera.rotation.set(-0.05 - k*.42, Math.PI / 2 - 0.15 - k*.47, 0);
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
  if (r.ok) { Object.assign(bike, { x: P.x, z: P.z, yaw: camera.rotation.y, v: 0, lean: 0 }); sfx.bell(); warn('자전거를 탔어요! 앞으로 밀면 페달, 뒤로 당기면 브레이크', 2.4); return updateStatus(); }
  if (r.reason === 'inside') warn('자전거는 밖에서만 탈 수 있어요.', 1.8);
  else if (r.reason === 'narrow') warn(r.spot ? `여기는 좁아요. ${Math.round(Math.hypot(r.spot.x - P.x, r.spot.z - P.z) * 10) / 10}m쯤 넓은 곳에서 타요.` : '여기는 좁아서 탈 수 없어요.', 2.2);
}

// ---------- 바라보는 대상 ----------
const face = () => { const y = camera.rotation.y; return [-Math.sin(y), -Math.cos(y)]; };
function lookTarget() {
  const [fx, fz] = face(); let best = null, bd = Infinity;
  const consider = (t, x, z, range) => { if (!sameSpace(INTERIORS[town.place],P,x,z)) return; const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz); if (d < range && d < bd && (d < 0.5 || (dx * fx + dz * fz) / d > 0.6)) { best = t; bd = d; } };
  if (town.place === 'out') {
    for (const b of BUILDINGS) if (b.enter) { const p = doorPoint(b); consider({ kind: 'door', b }, p.x, p.z, 2.0); }
    if (town.bike.riding) return best ? { kind: 'dismount', b: best.b } : null;
    for (const n of neighborsOutside) consider(n,...n.at,2.1);
    consider(FRIEND_NPC, friend.x, friend.z, 2.1);
    if (eve.canPet()) consider({ kind: 'eve' }, eve.x, eve.z, EVE.petRange); // [6-D] 쓰다듬기 (문보다 가까우면 우선)
    if (town.tiffin.at?.place === 'out') consider({ kind: 'tiffin' }, town.tiffin.at.x, town.tiffin.at.z, TIFFIN.pick);
    return best;
  }
  const I = INTERIORS[town.place];
  // Both the token and its source remain usable from the original solving position.
  for (const o of game.objects) {
    if(o.room!==town.place || o.picked)continue;
    const token=markers[o.id]?.token;
    if(token) consider(o,token.position.x,token.position.z,1.65);
  }
  if (best) return best; // 바닥 재료가 가까운 NPC나 출구에 가려지지 않게 함
  consider({ kind: 'exit' }, I.door, I.d, 1.6);
  for (const o of game.objects) if (o.room === town.place && !(o.kind === 'furniture' ? o.picked : o.solved)) consider(o, o.x, o.z, o.kind === 'furniture' ? 1.4 + Math.max(o.size[0], o.size[1]) / 2 : 1.4);
  for (const n of npcsIn(town.place)) consider(n, n.at[0], n.at[1], 2.0);
  if (town.tiffin.at?.place === town.place) consider({ kind: 'tiffin' }, town.tiffin.at.x, town.tiffin.at.z, TIFFIN.pick);
  if (I.train && P.x > I.split) consider({ kind: 'train' }, TRAIN_DOOR.x, TRAIN_DOOR.z, 1.6);
  return best;
}
// 대화: 코가리개 아저씨는 퀴즈 풀기/나중에를 고름 (선택 퀴즈 — 필수 진행·조각·틀린 횟수와 무관, 오답에도 하트 그대로)
const bonusRnd = makeRng(seed ^ 0xb1c7);
function talkTo(npc) {
  openUI(); stats.talks++; const r = npc.role === 'friend' ? friendTalk(game, town) : talk(npc, game, town); updateStatus();
  if (!['bikeQuiz','healQuiz'].includes(r.offer)) return ui.message(r.title, r.text, '확인', closeUI);
  ui.message(r.title, r.text, '퀴즈 풀기', ()=>rewardQuiz(npc.id), ['나중에', closeUI]);
}
function bikeQuiz(){rewardQuiz('collector')}
function rewardQuiz(id){
  openUI();
  const q=nextTrivia(town,id,bonusRnd), st=town.npc[id];
  const again=()=>rewardQuiz(id), count=()=>st.solved?.length||0;
  const name=id==='doctor'?'간호사':'코가리개 아저씨';
  ui.askQuiz(name+' · 상식 퀴즈 '+count()+'/3',q,{},input=>{
    const result=answerTrivia(town,game,id,q,input);
    if(result==='wrong'){
      ui.message(name+' · '+count()+'/3','아쉬워요! 맞힌 개수는 그대로예요. 다른 문제에 도전해 봐요.','다른 문제',again,['나중에',closeUI]);
      return {ok:false};
    }
    if(result==='more')return {ok:true,reward:count()+'개 맞혔어요!',then:['다음 문제',again]};
    sfx.bell();updateStatus();
    return {ok:true,reward:result==='bike'?'세 문제를 맞혀 자전거를 받았어요! 밖에서 자전거 버튼(B)으로 타요.':'세 문제를 맞혀 하트를 1개 회복했어요!'};
  },closeUI);
}
function interact() {
  if (!canAct()) return;
  const t = lookTarget(); if (!t) return;
  if (t.kind === 'dismount') return toggleBike();
  if (t.kind === 'eve') return eve.pet(); // [6-D]
  if (t.kind === 'tiffin') return takeTiffin();
  if (t.kind === 'door') return go(t.b.id);
  if (t.kind === 'exit') return go('out');
  if (t.kind === 'train') return board();
  if (t.role) return talkTo(t);
  investigate(t);
}
$('act').addEventListener('click', e => { e.stopPropagation(); interact(); });
addEventListener('keydown', e => {
  keys.add(e.code);
  if (!controls.isLocked) return;
  if (e.code === 'KeyE' && !e.repeat) interact();
  if (e.code === 'KeyB' && !e.repeat) toggleBike();
});
// ---------- 철가방 ----------
const entrance = place => place === 'out' ? doorOutside(byId('chinese')) : interiorSpawn(place);
function useTiffin() {
  if (!canAct()) return;
  const t = town.tiffin;
  if (!t.owned) return;
  if (t.at) return warn(t.at.place === town.place ? '철가방은 내려놓았어요. 가까이 가서 주우면 다시 쓸 수 있어요.' : `철가방은 ${t.at.place === 'out' ? '동네 길' : byId(t.at.place).name}에 두었어요.`, 2.2);
  if (town.bike.riding) return warn('자전거에서 내린 뒤 내려놓아요.', 1.8);
  if (!canDrop(t)) return warn(`철가방은 ${Math.ceil(t.cooldownT)}초 뒤에 다시 쓸 수 있어요.`, 1.6);
  const [fx, fz] = face(), I = INTERIORS[town.place];
  const spot = placeSpot(boxesHere(), P, fx, fz, (x, z) => sameSpace(I, P, x, z));
  const n = dropTiffin(t, town.place, spot, chasers.filter(c => c.place === town.place));
  t.at.yaw = camera.rotation.y; // 앞문이 플레이어 쪽 (표시만)
  sfx.tiffin(); stats.tiffin++; updateStatus();
  warn(n ? '쨍그랑! 망태할배가 소리를 듣고 철가방 쪽으로 가요.' : '쨍그랑! 철가방을 내려놓았어요.', 2.4);
}
function takeTiffin() { if (pickTiffin(town.tiffin, town.place, P)) { sfx.pick(); updateStatus(); warn('철가방을 주웠어요. 다시 쓸 수 있어요.', 1.8); } }
addEventListener('keydown', e => { if (e.code === 'KeyG' && !e.repeat && controls.isLocked) useTiffin(); });
addEventListener('keydown', e => { // Q: 검댕 닦기 모드 (마우스 잠금이 풀린 상태에서도 받음)
  if (e.code === 'KeyQ' && !e.repeat && !TOUCH && soot.active && startTime && !pausedAt && !ui.isOpen() && !sack.active) soot.togglePc();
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
    mg.fillStyle = '#fff3dc'; const name=mapName(game, town, b.id);
    if ((b.id==='store'||b.id==='arcade') && name.includes(' ')) {
      name.split(' ').forEach((line,i)=>mg.fillText(line,cx,cz-5+i*10,23));
    } else mg.fillText(name,cx,cz);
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
  const hour=hourAt(playMinutes(now));
  updateClocks(hour);
  const L = lightAt(hour);
  if (town.place === 'out' || ending?.outside) { scene.background = new THREE.Color(L.sky); scene.fog.color.setHex(L.sky); }
  sun.intensity = L.sun; sun.color.setHex(L.sunColor); hemi.intensity = L.amb;
  for (const m of streetMaterials) {
    const warm = m.name === 'lamp' || m.name === 'pane' || m.name === 'glazing';
    const k = L.lamps;
    if (warm) m.color.setRGB(1+.65*k,1+.14*k,1-.52*k);
    else m.color.setRGB(1-.68*k,1-.59*k,1-.39*k);
  }
  return L;
}

// ---------- 루프 ----------
const actBtn = $('act'), promptEl = $('prompt'), timeEl = $('timeText');
let mapT = 0, bob = 0, chainD = 0;
const plr = { x: 0, z: 0, place: 'home' };
function frame(now) {
  const dt = Math.max(0, Math.min(WALK.maxDt, (now - last) / 1000)); last = now; // 계속하기 직후 rAF 시각이 더 이를 수 있음 → 음수 방지
  const active = canAct();
  plr.x = P.x; plr.z = P.z; plr.place = town.place; // 연탄 괴물·도깨비불·철수에 넘기는 플레이어 위치 (매 프레임 새 객체 안 만듦)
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
  if (sack.active && !pausedAt) sack.step(dt); // 미니게임 중: 이동·추격·충돌·다른 괴물 모두 멈춤
  if (ending) endingStep(dt);
  else if (active && riding) {
    const bx = bike.x, bz = bike.z;
    stepBike(outBoxes, bike, { pedal: iz, steer: ix }, dt, heightAt);
    const moved = Math.hypot(bike.x - bx, bike.z - bz) * Math.sign(bike.v || 1); // 실제 이동 거리 → 바퀴 회전 (둘레 2πr)
    for (const w of bikeG.wheels) w.rotation.x -= moved / BIKE_WHEEL_R;
    if (iz > 0 && (chainD += Math.abs(moved)) > 0.6) { chainD = 0; sfx.chain(); } // 페달 밟는 동안 체인 소리
    camera.rotation.y = bike.yaw; yawT = bike.yaw; camera.rotation.z = bike.lean;
    P.x = bike.x; P.z = bike.z;
  } else if (active) {
    camera.rotation.z = 0;
    const [fx, fz] = face(), rx = -fz, rz = fx;
    const mx = fx * iz + rx * ix, mz = fz * iz + rz * ix, m = Math.hypot(mx, mz);
    stepWalk(boxesHere(), P, { mx: m > 1 ? mx / m : mx, mz: m > 1 ? mz / m : mz, run }, dt);
    const was = Math.floor(bob / Math.PI);
    bob += Math.hypot(P.vx, P.vz) * dt * 5; // 실제 속도(막히면 0)만큼 흔들림·발소리
    if (Math.floor(bob / Math.PI) !== was) sfx.footstep(town.place === 'out' ? 'ground' : town.place === 'bath' ? 'tile' : 'wood', run ? 0.8 : 0.55);
  }
  bikeG.visible = riding && !ending;
  if (bikeG.visible) { bikeG.position.set(bike.x, heightAt(bike.x, bike.z), bike.z); bikeG.rotation.set(0, bike.yaw, bike.lean, 'YXZ'); }
  {
    const hr = hourAt(playMinutes(now)), evening = Math.max(0, Math.min(1, (hr - 19) / 1.75)); // 오후 7시부터 저녁 소리로
    if (trainHum) trainHum.vol = 0.3 + 0.7 * evening;
    sound.update({
      phase: !startTime ? 'idle' : game.escaped || game.hearts <= 0 || ending ? 'ended' : pausedAt ? 'paused' : 'play',
      ui: ui.isOpen() || sack.active, chase: chasers.some(c => c.mode === 'chase' && c.place === town.place), evening,
      listener: { x: P.x, y: 1.5, z: P.z, yaw: camera.rotation.y, room: town.place },
    });
  }
  if (!ending) {
    const y = town.place === 'out' ? heightAt(P.x, P.z) : 0;
    camera.position.set(P.x, y + (riding ? BIKE.eye : WALK.eye) + (riding ? 0 : Math.sin(bob) * 0.025), P.z);
  }
  interiors[town.place]?.animate(dt);
  if(town.place==="out" && Math.hypot(P.x-20.5,P.z-35.7)<10) updateShop(now/1000);
  if (developT) { developT.t += dt; developT.m.material.opacity = Math.min(1, developT.t / 3); if (developT.t > 3) developT = null; }
  // 추격 (문제·대화 중 감지·피해 없음, 안전지대 제외, 출입 직후 보호)
  if (startTime && !pausedAt && !game.escaped && game.hearts > 0 && !town.transit && !ending && !sack.active) {
    const sheltered = ui.isOpen();
    if (!wasSheltered && sheltered) for (const c of chasers) backOff(c, { place: town.place, x: P.x, z: P.z }, gridOf, rnd); // 문제·대화 창 열림 → 물러남
    if (wasSheltered && !sheltered) protectAfterUI(); // 정답판처럼 closeUI를 거치지 않는 창도 포함
    wasSheltered = sheltered;
    if (active) { // PC 포인터 잠금이 돌아올 때까지 추격과 보호 시간은 멈춰 둠
      const contacts = [];
      for (const c of chasers) {
        const hit = stepChaser(c, { player: { place: town.place, x: P.x, z: P.z }, grid: gridOf, rnd, sheltered }, dt);
        if (hit) contacts.push(c);
        if (c.follow && c.follow.to === town.place && !c.follow.told && c.follow.t <= FOLLOW.warnAt) { // 들어오기 직전 예고
          c.follow.told = true; warn('문밖에서 무거운 발소리가 다가와요…', 2.4);
          [0, 0.55, 1.1].forEach((a, i) => setTimeout(() => sfx.step(0.35 + i * 0.2, 0), a * 1000));
        }
      }
      if (outdoor.visible) { const was = chasers.map(c => c.distractT); eve.step(dt, contacts); chasers.forEach((c, i) => { if (!was[i] && c.distractT) stats.eveSaves++; }); }
      // 도깨비불 (저녁)
      const ev = wisp.step(dt, plr, isEvening(hourAt(playMinutes(now))));
      if (ev === 'appear') sfx.wispChime();
      if (ev === 'reveal') {
        stats.wisp++;
        sfx.wispLaugh(); let heard = 0;
        for (const c of chasers) if (c.place === 'out' && Math.hypot(c.x - wisp.x, c.z - wisp.z) <= WISP.hear && lureTo(c, { place: 'out', x: wisp.x, z: wisp.z }, WISP.search, 0.9)) heard++;
        warn(heard ? '히히히! 도깨비불이었어요. 가짜 조각이에요! 웃음소리를 듣고 망태할배가 이쪽으로 와요!' : '히히히! 도깨비불이었어요. 진짜 기차표 조각이 아니에요!', 3);
      }
      if (briq.step(dt, plr, !isEvening(hourAt(playMinutes(now))), soot.active)) { // 연탄 괴물: 검댕만 (하트 그대로)
        soot.splat(); sfx.soot(); stats.soot++; updateStatus();
        warn(TOUCH ? '연탄 괴물과 부딪혀 검댕이 묻었어요! 손가락으로 문질러 닦아요.' : '연탄 괴물과 부딪혀 검댕이 묻었어요! Q를 누르고 마우스로 문질러 닦아요.', 3);
      }
      if (invuln > 0) {
        invuln = Math.max(0, invuln - dt);
        hitGuard = Math.max(0, hitGuard - dt);
      } else {
        const hit = contacts.find(c => !c.distractT); // 이브가 막아 준 추격자는 제외
        if (hit) takeHit(hit);
      }
    }
    guardHud(hitGuard > 0 ? invuln : 0); // 붙잡힌 뒤·문제 창 닫은 뒤 보호 표시 (출입 직후의 짧은 보호는 표시 안 함)
  }

  soot.step(dt);
  if (outdoor.visible && !pausedAt && !sack.active && startTime) friend.step(dt, plr, ui.isOpen());
  if (outdoor.visible) {
    cheolsu.root.position.set(friend.x, heightAt(friend.x, friend.z), friend.z); cheolsu.root.rotation.y = friend.yaw;
    cheolsu.pose(active || ui.isOpen() ? dt : 0, friend);
    friendTag.visible = active && Math.hypot(friend.x - P.x, friend.z - P.z) < 4.5;
  }
  wispMesh.visible = town.place === 'out' && wisp.alpha > 0 && !ending;
  if (wispMesh.visible) {
    wispMesh.position.set(wisp.x, heightAt(wisp.x, wisp.z) + wisp.y - 0.3, wisp.z); wispMesh.lookAt(camera.position.x, wispMesh.position.y, camera.position.z);
    const rv = wisp.mode === 'reveal', k = rv ? Math.min(1, wisp.t / 0.6) : 0;
    for (const m of wispMats) m.opacity = wisp.alpha;
    wispFx.piece.material.opacity = wisp.alpha * (1 - k); wispFx.piece.scale.set(0.44 * (1 - 0.6 * k), 0.22 * (1 - 0.6 * k), 1); // 정체를 드러내면 조각이 타 없어짐
    wispFx.halo.material.opacity = wisp.alpha * (0.32 + 0.1 * Math.sin(now * 0.006)) * (rv ? 1.5 : 1); wispFx.halo.scale.setScalar(rv ? 1.3 + 0.9 * k : 1.3);
    const flash = rv ? Math.min(1, wisp.t / 1.25) : 0;
    wispFx.burst.visible = flash > 0 && flash < 1;
    wispFx.burst.material.opacity = Math.sin(Math.PI * flash);
    wispFx.burst.material.rotation = flash * 1.4;
    wispFx.burst.scale.setScalar(.62 + flash * 1.35);
    wispMesh.tick(active ? dt : 0);
  }
  if (active) tickTiffin(town.tiffin, dt);
  { const at = town.tiffin.at; tiffinMesh.visible = !!at && at.place === town.place && !town.transit && !ending; if (tiffinMesh.visible) { tiffinMesh.position.set(at.x, at.place === 'out' ? heightAt(at.x, at.z) : 0, at.z); tiffinMesh.rotation.y = at.yaw || 0; } }
  briqMesh.visible = town.place === 'out' && !briq.gone && !ending;
  if (briqMesh.visible) {
    briqMesh.position.set(briq.x, heightAt(briq.x, briq.z), briq.z); briqMesh.rotation.y = briq.yaw;
    const fading = briq.alpha < 1; for (const m of briqMats) { m.transparent = fading; m.opacity = briq.alpha; }
    briqMesh.tick(active ? dt * (briq.state === 'idle' ? 0.5 : 1) : 0);
  }
  updateMotionStates(active ? dt : 0);
  if (outdoor.visible) {
    walkCat(active ? dt : 0,getMotionState(eve));
    for (let i=1;i<neighbors.length;i++) neighbors[i].tick(dt,i===1 ? null : P);
  }
  for (const c of chasers) { c.mesh.visible = c.place === town.place && !c.follow && !ending; c.mesh.position.set(c.x, (c.place === 'out' ? heightAt(c.x, c.z) : 0), c.z); c.mesh.rotation.y = c.yaw || 0; poseChaser(c,active && c.mesh.visible ? dt : 0,P,getMotionState(c)); }
  // 표시
  streetLabels.forEach((tag,i)=>{
    const [x,z]=neighborsOutside[i].at;
    tag.visible=active && town.place==='out' && Math.hypot(x-P.x,z-P.z)<4.5;
  });
  const t = active ? lookTarget() : null;
  heart.visible = t?.kind === 'eve';
  if (heart.visible) heart.position.y = .59 + .014*Math.sin(now*.004);
  updateMarkers(now);
  let label = '조사하기';
  if (t?.kind === 'dismount') label = '입구 · 자전거 내리기';
  else if (neighborsOutside.includes(t) || t === FRIEND_NPC) label = t.label+' · 말 걸기';
  else if (t?.kind === 'eve') label = '쓰다듬기'; else if (t?.kind === 'tiffin') label = '철가방 줍기'; else if (t?.kind === 'door') label = `들어가기`; else if (t?.kind === 'exit') label = '나가기'; else if (t?.kind === 'train') label = '기차 타기'; else if (t?.role) label = '말 걸기'; else if (t?.kind === 'furniture' && t.solved && !t.picked) label = t.item+' 줍기';
  actBtn.textContent = label; actBtn.style.display = t && TOUCH ? 'block' : 'none';
  const hint = t ? `E · ${label}${t.kind === 'door' || t.kind === 'dismount' ? ` (${t.b.name})` : ''}` : '';
  promptEl.textContent = hint; promptEl.style.display = hint && !TOUCH ? 'block' : 'none';
  if (warnT > 0 && (warnT -= dt) <= 0) warnEl.style.opacity = 0;
  if (startTime && (lightT -= dt) <= 0) { lightT = 0.5; const L = applyLight(now); $('floorTag').textContent = `${clockText(hourAt(playMinutes(now)))} · ${placeName(town.place)}`; void L; }
  if (startTime && (mapT -= dt) <= 0) { mapT = 0.15; drawMap(); }
  if (startTime && !game.escaped && game.hearts > 0) { const s = Math.floor(((pausedAt || now) - startTime) / 1000); timeEl.textContent = `탐색 시간 ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  if (!NORENDER && !sack.active) renderer.render(scene, camera); // 망태 속 화면이 다 가림
  requestAnimationFrame(frame);
}
// 객관식 오답을 다 골라 정답을 알려 줄 때: 하트 1개 (쉴드가 있으면 쉴드가 대신). 문제 창 안내 문구를 돌려줌
function revealHit() {
  if (game.shield) { hurt(game, 1); updateStatus(); return '쉴드가 대신 막아 줬어요.'; }
  sfx.hit(); const left = hurt(game, 1);
  $('hurt').animate([{ opacity: 1 }, { opacity: 0 }], 600); updateStatus();
  if (left <= 0) setTimeout(() => { openUI(); ui.result('lose', '하트를 모두 잃었어요', '문제를 차근차근 생각하며 다시 도전해요!', null, '다시 하기', () => (location.href = again(seed))); }, 1200);
  return '하트 1개가 줄었어요.';
}
// 망태할배에게 붙잡힘 (유효한 피격만 여기로 옴: 이브 보호·보호 시간·문제/대화·안전지대·전환·종료·미니게임 중은 이미 걸러짐)
// 쉴드 → 쉴드만 사라짐(분기 없음). 아니면 50%: 일반 피격(하트 1개) / 50%: 망태 탈출 미니게임
function takeHit(c) {
  invuln = hitGuard = PROTECT.afterHit; sendBack(c, grids.out); stats.hits++; // 붙잡은 뒤 바깥 제자리(멀리)로 물러남
  if (game.shield) { stats.shield++; hurt(game, 1); updateStatus(); return warn('쉴드가 막아 줬어요! 쉴드가 사라졌어요.', 2.4); }
  if (rollSack(sackRnd)) { stats.sack++; sfx.hit(); openUI(); return sack.open(); }
  stats.normal++;
  loseHeart('붙잡혔어요! 하트 1개를 잃었어요.', '너무 많이 붙잡혔어요.\n같은 동네에서 다시 도전해요!');
}
function loseHeart(text, loseText) {
  sfx.hit(); const left = hurt(game, 1);
  $('hurt').animate([{ opacity: 1 }, { opacity: 0 }], 600); updateStatus();
  if (left <= 0) { openUI(); ui.result('lose', '하트를 모두 잃었어요', loseText, null, '다시 하기', () => (location.href = again(seed))); }
  else warn(text);
}
function endSack(r) { // 성공: 피해 없음 / 실패: 하트 1개. 둘 다 망태할배는 이미 물러났고, 끝난 때부터 피격 후 보호 시간
  closeUI(); last = performance.now();
  invuln = hitGuard = PROTECT.afterHit;
  stats[r === 'win' ? 'sackWin' : 'sackLose']++;
  if (r === 'win') warn('망태에서 탈출했어요!', 2.4);
  else loseHeart('망태에서 못 빠져나왔어요. 하트 1개를 잃었어요.', '망태할배에게 너무 많이 붙잡혔어요.\n같은 동네에서 다시 도전해요!');
}
await buildInterior(START.place); showPlace(); applyLight(performance.now());
const NORENDER = params.has('debug') && params.has('norender');
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);

if (params.has('debug')) window.__s = {stats,skip: m => { startTime -= m * 60000; }, friend,cheolsu,wisp,useTiffin,tiffinMesh,talkTo,bikeQuiz,soot,briq,sack,takeHit,eve,game,town,P,bike,chasers,interiors,go,interact,lookTarget,investigate,setLook,camera,scene,renderer,board,markers};
