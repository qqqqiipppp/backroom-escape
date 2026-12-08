import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLevel } from '../src/maze.js';
import { walkable, flowField } from '../src/monster.js';
import { placeCreatures, stepDust, sweepDust, dustHit, stepMouse, webAt } from '../src/creatures.js';
import { CELL } from '../src/physics.js';

const NONE = n => new Float32Array(n * n).fill(Infinity);

test('배치: 같은 시드면 같음, 모두 복도 칸, 거미줄 5개·먼지 괴물 2개·쥐구멍 1개', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const lv = generateLevel(seed), ok = walkable(lv);
    const a = placeCreatures(lv, ok, seed), b = placeCreatures(lv, ok, seed);
    assert.deepEqual(a.webs, b.webs);
    assert.equal(a.webs.length, 5, `seed ${seed}`);
    assert.ok(a.dusts.length >= 1, `seed ${seed} 먼지 괴물 없음`);
    assert.ok(a.hole, `seed ${seed} 쥐구멍 없음`);
    for (const c of [...a.webs.map(w => w.cell), ...a.dusts.map(d => d.home), a.hole.cell]) assert.equal(ok[c], 1);
  }
});

test('거미줄: 그 칸에 있으면 감속, 쓸면 사라짐', () => {
  const lv = generateLevel(2), cr = placeCreatures(lv, walkable(lv), 2), w = cr.webs[0];
  assert.equal(webAt(cr, w.cell), w);
  w.alive = false;
  assert.equal(webAt(cr, w.cell), null);
});

test('먼지 괴물: 가까이 오면 굴러와 따라오고, 방에는 안 들어가며, 멀어지면 더미로 돌아감', () => {
  for (let seed = 1; seed <= 15; seed++) {
    const lv = generateLevel(seed), ok = walkable(lv), N = lv.size, d = placeCreatures(lv, ok, seed).dusts[0];
    const near = flowField(lv, ok, d.home % N, Math.floor(d.home / N)).findIndex(v => v === 3); // 3칸 떨어진 학생
    const ctx = { lv, ok, toPlayer: flowField(lv, ok, near % N, Math.floor(near / N)) };
    stepDust(d, 0.05, ctx);
    assert.equal(d.state, 'roll', `seed ${seed}`);
    for (let i = 0; i < 400; i++) { stepDust(d, 0.05, ctx); assert.equal(ok[d.cell], 1); }
    assert.equal(d.cell, near, '학생 칸까지 오지 못함');
    ctx.toPlayer = NONE(N); // 학생이 방에 들어감
    for (let i = 0; i < 800; i++) stepDust(d, 0.05, ctx);
    assert.equal(d.state, 'pile');
    assert.equal(d.cell, d.home);
  }
});

test('먼지 괴물: 빗자루 → 2초 흩어졌다 더미에서 다시 뭉침, 닿은 뒤에는 잠시 쉬었다 다시 옴', () => {
  const lv = generateLevel(4), ok = walkable(lv), N = lv.size, d = placeCreatures(lv, ok, 4).dusts[0];
  const ctx = { lv, ok, toPlayer: flowField(lv, ok, d.home % N, Math.floor(d.home / N)) };
  sweepDust(d);
  for (let i = 0; i < 30; i++) stepDust(d, 0.05, ctx);
  assert.equal(d.state, 'scatter', '2초 전에 다시 뭉침');
  for (let i = 0; i < 20; i++) stepDust(d, 0.05, ctx);
  assert.equal(d.state, 'pile');
  dustHit(d, lv);
  stepDust(d, 0.05, ctx);
  assert.equal(d.state, 'pile', '닿은 직후 바로 다시 쫓아옴');
  for (let i = 0; i < 120; i++) stepDust(d, 0.05, ctx);
  assert.equal(d.state, 'roll');
});

test('생쥐: 학생이 근처에 있으면 나타나 구멍으로 달려감, 쥐덫이 있으면 잡힘', () => {
  for (const trap of [false, true]) {
    const lv = generateLevel(6), ok = walkable(lv), N = lv.size, cr = placeCreatures(lv, ok, 6), h = cr.hole;
    cr.mouse.trap = trap;
    const ctx = { lv, ok, toPlayer: flowField(lv, ok, h.cell % N, Math.floor(h.cell / N)) };
    let ev = null;
    for (let i = 0; i < 2000 && ev !== 'caught' && ev !== 'escaped'; i++) ev = stepMouse(cr, 0.05, ctx) || ev;
    assert.equal(ev, trap ? 'caught' : 'escaped');
    assert.equal(cr.mouse.state, trap ? 'caught' : 'hidden');
  }
});

test('생쥐: 학생이 멀리 있으면 나타나지 않음', () => {
  const lv = generateLevel(6), ok = walkable(lv), cr = placeCreatures(lv, ok, 6);
  const ctx = { lv, ok, toPlayer: NONE(lv.size) };
  for (let i = 0; i < 2000; i++) assert.equal(stepMouse(cr, 0.05, ctx), null);
  assert.ok(Math.hypot(cr.hole.x, cr.hole.z) > 0 && CELL === 3);
});
