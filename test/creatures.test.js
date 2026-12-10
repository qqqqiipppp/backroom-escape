import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLevel } from '../src/maze.js';
import { walkable, flowField } from '../src/monster.js';
import { placeCreatures, stepDust, sweepDust, dustHit, stepMice, makeTrap, MICE, webAt } from '../src/creatures.js';
import { CELL } from '../src/physics.js';

const NONE = n => new Float32Array(n * n).fill(Infinity);

test('배치: 같은 시드면 같음, 모두 복도 칸, 거미줄 5·먼지 괴물 2·생쥐 4·상식 퀴즈 자리 6(벽 옆)', () => {
  for (const seed of [1, 2, 3, 6, 9]) {
    const lv = generateLevel(seed), ok = walkable(lv), a = placeCreatures(lv, ok, seed), b = placeCreatures(lv, ok, seed);
    assert.deepEqual(a.webs.map(w => w.cell), b.webs.map(w => w.cell));
    assert.equal(a.webs.length, 5); assert.equal(a.dusts.length, 2); assert.equal(a.mice.length, MICE); assert.equal(a.quiz.length, 6);
    for (const c of [...a.webs.map(w => w.cell), ...a.dusts.map(d => d.home), ...a.mice.map(m => m.cell), ...a.quiz.map(q => q.cell)]) assert.equal(ok[c], 1);
    for (const q of a.quiz) assert.equal(ok[q.cell + q.dir[0] + q.dir[1] * lv.size], 0, '퀴즈 자리 뒤는 벽');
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

test('생쥐: 쥐덫이 없으면 계속 돌아다니고, 쥐덫 근처(미끼 4칸 안)로 오면 끌려와 잡힘', () => {
  const lv = generateLevel(6), ok = walkable(lv), N = lv.size, cr = placeCreatures(lv, ok, 6);
  const far = new Float32Array(N * N).fill(Infinity);
  const start = cr.mice.map(m => m.cell);
  for (let i = 0; i < 400; i++) assert.equal(stepMice(cr, 0.05, { lv, ok, toPlayer: far, trap: null }), null);
  assert.ok(cr.mice.some((m, k) => m.cell !== start[k]), '생쥐가 움직여야 함');
  for (const m of cr.mice) assert.equal(ok[m.cell], 1, '생쥐는 복도에만');
  const m0 = cr.mice[0], trap = makeTrap(lv, ok, m0.cell); // 생쥐 바로 근처에 쥐덫
  let got = null;
  for (let i = 0; i < 400 && !got; i++) got = stepMice(cr, 0.05, { lv, ok, toPlayer: far, trap });
  assert.ok(got, '잡혀야 함');
  assert.equal(got.state, 'caught'); assert.equal(trap.mouse, got);
});

test('생쥐: 쥐덫이 칸 가운데에서 어긋나 있어도(학생 앞 0.7m에 놓음) 잡힘', () => {
  const lv = generateLevel(6), ok = walkable(lv), N = lv.size, cr = placeCreatures(lv, ok, 6);
  const far = new Float32Array(N * N).fill(Infinity);
  const trap = makeTrap(lv, ok, cr.mice[0].cell);
  trap.x += 1.0; trap.z -= 0.6; // 같은 칸 안, 가운데에서 1m 넘게 떨어짐
  let got = null;
  for (let i = 0; i < 1200 && !got; i++) got = stepMice(cr, 0.05, { lv, ok, toPlayer: far, trap });
  assert.ok(got, '잡혀야 함');
  assert.ok(Math.hypot(got.x - trap.x, got.z - trap.z) < 0.01, '잡힌 생쥐는 쥐덫 위에');
});

test('생쥐: 잡혀서 줄면 45초 뒤 학생에게서 먼 곳에 새로 나타남', () => {
  const lv = generateLevel(6), ok = walkable(lv), N = lv.size, cr = placeCreatures(lv, ok, 6);
  const far = new Float32Array(N * N).fill(Infinity);
  cr.mice[0].state = 'caught';
  for (let i = 0; i < 44 / 0.05; i++) stepMice(cr, 0.05, { lv, ok, toPlayer: far, trap: null });
  assert.equal(cr.mice.filter(m => m.state === 'roam').length, MICE - 1);
  for (let i = 0; i < 2 / 0.05; i++) stepMice(cr, 0.05, { lv, ok, toPlayer: far, trap: null });
  assert.equal(cr.mice.filter(m => m.state === 'roam').length, MICE);
});
