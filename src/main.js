import {walls,polish} from './interiors.js';
import * as THREE from 'three';
import { makePainting, makePlanter } from './gallery.js';
import { addAtticExhibits } from './attic-exhibits.js';
import { dressCorridor } from './attic-dress.js';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { generateLevel, isWall, makeRng } from './maze.js';
import { move, CELL } from './physics.js';
import { setupTouch } from './touch.js';
import { setupGame, answer, tryExit, clues, progress, hurt, MAX_HEARTS, needsAction, LETTERS, sealed, furnitureOf, pick, reward, DIFF } from './game.js';
import { THEMES } from './rooms.js';
import { makeBroom } from './broom.js';
import { makeRoomProp } from './room-props.js';
import { makeDust } from './dust.js';
import { makeBogus } from './bogus.js';
import { makeBogusDialogue, projectSpeech, placeSpeech } from './bogus-dialogue.js?v=armor';
import { makeCorridorOtter } from './corridor-otter.js';
import { corridorSight, pickCorridorSpawns } from './corridor-stroll.js';
import { makeArmor, makeBaton } from './armor.js';
import { armorPosition, armorQuestions } from './armor-challenge.js';
import * as sound from './sound.js';
import { initSoundPanel } from './sound-panel.js';
import { PROTECT } from './chase-tuning.js';
import { makeGuardHud } from './guard-hud.js';
import { trackMotion, updateMotionStates, getMotionState } from './motion-state.js'; // [6-D] 시각 상태
import { attachFpsHud } from './fps-hud.js';
import { buildModel, poseModel } from './models.js';
import { isCorrect } from './questions.js';
import { getConfig } from './session-config.js';
const { sfx } = sound;
import { walkable, flowField, createMonster, stepMonster, repelMonster, alertLurk, banish, doorOutside, MONSTER_HIT_RANGE } from './monster.js?v=armor';
import * as ui from './ui.js?v=attic-exhibits';
import { makeObject, makeTable, makeNote, makeSeal, makeDecor, makeSetRoom, makeRockingHorse, roomPoint } from './objects.js';
import { placeCreatures, webAt, stepDust, sweepDust, dustHit, stepMice, makeTrap, WEB_SLOW, DUST_HURT } from './creatures.js';
import { dollForDifficulty } from './doll-variants.js';
import { plushMaterial } from './doll-plush.js';
import { makeSquirrelDoll } from './doll-squirrel.js';
import { makeRabbitDoll } from './doll-rabbit.js';
import { makeFairyDoll } from './doll-fairy.js';

const EYE = 1.6, WALK = 3, RUN = 5.5;
const ACCEL = 15, DECEL = 30; // m/s²: 걷기 시작 약 0.2초, 놓으면 0.1초 안에 멈춤 (6-B)
const REPEL_RANGE = 3.4, BATON_COOLDOWN = 3000, BATON_THRUST = 360;
// 경사 지붕: z 방향으로 ROOF_P(m)마다 처마(ROOF_LOW)→용마루(ROOF_HIGH)→처마 반복
const ROOF_LOW = 3, ROOF_HIGH = 4.2, ROOF_P = 12;
const WALL_H = ROOF_HIGH + 0.3; // 벽은 지붕까지 닿도록 (지붕 위로 나온 부분은 안 보임)
const BULB_Y = 2.55;
const TOUCH = matchMedia('(pointer: coarse)').matches; // 태블릿·휴대폰
const LOOK_SPEED = 0.005; // 터치 드래그 1px당 회전(rad)
const MAX_PITCH = Math.PI / 4; // 위아래 시점은 ±45°까지 (방향 감각을 잃지 않게)
if (TOUCH) document.body.classList.add('touch');

// 시작 화면(launcher.js)이 검증한 설정으로만 만듦: 단원 팩·난이도·시드 (샘플 문제로 대신하지 않음)
const cfg = getConfig();
const seed = cfg.seed;
const params = new URLSearchParams(location.search); // debug·norender 확인용
const lv = generateLevel(seed);
document.getElementById('hud').textContent = `seed ${seed}`;
const pack = cfg.pack;
const trivia = (await fetch('data/trivia.json').then(r => r.json()).catch(() => ({ questions: [] }))).questions; // 복도 상식 퀴즈

const diff = cfg.diff; // 학생이 고른 난이도 (hard·mid·easy)
const game = setupGame(lv, pack, seed, diff, { gameTheme: cfg.gameTheme, scope: cfg.scope }); // 문항 수는 테마·범위 설정(learning.js)
// 다시 하기: 단원·난이도는 그대로 두고 맵(seed)만 정함 (없으면 새 맵)
const again = s => { const q = new URLSearchParams(location.search); s ? q.set('seed', s) : q.delete('seed'); return `${location.pathname}?${q}`; };
const doll = dollForDifficulty(diff);
const makeDoll = { squirrel: makeSquirrelDoll, rabbit: makeRabbitDoll, fairy: makeFairyDoll }[doll.id];
const dollIcon = doll.id ? `doll-${doll.id}` : 'doll';

// ---------- 렌더러 · 씬 ----------
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('view'), antialias: true });
attachFpsHud(renderer); // &fps=1 일 때만 성능 표시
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

// 방을 둘러싼 벽 = 나무 판자, 그 밖의 복도 벽(기둥) = 거친 콘크리트 → 방과 복도가 한눈에 구분됨
const roomWall = (x, y) => lv.rooms.some(r => x >= r.x - 1 && x <= r.x + r.w && y >= r.y - 1 && y <= r.y + r.h);
const visible = { wood: [], concrete: [] }; // 바닥과 맞닿은 벽 칸만 그림
for (let y = 0; y < lv.size; y++)
  for (let x = 0; x < lv.size; x++)
    if (isWall(lv, x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !isWall(lv, x + dx, y + dy)))
      visible[roomWall(x, y) ? 'wood' : 'concrete'].push([x, y]);
const m = new THREE.Matrix4();
for (const [kind, map] of [['wood', wallTex], ['concrete', tex('concrete', 1, WALL_H / CELL)]]) { // 06-keyring.md: 3m×3m마다 반복
  const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL, WALL_H, CELL), new THREE.MeshLambertMaterial({ map }), visible[kind].length);
  visible[kind].forEach(([x, y], i) => walls.setMatrixAt(i, m.makeTranslation((x + .5) * CELL, WALL_H / 2, (y + .5) * CELL)));
  scene.add(walls);
}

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

// ---------- 방탈출 오브젝트 (src/objects.js: docs/design/02-objects.md 모형과 벽 배치) ----------
lv.solids = [];
const models = game.objects.map(o => {
  const m = makeObject(o, lv.rooms[o.room], CELL);
  scene.add(m.group);
  lv.solids.push(m.solid);
  return m;
});
// 방 컨셉 (08): 깔개·벽 장식·주등 + 메인 오브젝트 봉인 받침 (가구에서 주운 재료가 놓임)
const seals = {};
let horse = null; // 놀이방 흔들 목마
for (const o of game.objects.filter(o => o.theme && o.kind !== 'furniture')) {
  scene.add(makeDecor(THEMES[o.theme], lv.rooms[o.room], CELL));
  if (o.theme === 'playroom') { // 놀이방 가운데 흔들 목마 (장식, 천천히 흔들림)
    const h = makeRockingHorse(), r = lv.rooms[o.room], p = roomPoint(r, CELL, 7.5, 7.2);
    h.group.position.set(p.x, 0, p.z);
    h.group.rotation.y = Math.atan2(p.rx, p.rz) + 0.5;
    h.group.scale.setScalar(1.3);
    scene.add(h.group);
    lv.solids.push({ x: p.x, z: p.z, r: 0.75 });
    horse = h.rock;
  }
  const s = makeSeal(furnitureOf(game, o).length, models[o.id], o.kind === 'key' ? 'key' : o.look || o.mode);
  scene.add(s.group);
  if (s.solid) lv.solids.push(s.solid);
  seals[o.id] = s;
}
for (const [type, kind] of [['start', 'start'], ['final', 'exit']]) { // 09: 시작 방·탈출 방 소품
  const set = makeSetRoom(kind, lv.rooms.find(r => r.type === type), CELL);
  scene.add(set.group);
  lv.solids.push(...set.solids);
}
for (const [index, room] of lv.rooms.entries()) {
  const theme = game.objects.find(o => o.room === index && o.kind !== 'furniture')?.theme ?? room.type;
  scene.add(walls(room,CELL,theme,WALL_H));
  const prop = makeRoomProp(theme, room, CELL);
  scene.add(prop.group);
  lv.solids.push(...prop.solids);
}
// 정답을 맞히면 문·뚜껑·걸쇠가 돌아감 (frame에서 조금씩)
const opening = [];
// a: { pivot, axis, to(도) } 회전 | { pivot, pos, to(m) } 이동 | { pivot, prop, to } 값 (배열도 가능)
const animate = a => [].concat(a || []).forEach(x => opening.push(x.pos || x.prop ? x : { ...x, to: THREE.MathUtils.degToRad(x.to) }));
function openModel(o) { animate(models[o.id].solve()); }
let doorUnlocked = false; // 탈출 문에 열쇠를 썼는지

