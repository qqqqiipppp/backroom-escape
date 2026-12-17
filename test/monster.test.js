import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLevel, makeRng } from '../src/maze.js';
import { walkable, flowField, createMonster, stepMonster, repelMonster, alertLurk, doorOutside, MONSTER_HIT_RANGE } from '../src/monster.js';
import { CELL } from '../src/physics.js';

const NONE = n => new Float32Array(n * n).fill(Infinity);

test('괴물은 방 안과 방 문 칸에 절대 들어가지 않음 (배회·추격·잠복)', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const lv = generateLevel(seed), ok = walkable(lv), rnd = makeRng(seed), N = lv.size;
    const m = createMonster(lv, ok, rnd);
    const room = lv.rooms[1 + (seed % 6)], o = doorOutside(room);
    const ctx = { lv, ok, toPlayer: NONE(N), lurkFlow: flowField(lv, ok, o.x, o.y) };
    for (let i = 0; i < 4000; i++) {
      if (i === 1500) alertLurk(m);
      if (i === 3000) { const p = ok.findIndex(v => v); ctx.toPlayer = flowField(lv, ok, p % N, Math.floor(p / N)); }
      stepMonster(m, 0.05, ctx);
      const cell = Math.floor(m.z / CELL) * N + Math.floor(m.x / CELL);
      assert.equal(ok[cell], 1, `seed ${seed} step ${i}: 다닐 수 없는 칸에 있음`);
    }
  }
});

test('복도의 학생을 쫓아가 따라잡음', () => {
  const lv = generateLevel(3), ok = walkable(lv), N = lv.size, m = createMonster(lv, ok, makeRng(3));
  const p = doorOutside(lv.rooms[0]);
  const ctx = { lv, ok, toPlayer: flowField(lv, ok, p.x, p.y) };
  m.state = 'chase'; m.t = 99;
  let i = 0;
  while ((m.cx !== p.x || m.cy !== p.y) && i++ < 5000) stepMonster(m, 0.05, ctx);
  assert.ok(i < 5000, '따라잡지 못함');
});

test('학생이 방에 들어가면(길이 없으면) 추격을 포기함', () => {
  const lv = generateLevel(3), ok = walkable(lv), m = createMonster(lv, ok, makeRng(3));
  const ctx = { lv, ok, toPlayer: NONE(lv.size) };
  m.state = 'chase'; m.t = 4;
  for (let i = 0; i < 200; i++) stepMonster(m, 0.05, ctx);
  assert.equal(m.state, 'wander');
});

test('오답 → 그 방 문 앞까지 와서 기다리다 돌아감', () => {
  const lv = generateLevel(4), ok = walkable(lv), m = createMonster(lv, ok, makeRng(4));
  const o = doorOutside(lv.rooms[2]);
  const ctx = { lv, ok, toPlayer: NONE(lv.size), lurkFlow: flowField(lv, ok, o.x, o.y) };
  alertLurk(m);
  m.travel = 999; // 멀어도 도착할 때까지
  let i = 0;
  while ((m.cx !== o.x || m.cy !== o.y) && i++ < 5000) stepMonster(m, 0.05, ctx);
  assert.ok(i < 5000, '문 앞에 오지 못함');
  assert.ok(m.t > 9.9, '가는 동안 대기 시간이 줄어듦');
  for (let k = 0; k < 180; k++) stepMonster(m, 0.05, ctx); // 9초: 아직 기다림
  assert.equal(m.state, 'lurk');
  for (let k = 0; k < 40; k++) stepMonster(m, 0.05, ctx); // 10초를 넘기면 돌아감
  assert.equal(m.state, 'wander');
});

test('인형: 가까우면 인형에게 가서 머물고, 한 번 속은 뒤에는 다시 속지 않음', () => {
  const lv = generateLevel(6), ok = walkable(lv), N = lv.size, m = createMonster(lv, ok, makeRng(6));
  const doll = { x: m.cx, y: m.cy }; // 괴물 근처 칸에 인형
  const d0 = flowField(lv, ok, m.cx, m.cy);
  const near = d0.findIndex(v => v === 5);
  doll.x = near % N; doll.y = Math.floor(near / N);
  const ctx = { lv, ok, toPlayer: NONE(N), decoyFlow: flowField(lv, ok, doll.x, doll.y) };
  stepMonster(m, 0.05, ctx);
  assert.equal(m.state, 'decoy');
  for (let i = 0; i < 300; i++) stepMonster(m, 0.05, ctx); // 15초
  assert.ok(ctx.decoyFlow[m.cy * N + m.cx] <= 1, '인형 옆에 없음');
  for (let i = 0; i < 400; i++) stepMonster(m, 0.05, ctx);
  assert.equal(m.state, 'wander');
  assert.ok(m.decoyDone);
  stepMonster(m, 0.05, ctx);
  assert.equal(m.state, 'wander', '같은 인형에 다시 속음');
});

