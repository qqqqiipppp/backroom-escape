// 3단계 작아진 우리 집: 배치·학습량·이동 물리·지름길·기울기 대체·추격 경로·필수 NPC만으로 탈출
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildBoxes, deviceBoxes, arrange, START, PET_DOOR, NPCS, RIDES, STAIRS, ROOMS, LEVELS, roomAt } from '../src/house/layout.js';
import { PHYS, makeWorld, makeBody, step, contextAction, doContext, blocked, pathPoint, pathLength, stepRide } from '../src/house/physics.js';
import { buildNav, nodeAt, flow, pathTo } from '../src/house/nav.js';
import { makeChasers, noGo } from '../src/house/chaser.js';
import { makeTiltCore, makeTilt } from '../src/house/tilt.js';
import { talk } from '../src/house/npc.js';
import { setupGameFrom, answer, pick, tryExit, sealed, furnitureOf, needsAction, progress } from '../src/game.js';
import { sameKey } from '../src/learning.js';
import { makeRng } from '../src/maze.js';

const read = id => JSON.parse(readFileSync(new URL(`../data/packs/${id}.json`, import.meta.url)));
const idx = JSON.parse(readFileSync(new URL('../data/packs/index.json', import.meta.url)));
const merge = ids => { const tag = id => q => ({ ...q, src: id, semSrc: idx.units.find(u => u.id === id).sem }); return { main: ids.flatMap(id => read(id).main.map(tag(id))), sub: ids.flatMap(id => read(id).sub.map(tag(id))) }; };
const sem1 = idx.units.filter(u => u.id.startsWith('m5-1-') && u.ready).map(u => u.id), sem2 = idx.units.filter(u => u.id.startsWith('m5-2-') && u.ready).map(u => u.id);
const right = q => q.type === 'multi' ? q.answer.map(String) : q.type === 'choice' || q.type === 'order' ? q.answer : String([].concat(q.answer)[0]);
const world = seed => makeWorld([...buildBoxes(), ...deviceBoxes(arrange(seed).spec)]);
const P_AGENT = { r: PHYS.radius, h: PHYS.height, stairs: true };

// 길찾기 경로를 실제 이동 물리로 따라가기 (dt를 섞어 큰 프레임 지연도 포함)
function walk(Wd, b, nav, path, maxT = 120) {
  const pts = path.map(id => [nav.px[id], nav.py[id], nav.pz[id]]);
  let k = 1, t = 0, i = 0;
  while (k < pts.length && t < maxT) {
    const [x, , z] = pts[k], dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz);
    if (d < 0.04 && !b.climb) { k++; continue; }
    const dt = i++ % 50 === 0 ? 0.2 : 1 / 30;
    step(Wd, b, { mx: dx / (d || 1), mz: dz / (d || 1), run: d > 0.15 }, dt);
    t += dt;
  }
  return { ok: k >= pts.length, t };
}

test('집 학습량: 단서 6 + 최종 준비 1, 단원 25 · 학기 30 · 학년 35 문항', () => {
  const cases = [['unit', read('m5-1-1'), 25, 0], ['semester', merge(sem1), 30, 5], ['grade', merge([...sem1, ...sem2]), 35, 10]];
  for (const [scope, pack, total, review] of cases) for (const seed of [1, 2]) {
    const g = setupGameFrom(arrange(seed).spec, pack, seed, 'mid', { gameTheme: 'house', scope });
    const qs = g.objects.flatMap(o => [o.question, o.review?.question].filter(Boolean));
    assert.equal(qs.length, total, scope);
    assert.equal(new Set(qs.map(sameKey)).size, total, '중복 없음');
    assert.equal(g.objects.filter(o => o.review).length, review);
    assert.deepEqual(g.bundles.map(b => b.subs.length), [3, 3, 3, 3, 2, 2, 2]);
    assert.equal(g.code.length, 6, '펫도어 암호 6자리');
    assert.equal(progress(g).total, total);
  }
});