// ---------- 줍는 아이템: 시작 방에 손전등과 인형 ----------
// docs/design/03-creatures.md 치수·색
const lam = color => new THREE.MeshLambertMaterial({ color });
const decalTex = name => { const t = new THREE.TextureLoader().load(`assets/decals/${name}.png`); t.colorSpace = THREE.SRGBColorSpace; return t; };
function itemMesh(item) {
  if (item === 'broom') return makeBroom();
  if (item === 'doll' && makeDoll) return makeDoll(plushMaterial);
  const g = new THREE.Group();
  const add = (geo, color, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(geo, lam(color)); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); g.add(m); return m; };
  if (item === 'flashlight') { // 0.10 × 0.10 × 0.27, 바닥에 눕힘
    add(new THREE.CylinderGeometry(0.034, 0.034, 0.2, 14), 0x403a35, 0, 0.05, 0, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.07, 14), 0xb89553, 0, 0.05, 0.135, Math.PI / 2);
    for(let i=0;i<6;i++)add(new THREE.CylinderGeometry(.036,.036,.009,16),0x24221e,0,.05,-.088+i*.022,Math.PI/2);
    add(new THREE.SphereGeometry(.012,12,8),0xac462d,0,.085,.059);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.04, 16), new THREE.MeshBasicMaterial({ color: 0xbb98ff }));
    lens.position.set(0, 0.05, 0.171);
    g.add(lens);
  } else if (item === 'mousetrap') { // 상자형 쥐덫 0.28 × 0.16 × 0.35 (다치지 않고 가두는 덫)
    for(let i=-2;i<=2;i++)add(new THREE.BoxGeometry(.009,.004,.204),0x71452a,i*.038,.159,-.018);
    add(new THREE.BoxGeometry(0.28, 0.038, 0.35), 0x915f3b, 0, 0.019, 0);
    add(new THREE.BoxGeometry(0.24, 0.12, 0.28), 0xae794e, 0, 0.098, -0.02);
    g.userData.door = add(new THREE.BoxGeometry(0.15, 0.1, 0.02), 0xb89553, 0, 0.16, 0.13); // 열린 문(위로 들림)
    for (const x of [-0.081, 0.081]) add(new THREE.BoxGeometry(0.012, 0.11, 0.006), 0xf0c77f, x, 0.093, 0.122); // 입구 테두리 (07)
    add(new THREE.BoxGeometry(0.174, 0.012, 0.006), 0xf0c77f, 0, 0.148, 0.122);
  } else { // 버려진 인형 0.31 × 0.40 × 0.23, 앉은 자세
    add(new THREE.BoxGeometry(0.18, 0.18, 0.14), 0xd89d64, 0, 0.15, 0);
    const head = add(new THREE.SphereGeometry(0.085, 14, 10), 0xd8a875, 0, 0.31, 0);
    head.scale.z = 0.88;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.148, 0.148), new THREE.MeshLambertMaterial({ map: decalTex('doll-face'), transparent: true }));
    face.position.set(0, 0.31, 0.076);
    g.add(face);
    for (const x of [-0.12, 0.12]) add(new THREE.CylinderGeometry(0.03, 0.03, 0.11, 10), 0xd8a875, x, 0.17, 0, 0, Math.PI / 2 * Math.sign(x) * 0.6);
    for (const x of [-0.05, 0.05]) add(new THREE.CylinderGeometry(0.03, 0.03, 0.11, 10), 0xd8a875, x, 0.04, 0.08, Math.PI / 2);
    const scarf = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.08), lam(0x327d78));
    scarf.position.set(0, 0.235, 0.072);
    g.add(scarf);
  }
  return g;
}
const pickups = [];
function dropItem(item, x, z, y = 0, yaw = 0) {
  const mesh = itemMesh(item);
  if (lv.roomOf[Math.floor(z/CELL)*lv.size+Math.floor(x/CELL)]===0) {
    polish(mesh,item==="flashlight"?"metal":item==="doll"?"cloth":"wood");
  }
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  scene.add(mesh);
  pickups.push({ kind: 'pickup', item, x, z, mesh });
}
{ // 05-C: 시작 방 탁자 위에 손전등(왼쪽)과 인형(오른쪽)
  const t = makeTable(lv.rooms[0], CELL, dollIcon);
  scene.add(t.group);
  lv.solids.push(t.solid);
  for (const item of ['flashlight', 'doll']) dropItem(item, t.spots[item].x, t.spots[item].z, t.spots[item].y, t.group.rotation.y);
  for (const item of ['broom', 'mousetrap']) dropItem(item, t.spots[item].x, t.spots[item].z, 0, t.group.rotation.y); // 탁자 양옆 바닥
}
const ITEM_NAME = { flashlight: '손전등', doll: doll.name, broom: '빗자루', mousetrap: '쥐덫' };
const ITEM_HELP = {
  flashlight: '손전등 버튼(F)으로 켜고 꺼요. 보라색 빛으로 숨은 글씨를 비춰 봐요.',
  doll: '인형 버튼(G)으로 복도에 내려놓으면 괴물이 인형에게 다가가요. 그동안 다른 길로 피해요.',
  broom: '거미줄이나 먼지 괴물 앞에서 조사하기를 누르면 쓸어낼 수 있어요.',
  mousetrap: '쥐덫 버튼으로 복도에 놓아요. 근처 생쥐가 미끼에 끌려와 잡히면 가서 꺼내 줘요. 생쥐를 다치게 하지 않는 덫이에요.',
};
function pickUp(p, quick = false) { // quick: 복도에 내려놓았던 인형 — 창 없이 바로 주움 (사용자 요청 12-11: 창을 띄우면 괴물에게 잡힘)
  scene.remove(p.mesh);
  pickups.splice(pickups.indexOf(p), 1);
  game.items.add(p.item);
  sfx.pick();
  if (p.item === 'doll') { decoyFlow = null; placedDoll = null; }
  updateStatus();
  if (quick) return warn(`${ITEM_NAME[p.item]}${josa(ITEM_NAME[p.item])} 다시 주웠어요.`, 1.6);
  ui.message('주웠어요', `${ITEM_NAME[p.item]}${josa(ITEM_NAME[p.item])} 얻었어요.\n${ITEM_HELP[p.item]}`, '확인', closeUI);
}

// 손전등: 카메라에 붙은 자외선 빛
scene.add(camera);
const flash = new THREE.SpotLight(0xc4a8ff, 9, 12, 0.42, 0.5, 1.2); // 자외선 느낌의 연보라 빛 (세면 그림이 하얗게 날아감)
flash.position.set(0, -0.1, 0);
flash.target.position.set(0, 0, -1);
camera.add(flash, flash.target);
flash.visible = false;
function toggleFlash() { if (game.items.has('flashlight')) { flash.visible = !flash.visible; updateStatus(); } }

// 인형 내려놓기 → 괴물이 끌려감 (복도에 놓아야 효과)
let decoyFlow = null, placedDoll = null; // placedDoll: 내려놓은 인형 위치 (지도에 표시, 사용자 요청 12-11)
function placeDoll() {
  if (!game.items.has('doll')) return;
  game.items.delete('doll');
  camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
  let x = camera.position.x + fwd.x * 0.8, z = camera.position.z + fwd.z * 0.8;
  if (isWall(lv, Math.floor(x / CELL), Math.floor(z / CELL))) { x = camera.position.x; z = camera.position.z; }
  dropItem('doll', x, z);
  placedDoll = { x, z };
  const cx = Math.floor(x / CELL), cy = Math.floor(z / CELL);
  decoyFlow = monsterOk[cy * lv.size + cx] ? flowField(lv, monsterOk, cx, cy) : null;
  for (const e of monsters) e.m.decoyDone = false;
  updateStatus();
}