test('인형에게 가는 중에 학생이 인형을 주워도 멈추지 않고 배회로 돌아감', () => {
  const lv = generateLevel(3), ok = walkable(lv), m = createMonster(lv, ok, makeRng(4));
  const flow = flowField(lv, ok, m.cx, m.cy);
  stepMonster(m, 0.05, { lv, ok, toPlayer: new Float32Array(lv.size * lv.size).fill(Infinity), lurkFlow: null, decoyFlow: flow });
  assert.equal(m.state, 'decoy');
  assert.doesNotThrow(() => stepMonster(m, 0.05, { lv, ok, toPlayer: new Float32Array(lv.size * lv.size).fill(Infinity), lurkFlow: null, decoyFlow: null }));
  assert.equal(m.state, 'wander');
});

test('두 번째 괴물은 첫 괴물과 멀리 떨어져 등장', () => {
  for (const seed of [1, 3, 7]) {
    const lv = generateLevel(seed), ok = walkable(lv), a = createMonster(lv, ok, makeRng(1)), b = createMonster(lv, ok, makeRng(2), a);
    const d = flowField(lv, ok, a.cx, a.cy)[b.cy * lv.size + b.cx];
    assert.ok(d >= 10 && d !== Infinity, `seed ${seed}: 거리 ${d}`);
  }
});

test('토벌봉은 꺾인 복도와 막다른 길에서도 약 2초의 거리를 확보한다', () => {
  const size = 11, player = { x: 2.5 * CELL, z: 5.5 * CELL };
  for (const farther of [[], [[4, 5], [4, 6], [4, 7]]]) {
    const lv = { size }, ok = new Uint8Array(size * size);
    for (const [x, y] of [[2, 5], [3, 5], ...farther]) ok[y * size + x] = 1;
    const ctx = { lv, ok, toPlayer: flowField(lv, ok, 2, 5) };
    const m = { x: player.x + 2.5, z: player.z, cx: 3, cy: 5, next: 5 * size + 2, state: 'chase', t: 4, rnd: makeRng(1) };

    repelMonster(m, player, ctx);
    const dt = 1 / 120;
    let hitAt = Infinity;
    for (let i = 1; i <= 300; i++) {
      stepMonster(m, dt, ctx);
      assert.equal(ok[Math.floor(m.z / CELL) * size + Math.floor(m.x / CELL)], 1);
      if (!m.repel && Math.hypot(m.x - player.x, m.z - player.z) < MONSTER_HIT_RANGE) {
        hitAt = i * dt;
        break;
      }
    }
    assert.ok(hitAt >= 1.95 && hitAt <= 2.1, '재접근 시간 ' + hitAt);
  }
});

test('복도 상식 퀴즈(명화 액자·화분)를 푸는 동안 괴물은 학생 둘레 3칸(약 9m) 안으로 오지 않고, 이미 가까우면 물러남', async () => {
  const { QUIET } = await import('../src/monster.js');
  for (let seed = 1; seed <= 12; seed++) {
    const lv = generateLevel(seed), ok = walkable(lv), N = lv.size;
    const cells = [...ok.keys()].filter(i => ok[i]);
    const p = cells[Math.floor(cells.length / 2)], avoid = flowField(lv, ok, p % N, Math.floor(p / N));
    const ms = [1, 2, 3].map(k => createMonster(lv, ok, makeRng(seed * 10 + k)));
    const near = cells.find(i => avoid[i] === 1); // 바로 옆 칸에서 시작하는 괴물 하나
    Object.assign(ms[0], { cx: near % N, cy: Math.floor(near / N), x: (near % N + 0.5) * CELL, z: (Math.floor(near / N) + 0.5) * CELL, next: p, state: 'wander' }); // 이미 학생 칸으로 가던 중
    const ctx = { lv, ok, toPlayer: NONE(N), avoid };
    for (let i = 0; i < 1200; i++) { // 60초
      for (const m of ms) stepMonster(m, 0.05, ctx);
      { const c = Math.floor(ms[0].z / CELL) * N + Math.floor(ms[0].x / CELL); assert.ok(avoid[c] >= 1, `seed ${seed}: 가던 괴물이 학생 칸까지 들어옴`); }
      if (i >= 120) for (const m of ms) { // 6초 뒤부터는 모두 밖
        const c = Math.floor(m.z / CELL) * N + Math.floor(m.x / CELL);
        assert.ok(avoid[c] >= QUIET, `seed ${seed} t=${(i * 0.05).toFixed(1)}: 괴물이 ${avoid[c]}칸 거리`);
      }
    }
    for (const m of ms) { const c = Math.floor(m.z / CELL) * N + Math.floor(m.x / CELL); assert.equal(ok[c], 1); }
  }
});
