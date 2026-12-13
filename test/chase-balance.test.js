// 추격 밸런스: 집(비키 누나·바퀴벌레) 순찰·시야·수색·붙잡은 뒤, 동네(망태할배) 실내 진입 판단, 난이도 표
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBoxes, deviceBoxes, arrange, LEVELS, roomAt, ROOMS } from '../src/house/layout.js';
import { makeWorld } from '../src/house/physics.js';
import { isStairNode, nodeAt } from '../src/house/nav.js';
import { makeChasers, stepChasers, canSee, afterHit } from '../src/house/chaser.js';
import { CHASE_DIFF, chaseDiff, PROTECT } from '../src/chase-tuning.js';
import { buildGrid } from '../src/seoul/move.js';
import { outdoorBoxes, interiorBoxes, INTERIORS, TOWN, byId, doorOutside, interiorSpawn, CHASER_DEF } from '../src/seoul/layout.js';
import { makeChaser, stepChaser, onPlayerMoved, FOLLOW } from '../src/seoul/town.js';
import { makeRng } from '../src/maze.js';

const Wd = makeWorld([...buildBoxes(), ...deviceBoxes(arrange(1).spec)]);
const G = LEVELS.G, HIDE = { x: 1.6, y: LEVELS.U, z: 3, hidden: true };
const big = (at, diff = 'hard', seed = 2) => makeChasers(Wd, [{ type: 'large', level: 'G', at }], makeRng(seed), diff)[0];

test('난이도 표 한곳: 속도·감지 75/90/100%, 70/85/100%, 실내 진입 15/35/60%, 보호 5초', () => {
  assert.deepEqual([CHASE_DIFF.easy.speed, CHASE_DIFF.mid.speed, CHASE_DIFF.hard.speed], [0.75, 0.9, 1]);
  assert.deepEqual([CHASE_DIFF.easy.sight, CHASE_DIFF.mid.sight, CHASE_DIFF.hard.sight], [0.7, 0.85, 1]);
  assert.deepEqual([CHASE_DIFF.easy.enterChance, CHASE_DIFF.mid.enterChance, CHASE_DIFF.hard.enterChance], [0.15, 0.35, 0.6]);
  assert.ok(CHASE_DIFF.easy.giveUp < CHASE_DIFF.mid.giveUp && CHASE_DIFF.mid.giveUp < CHASE_DIFF.hard.giveUp, '포기 시간: 쉬움 짧게 · 어려움 길게');
  assert.equal(chaseDiff('???'), CHASE_DIFF.mid);
  assert.equal(PROTECT.afterHit, 5);
  const [e, h] = ['easy', 'hard'].map(d => big([9.0, 5.4], d));
  assert.ok(Math.abs(e.speed / h.speed - 0.75) < 1e-9 && Math.abs(e.sight / h.sight - 0.7) < 1e-9);
  const og = buildGrid(outdoorBoxes(), TOWN.w, TOWN.d, 0.5, 0.4);
  const m = makeChaser(og, [30, 30], false, 'easy');
  assert.ok(Math.abs(m.speed - CHASER_DEF.speed * 0.75) < 1e-9 && m.enterChance === 0.15);
});

test('집 시야: 벽 너머는 감지 거리 안이어도 못 봄, 문틈으로는 봄', () => {
  const c = big([6.6, 0.8]);
  assert.equal(canSee(c, { x: 5.3, y: G, z: 0.8 }), false, '주방 ↔ 가족실 벽');
  const d = big([6.6, 2.05]);
  assert.equal(canSee(d, { x: 5.3, y: G, z: 2.05 }), true, '열린 문');
  for (let i = 0; i < 90; i++) stepChasers([c], { x: 5.3, y: G, z: 0.8 }, 1 / 30);
  assert.notEqual(c.mode, 'chase', '벽 너머 플레이어를 쫓지 않음');
});

test('집 순찰: 걸어서만 움직이고 여러 방을 돎, 한 방에 몰리지 않음, 계단·문간을 목표로 삼지 않음', () => {
  for (const type of ['large', 'small']) {
    const [c] = makeChasers(Wd, [{ type, level: 'G', at: type === 'large' ? [3.0, 6.9] : [8.0, 2.4] }], makeRng(7), 'mid');
    const time = {}; let px = c.x, pz = c.z, maxJump = 0;
    for (let i = 0; i < 30 * 400; i++) {
      stepChasers([c], HIDE, 1 / 30);
      maxJump = Math.max(maxJump, Math.hypot(c.x - px, c.z - pz)); px = c.x; pz = c.z;
      const r = roomAt(c.x, c.y, c.z)?.id || 'stairs'; time[r] = (time[r] || 0) + 1 / 30;
      if (c.goal >= 0) assert.ok(!isStairNode(c.goal), '계단은 순찰 목표 아님');
    }
    assert.ok(maxJump < 0.05, `${type}: 순간이동 없음 (${maxJump.toFixed(3)}m)`);
    const rooms = Object.keys(time).filter(r => r !== 'stairs' && time[r] > 5);
    const top = Math.max(...Object.values(time)) / 400;
    assert.ok(rooms.length >= 5, `${type}: 여러 방 (${rooms.join(',')})`);
    assert.ok(top < 0.4, `${type}: 한 곳 비율 ${(top * 100).toFixed(0)}%`);
    for (const [room, list] of c.spots) { const R = ROOMS.find(r => r.id === room); for (const id of list.slice(0, 50)) assert.ok(c.nav.px[id] >= R.x0 + 0.5 - 1e-6 && c.nav.px[id] <= R.x1 - 0.5 + 1e-6, '문간·벽에서 0.5m 안쪽'); }
  }
});