// ---------- 괴물 (src/monster.js: 복도만 다님, 퍼즐 방은 안전) ----------
const monsterOk = walkable(lv);
const [bogusSpawn, otterSpawn] = pickCorridorSpawns(lv, monsterOk);
const bogus = makeBogus(lv, monsterOk, seed, bogusSpawn);
const otter = makeCorridorOtter(lv, monsterOk, seed, otterSpawn);
scene.add(bogus.group, otter.group);
const showBogusDialogue = makeBogusDialogue(document.getElementById('bogusDialogue'), bogus, monsterOk, lv.size);
const NO_PATH = new Float32Array(lv.size * lv.size).fill(Infinity);
let toPlayer = NO_PATH, lurkFlow = null, flowT = 0, invuln = 0, wasSheltered = false;
const guardHud = makeGuardHud();
function protectAfterUI() {
  invuln = Math.max(invuln, PROTECT.afterUI);
}
// 큰 괴물 둘 (11-3d-quality.md 1차): 선생님 괴물(안경·양복·지시봉, 2.05m) · 털북숭이 거인(빅풋 느낌 독자 디자인, 2.3m). 관절 13개
function monsterRig(key) {
  const model = buildModel(key);
  scene.add(model.root);
  return { g: model.root, model, phase: 0 };
}
const first = createMonster(lv, monsterOk, makeRng(seed + 1));
const monsters = [ // 큰 괴물 둘 (사용자 요청 12-09). 오답이면 그 방 문에 더 가까운 하나만 찾아옴, 인형에는 둘 다 끌림
  { kind: 'repel', m: first, rig: monsterRig('teacher'), last: 'wander', name: '선생님 괴물' },
  { kind: 'repel', m: createMonster(lv, monsterOk, makeRng(seed + 2), first), rig: monsterRig('giant'), last: 'wander', name: '털북숭이 거인' },
];
const monster = first; // 검증 스크립트 호환
for (const e of monsters) trackMotion(e.m, 'attic-monster', e.rig.g, { maxSpeed: 3.4 }); // [6-D] 시각 상태 (선생님 괴물·털북숭이 거인)
// 이동 거리에 맞춰 보폭을 계산하고 순간 이동은 제외한다.
function poseMonster({ m, rig }, dt) {
  const st = m.state, watching = st === 'decoy' && m.t <= 8, standing = !!m.repel || (st === 'lurk' && lurkFlow?.[m.cy * lv.size + m.cx] === 0);
  const state = watching ? 'doll' : st === 'chase' ? 'run' : 'walk';
  const distance = Math.hypot(m.x - (rig.x ?? m.x), m.z - (rig.z ?? m.z));
  rig.x = m.x;
  rig.z = m.z;
  const moving = !watching && !standing && distance > 0 && distance < .5;
  const stride = state === 'run' ? 2.12 : 1.26;
  if (moving) rig.phase += distance * Math.PI * 2 / stride;
  poseModel(rig.model, state, rig.phase, dt, moving, getMotionState(m).state);
}
function lurkAt(o) { // 오답 → 그 방 문에 더 가까운 괴물 하나가 찾아옴
  const d = doorOutside(lv.rooms[o.room]);
  lurkFlow = flowField(lv, monsterOk, d.x, d.y);
  const near = monsters.reduce((a, b) => (lurkFlow[b.m.cy * lv.size + b.m.cx] < lurkFlow[a.m.cy * lv.size + a.m.cx] ? b : a));
  alertLurk(near.m);
}
const warnEl = document.getElementById('warn');
let warnT = 0;
function warn(text, sec = 2.5) { warnEl.textContent = text; warnEl.style.opacity = 1; warnT = sec; }
function updateMonster(dt, sheltered) {
  flowT -= dt;
  if (sheltered) {
    toPlayer = NO_PATH;
    flowT = 0;
  } else if (flowT <= 0) {
    flowT = 0.25;
    const px = Math.floor(camera.position.x / CELL), py = Math.floor(camera.position.z / CELL);
    toPlayer = monsterOk[py * lv.size + px] ? flowField(lv, monsterOk, px, py) : NO_PATH;
  }
  for (const e of monsters) {
    const { m, rig } = e;
    if (sheltered && m.state === 'chase') { m.state = 'wander'; m.t = 0; }
    const repelled = !!m.repel;
    stepMonster(m, dt, { lv, ok: monsterOk, toPlayer, lurkFlow, decoyFlow, avoid: quietFlow });
    if (m.state !== e.last) {
      if (m.state === 'chase') warn('무언가 쫓아와요! 달려요!');
      if (m.state === 'lurk') warn('문밖에서 발소리가 들려요…');
      if (m.state === 'decoy') warn(`${e.name}이 인형에게 다가가요.`); // 두 이름 모두 받침으로 끝남
      e.last = m.state;
    }
    rig.g.position.set(m.x, 0, m.z);
    if (m.yaw !== undefined) {
      const delta = m.yaw - rig.g.rotation.y;
      rig.g.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-13 * dt));
    }
    if (!sheltered && !repelled && invuln <= 0 && Math.hypot(m.x - camera.position.x, m.z - camera.position.z) < MONSTER_HIT_RANGE) {
      banish(m, { lv, toPlayer });
      takeHit(1, `${e.name}에게 붙잡혔어요!`);
    }
  }
  updateMotionStates(dt);
  for (const e of monsters) poseMonster(e, dt);
  if (monsters.every(e => e.m.decoyDone)) decoyFlow = null;
  nearSignal(dt);
}
// 괴물 접근 신호 (사용자 요청 12-09): 복도로 6칸 안이면 화면 가장자리가 어두워지고 발소리가 커지고 빨라짐. 괴물 쪽 귀에서 더 크게
const nearEl = document.getElementById('near'), NEAR = 6;
let nearLevel = 0, stepT = 0;
function nearSignal(dt) {
  let best = null, bd = Infinity;
  for (const { m } of monsters) { const d = toPlayer[m.cy * lv.size + m.cx]; if (d < bd) { bd = d; best = m; } } // 학생이 방 안이면 모두 Infinity → 신호 없음
  const level = bd <= NEAR ? 1 - Math.max(0, bd - 1) / NEAR : 0;
  nearLevel += (level - nearLevel) * Math.min(1, dt * 3);
  nearEl.style.opacity = (nearLevel * 0.9).toFixed(3);
  if (level <= 0 || (stepT -= dt) > 0) return;
  stepT = 0.75 - 0.4 * level;
  camera.getWorldDirection(fwd);
  const dx = best.x - camera.position.x, dz = best.z - camera.position.z, len = Math.hypot(dx, dz) || 1;
  sfx.step(level, Math.max(-1, Math.min(1, (dx * -fwd.z + dz * fwd.x) / len))); // 오른쪽 = (-앞.z, 앞.x)
}
initSoundPanel();
// 객관식 오답을 다 골라 정답을 알려 줄 때: 하트 1개 (쉴드가 있으면 쉴드가 대신). 문제 창 안내 문구를 돌려줌
function revealHit() {
  if (game.shield) { hurt(game, 1); updateStatus(); sfx.clack(); return '쉴드가 대신 막아 줬어요.'; }
  sfx.hit(); const left = hurt(game, 1);
  document.getElementById('hurt').animate([{ opacity: 1 }, { opacity: 0 }], 600); updateStatus();
  if (left <= 0) setTimeout(() => { openUI(); ui.result('lose', '하트를 모두 잃었어요', '문제를 차근차근 생각하며 다시 도전해요!', null, '다시 하기', () => (location.href = again(seed))); }, 1200);
  return '하트 1개가 줄었어요.';
}
// 피격 공통: 하트 감소, 빨간 테두리, 0이면 다시 도전
function takeHit(amount, text) {
  invuln = 2;
  if (game.shield) { hurt(game, amount); updateStatus(); sfx.clack(); return warn('쉴드가 막아 줬어요! 쉴드가 사라졌어요.', 2.4); }
  sfx.hit();
  const left = hurt(game, amount);
  document.getElementById('hurt').animate([{ opacity: 1 }, { opacity: 0 }], 600); // 04-ui.md: #D38455 테두리 18px, 0.6초
  updateStatus();
  if (left <= 0) {
    openUI();
    ui.result('lose', '하트를 모두 잃었어요', '괴물에게 너무 많이 붙잡혔어요.\n같은 다락방에서 다시 도전해요!', null, '다시 하기',
      () => (location.href = again(seed)));
  } else warn(`${text} 하트 ${amount === 1 ? '1개' : '반 개'}를 잃었어요.`);
}