test('주방·식당은 별도 묶음, 지하 단서 6과 도구는 서로 독립(순환 없음)', () => {
  const g = setupGameFrom(arrange(3).spec, read('m5-1-1'), 3, 'mid', { gameTheme: 'house', scope: 'unit' });
  const main = room => g.objects.find(o => o.room === room && o.kind !== 'furniture');
  assert.notEqual(main('kitchen').bundle, main('dining').bundle);
  const c6 = g.objects.find(o => o.kind === 'clue' && o.no === 6), tool = g.objects.find(o => o.kind === 'key');
  assert.equal(c6.room, 'laundry'); assert.equal(tool.room, 'boiler'); assert.notEqual(c6.id, tool.id);
  // 도구 묶음 재료만 모으면 도구가 열리고, 단서 6 묶음 재료만 모으면 단서 6이 열림
  for (const f of furnitureOf(g, tool)) f.picked = true;
  assert.ok(!sealed(g, tool) && sealed(g, c6));
  assert.ok(furnitureOf(g, c6).every(f => f.bundle === c6.bundle));
});

test('지도상 연결: 시드 30개, 시작 → 모든 기물·필수 NPC·펫도어·지름길 끝 (서서 걷는 몸 기준)', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const Wd = world(seed), nav = buildNav(Wd, P_AGENT), d = flow(nav, nodeAt(nav, START.x, START.y, START.z));
    const { spec, chasers } = arrange(seed);
    for (const b of spec) for (const o of [b.main, ...b.subs]) {
      const [x, z] = o.face ? [o.x, o.z] : [o.x + 0.2, o.z];
      const n = nodeAt(nav, x, o.y, z, 0.3);
      assert.ok(n >= 0 && d[n] >= 0, `seed ${seed} ${b.room} ${o.name}`);
    }
    for (const n of NPCS.filter(n => n.required)) assert.ok(d[nodeAt(nav, n.at[0] + 0.2, n.at[1], n.at[2])] >= 0, `seed ${seed} ${n.id}`);
    assert.ok(d[nodeAt(nav, PET_DOOR.front[0], PET_DOOR.y, PET_DOOR.front[1])] >= 0, `seed ${seed} 펫도어`);
    for (const r of RIDES) for (const p of [r.path[0], r.path.at(-1)]) assert.ok(d[nodeAt(nav, p[0], p[1], p[2])] >= 0, `seed ${seed} ${r.id}`);
    // 추격자 시작점은 시작 방·착지점에서 떨어져 있음
    for (const c of chasers) for (const g of noGo()) if (g.level === c.level) assert.ok(Math.hypot(c.at[0] - g.x, c.at[1] - g.z) > g.r, `seed ${seed} 추격자 시작점`);
  }
});

test('실제 걸어서 이동: 시드 3개, 시작 → 모든 기물 → 필수 NPC → 펫도어 (물리 이동, 큰 프레임 지연 포함)', () => {
  for (const seed of [1, 7, 23]) {
    const Wd = world(seed), nav = buildNav(Wd, P_AGENT), b = makeBody(START.x, START.y, START.z);
    const { spec } = arrange(seed);
    const goals = [...spec.flatMap(bd => [bd.main, ...bd.subs].map(o => [o.face ? o.x : o.x + 0.2, o.y, o.z, `${bd.room} ${o.name}`])), [NPCS[0].at[0] + 0.2, NPCS[0].at[1], NPCS[0].at[2], 'NPC'], [PET_DOOR.front[0], PET_DOOR.y, PET_DOOR.front[1], '펫도어']];
    let total = 0;
    for (const [x, y, z, name] of goals) {
      const path = pathTo(nav, flow(nav, nodeAt(nav, x, y, z, 0.3)), nodeAt(nav, b.x, b.y, b.z, 0.3));
      assert.ok(path, `seed ${seed} 경로 ${name}`);
      const r = walk(Wd, b, nav, path);
      assert.ok(r.ok, `seed ${seed} 걸어서 ${name} (${b.x.toFixed(2)}, ${b.y.toFixed(2)}, ${b.z.toFixed(2)})`);
      assert.ok(Math.abs(b.y - y) < 0.05, `seed ${seed} ${name} 높이`);
      total += r.t;
    }
    assert.ok(total < 600, `이동 시간 ${total.toFixed(0)}초`);
  }
});