test('집 추격: 놓치면 마지막 자리 수색 → 순찰로 돌아감 (어려움일수록 오래)', () => {
  const run = diff => {
    const c = big([9.0, 5.4], diff), p = { x: 9.0, y: G, z: 6.8 };
    for (let i = 0; i < 20; i++) stepChasers([c], p, 1 / 30);
    assert.equal(c.mode, 'chase');
    let t = 0, sawSearch = false;
    while (c.mode !== 'patrol' && t < 30) { stepChasers([c], HIDE, 1 / 30); t += 1 / 30; sawSearch ||= c.mode === 'search'; }
    assert.ok(sawSearch && c.mode === 'patrol', `${diff}: 수색 후 순찰`);
    return t;
  };
  const e = run('easy'), h = run('hard');
  assert.ok(e < h, `쉬움 ${e.toFixed(1)}초 < 어려움 ${h.toFixed(1)}초`);
});

test('집 붙잡은 뒤: 순간이동 없이 물러나 멀어지고, 그동안 닿아도 피해 없음', () => {
  const c = big([9.0, 5.4]), p = { x: 9.0, y: G, z: 6.3 };
  let hit = null; for (let i = 0; i < 30 * 10 && !hit; i++) hit = stepChasers([c], p, 1 / 30);
  assert.ok(hit);
  const at = [c.x, c.z]; afterHit(c, p);
  assert.deepEqual([c.x, c.z], at, '그 자리에서 멈춤 (순간이동 아님)');
  let again = null;
  for (let i = 0; i < 30 * PROTECT.retreat; i++) again ||= stepChasers([c], p, 1 / 30);
  assert.equal(again, null, '물러나는 동안 피해 없음');
  assert.ok(Math.hypot(c.x - p.x, c.z - p.z) > 1.0, `멀어짐 ${Math.hypot(c.x - p.x, c.z - p.z).toFixed(2)}m`);
});

test('집 숨기: 비키 누나 크기로 못 들어가는 가구 아래면 쫓지 않음, 바퀴벌레는 따라 들어감', () => {
  const table = { x: 10.3, y: G, z: 5.65 }; // 식탁 아래 (상판 0.68m)
  const [b, sm] = makeChasers(Wd, [{ type: 'large', level: 'G', at: [10.3, 7.6] }, { type: 'small', level: 'G', at: [10.3, 7.6] }], makeRng(1), 'hard');
  assert.equal(nodeAt(b.nav, table.x, table.y, table.z, 0.2), -1, '큰 몸은 식탁 아래 칸이 없음');
  assert.ok(nodeAt(sm.nav, table.x, table.y, table.z, 0.2) >= 0, '작은 몸은 들어감');
  for (let i = 0; i < 60; i++) stepChasers([b, sm], table, 1 / 30);
  assert.notEqual(b.mode, 'chase'); assert.equal(sm.mode, 'chase');
});

// ---------- 동네 ----------
const og = buildGrid(outdoorBoxes(), TOWN.w, TOWN.d, 0.5, 0.4), ig = {};
const grid = pl => pl === 'out' ? og : (ig[pl] ||= buildGrid(interiorBoxes(pl), INTERIORS[pl].w, INTERIORS[pl].d, 0.25, 0.4));
function chasing(id, dx = 4, diff = 'hard') {
  const door = doorOutside(byId(id)), c = makeChaser(og, [door.x + dx, door.z], false, diff), p = { place: 'out', x: door.x, z: door.z };
  for (let i = 0; i < 30; i++) stepChaser(c, { player: p, grid, rnd: makeRng(1) }, 1 / 30);
  assert.equal(c.mode, 'chase'); return { c, door };
}
test('동네 진입 판단: 진입마다 확률 한 번 · 쿨타임 · 안 보이거나 멀면 안 따라옴', () => {
  let calls = 0; const roll = v => () => (calls++, v);
  const a = chasing('arcade');
  assert.equal(onPlayerMoved(a.c, 'out', 'arcade', { rnd: roll(0.99), grid, at: a.door }), false, '확률 실패');
  assert.equal(calls, 1, '진입 이벤트당 한 번만 굴림');
  assert.equal(a.c.follow, null); assert.equal(a.c.mode, 'search', '문 앞 잠깐 수색');
  const b = chasing('arcade');
  assert.equal(onPlayerMoved(b.c, 'out', 'arcade', { rnd: roll(0), grid, at: b.door }), true);
  b.c.follow = null; b.c.mode = 'chase';
  assert.equal(onPlayerMoved(b.c, 'out', 'arcade', { rnd: roll(0), grid, at: b.door }), false, '쿨타임');
  b.c.clock += FOLLOW.cooldown + 1; b.c.mode = 'chase';
  assert.equal(onPlayerMoved(b.c, 'out', 'arcade', { rnd: roll(0), grid, at: b.door }), true, '쿨타임 지나면 다시');
  const far = chasing('arcade', 4); far.c.x += FOLLOW.enterRange; // 멀리
  assert.equal(onPlayerMoved(far.c, 'out', 'arcade', { rnd: roll(0), grid, at: far.door }), false, '멀면 안 따라옴');
  const idle = makeChaser(og, [30, 30]);
  assert.equal(onPlayerMoved(idle, 'out', 'arcade', { rnd: roll(0), grid, at: doorOutside(byId('arcade')) }), false, '추격 중이 아니면 안 따라옴');
});