// ---------- 3-1: 거미줄·거미, 먼지 괴물, 생쥐·쥐구멍 (src/creatures.js, 03-creatures.md) ----------
const cr = placeCreatures(lv, monsterOk, seed);
const armorSpot = armorPosition(lv, monsterOk, cr);
const armor = armorSpot ? { ...armorSpot, ...makeArmor(), kind: 'armor' } : null;
if (armor) {
  armor.group.position.set(armor.x, 0, armor.z);
  armor.group.rotation.y = armor.yaw;
  scene.add(armor.group);
  lv.solids.push({ x: armor.x, z: armor.z, r: 0.42 });
}
const webWallTex = decalTex('web-wall'), webFloorTex = decalTex('web-floor'); // 07-creatures-polish.md
const NB = [[1, 0], [-1, 0], [0, 1], [0, -1]];
for (const w of cr.webs) { // 벽에 걸린 줄 1.05 × 0.85 + 바닥 줄 0.85 × 0.55
  const cx = w.cell % lv.size, cy = Math.floor(w.cell / lv.size);
  const dir = NB.find(([dx, dy]) => isWall(lv, cx + dx, cy + dy)) || [0, 1];
  const g = new THREE.Group();
  g.position.set(w.x + dir[0] * 1.49, 0, w.z + dir[1] * 1.49);
  g.rotation.y = Math.atan2(-dir[0], -dir[1]);
  const mat = new THREE.MeshBasicMaterial({ map: webWallTex, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const fmat = new THREE.MeshBasicMaterial({ map: webFloorTex, transparent: true, opacity: 0.75, depthWrite: false }); // 바닥 줄은 길을 가리지 않게 연하게
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.85), mat); wall.position.set(0.3, 1.1, 0.01);
  const floorW = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.55), fmat); floorW.rotation.x = -Math.PI / 2; floorW.position.set(-0.2, 0.01, 0.6);
  const spider = new THREE.Group(); // 거미 0.23 × 0.10 × 0.24
  const sb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), lam(0x504741)); spider.add(sb);
  const sh = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), lam(0x504741)); sh.position.y = 0.065; spider.add(sh);
  for (let k = 0; k < 8; k++) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.018, 0.026), lam(0x68605a)); const s = k < 4 ? -1 : 1; leg.position.set(s * 0.07, (k % 4 - 1.5) * 0.03, 0); leg.rotation.z = s * 0.3; spider.add(leg); }
  spider.position.set(0.3, 1.2, 0.03);
  g.add(wall, floorW, spider);
  scene.add(g);
  Object.assign(w, { kind: 'web', group: g, mat, fmat, spider, phase: Math.random() * 6 });
}
cr.dusts.forEach((d, index) => {
  const puppet = makeDust(index === 1);
  puppet.mesh.position.set(d.x, 0, d.z);
  scene.add(puppet.mesh);
  Object.assign(d, puppet, { kind: 'dust' });
});
// 생쥐 여러 마리 (11-3d-quality.md 2차 모형) · 쥐덫은 하나(놓았다 다시 가져가 또 씀)
const mouseMeshes = new Map();
const mouseMesh = mo => {
  if (!mouseMeshes.has(mo)) { const md = buildModel('mouse'); scene.add(md.root); mouseMeshes.set(mo, md.root); }
  return mouseMeshes.get(mo);
};
let trap = null, trapMesh = null;
function placeTrap() { // 아이템 버튼: 지금 서 있는 복도 칸 바로 앞에 쥐덫
  if (!game.items.has('mousetrap')) return;
  camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
  const x = camera.position.x + fwd.x * 0.7, z = camera.position.z + fwd.z * 0.7, cell = Math.floor(z / CELL) * lv.size + Math.floor(x / CELL);
  if (!monsterOk[cell]) return warn('쥐덫은 복도에 놓아요.', 2);
  game.items.delete('mousetrap');
  trap = Object.assign(makeTrap(lv, monsterOk, cell), { kind: 'trap', x, z });
  trapMesh = itemMesh('mousetrap');
  trapMesh.position.set(x, 0, z);
  trapMesh.rotation.y = Math.atan2(fwd.x, fwd.z);
  scene.add(trapMesh);
  updateStatus();
  warn('쥐덫을 놓았어요. 생쥐가 미끼에 끌려오면 잡혀요. 지도에 쥐덫이 보여요.', 2.6);
}
function takeTrap() { scene.remove(trapMesh); trap = trapMesh = null; game.items.add('mousetrap'); updateStatus(); }
const fade = []; // 거미줄 쓸기: 0.30초에 투명해짐
function sweepWeb(w) {
  w.alive = false;
  fade.push({ mat: w.mat, t: 0.3, from: 1 }, { mat: w.fmat, t: 0.3, from: 0.75 });
  animate([{ pivot: w.spider, pos: 'z', to: -0.12 }, { pivot: w.spider, pos: 'x', to: 0.55 }]); // 벽 틈으로 (07)
  setTimeout(() => (w.spider.visible = false), 300);
  sfx.sweep();
  warn('거미줄을 걷어냈어요!', 1.5);
}
function puffs(x, z) { // 닿은 자리에 작은 먼지 3개가 낮게 가라앉음 (07)
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), lam(i % 2 ? 0xa29d8f : 0x82817b));
    p.position.set(x + (i - 1) * 0.12, 0.3, z + (i % 2) * 0.1);
    scene.add(p);
    animate({ pivot: p, pos: 'y', to: 0.02 });
    setTimeout(() => scene.remove(p), 400);
  }
}
let inWeb = false;
function updateCreatures(dt, now, sheltered) {
  const ctx = { lv, ok: monsterOk, toPlayer };
  for (const d of cr.dusts) {
    const x = d.x, z = d.z;
    stepDust(d, dt, ctx);
    const dx = d.x - x, dz = d.z - z;
    const distance = Math.hypot(dx, dz);
    d.mesh.position.set(d.x, 0, d.z);
    d.update(dt, d.state, distance, distance ? Math.atan2(dx, dz) : d.mesh.rotation.y);
    if (!sheltered && invuln <= 0 && d.state === 'roll' && Math.hypot(d.x - camera.position.x, d.z - camera.position.z) < 0.7) {
      puffs(d.x, d.z);
      dustHit(d, lv);
      takeHit(DUST_HURT, '먼지에 닿았어요 ·');
    }
  }
  for (const w of cr.webs) if (w.alive) { // 거미가 줄 근처를 천천히 돎
    w.phase += dt * 0.25;
    w.spider.position.set(0.3 + Math.cos(w.phase) * 0.3, 1.1 + Math.sin(w.phase) * 0.25, 0.03);
  }
  for (const f of fade) { f.t -= dt; f.mat.opacity = Math.max(0, f.t / 0.3) * f.from; }
  const pc = Math.floor(camera.position.z / CELL) * lv.size + Math.floor(camera.position.x / CELL);
  const nowIn = !!webAt(cr, pc);
  if (nowIn && !inWeb) warn(game.items.has('broom') ? '거미줄에 걸려 느려졌어요. 빗자루로 걷어낼 수 있어요.' : '거미줄에 걸려 느려졌어요.', 2);
  inWeb = nowIn;
  const got = stepMice(cr, dt, { ...ctx, trap });
  for (const mo of cr.mice) {
    const mesh = mouseMesh(mo);
    mesh.visible = mo.state === 'roam';
    if (mo.state === 'roam') { mesh.position.set(mo.x, 0, mo.z); if (mo.yaw !== undefined) mesh.rotation.y = mo.yaw; }
  }
  if (got) { animate({ pivot: trapMesh.userData.door, pos: 'y', to: 0.06 }); warn('쥐덫에 생쥐가 잡혔어요! 지도에서 쥐덫을 찾아가요.', 2.8); }
}
const CHEER = [ // 07-creatures-polish.md 응원 쪽지 문구
  '천천히 둘러보면 놓친 단서도 다시 찾을 수 있어요.',
  '어려운 문제는 아는 부분부터 하나씩 풀어 봐요.',
  '잠깐 숨을 고른 뒤 다음 단서를 찾아보면 어때요?',
  '정답판을 펼쳐 보면 다음에 할 일이 떠오를 거예요.',
  '작은 단서라도 이미 하나씩 잘 모아 가고 있어요.',
  '막히면 익숙한 방부터 한 번 더 둘러봐도 좋아요.',
];
function useOnCreature(t) { // 조사하기: 거미줄·먼지 괴물·쥐덫
  if (t.kind === 'web' || t.kind === 'dust') {
    if (!game.items.has('broom')) return ui.message(t.kind === 'web' ? '거미줄' : '먼지 괴물', '손으로는 치울 수 없어요.\n빗자루가 있으면 쓸어낼 수 있어요.', '확인', closeUI);
    closeUI();
    if (t.kind === 'web') sweepWeb(t); else { sweepDust(t); sfx.sweep(); warn('먼지를 쓸어냈어요!', 1.5); }
    return;
  }
  if (t.kind === 'trap') { // 쥐덫 수거: 생쥐가 잡혀 있으면 보상, 아니면 다시 가져가기
    if (!trap.mouse) return ui.message('쥐덫', '아직 생쥐가 잡히지 않았어요.\n쥐덫을 다시 가져갈까요?', '가져가기', () => { takeTrap(); closeUI(); }, ['그대로 두기', closeUI]);
    const text = rewardText(reward(game));
    updateStatus();
    sfx.pick();
    return ui.cheerNote(`생쥐를 풀어 주었더니 고맙다는 듯 쪽지를 두고 갔어요.\n"${CHEER[Math.floor(Math.random() * CHEER.length)]}"`, text, () => { takeTrap(); closeUI(); });
  }
}
// ---------- 복도 상식 퀴즈 (사용자 요청 12-09): 명화 액자·화분. 맞히면 보상 1번, 틀리면 30초 뒤 다른 문제 ----------
let paintingIndex = 0, planterIndex = 0;
let quietFlow = null; // 명화 액자·화분·전시(전축·그림) 창을 여는 동안: 학생 칸에서의 거리 → 괴물이 QUIET칸 안으로 오지 않음 (사용자 요청 12-17)
function quietHere() { // 창을 닫으면 closeUI에서 풀림
  const pc = Math.floor(camera.position.z / CELL) * lv.size + Math.floor(camera.position.x / CELL);
  quietFlow = monsterOk[pc] ? flowField(lv, monsterOk, pc % lv.size, Math.floor(pc / lv.size)) : null;
}
cr.quiz.forEach(q => {
  const [dx, dy] = q.dir;
  const painting = q.look === 'painting';
  const g = painting ? makePainting(paintingIndex++) : makePlanter(planterIndex++);
  const offset = painting ? 1.47 : 1.16;
  g.position.set(q.x + dx * offset, painting ? 1.55 : 0, q.z + dy * offset);
  g.rotation.y = Math.atan2(-dx, -dy);
  scene.add(g);
  Object.assign(q, { kind: 'quiz', mesh: g, done: false, cool: 0, front: { x: q.x + dx * 0.9, z: q.z + dy * 0.9 } });
});
const triviaLeft = [...trivia].sort(() => Math.random() - 0.5);
function corridorQuiz(o) {
  const title = o.look === 'painting' ? `${o.mesh.name} · 상식 퀴즈` : '화분 · 상식 퀴즈';
  if (o.done) return ui.message(title, '이미 보상을 받은 곳이에요.\n다른 명화 액자나 화분을 찾아봐요.', '확인', closeUI);
  const wait = Math.ceil((o.cool - performance.now()) / 1000);
  if (wait > 0) return ui.message(title, `${wait}초 뒤에 다른 문제로 다시 도전할 수 있어요.`, '확인', closeUI);
  o.q ||= triviaLeft.pop() || trivia[Math.floor(Math.random() * trivia.length)];
  if (!o.q) return closeUI();
  openUI();
  quietHere();
  ui.askQuiz(title, o.q, { twoStep: false }, input => {
    if (isCorrect(o.q, input)) { o.done = true; const r = rewardText(reward(game)); updateStatus(); return { ok: true, reward: r }; }
    o.cool = performance.now() + 30000; o.q = null; // 30초 뒤 다른 문제
    const quizBox = document.getElementById('panel').firstElementChild;
    setTimeout(() => {
      if (quizBox?.isConnected) { ui.close(); closeUI(); }
      warn('아쉬워요! 30초 뒤에 다른 문제로 다시 도전할 수 있어요.', 2.6);
    }, 900);
    return { ok: false };
  }, closeUI);
}
// 보상 문구 (game.reward 결과)
const rewardText = r => r === 'heart' ? `하트 1개를 받았어요. (${game.hearts}/${MAX_HEARTS})` : r === 'shield' ? '쉴드를 얻었어요! 괴물에 한 번 닿아도 막아 줘요.' : '하트와 쉴드가 이미 가득 차 있어요.';


function syncRecordAudio() {
  if (!recordAudio) return;
  recordAudio.muted = sound.isMuted();
  recordAudio.volume = sound.getVolume('bgm') * .74;
}

function playExhibitRecord() {
  recordAudio ||= new Audio(exhibits.track);
  syncRecordAudio();
  recordAudio.currentTime = 0;
  recordAudio.play().catch(() => warn('음원을 재생하지 못했어요. 전축을 다시 조사해 봐요.', 3));
}

function exhibitQuiz(exhibit) {
  const title = exhibit.title + ' · 상식 퀴즈';
  const isRecord = exhibit.id === 'record';
  quietHere();
  if (exhibit.quiz.passed) {
    if (isRecord) playExhibitRecord();
    return ui.message(exhibit.title, isRecord
      ? '〈Black or White〉를 다시 재생해요.'
      : `${exhibit.credit}\n\n이미 보상을 받았어요.`, '확인', closeUI);
  }
  return ui.askExhibitQuiz({
    title, credit: exhibit.credit, quiz: exhibit.quiz, onClose: closeUI,
    onPass: () => {
      if (isRecord) {
        playExhibitRecord();
        return '두 문제를 맞혔어요! 〈Black or White〉가 재생돼요.';
      }
      const text = rewardText(reward(game));
      updateStatus();
      return text;
    },
  });
}