test('계단 왕복: 한 층 5~8초, 내려갈 때 옆으로 빠지지 않음', () => {
  const Wd = world(1), time = (b, mx, until, run, dt = 1 / 60) => { let t = 0; while (!until(b) && t < 30) { step(Wd, b, { mx, mz: 0, run }, dt); t += dt; } return t; };
  const up = makeBody(1.2, LEVELS.G, 8.5);
  const tWalk = time(up, 1, b => b.y >= LEVELS.U - 0.01, false);
  assert.ok(tWalk >= 5 && tWalk <= 8, `2층 걸어서 ${tWalk.toFixed(1)}초`);
  const tDown = time(up, -1, b => b.y <= LEVELS.G + 0.01 && b.x < 1.5, false);
  assert.ok(tDown >= 4 && tDown <= 8, `내려오기 ${tDown.toFixed(1)}초`);
  const run = makeBody(1.2, LEVELS.G, 8.5);
  const tRun = time(run, 1, b => b.y >= LEVELS.U - 0.01, true, 1 / 20);
  assert.ok(tRun >= 4 && tRun <= 8, `2층 달려서 ${tRun.toFixed(1)}초`);
  const bd = makeBody(1.2, LEVELS.G, 5.5);
  const tB = time(bd, 1, b => b.y <= LEVELS.B + 0.01, false);
  assert.ok(tB >= 4 && tB <= 8, `지하 ${tB.toFixed(1)}초`);
  const tBack = time(bd, -1, b => b.y >= LEVELS.G - 0.01 && b.x < 1.45, true);
  assert.ok(tBack <= 8, `지하에서 올라오기 ${tBack.toFixed(1)}초`);
  // 계단 중간에서 옆(난간 쪽)으로 밀어도 떨어지지 않음
  const side = makeBody(1.2, LEVELS.G, 8.5); time(side, 1, b => b.y >= 1.4, false);
  const y0 = side.y; for (let i = 0; i < 120; i++) step(Wd, side, { mx: 0, mz: -1 }, 1 / 60);
  assert.ok(Math.abs(side.y - y0) < 0.01 && side.z > 8.05, '난간 쪽으로 안 빠짐');
});

