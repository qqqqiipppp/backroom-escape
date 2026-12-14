// 6-D: 동네 이브 조력자(쓰다듬기·동행·위험 감지·시선 분산)와 공통 시각 상태(getMotionState)
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGrid, nearestCell, cellPos, gridAt } from '../src/seoul/move.js';
import { outdoorBoxes, TOWN, CHASER_DEF } from '../src/seoul/layout.js';
import { makeChaser, stepChaser, clearLine, DISTRACT, onPlayerMoved } from '../src/seoul/town.js';
import { createEve, EVE } from '../src/seoul/eve.js';
import { makeRng } from '../src/maze.js';
import { trackMotion, getMotionState, updateMotionStates, motionAction, resetMotionStates, forEachMotion } from '../src/motion-state.js';

const og = buildGrid(outdoorBoxes(), TOWN.w, TOWN.d, 0.5, CHASER_DEF.r), grid = () => og;
const DT = 1 / 30;
function world({ busy = false } = {}) {
  const P = { x: 0, z: 0, place: 'out', riding: false }, chasers = [], said = [];
  const ui = { busy };
  const eve = createEve(og, makeRng(55), { player: () => P, chasers, busy: () => ui.busy, say: t => said.push(t) });
  const [x, z] = cellPos(og, nearestCell(og, eve.x + 1, eve.z, 2)); Object.assign(P, { x, z }); // 이브 바로 옆
  return { P, chasers, said, ui, eve, run(sec, f) { for (let t = 0; t < sec; t += DT) { f?.(t); eve.step(DT); } } };
}
const onPass = (x, z) => { const c = gridAt(og, x, z); return c >= 0 && og.pass[c]; };

test('쓰다듬기: 동행 90초 시작, 연타해도 늘지 않음, 끝난 뒤 대기시간 동안 다시 시작 안 됨', () => {
  const w = world();
  assert.ok(w.eve.canPet()); assert.equal(w.eve.pet(), true);
  assert.equal(w.eve.mode, 'companion'); assert.equal(w.eve.companionT, EVE.companion);
  w.run(10);
  const left = w.eve.companionT;
  for (let i = 0; i < 20; i++) { w.run(1.3); if (w.eve.canPet()) w.eve.pet(); }
  assert.ok(w.eve.companionT < left - 25, `연타 뒤에도 줄어듦 (${w.eve.companionT.toFixed(1)})`);
  w.run(56);
  assert.equal(w.eve.mode, 'free', '활동 90초 뒤 끝남'); assert.ok(w.eve.cooldownT > 0);
  w.run(2); if (w.eve.canPet()) w.eve.pet();
  assert.equal(w.eve.mode, 'free', '대기시간 중에는 동행 다시 시작 안 함');
  w.run(EVE.cooldown + 1);
  const [x, z] = cellPos(og, nearestCell(og, w.eve.x + 1, w.eve.z, 2)); Object.assign(w.P, { x, z });
  w.run(0.2); assert.ok(w.eve.canPet()); w.eve.pet();
  assert.equal(w.eve.mode, 'companion', '대기시간 지나면 다시 가능');
});

test('동행 시간: 문제·대화 중·실내·멈춤(dt=0)에는 줄지 않음, 활동 90초에 정확히 끝남', () => {
  const w = world(); w.eve.pet();
  w.ui.busy = true; w.run(30); assert.equal(w.eve.companionT, EVE.companion, '문제·대화 창');
  w.ui.busy = false; w.P.place = 'store0'; w.run(30); assert.equal(w.eve.companionT, EVE.companion, '실내');
  w.P.place = 'out'; for (let i = 0; i < 100; i++) w.eve.step(0); assert.equal(w.eve.companionT, EVE.companion, '멈춤');
  let t = 0; while (w.eve.mode === 'companion' && t < 100) { w.eve.step(DT); t += DT; }
  assert.ok(Math.abs(t - EVE.companion) < 0.1, `${t.toFixed(2)}초`);
  assert.ok(w.said.some(s => s.includes('떠났')));
});

