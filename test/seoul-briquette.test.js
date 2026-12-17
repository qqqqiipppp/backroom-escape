// 서울 연탄 괴물 · 검댕 (12-14)
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/maze.js';
import { outdoorBoxes, NPCS } from '../src/seoul/layout.js';
import { buildGrid, gridAt } from '../src/seoul/move.js';
import { createBriquette, BRIQ } from '../src/seoul/briquette.js';
import { SOOT, makeSoot, coverOf, densityAt, wipeSoot, stampSoot, remaining } from '../src/seoul/soot.js';
import { neighborsOutside } from '../src/seoul/street.js';
import { talk, makeTown } from '../src/seoul/town.js';
import { SHIFT, isEvening } from '../src/seoul/night.js';
import { hourAt } from '../src/seoul/move.js';

const grid = buildGrid(outdoorBoxes(), 68, 54, 0.5, 0.4);
const onGrid = b => grid.pass[gridAt(grid, b.x, b.z)] === 1;

test('연탄 배달 아저씨 대화·길 안내는 없음 (연탄 모형은 괴물로만)', () => {
  assert.ok(!neighborsOutside.some(n => n.id === 'briquette' || n.role === 'delivery'));
  assert.ok(!NPCS.some(n => n.role === 'delivery'));
  assert.equal(talk({ role: 'delivery', label: 'x', id: 'x' }, { objects: [], flags: new Set() }, makeTown()).text, '안녕!');
});

test('연탄 괴물: 시작 직후엔 안 다가오고, 격자 위로만 돌아다니며 건물을 통과하지 않음', () => {
  const b = createBriquette(grid, makeRng(3));
  const p = { x: b.x + 2, z: b.z, place: 'out' };
  for (let i = 0; i < 30 * 20; i++) assert.equal(b.step(1 / 30, p), false, '처음 25초(바깥) 동안은 안 부딪힘');
  const far = { x: 5, z: 5, place: 'home' };
  const b2 = createBriquette(grid, makeRng(4)); let moved = 0, px = b2.x, pz = b2.z;
  for (let i = 0; i < 30 * 120; i++) { b2.step(1 / 30, far); assert.ok(onGrid(b2), `격자 밖 ${b2.x},${b2.z}`); moved += Math.hypot(b2.x - px, b2.z - pz); px = b2.x; pz = b2.z; }
  assert.ok(moved > 30, `돌아다님 ${moved.toFixed(0)}m`);
  assert.equal(b2.grace, BRIQ.grace, '플레이어가 실내(우리 집)면 시작 보호가 줄지 않음');
});

test('연탄 괴물: 가까이 보이면 다가와 부딪힘 → 물러남, 10~15초 동안 다시 안 부딪힘, 끈질기게 쫓지 않음', () => {
  const b = createBriquette(grid, makeRng(9), [30, 41]); b.grace = 0;
  const p = { x: 34, z: 41, place: 'out' };
  let t = 0, hit = false;
  for (; t < 10 && !hit; t += 1 / 30) hit = b.step(1 / 30, p);
  assert.ok(hit, '다가와 부딪힘'); assert.equal(b.mode, 'retreat');
  assert.ok(BRIQ.cooldown >= 10 && BRIQ.cooldown <= 15);
  let again = -1;
  for (let s = 0; s < 40 && again < 0; s += 1 / 30) if (b.step(1 / 30, p)) again = s;
  assert.ok(again < 0 || again >= BRIQ.cooldown, `다시 부딪히기까지 ${again.toFixed(1)}초`);
  const c = createBriquette(grid, makeRng(2), [30, 41]); c.grace = 0;
  const runner = { x: 35, z: 41, place: 'out' };
  for (let s = 0; s < 1; s += 1 / 30) c.step(1 / 30, runner);
  assert.equal(c.mode, 'approach');
  runner.x = 47; // 플레이어가 멀어짐
  for (let s = 0; s < 1; s += 1 / 30) c.step(1 / 30, runner);
  assert.equal(c.mode, 'roam', '멀어지면 바로 포기');
});

test('저녁 교대: 오후 8시(서머타임, 조정 가능) = 플레이 12분 30초부터 연탄 괴물은 멀어져 안 보일 때 서서히 사라짐', () => {
  assert.equal(SHIFT.hour, 20); assert.equal(hourAt(12.5), SHIFT.hour, '교대 시점은 그대로 플레이 12분 30초'); assert.ok(!isEvening(hourAt(12))); assert.ok(isEvening(hourAt(13)));
  const b = createBriquette(grid, makeRng(5), [30, 41]);
  const p = { x: 31.5, z: 41, place: 'out' };
  b.step(1 / 30, p, false); assert.equal(b.mode, 'leave');
  for (let s = 0; s < 0.5; s += 1 / 30) b.step(1 / 30, p, false);
  assert.equal(b.alpha, 1, '플레이어 눈앞에서는 안 사라짐');
  const inside = { x: 2, z: 2, place: 'store' };
  for (let s = 0; s < 2; s += 1 / 30) b.step(1 / 30, inside, false);
  assert.ok(b.gone, '안 보이면 사라짐');
  assert.equal(b.step(1 / 30, p, false), false, '사라진 뒤엔 부딪히지 않음');
});