test('추락 방지: 높은 가장자리에서 멈춤, 옆걸음·뒤로는 됨, 점프해도 안 떨어짐, 큰 지연에도 벽 통과 없음', () => {
  const Wd = world(1);
  // 침대 위 (높이 0.5)
  const b = makeBody(1.0, LEVELS.U + 0.5, 0.6);
  for (let i = 0; i < 240; i++) step(Wd, b, { mx: 0, mz: 1, run: true }, 1 / 60);
  assert.ok(Math.abs(b.y - (LEVELS.U + 0.5)) < 1e-6, '침대 끝에서 멈춤');
  const z0 = b.z; for (let i = 0; i < 60; i++) step(Wd, b, { mx: 1, mz: 0 }, 1 / 60);
  assert.ok(b.x > 1.2 && Math.abs(b.z - z0) < 0.02, '옆걸음');
  for (let i = 0; i < 60; i++) step(Wd, b, { mx: 0, mz: -1 }, 1 / 60);
  assert.ok(b.z < z0 - 0.1, '뒤로');
  for (let i = 0; i < 30; i++) { step(Wd, b, { mx: 0, mz: 1, run: true, jump: i === 10 }, 1 / 60); }
  for (let i = 0; i < 120; i++) step(Wd, b, { mx: 0, mz: 1, run: true }, 1 / 60);
  assert.ok(Math.abs(b.y - (LEVELS.U + 0.5)) < 1e-6, '점프해도 침대 위');
  // 2층 계단 구멍
  const h = makeBody(1.2, LEVELS.U, 8.5);
  for (let i = 0; i < 180; i++) step(Wd, h, { mx: 1, mz: 0, run: true }, 1 / 60);
  assert.equal(h.y, LEVELS.U, '구멍으로 안 떨어짐');
  // '내려가기'로만 내려옴
  const act = contextAction(Wd, b, [0, 1]);
  assert.equal(act?.type, 'down');
  doContext(Wd, b, act); const ys = [];
  for (let i = 0; i < 60; i++) { step(Wd, b, { mx: 0, mz: 0 }, 1 / 60); ys.push(b.y); }
  assert.ok(Math.abs(b.y - LEVELS.U) < 1e-6, '바닥에 내려옴');
  assert.ok(ys.every((y, i) => i === 0 || Math.abs(y - ys[i - 1]) < 0.06), '높이가 연속으로 변함');
  // 큰 프레임 지연 한 번에 벽을 지나가지 않음 (2층 복도 벽 x = 7)
  const w = makeBody(6.5, LEVELS.U, 4.0); w.vx = 1.4;
  step(Wd, w, { mx: 1, mz: 0, run: true }, 1.0);
  assert.ok(w.x < 6.95, `벽 앞 ${w.x}`);
  // 머리 위가 낮으면 점프 안 됨 (침대 아래)
  const u = makeBody(1.0, LEVELS.U, 0.6);
  assert.ok(step(Wd, u, { mx: 0, mz: 0, jump: true }, 1 / 60).includes('jump-low'));
  // 지형 이탈 → 마지막 안전 지점 (손실 없음)
  const r = makeBody(3, LEVELS.U, 3); for (let i = 0; i < 60; i++) step(Wd, r, { mx: 0, mz: 0 }, 1 / 60);
  r.y = -10; assert.ok(step(Wd, r, { mx: 0, mz: 0 }, 1 / 60).includes('recovered')); assert.equal(r.y, LEVELS.U);
});

test('작은 몸: 침대 아래는 서서, 소파 아래·쥐구멍은 웅크려서 · 책 더미는 자동, 침대는 기어오르기', () => {
  const Wd = world(1);
  const sofa = makeBody(1.85, LEVELS.G, 2.2);
  for (let i = 0; i < 60; i++) step(Wd, sofa, { mx: -1, mz: 0 }, 1 / 60);
  assert.ok(sofa.x > 1.37, '서서는 소파 아래로 못 감');
  const act = contextAction(Wd, sofa, [-1, 0]); assert.equal(act?.type, 'crouch');
  doContext(Wd, sofa, act);
  for (let i = 0; i < 70; i++) step(Wd, sofa, { mx: -1, mz: 0 }, 1 / 60);
  assert.ok(sofa.x < 1.25, '웅크리면 소파 아래로');
  assert.equal(contextAction(Wd, sofa, [-1, 0]), null, '소파 아래에서는 못 일어섬');
  const hole = makeBody(5.85, LEVELS.G, 4.11); hole.crouch = true;
  for (let i = 0; i < 90; i++) step(Wd, hole, { mx: 1, mz: 0 }, 1 / 60);
  assert.ok(hole.x > 6.1, '쥐구멍 통과');
  const bed = makeBody(1.0, LEVELS.U, 1.6);
  for (let i = 0; i < 90; i++) step(Wd, bed, { mx: 0, mz: -1 }, 1 / 60);
  assert.ok(bed.z < 1.0 && bed.y === LEVELS.U, '침대 아래 서서 지나감');
  const bk = makeBody(2.3, LEVELS.U, 1.2);
  for (let i = 0; i < 90 && !(bk.y > LEVELS.U + 0.1 && !bk.climb); i++) step(Wd, bk, { mx: 0, mz: -1 }, 1 / 60);
  for (let i = 0; i < 30; i++) step(Wd, bk, { mx: 0, mz: 0 }, 1 / 60);
  assert.ok(Math.abs(bk.y - (LEVELS.U + 0.2)) < 1e-6, '책 더미 자동으로 오름');
  for (let i = 0; i < 30; i++) step(Wd, bk, { mx: -1, mz: 0 }, 1 / 60); // 침대 가장자리까지
    const up = contextAction(Wd, bk, [-1, 0]); assert.equal(up?.type, 'climb');
  doContext(Wd, bk, up); for (let i = 0; i < 60; i++) step(Wd, bk, { mx: 0, mz: 0 }, 1 / 60);
  assert.ok(Math.abs(bk.y - (LEVELS.U + 0.5)) < 1e-6, '침대 위로 기어오름');
});