test('동행 이동: 벽·건물 칸을 지나지 않고, 순간이동 없이, 자전거처럼 빠르면 쫓아 달리지 않고 기다림', () => {
  const w = world(); w.eve.pet(); w.run(1.3);
  // 플레이어를 길 따라 멀리 걸게 (격자 칸 중심을 따라 이동)
  const goal = nearestCell(og, 60, 30, 3); let maxStep = 0, offGrid = 0, maxGap = 0, ex = w.eve.x, ez = w.eve.z;
  for (let t = 0; t < 25; t += DT) {
    const [cx, cz] = cellPos(og, goal), dx = cx - w.P.x, dz = cz - w.P.z, d = Math.hypot(dx, dz);
    if (d > 0.1) { const nx = w.P.x + dx / d * 1.4 * DT, nz = w.P.z + dz / d * 1.4 * DT; if (onPass(nx, nz)) { w.P.x = nx; w.P.z = nz; } }
    w.eve.step(DT);
    maxStep = Math.max(maxStep, Math.hypot(w.eve.x - ex, w.eve.z - ez)); ex = w.eve.x; ez = w.eve.z;
    if (!onPass(w.eve.x, w.eve.z)) offGrid++;
    maxGap = Math.max(maxGap, Math.hypot(w.P.x - w.eve.x, w.P.z - w.eve.z));
  }
  assert.equal(offGrid, 0, '막힌 칸 위에 선 적 없음');
  assert.ok(maxStep <= EVE.run * DT + 1e-6, `한 프레임 최대 ${maxStep.toFixed(3)}m (순간이동 없음)`);
  assert.ok(maxGap < 6, `걸어가는 플레이어를 따라옴 (최대 ${maxGap.toFixed(1)}m)`);
  // 자전거: 순간적으로 멀리 (20m) → 앉아서 기다림
  const far = nearestCell(og, w.eve.x + 22, w.eve.z, 6); [w.P.x, w.P.z] = cellPos(og, far);
  const before = [w.eve.x, w.eve.z]; w.run(3);
  assert.equal(w.eve.state, 'sit'); assert.deepEqual([w.eve.x, w.eve.z], before);
});

function pairBlocked(minD = 3, maxD = 7) { // 건물에 가린 두 점 (같은 바깥, 거리 3~7m)
  const r = makeRng(9);
  for (let k = 0; k < 20000; k++) {
    const a = Math.floor(r() * og.nx * og.nz), b = Math.floor(r() * og.nx * og.nz); if (!og.pass[a] || !og.pass[b]) continue;
    const [ax, az] = cellPos(og, a), [bx, bz] = cellPos(og, b), d = Math.hypot(ax - bx, az - bz);
    if (d > minD && d < maxD && !clearLine(og, ax, az, bx, bz)) return [[ax, az], [bx, bz]];
  }
}
test('위험 감지: 8m 안·보일 때 하악질 한 번(반복 없음), 건물에 가리거나 다른 건물 안이면 감지 안 함', () => {
  const w = world(); w.eve.pet(); w.run(1.3);
  let c = null;
  for (const [dx, dz] of [[6, 0], [-6, 0], [0, 6], [0, -6], [4, 4], [-4, -4], [4, -4], [-4, 4]]) { // 보이는 자리 찾기
    const k = makeChaser(og, [w.P.x + dx, w.P.z + dz], false);
    if (Math.hypot(k.x - w.P.x, k.z - w.P.z) < EVE.danger - 0.5 && clearLine(og, w.P.x, w.P.z, k.x, k.z)) { c = k; break; }
  }
  assert.ok(c, '보이는 자리'); c.mode = 'patrol'; w.chasers.push(c);
  const stay = { x: c.x, z: c.z };
  const hissN = () => w.said.filter(s => s.includes('하악')).length;
  w.run(0.5); assert.equal(hissN(), 1, '보이는 8m 안 → 한 번');
  w.run(20, () => Object.assign(c, stay)); assert.equal(hissN(), 1, '그대로 있으면 반복 없음');
  // 다른 건물 안
  const w2 = world(); w2.eve.pet(); const c2 = makeChaser(og, [w2.P.x + 2, w2.P.z], false); c2.place = 'store0'; w2.chasers.push(c2); w2.run(3);
  assert.equal(w2.said.filter(s => s.includes('하악')).length, 0, '다른 건물 안 추격자');
  // 건물에 가림: 플레이어·이브와 추격자 사이가 막힘
  const [[ax, az], [bx, bz]] = pairBlocked();
  const w3 = world(); w3.eve.pet(); w3.run(1.3);
  w3.eve.x = ax; w3.eve.z = az; w3.P.x = ax; w3.P.z = az; // 같은 자리에 둠 (이브 위치는 감지 판정만 확인)
  const c3 = makeChaser(og, [bx, bz], false); c3.mode = 'patrol'; c3.x = bx; c3.z = bz; w3.chasers.push(c3);
  w3.eve.step(DT);
  assert.equal(w3.said.filter(s => s.includes('하악')).length, 0, '건물 너머');
});