// ---------- 갑옷 아저씨와 토벌봉 ----------
const armorSpeech = document.getElementById('armorDialogue'), speechPoint = new THREE.Vector3();
let baton = null, lastArmorQuestions = [];
function armorInSight(range) {
  const p = camera.position;
  return armor && Math.hypot(p.x - armor.x, p.z - armor.z) <= range &&
    corridorSight(monsterOk, lv.size, armor.x, armor.z, p.x, p.z);
}
function showArmorDialogue(enabled, dt) {
  if (!armor) return;
  const nearby = enabled && armorInSight(3.8);
  const dx = camera.position.x - armor.x, dz = camera.position.z - armor.z;
  const angle = Math.atan2(dx, dz) - armor.yaw;
  const yaw = nearby ? THREE.MathUtils.clamp(Math.atan2(Math.sin(angle), Math.cos(angle)), -0.52, 0.52) : 0;
  armor.head.rotation.y = THREE.MathUtils.lerp(armor.head.rotation.y, yaw, Math.min(1, dt * 7));
  if (armorSpeech) {
    if (nearby && !baton && projectSpeech(armor.speechAnchor, camera, speechPoint)) placeSpeech(armorSpeech, speechPoint);
    else armorSpeech.hidden = true;
  }
}
function equipBaton() {
  if (baton) return baton.color;
  const color = Math.random() < 0.5 ? 'blue' : 'pink';
  const mesh = makeBaton(color);
  mesh.scale.setScalar(0.72);
  mesh.visible = false;
  camera.add(mesh);
  baton = { color, mesh, usedAt: -Infinity, lift: 0 };
  sfx.pick();
  return color;
}
function armorQuiz() {
  openUI();
  const questions = armorQuestions(lastArmorQuestions);
  lastArmorQuestions = questions.map(q => q.id);
  ui.askArmorQuiz(questions, { onClose: closeUI, onPass: equipBaton, onRetry: armorQuiz });
}
function useBaton(monster, now) {
  const p = camera.position;
  const path = flowField(lv, monsterOk, Math.floor(p.x / CELL), Math.floor(p.z / CELL));
  repelMonster(monster, p, { lv, ok: monsterOk, toPlayer: path });
  baton.usedAt = now;
  sfx.sweep();
  warn('괴물을 밀쳐냈어요!', 1.25);
}
function poseBaton(now, dt, ready) {
  if (!baton) return;
  const { mesh, usedAt } = baton;
  const age = now - usedAt, swing = age < BATON_THRUST ? Math.sin(Math.PI * age / BATON_THRUST) : 0;
  baton.lift = THREE.MathUtils.lerp(baton.lift, ready || swing > 0 ? 1 : 0, Math.min(1, dt * 16));
  mesh.visible = baton.lift > 0.015;
  if (!mesh.visible) return;
  mesh.position.set(Math.min(0.55, camera.aspect * 0.325), -1.12 + 0.27 * baton.lift, -0.64 - 0.24 * swing);
  mesh.rotation.set(-0.46 - 0.42 * swing, -0.2, 0.33 + 0.16 * swing);
}

// ---------- 05-D: 복도 스토리 쪽지 3개 (시작 방·두 번째 단서 방·최종 방 앞 복도 벽) ----------
const NOTE_TEXT = [
  '다락방에 사는 친구가 청록색 목도리를 맨 인형을 잃어버렸어요.',
  '복도에서 인형을 발견하면 그 친구는 걸음을 멈추고 한참 들여다봐요.',
  '그 친구의 발소리가 들리면 가까운 방 안에서 잠시 기다려요.',
].map((text, n) => doll.notes[n]?.join(' ') ?? text);
const notes = [];
{
  const N = lv.size, near = [lv.rooms[0], lv.rooms[clues(game)[1].room], lv.rooms.find(r => r.type === 'final')];
  near.forEach((room, n) => {
    const s0 = doorOutside(room), seen = new Map([[s0.y * N + s0.x, 0]]), q = [s0.y * N + s0.x];
    for (let h = 0; h < q.length; h++) {
      const i = q[h], d = seen.get(i), cx = i % N, cy = Math.floor(i / N);
      if (d >= 1) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { // 문턱에서 한 칸(3m) 이상 떨어진 복도 벽
        if (!isWall(lv, cx + dx, cy + dy)) continue;
        const x = (cx + 0.5 + dx * 0.5) * CELL, z = (cy + 0.5 + dy * 0.5) * CELL;
        if (notes.some(o => Math.hypot(o.front.x - x, o.front.z - z) < 3)) continue; // 서로 3m 이상
        const m = makeNote(n, x, z, -dx, -dy, doll.notes[n]);
        scene.add(m.group);
        notes.push({ kind: 'note', n, ...m });
        return;
      }
      if (d < 6) for (const j of [i + 1, i - 1, i + N, i - N]) if (monsterOk[j] && !seen.has(j)) { seen.set(j, d + 1); q.push(j); }
    }
  });
}
let exhibits, recordAudio;
// 6-A: 복도 벽 아래 마모 띠 · 일부 빈 벽의 생활 흔적 (쪽지·거미줄·퀴즈·갑옷·NPC·괴물 출현 지점 둘레는 생략)
{
  const cellPt = i => ({ x: (i % lv.size + 0.5) * CELL, z: (Math.floor(i / lv.size) + 0.5) * CELL });
  const avoid = [...notes.map(o => o.front), ...cr.webs, ...cr.dusts, ...cr.quiz, ...(armor ? [armor] : []), cellPt(bogusSpawn), cellPt(otterSpawn), ...monsters.map(e => e.m), { x: (lv.start.x + 0.5) * CELL, z: (lv.start.y + 0.5) * CELL }];
  exhibits = addAtticExhibits({ scene, lv, cell: CELL, cells: cr.cells, roomWall, avoid, seed });
  if (exhibits.spot) avoid.push(exhibits.spot);
  dressCorridor(scene, lv, CELL, WALL_H, roomWall, [...avoid, ...exhibits.displays], seed);
}

// ---------- 진행 상태 표시 ----------
const itemsEl = document.getElementById('items');
function updateStatus() {
  const cs = clues(game);
  document.getElementById('clueCount').textContent = `단서 ${cs.filter(o => o.solved).length}/${cs.length}`;
  const pg = progress(game); // 교과 문항 진도는 단서 수와 따로
  document.getElementById('progText').textContent = `교과 문제 ${pg.done}/${pg.total}`;
  document.getElementById('clues').innerHTML = cs.map(o => `<div class="c"><small>${o.no}</small>${o.solved ? o.digit : '?'}</div>`).join('')
    + `<div class="key${game.items.has('key') ? ' has' : ''}"><img src="assets/icons/key.png" alt="열쇠"></div>`;
  const hearts = document.getElementById('hearts'); // 하트 5칸: 가득 · 반 · 빈
  hearts.innerHTML = Array.from({ length: MAX_HEARTS }, (_, i) => `<svg viewBox="0 0 24 22" class="${game.hearts >= i + 1 ? 'full' : game.hearts > i ? 'half' : ''}"><path d="M12 21C9 19 1.5 14 1.5 7.5A5.3 5.3 0 0 1 12 5a5.3 5.3 0 0 1 10.5 2.5C22.5 14 15 19 12 21z"/></svg>`).join('');
  hearts.setAttribute('aria-label', `하트 ${game.hearts}개 남음${game.shield ? ', 쉴드 있음' : ''}`);
  if (game.shield) hearts.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" class="shield"><path d="M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5z"/></svg>');
  itemsEl.innerHTML = '';
  const btn = (icon, label, on, fn, key) => {
    const b = document.createElement('button');
    const asset = icon === 'doll' ? dollIcon : icon;
    if (icon === 'doll') b.setAttribute('aria-label', `${doll.name} 내려놓기`);
    b.innerHTML = `<img src="assets/icons/${asset}.png" alt=""><span>${label}${key ? `<small class="hotkey"> (${key})</small>` : ''}</span>`;
    b.className = `${icon}${on ? ' on' : ''}`;
    b.onclick = fn;
    itemsEl.append(b);
  };
  if (game.items.has('broom')) btn('broom', '빗자루', false, () => warn('거미줄·먼지 괴물 앞에서 조사하기'));
  if (game.items.has('mousetrap')) btn('mousetrap', '쥐덫', false, placeTrap, 'T');
  if (game.items.has('key')) btn('key', '열쇠', false, () => warn('열쇠는 탈출 문에서 써요'));
  if (game.items.has('flashlight')) btn('flashlight', flash.visible ? '켜짐' : '손전등', flash.visible, toggleFlash, 'F');
  if (game.items.has('doll')) btn('doll', '인형', false, placeDoll, 'G');
  drawParts();
}
// 지금 있는 컨셉 방의 재료 칸 (방 밖에서는 숨김)
const partsEl = document.getElementById('parts');
let partsRoom = -2;
function drawParts() {
  const main = game.objects.find(o => o.room === partsRoom && o.theme && o.kind !== 'furniture');
  partsEl.style.display = main ? 'block' : 'none';
  if (!main) return;
  const t = THEMES[main.theme];
  const fs = furnitureOf(game, main), got = fs.filter(f => f.picked).length;
  partsEl.innerHTML = `<div class="hd"><b>${t.name}</b>${got < fs.length ? `<span>재료 ${got}/${fs.length}</span>` : '<span class="ok">봉인 해제 ✓</span>'}</div>
    <div class="slots">${fs.map((f, i) => {
      const [name, , icon] = t.furniture[f.slot].item;
      return f.picked ? `<div class="s on" aria-label="${i + 1}번 ${name}, 수집 완료"><img src="assets/icons/items/${icon}.png" alt=""><i>✓</i></div>`
        : `<div class="s" aria-label="${i + 1}번 ${name}, 미수집">${i + 1}</div>`;
    }).join('')}</div>`;
}
updateStatus();
// 정답판 내용: 방마다 확인한 정답과 모은 단서
ui.setGameBoard(game, {
  roomName: o => THEMES[o.theme].name,
  objectName: o => o.kind === 'furniture' ? o.name : '잠긴 상자',
});
document.getElementById('boardBtn').addEventListener('click', () => ui.openBoard());