test('지름길: 길 밖으로 안 나감, 한쪽 길은 거꾸로 못 감, 줄은 양방향, 착지점은 일반 길과 연결', () => {
  for (const def of RIDES) {
    const L = pathLength(def.path), r = { def, kind: def.id === 'slide' ? 'slide' : def.id === 'rope' ? 'rope' : 'chute', L, s: 0, v: 0, oneWay: def.oneWay };
    let res = null, t = 0;
    while (!res && t < 60) { res = stepRide(r, def.oneWay ? -1 : 1, 1 / 30); t += 1 / 30; }
    assert.equal(res, 'end', `${def.id} 끝까지 (${t.toFixed(1)}초)`);
    const p = pathPoint(def.path, L * 0.5);
    assert.ok(def.path.some((a, i) => i > 0 && distSeg(p, def.path[i - 1], a) < 1e-6), '길 위');
    if (!def.oneWay) { // 아래 끝에서 줄을 잡고 올라감 (손을 안 쓰면 매달려 있음)
      const rb = { ...r, s: L, v: 0 };
      assert.equal(stepRide(rb, 0, 1 / 30), null, '가만히 있으면 그대로');
      let back = null; t = 0; while (!back && t < 60) { back = stepRide(rb, -1, 1 / 30); t += 1 / 30; } assert.equal(back, 'start', '줄 거꾸로');
    }
  }
  const slide = { def: RIDES[0], kind: 'slide', L: pathLength(RIDES[0].path), s: 1, v: 0, oneWay: true };
  for (let i = 0; i < 30; i++) stepRide(slide, -1, 1 / 30);
  assert.ok(slide.s >= 1, '미끄럼길은 뒤로 안 감');
});
function distSeg(p, a, b) { const ab = b.map((v, i) => v - a[i]), ap = p.map((v, i) => v - a[i]), l = ab.reduce((s, v) => s + v * v, 0); const t = Math.max(0, Math.min(1, ap.reduce((s, v, i) => s + v * ab[i], 0) / l)); return Math.hypot(...p.map((v, i) => v - (a[i] + ab[i] * t))); }

test('기울기: 시작 각도 중립, 손 떨림 무시, 가로 화면 반영, 점진적, 잘못된 값 무시 · 센서 없으면 터치로', async () => {
  const g = 9.8, deg = d => Math.sin(d * Math.PI / 180) * g;
  const c = makeTiltCore(-1);
  let t = 0, v = 0;
  const feed = (x, y, a = 0) => (v = c.feed(x, y, Math.sqrt(Math.max(0, g * g - x * x - y * y)), a, (t += 16)));
  feed(deg(10), 0); assert.equal(v, 0, '첫 값이 중립');
  for (let i = 0; i < 30; i++) feed(deg(12), 0); assert.equal(Math.round(c.value * 100), 0, '2도는 떨림으로 무시');
  feed(deg(-10), 0); const first = c.value;
  for (let i = 0; i < 60; i++) feed(deg(-10), 0);
  assert.ok(first > 0 && first < c.value && c.value > 0.9, '점진적으로 커짐');
  const l = makeTiltCore(-1); t = 0;
  l.feed(0, 0, g, 90, 16); for (let i = 0; i < 60; i++) l.feed(0, deg(20), Math.cos(20 * Math.PI / 180) * g, 90, 16 + 16 * (i + 1));
  assert.ok(l.value > 0.9, '가로 화면(90도)에서는 기기 y축이 좌우');
  assert.equal(makeTiltCore().feed(null, 1, 2, 0, 1), null, '센서 값 없음은 무시');
  let fail = null; const tl = makeTilt(r => (fail = r)); await tl.start();
  assert.equal(fail, 'unsupported', 'node에는 센서가 없음 → 터치로');
  assert.equal(tl.value, 0);
});