test('시선 분산: 추격 중 동행 유지, 5초 동안 피해 없음, 끝나면 플레이어를 바로 알지 못하고 수색', () => {
  const w = world(); w.eve.pet(); w.run(1.3);
  const c = makeChaser(og, [w.P.x + 3, w.P.z], false); w.chasers.push(c);
  const ctx = { player: w.P, grid, rnd: makeRng(3) };
  for (let i = 0; i < 15 && c.mode !== 'chase'; i++) stepChaser(c, ctx, DT);
  assert.equal(c.mode, 'chase');
  const visual = trackMotion(w.eve, 'eve');
  w.eve.step(DT);
  updateMotionStates(DT);
  assert.equal(visual.state, 'distract', '하악질과 유인이 겹치면 즉시 유인 모션으로 전환');
  assert.equal(w.eve.mode, 'distract'); assert.equal(c.mode, 'distract'); assert.equal(c.distractT, DISTRACT.time);
  assert.equal(onPlayerMoved(c, 'out', 'store0', { rnd: () => 0, grid, at: w.P }), false, '분산 중엔 건물 따라 들어가지 않음');
  let hit = false, t = 0;
  while (c.distractT > 0 && t < 10) { c.x = w.P.x; c.z = w.P.z; hit ||= stepChaser(c, ctx, DT); w.eve.step(DT); t += DT; } // 일부러 플레이어 위에 겹쳐도
  assert.equal(hit, false, '분산 중 피해 없음');
  assert.ok(Math.abs(t - DISTRACT.time) < 0.1, `${t.toFixed(2)}초`);
  assert.equal(c.mode, 'search'); assert.equal(c.alertT, 0);
  for (let i = 0; i < 20; i++) stepChaser(c, ctx, DT);
  assert.notEqual(c.mode, 'chase', '끝난 직후 바로 플레이어를 쫓지 않음');
  w.run(10);
  assert.equal(w.eve.mode, 'companion');
  assert.ok(Math.hypot(w.eve.x-w.P.x,w.eve.z-w.P.z) <= EVE.far, '유인 후 동행 거리로 복귀');
  assert.equal(w.eve.guardT,0);
  assert.ok(w.said.filter(s => s.includes('눈길')).length === 1, '1회');
});

test('getMotionState: 같은 객체를 고쳐 씀, 상태가 같으면 시간이 쌓임, 일회성 동작 번호, 멈춤엔 시간 정지, 새 게임 초기화', () => {
  resetMotionStates();
  const e = { x: 0, z: 0, yaw: 0, state: 'idle' };
  const ms = trackMotion(e, 'eve', { name: 'root' }, { maxSpeed: 2 });
  assert.equal(getMotionState(e), ms);
  updateMotionStates(0.1); updateMotionStates(0.1);
  assert.equal(ms.state, 'idle'); assert.ok(Math.abs(ms.stateTime - 0.2) < 1e-9, '같은 상태면 시간이 쌓임');
  e.state = 'walk'; for (let i = 0; i < 10; i++) { e.x += 0.1; e.yaw += 0.05; updateMotionStates(0.1); }
  assert.equal(ms.state, 'walk'); assert.ok(Math.abs(ms.stateTime - 0.9) < 1e-9);
  assert.ok(ms.moving && ms.speed > 0.6 && ms.normalizedSpeed <= 1 && ms.dirX > 0.99 && ms.turnRate > 0.2);
  const id = ms.actionId; motionAction(e, 'pet', 0.5); updateMotionStates(0.1);
  assert.equal(ms.actionId, id + 1); assert.equal(ms.state, 'pet', '동작을 잠깐 상태로 보여 줌');
  const t0 = ms.stateTime; updateMotionStates(0); assert.equal(ms.stateTime, t0, '멈춤');
  e.x += 50; updateMotionStates(0.1); assert.ok(ms.speed < 3, '순간이동(출입)은 속도로 치지 않음');
  let n = 0; forEachMotion(() => n++); assert.equal(n, 1);
  resetMotionStates(); assert.equal(getMotionState(e), null);
});