test('동네 실내: 들어오기 전 예고 시간, 플레이어 곁(3m 안)에 안 나타남, 못 찾으면 문으로 나감, 오래 문가면 포기', () => {
  const a = chasing('arcade'), sp = interiorSpawn('arcade');
  onPlayerMoved(a.c, 'out', 'arcade', { rnd: () => 0, grid, at: a.door });
  assert.ok(FOLLOW.delay - FOLLOW.warnAt >= 1, '예고 후 1초 넘게 지나서 들어옴');
  const p = { place: 'arcade', x: sp.x, z: sp.z }; // 문가에 서 있음
  for (let i = 0; i < 30 * (FOLLOW.delay + FOLLOW.waitMax + 0.5); i++) stepChaser(a.c, { player: p, grid, rnd: makeRng(2) }, 1 / 30);
  assert.equal(a.c.place, 'out', '문가 플레이어 곁에 나타나지 않고 결국 포기');
  assert.equal(a.c.follow, null);
  const b = chasing('arcade');
  onPlayerMoved(b.c, 'out', 'arcade', { rnd: () => 0, grid, at: b.door });
  const q = { place: 'arcade', x: sp.x - 3.2, z: 3.0 };
  let t = 0; while (b.c.place !== 'arcade' && t < 10) { stepChaser(b.c, { player: q, grid, rnd: makeRng(2) }, 1 / 30); t += 1 / 30; }
  assert.equal(b.c.place, 'arcade');
  assert.ok(Math.hypot(b.c.x - q.x, b.c.z - q.z) >= FOLLOW.gap - 0.3, '들어온 자리와 플레이어 거리');
  const hid = { ...q }; // 문제 창이 열려 있음(가림) → 못 찾음
  for (t = 0; t < 30 && b.c.place === 'arcade'; t += 1 / 30) stepChaser(b.c, { player: hid, grid, rnd: makeRng(2), sheltered: true }, 1 / 30);
  assert.equal(b.c.place, 'out', `못 찾으면 문으로 나감 (${t.toFixed(1)}초)`);
});

test('문제·대화 창을 열면 쫓던 추격자가 물러남 (집: 먼 방으로 걸어감 · 동네: 실내면 문으로 나감), 닫은 뒤 보호 3초', async () => {
  const { backOff } = await import('../src/house/chaser.js');
  const { backOff: seoulBack } = await import('../src/seoul/town.js');
  assert.equal(PROTECT.afterUI, 3);
  const c = big([9.0, 5.4]), p = { x: 9.0, y: G, z: 6.6 };
  for (let i = 0; i < 20; i++) stepChasers([c], p, 1 / 30);
  assert.equal(c.mode, 'chase');
  const d0 = Math.hypot(c.x - p.x, c.z - p.z);
  backOff([c], p);
  let hit = null; for (let i = 0; i < 30 * 4; i++) hit ||= stepChasers([c], p, 1 / 30);
  assert.equal(hit, null, '물러나는 동안 부딪혀도 피해 없음');
  assert.ok(Math.hypot(c.x - p.x, c.z - p.z) > d0 + 0.5, '멀어짐');
  // 동네 실내
  const a = chasing('arcade'), sp = interiorSpawn('arcade');
  onPlayerMoved(a.c, 'out', 'arcade', { rnd: () => 0, grid, at: a.door });
  const q = { place: 'arcade', x: sp.x - 3.2, z: 3.0 };
  for (let t = 0; t < 10 && a.c.place !== 'arcade'; t += 1 / 30) stepChaser(a.c, { player: q, grid, rnd: makeRng(2) }, 1 / 30);
  for (let i = 0; i < 15; i++) stepChaser(a.c, { player: q, grid, rnd: makeRng(2) }, 1 / 30);
  seoulBack(a.c, q, grid, makeRng(3));
  let h2 = false, t = 0; for (; t < 15 && a.c.place === 'arcade'; t += 1 / 30) h2 ||= stepChaser(a.c, { player: q, grid, rnd: makeRng(2) }, 1 / 30);
  assert.equal(a.c.place, 'out', `문으로 나감 (${t.toFixed(1)}초)`); assert.equal(h2, false, '나가는 동안 다시 쫓지 않음');
});