test('추격자: 크기별로 다른 길 (작은 것은 쥐구멍), 시작 방에는 안 들어옴, 벽 통과 없음', () => {
  const Wd = world(1), rnd = makeRng(1);
  const [big, small] = makeChasers(Wd, [{ type: 'large', level: 'G', at: [8.0, 4.0] }, { type: 'small', level: 'G', at: [8.0, 4.0] }], rnd);
  const goal = [3.0, 4.6]; // 가족실 소파 뒤쪽
  const route = c => pathTo(c.nav, flow(c.nav, nodeAt(c.nav, goal[0], 0, goal[1])), nodeAt(c.nav, 6.4, 0, 4.11));
  const pb = route(big), ps = route(small);
  assert.ok(pb && ps, '둘 다 갈 수 있음');
  const viaHole = p => p.some(id => Math.abs(small.nav.px[id] - 6.0) < 0.1 && small.nav.pz[id] > 4.0 && small.nav.pz[id] < 4.22);
  assert.ok(viaHole(ps) && !viaHole(pb), '작은 추격자만 쥐구멍');
  assert.ok(ps.length < pb.length, `작은 것이 더 짧음 ${ps.length} < ${pb.length}`);
  for (const c of [big, small]) {
    const n = nodeAt(c.nav, START.x, START.y, START.z, 0.3);
    assert.equal(n, -1, '시작 방은 못 들어옴');
    for (const p of [...pb, ...ps].filter(id => c === big ? pb.includes(id) : ps.includes(id))) assert.ok(!blocked(Wd, c.nav.px[p], c.nav.pz[p], c.nav.py[p], c.def.h, c.def.r * 0.99), '벽·가구 안이 아님');
  }
  const under = nodeAt(big.nav, 1.0, LEVELS.U, 0.6, 0.05); assert.equal(under, -1, '큰 추격자는 침대 아래 못 들어감');
});

test('필수 NPC 1명만 만나고 도구와 암호로 펫도어 통과 · 5개로는 거부', () => {
  const pack = merge(sem1);
  const g = setupGameFrom(arrange(5).spec, pack, 5, 'mid', { gameTheme: 'house', scope: 'semester' });
  const solve = o => { let r = answer(g, o, right(o.question)); if (r?.next) r = answer(g, o, right(o.question)); if (r?.review) r = answer(g, o, right(o.review.question)); return r; };
  const helper = NPCS.find(n => n.required), st = {};
  assert.match(talk(helper, g, st).text, /공구 상자/); assert.ok(!g.flags.has('npc'), '도구 전에는 힌트만');
  const order = [...g.bundles].reverse(); // 도구 묶음부터 (어느 순서로도 됨)
  for (const b of order) { for (const id of b.subs) { solve(g.objects[id]); assert.ok(pick(g, g.objects[id])); } }
  const mains = order.map(b => g.objects[b.main]);
  for (const m of mains.slice(0, -1)) assert.ok(solve(m)?.ok);
  assert.equal(tryExit(g, g.code), 'need-clues', '단서 5개로는 거부');
  solve(mains.at(-1));
  assert.equal(tryExit(g, g.code), 'need-flag:npc', '도구 사용법 전');
  talk(helper, g, st); assert.ok(g.flags.has('npc'));
  assert.equal(tryExit(g, g.code.slice(1) + g.code[0] === g.code ? '000000x' : g.code.slice(1) + g.code[0]), 'wrong');
  assert.equal(tryExit(g, g.code), 'escaped');
  assert.deepEqual(progress(g), { done: 30, total: 30 });
});