test('시각 상태 매핑: 망태할배 발견→추격·분산, 집 추격자 발견·붙잡기·물러남, 사월이 바퀴벌레 쫓기 — 게임 값은 바꾸지 않음', async () => {
  resetMotionStates();
  const { RESOLVE } = await import('../src/motion-state.js');
  const c = makeChaser(og, [30, 30], false); const ms = trackMotion(c, 'mangtae', null, { maxSpeed: c.speed });
  updateMotionStates(DT); assert.equal(ms.state, 'idle', '순찰 중 멈춰 있으면 대기');
  for (let i = 0; i < 5; i++) { c.x += 0.05; updateMotionStates(DT); } assert.equal(ms.state, 'patrol');
  c.mode = 'chase'; updateMotionStates(DT); assert.equal(ms.state, 'notice');
  const aid = ms.actionId; for (let i = 0; i < 20; i++) updateMotionStates(DT); assert.equal(ms.state, 'chase'); assert.equal(ms.actionId, aid, '발견 동작은 한 번');
  c.distractT = 3; updateMotionStates(DT); assert.equal(ms.state, 'distracted');
  const snapshot = JSON.stringify({ m: c.mode, d: c.distractT });
  RESOLVE.mangtae(c, {}, ms); assert.equal(JSON.stringify({ m: c.mode, d: c.distractT }), snapshot, '읽기만 함');
  const h = { x: 0, z: 0, yaw: 0, mode: 'patrol', noticeT: 0.5, stunT: 0 };
  assert.equal(RESOLVE['house-chaser'](h, {}, { moving: false }), 'notice');
  h.noticeT = 0; h.mode = 'retreat'; assert.equal(RESOLVE['house-chaser'](h, {}, { moving: true }), 'retreat');
  h.fleeFrom = { x: 1, z: 1 }; assert.equal(RESOLVE['house-chaser'](h, {}, { moving: true }), 'flee');
  assert.equal(RESOLVE.sawol({ target: {}, pose: 'play' }, {}, { moving: true, speed: 1.6 }), 'chaseRoach');
  assert.equal(RESOLVE.sawol({ pose: 'nap' }, {}, { moving: false }), 'nap');
  assert.equal(RESOLVE['attic-monster']({ state: 'decoy' }, {}, {}), 'distracted');
  resetMotionStates();
});

test('자율 행동이 멈추지 않음(쉬기 자세 포함) · 실내에 다녀와도 다시 따라옴', () => {
  const w = world(); w.P.x = 5; w.P.z = 5; // 멀리
  let moved = 0, ex = w.eve.x, ez = w.eve.z; const states = new Set();
  w.run(120, () => { moved += Math.hypot(w.eve.x - ex, w.eve.z - ez); ex = w.eve.x; ez = w.eve.z; states.add(w.eve.state); });
  assert.ok(moved > 20, `2분 동안 ${moved.toFixed(0)}m 이동`);
  assert.ok(['sit', 'loaf', 'groom', 'watch'].some(s => states.has(s)), [...states].join(','));
  const v = world(); v.eve.pet(); v.run(1.3);
  v.P.place = 'store0'; v.run(10);
  v.P.place = 'out'; const [x, z] = cellPos(og, nearestCell(og, v.eve.x + 5, v.eve.z, 2)); Object.assign(v.P, { x, z });
  const d0 = Math.hypot(v.P.x - v.eve.x, v.P.z - v.eve.z); v.run(4);
  assert.ok(Math.hypot(v.P.x - v.eve.x, v.P.z - v.eve.z) < d0 - 1, '실내에서 나온 뒤 다시 따라옴');
});