// ---------- 조작 ----------
const controls = new PointerLockControls(camera, document.body);
controls.minPolarAngle = Math.PI / 2 - MAX_PITCH; controls.maxPolarAngle = Math.PI / 2 + MAX_PITCH;
let playing = false, inUI = false, startTime = 0, pausedAt = 0; // playing: 터치 기기에서 진행 중 · pausedAt: 목표 안내로 멈춘 시각
// 테마 세션 (launcher.js가 씀): 목표 확인 → start, 멈춤 → pause(onPause로 목표 안내) → 계속하기 → resume
export const session = {
  onPause: null,
  isPlaying: () => !!startTime && !pausedAt && !ui.isOpen() && !game.escaped && game.hearts > 0, // 창이 열린 중엔 목표 안내를 겹쳐 띄우지 않음
  start() { // '확인하고 시작하기' 클릭 안에서 불림: 이때부터 입력·시간·괴물이 움직임
    if (startTime) return;
    sound.start('attic');
    startTime = performance.now();
    document.body.classList.add('started');
    if (!TOUCH) return controls.lock();
    playing = true;
    document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  },
  pause() { // 시간·괴물·입력 정지 후 목표 안내
    if (!startTime || pausedAt || game.escaped || game.hearts <= 0) return;
    pausedAt = performance.now(); playing = false; keys.clear();
    if (!TOUCH && controls.isLocked) controls.unlock(); // 풀린 뒤 오는 unlock 알림은 이미 멈춰 있어 무시됨
    session.onPause?.();
  },
  resume() { // '계속하기' 클릭 안에서 불림
    if (!pausedAt) return;
    startTime += performance.now() - pausedAt; pausedAt = 0; last = performance.now();
    if (!TOUCH) controls.lock(); else playing = true;
  },
};
// PC: Esc로 잠금이 풀리면(창을 연 때가 아니면) 멈추고 목표 안내 · 잠금 실패도 같은 길로 다시 시도
controls.addEventListener('unlock', () => { if (!inUI) session.pause(); });
document.addEventListener('pointerlockerror', () => { if (startTime && !pausedAt) { pausedAt = performance.now(); session.onPause?.(); } });
// 처음부터 다시: 확인 후 같은 단원으로 돌아가 난이도부터 다시 고름 (사용자 요청 12-11)
document.getElementById('restartBtn').addEventListener('click', e => {
  e.stopPropagation();
  if (ui.isOpen()) return; // 문제 창이 열려 있을 때는 무시
  openUI();
  ui.message('처음부터 다시', '다시 시작하시겠습니까?\n테마와 난이도부터 다시 골라요.', '예', () => {
    location.href = `${location.pathname}?pack=${encodeURIComponent(cfg.unitId)}`;
  }, ['아니오', () => (pausedAt ? (inUI = false) : closeUI())]); // 멈춘 중이면 목표 안내로 그대로 둠
});

// 창을 열 때 PC는 마우스 잠금을 풀고, 닫을 때 다시 잠금
function openUI() { inUI = true; if (!TOUCH) controls.unlock(); }
function closeUI() {
  inUI = false; quietFlow = null;
  protectAfterUI();
  if (!TOUCH) controls.lock();
}

const josa = (w, a = '을', b = '를') => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? a : b); // 받침 있으면 을·이
const NAMES = { // 메인 오브젝트 이름 (창 제목·봉인 해제 알림)
  dial: '숫자 자물쇠 금고', keys: '열쇠 꾸러미', order: '책꽂이', board: '단서 받침대',
  word: '단어 자물쇠', frame: '액자', poster: '포스터', pictures: '빈 액자 벽' };
const mainName = o => (o.kind === 'key' ? '잠긴 상자' : NAMES[o.look || o.mode]);
function pickPart(f) { // 열린 가구에서 재료 줍기 → HUD 슬롯과 메인 받침에 바로 표시
  if (!pick(game, f)) return;
  models[f.id].item.visible = false;
  sfx.pick();
  const main = game.objects.find(o => o.room === f.room && o.kind !== 'furniture'), fs = furnitureOf(game, main);
  animate(seals[main.id].fill(fs.indexOf(f), f.theme, f.slot));
  updateStatus();
  if (sealed(game, main)) return warn(`재료를 주웠어요: ${f.item} → 왼쪽 재료 칸`, 3);
  setTimeout(() => { animate(seals[main.id].unlock()); sfx.unseal(); }, 800); // 마지막 칸은 0.80초에 봉인 해제
  const nm = mainName(main);
  warn(`봉인이 풀렸어요! 이제 ${nm}${josa(nm)} 살펴봐요.`, 2.4);
}
function investigate(o) {
  if (o.kind === 'armor') return armorQuiz();
  if (o.kind === 'furniture' && o.solved && !o.picked) return pickPart(o);
  if (o.kind === 'pickup' && o.item === 'doll' && placedDoll) return pickUp(o, true);
  openUI();
  if (o.kind === 'pickup') return pickUp(o);
  if (o.kind === 'note') return ui.storyNote(o.n + 1, NOTE_TEXT.length, NOTE_TEXT[o.n], closeUI);
  if (o.kind === 'web' || o.kind === 'dust' || o.kind === 'trap') return useOnCreature(o);
  if (o.kind === 'quiz') return corridorQuiz(o);
  if (o.kind === 'exhibit') return exhibitQuiz(o);
  if (o.kind === 'final') {
    if (!game.items.has('key')) return ui.message('탈출 문', '문이 잠겨 있어요.\n열쇠가 필요해요.', '확인', closeUI);
    const got = clues(game).filter(c => c.solved).length;
    if (got < clues(game).length) return ui.message('탈출 문', `단서 ${clues(game).length}개를 모두 모아야 비밀번호를 넣을 수 있어요.\n지금 모은 단서: ${got}개`, '확인', closeUI);
    if (!doorUnlocked) return ui.message('탈출 문', '열쇠 구멍이 있어요.', '열쇠 사용', () => { doorUnlocked = true; models[o.id].unlock(); investigate(o); }, ['닫기', closeUI]);
    return ui.askCode('탈출 문 · 비밀번호', game.code.length, `모은 단서 1~${clues(game).length}번의 숫자를 순서대로 넣어요.`, code => {
      if (tryExit(game, code) === 'wrong') return '비밀번호가 맞지 않아요. 단서 순서를 다시 확인해 봐요.'; // 검수 01: 교과 오답이 아니므로 집계·괴물 없음
      const t = Math.round((performance.now() - startTime) / 1000);
      ui.close();
      animate(models[o.id].solve()); // 05-A: 문이 열리고 뒤에서 빛이 남 → 0.95초 뒤 성공 창
      setTimeout(() => ui.result('win', '다락방을 탈출했어요!', null, [['걸린 시간', `${Math.floor(t / 60)}분 ${t % 60}초`], ['틀린 횟수', `${game.wrong}회`]],
        '다시 하기', () => (location.href = again())), 950);
      return null;
    }, closeUI);
  }
  const look = o.look || o.mode, room = THEMES[o.theme].name;
  const title = o.kind === 'furniture' ? `${room} · ${o.name}` : o.kind === 'clue' || o.kind === 'key' ? `${room} · ${mainName(o)}` : '';
  const rewardText = () => o.kind === 'furniture' ? (o.picked ? `${o.item}${josa(o.item)} 주웠어요. 화면 왼쪽 재료 칸에 담겨 있어요.` : `안에 ${o.item}${josa(o.item, '이', '가')} 있어요. 재료 줍기를 눌러 주워요.`) : o.kind === 'clue' ? `단서를 얻었어요. 단서 ${o.no}번 숫자는 ${o.digit}${'2459'.includes(o.digit) ? '예요' : '이에요'}.` : '열쇠를 얻었어요!';
  if (o.solved) return ui.message(title, `이미 풀었어요. ${rewardText()}`, '확인', closeUI);
  if (sealed(game, o)) { // 봉인: 이 방 가구를 열고 재료를 주워 받침에 모아야 함
    const left = furnitureOf(game, o).filter(f => !f.picked).length;
    return ui.message(title, `봉인되어 있어요.\n이 방 재료를 먼저 모아요. ${left}개 남았어요.`, '확인', closeUI);
  }
  if (look === 'frame' && !o.lifted) { // 액자를 들어 올리면 뒤에 쪽지
    o.lifted = true;
    animate(models[o.id].lift());
    return ui.message(title, '액자를 들어 올렸더니 뒤에 쪽지가 붙어 있어요.', '쪽지 읽기', () => investigate(o), ['닫기', closeUI]);
  }
  if (look === 'poster' && !o.revealed) {
    if (!flash.visible) return ui.message(title, '종이에 희미한 자국만 보여요.\n손전등을 켜고 비춰 봐요.', '확인', closeUI);
    o.revealed = true;
    models[o.id].reveal('?');
  }
  const solved = () => {
    openModel(o);
    sfx.open();
    if (o.kind === 'furniture') setTimeout(() => warn(`${o.item}${josa(o.item)} 주워요!`, 2), 600);
    if (look === 'poster') models[o.id].reveal(String(o.digit));
    updateStatus();
  };
  // 복습 문제 (통합 팩): 기본 문제·조작을 끝낸 같은 기물에서 이어 풂. 맞혀야 재료가 나옴 (한 번만)
  const reviewNext = () => { updateStatus(); return { ok: true, reward: '복습 문제가 하나 더 있어요.', then: ['복습 문제 풀기', reviewQuiz] }; };
  function reviewQuiz() {
    openUI();
    const rv = o.review;
    ui.askQuiz(`${title} · 복습 문제`, rv.question, { choices: rv.choices, lettered: false, twoStep: false }, input => {
      const r = answer(game, o, input);
      if (r?.revealed) ui.markRevealed(revealHit());
      if (!r?.ok) { lurkAt(o); return { ok: false }; }
      solved();
      return { ok: true, reward: rewardText() };
    }, closeUI);
  }
  // 2단계: 정답판에 적힌 답을 오브젝트 방식으로 넣기
  const action = () => {
    openUI();
    const mode = o.look === 'pictures' || o.look === 'wires' ? o.look : o.mode;
    const PROMPT = { // 검수 01: 마지막 문장에 손으로 할 행동
      dial: '다이얼을 돌려 숫자를 맞춰요.', word: '글자 바퀴를 돌려 단어를 맞춰요.',
      keys: '정답 열쇠가 꽂혔어요.\n바늘이 금색 칸에 들어가 "딸깍!" 할 때 눌러서 돌려요.', order: '책 표지에 적힌 내용을 보고 정답 순서대로 책을 꽂아요.',
      pictures: '그림 카드를 순서대로 빈 액자에 걸어요.', wires: '플러그를 끌어서 정답 글자 단자에 꽂아요.',
    };
    ui.askAction(title, mode === 'keys' ? PROMPT.keys : `정답판을 보고 답을 장치에 옮겨 넣어요.\n${PROMPT[mode]}`, mode, { q: o.question, wheels: o.wheels, onMiss: () => lurkAt(o) }, input => {
      const r = answer(game, o, input);
      if (!r?.ok) return { ok: false };
      if (r.review) return reviewNext();
      solved();
      return { ok: true, reward: rewardText() };
    }, closeUI);
  };
  if (o.baseDone) return reviewQuiz(); // 기본 조작 뒤 창을 닫았어도 복습부터 이어서
  if (o.answered) return action();
  // 1단계: 문제 창
  const view = { choices: o.choices, lettered: o.mode === 'keys', twoStep: needsAction(o) };
  ui.askQuiz(title, o.question, view, input => {
    const r = answer(game, o, input);
    if (r?.revealed) ui.markRevealed(revealHit());
    if (!r?.ok) { lurkAt(o); return { ok: false }; }
    if (r.review) return reviewNext();
    if (!r.next) solved();
    return { ok: true, next: r.next, reward: rewardText() };
  }, closeUI, action);
}