test('추격: 가까우면 쫓아와 닿음, 안전한 방·숨은 상태면 안 쫓음', async () => {
  const { stepChasers } = await import('../src/house/chaser.js');
  const Wd = world(2);
  const [c] = makeChasers(Wd, [{ type: 'large', level: 'G', at: [9.0, 5.4] }], makeRng(2));
  const p = { x: 9.0, y: LEVELS.G, z: 7.9 };
  let hit = null, t = 0;
  while (!hit && t < 15) { hit = stepChasers([c], p, 1 / 30); t += 1 / 30; }
  assert.ok(hit, `닿음 (${t.toFixed(1)}초)`);
  const [d] = makeChasers(Wd, [{ type: 'large', level: 'G', at: [9.0, 5.4] }], makeRng(2));
  const x0 = [d.x, d.z];
  for (let i = 0; i < 300; i++) assert.equal(stepChasers([d], { ...p, hidden: true }, 1 / 30), null);
  assert.ok(Math.hypot(d.x - p.x, d.z - p.z) > 0.3, '숨으면 쫓지 않음');
  void x0;
});

test('0·음수 시간 간격에도 위치가 NaN이 되지 않음', () => {
  const Wd = world(1), b = makeBody(3, LEVELS.U, 3);
  step(Wd, b, { mx: 0, mz: 0 }, -0.01); step(Wd, b, { mx: 0, mz: 0 }, 0);
  assert.ok([b.x, b.y, b.z, b.vx, b.vz].every(Number.isFinite));
});

test('실내 모델 교체 후 각 방의 조사 위치와 이동 통로에 장애물이 없음', () => {
  const Wd = makeWorld(buildBoxes());
  for (const [x,z,y] of [[7,3.85,LEVELS.U],[7,7.35,LEVELS.U],[6,2.28,0],[6,7,0],
    [5.45,5,0],[6,2,LEVELS.B],[6,7,LEVELS.B],[.4,7,0]]) {
    assert.ok(!blocked(Wd,x,z,y,PHYS.height), 'door '+[x,z,y]);
  }
  for (let seed=1;seed<=30;seed++) {
    for (const b of arrange(seed).spec) {
      for (const o of [b.main,...b.subs]) {
        assert.ok(!blocked(Wd,o.x,o.z,o.y,PHYS.height), o.name);
      }
    }
  }
});

test('바닥 재료 26종은 방 안에서 가구와 상자를 피해 서서 주울 수 있다', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 30; seed++) {
    const { spec } = arrange(seed);
    const wd = makeWorld([...buildBoxes(), ...deviceBoxes(spec)]);
    for (const { room, subs } of spec) for (const o of subs) {
      seen.add(o.furnId);
      assert.equal(roomAt(o.x, o.y, o.z)?.id, room);
      assert.ok(!blocked(wd, o.x, o.z, o.y, PHYS.height, .09), o.item);
      // A standing player must be able to see the whole item from within reach.
      assert.ok(Array.from({ length: 8 }, (_, i) => i * Math.PI / 4).some(a =>
        [.1, .2, .3, .4].every(d => !blocked(wd, o.x + d * Math.cos(a), o.z + d * Math.sin(a), o.y, PHYS.height))
      ), o.item);
    }
  }
  assert.equal(seen.size, 26);
});

test('1층 계단 아래에서 복도와 가족실을 왕복할 때 높이가 일정하다', () => {
  const w=world(1), b=makeBody(1.2,0,8.5);
  for(const [key,to] of [['z',7],['x',5.45],['z',4.4],['z',7],['x',1.2],['z',8.5]]){
    const sign=Math.sign(to-b[key]);
    for(let i=0;i<480 && sign*(to-b[key])>.02;i++){
      step(w,b,{mx:0,mz:0,['m'+key]:sign},1/60);
      assert.ok(Math.abs(b.y)<.01);
    }
    assert.ok(Math.abs(b[key]-to)<.05,key+' '+b[key]);
  }
});