test('쓰다듬기 없이 접촉 순간 보호하고 7초 후에만 다시 발동한다',()=>{
  const w=world(), c=makeChaser(og,[w.P.x,w.P.z],false);
  w.chasers.push(c);
  c.mode='patrol';
  w.eve.step(DT,[c]);
  assert.equal(c.mode,'distract');
  assert.equal(w.eve.guardT,7);
  c.mode='chase'; c.distractT=0;
  for(let i=1;i<210;i++)w.eve.step(DT);
  assert.equal(c.mode,'chase');
  w.eve.step(DT);
  assert.equal(c.mode,'distract');
  assert.equal(w.said.filter(s=>s.includes('눈길')).length,2);
});
test('이브와 멀리 떨어지면 자동 보호가 발동하지 않는다',()=>{
  const w=world(); w.P.x+=15;
  const c=makeChaser(og,[w.P.x,w.P.z],false);
  w.chasers.push(c); c.mode='chase'; w.eve.step(DT,[c]);
  assert.equal(w.eve.guardT,0);
});
test('검수: 이브가 끈 망태할배는 이브를 따라 플레이어 곁까지 오지 않고, 가로지른 자리에서 확인 → 7초 뒤 다시 오면 이브가 또 막음 (곁에 있는데 먼저 피격 없음)', () => {
  const w = world(), rnd = makeRng(3);
  const [cx, cz] = cellPos(og, nearestCell(og, w.P.x + 7, w.P.z, 3));
  const c = makeChaser(og, [cx, cz], false); w.chasers.push(c); c.mode = 'chase';
  let hits = 0, saves = 0, minD = Infinity, inv = 0;
  for (let t = 0; t < 30; t += DT) {
    inv = Math.max(0, inv - DT);
    const was = c.distractT;
    const hit = stepChaser(c, { player: w.P, grid, rnd }, DT);
    w.eve.step(DT, hit ? [c] : []);
    if (!was && c.distractT) saves++;
    if (was > 0 && !c.distractT) minD = Math.min(minD, Math.hypot(c.x - w.P.x, c.z - w.P.z)); // 유인이 끝난 순간 거리
    if (hit && !c.distractT && inv <= 0) { hits++; inv = 5; c.stunT = 3; }
  }
  assert.ok(saves >= 2, `이브 보호 ${saves}번`);
  assert.ok(minD > 1.5, `유인이 끝난 순간 플레이어와 거리 ${minD.toFixed(2)}m`);
  assert.equal(hits, 0, '이브 곁에서는 7초마다 막아 줌');
});

test('발견 시 30초 자동 동행, 첫 쓰다듬기부터 90초, 연타로 무한 연장 불가',()=>{
  const {eve,P,run}=world();
  P.riding=true; eve.step(DT); assert.equal(eve.companionT,0);
  P.riding=false; eve.step(DT); assert.equal(eve.companionT,30);
  run(3); assert.ok(eve.pet()); assert.equal(eve.companionT,90);
  run(2); assert.ok(eve.pet()); assert.ok(eve.companionT<89);
});

test('동행 대기 중에도 추격 소리에 달려와 거리와 시야 조건을 만족하면 보호한다',()=>{
  const {P,chasers,eve}=world();
  Object.assign(P,{x:40,z:12}); eve.cooldownT=30;
  const c=makeChaser(og,[43,12],false); c.mode='chase'; chasers.push(c);
  eve.step(DT); assert.equal(eve.mode,'rescue'); assert.equal(eve.guardT,0);
  for(let i=0;i<120 && !eve.guardT;i++)eve.step(DT);
  assert.equal(eve.guardT,7); assert.equal(eve.companionT,0);
  assert.equal(c.mode,'distract');
});