// 바라보고 있는 가까운 오브젝트
// 명세: 정면 상호작용 지점까지 수평 2.2m 이내 + 화면 가운데에서 25° 이내 → 조사하기
//       6m 이내이고 아직 안 푼 오브젝트는 청록 테두리
const fwd = new THREE.Vector3(), side = new THREE.Vector3(), toObj = new THREE.Vector3();
const COS25 = Math.cos(THREE.MathUtils.degToRad(25));
function targetObject() {
  camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
  if (!baton && armorInSight(2.8)) {
    toObj.set(armor.x - camera.position.x, 0, armor.z - camera.position.z).normalize();
    if (toObj.dot(fwd) > COS25) return armor;
  }
  let best = null, bestD = 2.2;
  for (const o of game.objects) {
    const m = models[o.id];
    toObj.set(m.front.x - camera.position.x, 0, m.front.z - camera.position.z);
    const d = toObj.length();
    m.outline.visible = d < 6 && !(o.kind === 'furniture' ? o.picked : o.solved || (o.kind === 'final' && game.escaped)); // 가구는 재료를 주울 때까지
    if (d < bestD && toObj.normalize().dot(fwd) > COS25) { best = o; bestD = d; }
  }
  for (const nt of notes) { // 스토리 쪽지
    toObj.set(nt.front.x - camera.position.x, 0, nt.front.z - camera.position.z);
    const d = toObj.length();
    if (d < bestD && toObj.normalize().dot(fwd) > COS25) { best = nt; bestD = d; }
  }
  const consider = (t, x, z, cos) => {
    toObj.set(x - camera.position.x, 0, z - camera.position.z);
    const d = toObj.length();
    if (d < bestD && (d < 0.8 || toObj.normalize().dot(fwd) > cos)) { best = t; bestD = d; }
  };
  for (const w of cr.webs) if (w.alive) consider(w, w.x, w.z, 0.7);
  for (const d of cr.dusts) if (d.state !== 'scatter') consider(d, d.x, d.z, 0.7);
  if (trap) consider(trap, trap.x, trap.z, 0.7);
  for (const q of cr.quiz) consider(q, q.front.x, q.front.z, COS25);
  for (const o of exhibits.targets) {
    if (Math.hypot(o.front.x - camera.position.x, o.front.z - camera.position.z) < bestD &&
        corridorSight(monsterOk, lv.size, o.front.x, o.front.z, camera.position.x, camera.position.z)) {
      consider(o, o.front.x, o.front.z, COS25);
    }
  }
  for (const p of pickups) { // 바닥의 아이템은 조금 더 너그럽게(아래를 내려다보기 어려움)
    toObj.set(p.x - camera.position.x, 0, p.z - camera.position.z);
    const d = toObj.length();
    if (d < bestD && toObj.normalize().dot(fwd) > 0.7) { best = p; bestD = d; }
  }
  return best;
}
function interactionTarget(now) {
  if (baton && now - baton.usedAt >= BATON_COOLDOWN) {
    camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
    const p = camera.position;
    let best = null, distance = REPEL_RANGE;
    for (const e of monsters) {
      const { m } = e;
      const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz);
      if (m.repel || d >= distance || dx * fwd.x + dz * fwd.z <= d * 0.79) continue;
      if (!corridorSight(monsterOk, lv.size, p.x, p.z, m.x, m.z)) continue;
      best = e; distance = d;
    }
    if (best) return best;
  }
  return targetObject();
}
const canInteract = () => (controls.isLocked || playing) && !!startTime && !pausedAt && !ui.isOpen() && !game.escaped && game.hearts > 0;
function interact() {
  if (!canInteract()) return;
  const now = performance.now(), t = interactionTarget(now);
  if (t?.kind === 'repel') useBaton(t.m, now);
  else if (t) investigate(t);
}
const actBtn = document.getElementById('act'), promptEl = document.getElementById('prompt');
let target = null;
actBtn.addEventListener('click', interact);
armorSpeech?.addEventListener('click', () => {
  if (canInteract() && !baton && armorInSight(3.8)) armorQuiz();
});

const keys = new Set();

addEventListener('keydown', e => {
  keys.add(e.code);
  if (e.code === 'KeyE' && !e.repeat && controls.isLocked) interact();
  if (e.code === 'KeyF' && controls.isLocked) toggleFlash();
  if (e.code === 'KeyG' && controls.isLocked) placeDoll();
  if (e.code === 'KeyT' && controls.isLocked && game.items.has('mousetrap')) placeTrap();
});
addEventListener('keyup', e => keys.delete(e.code));
const pad = setupTouch(renderer.domElement, document.getElementById('stick'), document.getElementById('knob'));
const look = new THREE.Euler(0, 0, 0, 'YXZ');

// ---------- 미니맵 (오른쪽 위): 푼 방 = 덮은 책, 아직 못 푼 방 = 전구 ----------
const ROOM_COLOR = { start: '#327d78', clue: '#6b4a2e', key: '#6b4a2e', final: '#6b4a2e' }; // 시작 방만 청록
const MAP_S = 10; // 칸 하나를 10px로 그려 240px 미니맵에 줄여 보여줌
const mapEl = document.getElementById('map');
mapEl.width = mapEl.height = lv.size * MAP_S;
const mg = mapEl.getContext('2d');
const roomDone = o => o.kind === 'final' ? game.escaped : o.solved;
// 지도 아이콘 (GPT ⑤: assets/icons/map-book.png, map-bulb.png)
const ICONS = { done: new Image(), todo: new Image() };
ICONS.done.src = 'assets/icons/map-book.png';
ICONS.todo.src = 'assets/icons/map-bulb.png';
ICONS.doll = new Image(); ICONS.doll.src = `assets/icons/${dollIcon}.png`;
function drawMap() {
  mg.fillStyle = '#211811'; mg.fillRect(0, 0, mapEl.width, mapEl.height);
  for (let y = 0; y < lv.size; y++)
    for (let x = 0; x < lv.size; x++) {
      if (isWall(lv, x, y)) { // 콘크리트 기둥은 회색, 방 벽은 바탕색(짙은 갈색) 그대로
        if (!roomWall(x, y)) { mg.fillStyle = '#595b5e'; /* 06: 통로·방 벽과 대비가 고른 기둥색 */ mg.fillRect(x * MAP_S, y * MAP_S, MAP_S, MAP_S); }
        continue;
      }
      const r = lv.roomOf[y * lv.size + x];
      mg.fillStyle = r >= 0 ? ROOM_COLOR[lv.rooms[r].type] : '#b89a6a';
      mg.fillRect(x * MAP_S, y * MAP_S, MAP_S, MAP_S);
    }
  const S = MAP_S * 3.6, px = camera.position.x / CELL * MAP_S, pz = camera.position.z / CELL * MAP_S, GAP = 36; // 화면에서 약 26px
  for (const o of game.objects) {
    const r = lv.rooms[o.room];
    let ix = (r.x + r.w / 2) * MAP_S, iy = (r.y + r.h / 2) * MAP_S;
    const d = Math.hypot(ix - px, iy - pz);
    if (d < GAP) { // 현재 위치 화살표와 겹치면 아이콘을 비켜 그림
      if (d > 0.01) { ix = px + (ix - px) * GAP / d; iy = pz + (iy - pz) * GAP / d; } else ix = px + GAP;
    }
    mg.drawImage(roomDone(o) ? ICONS.done : ICONS.todo, ix - S / 2, iy - S / 2, S, S);
  }
  if (trap) { // 쥐덫: 노란 고리, 생쥐가 잡히면 빨갛게 깜빡임
    const tx = trap.x / CELL * MAP_S, tz = trap.z / CELL * MAP_S, on = trap.mouse && Math.floor(performance.now() / 400) % 2;
    mg.beginPath(); mg.arc(tx, tz, 9, 0, 7); mg.lineWidth = 4; mg.strokeStyle = '#2c2017'; mg.stroke();
    mg.fillStyle = trap.mouse ? (on ? '#e06a5a' : '#ffd27a') : '#ffd27a'; mg.fill();
  }
  if (placedDoll) { // 내려놓은 인형: 흰 동그라미 안에 인형 그림 (다시 주우러 갈 수 있게)
    const dx = placedDoll.x / CELL * MAP_S, dz = placedDoll.z / CELL * MAP_S, R = MAP_S * 2.2;
    mg.beginPath(); mg.arc(dx, dz, R, 0, 7); mg.fillStyle = '#fff3dc'; mg.fill(); mg.lineWidth = 4; mg.strokeStyle = '#2f8f8a'; mg.stroke();
    if (ICONS.doll.complete && ICONS.doll.naturalWidth) mg.drawImage(ICONS.doll, dx - R * .8, dz - R * .8, R * 1.6, R * 1.6);
  }
  // 현재 위치와 방향 (▲)
  camera.getWorldDirection(fwd);
  mg.save();
  mg.translate(camera.position.x / CELL * MAP_S, camera.position.z / CELL * MAP_S);
  mg.rotate(Math.atan2(fwd.x, -fwd.z));
  mg.beginPath(); mg.moveTo(0, -15); mg.lineTo(14, 14); mg.lineTo(-14, 14); mg.closePath(); // 화면에서 약 21×22px (검수 01)
  mg.lineJoin = 'round'; mg.fillStyle = '#fff3dc'; mg.strokeStyle = '#2c2017'; mg.lineWidth = 3; mg.stroke(); mg.fill();
  mg.restore();
}