test('검댕: 화면 25~35%를 가리고, 하트(왼쪽 위)·조이스틱(왼쪽 아래)은 피함', () => {
  for (const s of [1, 2, 3, 7, 11, 42, 99, 123]) {
    const f = makeSoot(makeRng(s), 1.6), cv = coverOf(f.grid);
    assert.ok(cv >= 0.25 && cv <= 0.37, `seed ${s}: ${(cv * 100).toFixed(1)}%`);
    assert.ok(f.lobes.length >= 10, '여러 덩어리가 겹친 불규칙한 얼룩');
    assert.ok(densityAt(f, 0.1, 0.1) < 0.05, '하트 자리');
    assert.ok(densityAt(f, 0.12, 0.85) < 0.05, '조이스틱 자리');
  }
});

test('검댕 닦기: 문지른 경로만 지워지고, 한 번 누르기로 다 안 지워지며, 85% 닦으면 나머지 자동 정리', () => {
  const f = makeSoot(makeRng(8), 1.6), b = f.blobs[0];
  const before = densityAt(f, b.x, b.y);
  stampSoot(f, b.x, b.y);
  assert.ok(densityAt(f, b.x, b.y) > before * 0.6, '한 번 누르기는 조금만 (가운데 30%)');
  const far = f.blobs.find(o => Math.hypot((o.x - b.x) * 1.6, o.y - b.y) > 0.3);
  const farBefore = far && densityAt(f, far.x, far.y);
  for (let k = 0; k < 4; k++) wipeSoot(f, b.x - 0.05, b.y, b.x + 0.05, b.y);
  assert.ok(densityAt(f, b.x, b.y) < before * 0.3, '문지른 곳은 옅어짐');
  if (far) assert.equal(densityAt(f, far.x, far.y), farBefore, '안 문지른 곳은 그대로');
  assert.ok(!f.cleared && remaining(f) > 0.5);
  let strokes = 0; // 화면을 지그재그로 문지르기
  while (!f.cleared && strokes < 400) { const y = 0.2 + (strokes % 18) * 0.04; wipeSoot(f, 0.25, y, 0.97, y + 0.02); strokes++; }
  assert.ok(f.cleared, '자동 정리'); assert.equal(remaining(f), 0);
  assert.ok(strokes >= 10, `여러 번 문질러야 함 (${strokes}번)`);
});

import { claimTouch } from '../src/seoul/soot.js';
test('검수: 얼룩 가장자리에서 시작한 손가락도 닦기(시점 안 돎), 조이스틱 자리는 이동 우선, 깨끗한 곳은 시점', () => {
  for (const s of [1, 8, 42]) {
    const f = makeSoot(makeRng(s), 1.6);
    for (const b of f.blobs) {
      const ex = b.x - b.r * 0.95 / f.aspect, ey = b.y; // 덩어리 왼쪽 가장자리
      if (ex < 0.5 && ey > 0.45) continue;
      assert.ok(claimTouch(f, ex, ey), `가장자리 ${ex.toFixed(2)},${ey.toFixed(2)}`);
    }
    assert.equal(claimTouch(f, 0.2, 0.8), false, '조이스틱 자리');
    assert.equal(claimTouch(f, 0.05, 0.05), false, '깨끗한 곳');
  }
});
test('검수: 조이스틱 자리(왼쪽 아래)로 얼룩이 번지지 않아 손가락으로 끝까지 닦을 수 있음', () => {
  for (const s of [1, 2, 3, 7, 8, 11, 42, 99, 123, 4242]) {
    const f = makeSoot(makeRng(s), 1.6);
    let inZone = 0; for (let j = 0; j < SOOT.gh; j++) for (let i = 0; i < SOOT.gw; i++) { const x = (i + 0.5) / SOOT.gw, y = (j + 0.5) / SOOT.gh; if (x < SOOT.stickZone.x1 && y > SOOT.stickZone.y0) inZone += f.grid[j * SOOT.gw + i]; }
    assert.ok(inZone / f.total < 0.02, `seed ${s}: 조이스틱 자리 진하기 ${(inZone / f.total * 100).toFixed(1)}%`);
    let n = 0; // 닦기로 잡히는 곳만 골라 문지름 (실제 손가락처럼 얼룩에서 시작)
    while (!f.cleared && n < 300) {
      let best = -1, bv = 0; for (let k = 0; k < f.grid.length; k++) { const x = ((k % SOOT.gw) + 0.5) / SOOT.gw, y = (Math.floor(k / SOOT.gw) + 0.5) / SOOT.gh; if (f.grid[k] > bv && claimTouch(f, x, y)) { bv = f.grid[k]; best = k; } }
      if (best < 0) break;
      const x = ((best % SOOT.gw) + 0.5) / SOOT.gw, y = (Math.floor(best / SOOT.gw) + 0.5) / SOOT.gh;
      wipeSoot(f, x - 0.04, y, x + 0.04, y); n++;
    }
    assert.ok(f.cleared, `seed ${s}: 손가락으로 다 닦임 (${n}번)`);
  }
});

test('닦는 동안 검댕을 덮어쓰지 않고 닦은 직후에도 다시 달려들지 않는다',()=>{
  const b=createBriquette(grid,makeRng(11));
  b.grace=0;
  const near=()=>({place:'out',x:b.x,z:b.z});
  for(let i=0;i<600;i++)assert.equal(b.step(1/30,near(),true,true),false);
  assert.equal(b.cooldownT,4);
  for(let i=0;i<119;i++)assert.equal(b.step(1/30,near()),false);
  for(let i=0;i<15;i++)b.step(1/30,near());
  assert.equal(b.hits,1);
});