// ---------- 루프 ----------
let last = performance.now(), bob = 0, flicker = 0;
const vel = { x: 0, z: 0 }; // 걷기 속도 (가속·감속)
const timeEl = document.getElementById('timeText');
let mapT = 0;
function frame(now) {
  const elapsed = Math.max(0, (now - last) / 1000); last = now;
  const dt = Math.min(0.05, elapsed);

  const active = canInteract();
  if (!active) pad.lookX = pad.lookY = 0;
  if (active && (pad.lookX || pad.lookY)) { // 터치 시점 회전
    look.setFromQuaternion(camera.quaternion);
    look.y -= pad.lookX * LOOK_SPEED;
    look.x = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, look.x - pad.lookY * LOOK_SPEED));
    camera.quaternion.setFromEuler(look);
    pad.lookX = pad.lookY = 0;
  }
  if (active) {
    let ix = (keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft'));
    let iz = (keys.has('KeyW') || keys.has('ArrowUp')) - (keys.has('KeyS') || keys.has('ArrowDown'));
    let mag = Math.hypot(ix, iz), run = keys.has('ShiftLeft') || keys.has('ShiftRight');
    if (pad.x || pad.y) { ix = pad.x; iz = -pad.y; mag = 1; run = pad.run; } // 조이스틱: 민 만큼 속도
    let wx = 0, wz = 0;
    if (ix || iz) {
      camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
      side.crossVectors(fwd, camera.up);
      const speed = (run ? RUN : WALK) * (inWeb ? WEB_SLOW : 1) / mag;
      wx = (fwd.x * iz + side.x * ix) * speed; wz = (fwd.z * iz + side.z * ix) * speed;
    }
    const a = ((wx || wz) ? ACCEL : DECEL) * dt, dvx = wx - vel.x, dvz = wz - vel.z, dl = Math.hypot(dvx, dvz);
    if (dl > a) { vel.x += dvx / dl * a; vel.z += dvz / dl * a; } else { vel.x = wx; vel.z = wz; }
    if (vel.x || vel.z) {
      const ox = camera.position.x, oz = camera.position.z;
      [camera.position.x, camera.position.z] = move(lv, ox, oz, vel.x * dt, vel.z * dt);
      const mx = camera.position.x - ox, mz = camera.position.z - oz; // 실제로 움직인 만큼만 흔들림·발소리 (벽에 막히면 멈춤)
      if (Math.abs(mx) < Math.abs(vel.x * dt) * 0.5) vel.x = 0;
      if (Math.abs(mz) < Math.abs(vel.z * dt) * 0.5) vel.z = 0;
      const was = Math.floor(bob / Math.PI);
      bob += Math.hypot(mx, mz) * 2.2;
      if (Math.floor(bob / Math.PI) !== was) sfx.footstep('wood', run ? 1 : 0.7);
    }
  } else vel.x = vel.z = 0;
  camera.position.y = EYE + Math.sin(bob) * 0.04;

  if (startTime && !pausedAt && !game.escaped && game.hearts > 0) {
    const sheltered = ui.isOpen() || ui.isArmorQuizOpen(); // 문제·대화 중에는 감지·피해 없음 (2단계)
    if (wasSheltered && !sheltered) protectAfterUI(); // 정답판처럼 closeUI를 거치지 않는 창도 포함
    wasSheltered = sheltered;
    // 창이 열려 있으면 오답을 들은 괴물이 문 앞으로 올 수 있음. 창을 닫으면 조작 복귀까지 대기.
    if (active || sheltered) {
      const protectedAtStart = invuln > 0;
      updateMonster(dt, sheltered);
      updateCreatures(dt, now, sheltered);
      if (active && protectedAtStart) invuln = Math.max(0, invuln - dt);
    }
    guardHud(invuln);
    bogus.update(dt);
    otter.update(dt, camera);
  }
  showBogusDialogue(now, camera, active);
  showArmorDialogue(active, dt);
  if (warnT > 0 && (warnT -= dt) <= 0) warnEl.style.opacity = 0;
  camera.getWorldDirection(fwd);
  sound.update({ // 소리 섞기: 목표 확인 전·멈춤·종료·문제/대화·추격·탐험
    phase: !startTime ? 'idle' : game.escaped || game.hearts <= 0 ? 'ended' : pausedAt ? 'paused' : 'play',
    ui: ui.isOpen() || ui.isArmorQuizOpen(), chase: monsters.some(e => e.m.state === 'chase'),
    listener: { x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: Math.atan2(-fwd.x, -fwd.z) },
  });

  if (recordAudio && !recordAudio.paused) {
    if (game.escaped || game.hearts <= 0) recordAudio.pause();
    else syncRecordAudio();
  }

  // LP timing follows the audio clock even when physics caps long frames.
  exhibits.record?.update(recordAudio, elapsed);
  // 조사할 수 있는 오브젝트 표시
  const t = active ? interactionTarget(now) : null;
  poseBaton(now, dt, t?.kind === 'repel');
  if (t && flash.visible && t.look === 'poster' && !t.revealed) { t.revealed = true; models[t.id].reveal(t.solved ? String(t.digit) : '?'); } // 손전등으로 비추면 바로 나타남
  if (horse) horse.rotation.x = Math.sin(now * 0.0018) * 0.12; // 목마가 천천히 앞뒤로
  for (const f of game.objects) if (f.kind === 'furniture' && f.solved && !f.picked) { // 열린 가구 속 재료가 은은하게 빛남
    const k = 0.35 + 0.35 * Math.sin(now * 0.004);
    models[f.id].item.traverse(c => c.material?.emissive?.setRGB(k, k * 0.7, k * 0.3));
  }
  for (let i=opening.length-1;i>=0;i--) {
    const a=opening[i];
    const v = a.prop ? a.pivot : a.pos ? a.pivot.position : a.pivot.rotation, k = a.prop || a.pos || a.axis;
    if (a.duration) {
      a.from ??= v[k];
      a.elapsed = (a.elapsed || 0) + dt;
      const t=Math.min(1,a.elapsed/a.duration);
      const u=a.pulse ? Math.sin(Math.PI*t)**2 : t*t*(3-2*t);
      v[k]=a.from+(a.to-a.from)*u;
      if(t===1) opening.splice(i,1);
    } else v[k] += (a.to - v[k]) * Math.min(1, dt * 4);
  }
  let label = '조사하기';
  if (t?.kind === 'repel') label = '밀어내기';
  else if (t?.kind === 'armor') label = '말 걸기';
  else if (t?.kind === 'furniture' && t.solved && !t.picked) label = '재료 줍기';
  else if (t?.kind === 'exhibit') {
    const replay = t.id === 'record' && t.quiz.passed;
    label = replay ? '전축 다시 듣기' : t.title + ' 조사하기';
    if (TOUCH) label = replay ? '다시 듣기' : t.id === 'record' ? '전축 조사' : '작품 조사';
  }
  if (actBtn.textContent !== label) {
    actBtn.textContent = label;
    promptEl.textContent = `E · ${label}`;
    actBtn.toggleAttribute('data-repel', t?.kind === 'repel');
  }
  if (t !== target) {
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

  if (startTime && (mapT -= dt) <= 0) { // 미니맵·재료 칸은 1초에 10번만 다시 그림
    mapT = 0.1; drawMap();
    const r = lv.roomOf[Math.floor(camera.position.z / CELL) * lv.size + Math.floor(camera.position.x / CELL)];
    if (r !== partsRoom) { partsRoom = r; drawParts(); }
  }
  if (startTime && !game.escaped && game.hearts > 0) {
    const t = Math.floor(((pausedAt || now) - startTime) / 1000); // 멈춘 동안은 시간이 가지 않음
    timeEl.textContent = `탐색 시간 ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  }
  if (!NORENDER) renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
if (params.has('debug')) window.__dbg = { camera, game, investigate, models, monster, monsters: monsters.map(e => e.m), rigs: monsters.map(e => e.rig.g), pickups, lv, monsterOk, notes, cr, armor, exhibits, get recordAudio() { return recordAudio; }, get baton() { return baton; }, get trap() { return trap; }, get horse() { return horse; } }; // 검증용

const NORENDER = params.has('debug') && params.has('norender'); // 자동 플레이 검증용: 그리기 생략
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
