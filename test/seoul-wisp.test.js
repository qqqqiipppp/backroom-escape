// 서울 도깨비불 (12-14): 낮엔 없음 · 저녁에 먼 골목에 나타남 · 가짜 조각 유인 → 정체 · 망태할배 수색 · 실제 조각 수와 무관
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeRng } from '../src/maze.js';
import { setupGameFrom, progress } from '../src/game.js';
import { arrange, outdoorBoxes, byId, doorOutside, CHASER_DEF } from '../src/seoul/layout.js';
import { buildGrid, gridAt, hourAt } from '../src/seoul/move.js';
import { makeChaser, stepChaser, lureTo, pieces, clearLine } from '../src/seoul/town.js';
import { createWisp, WISP, WISP_SPOTS } from '../src/seoul/wisp.js';
import { isEvening } from '../src/seoul/night.js';

const grid = buildGrid(outdoorBoxes(), 68, 54, 0.5, CHASER_DEF.r);
const safe = ['home', 'hospital', 'station'].map(id => doorOutside(byId(id)));
const pack = JSON.parse(readFileSync(new URL('../data/packs/m5-1-1.json', import.meta.url)));

test('후보 자리는 모두 바깥 길 위 (건물·벽 속 아님)', () => {
  for (const [x, z] of WISP_SPOTS) assert.equal(grid.pass[gridAt(grid, x, z)], 1, `${x},${z}`);
});

test('낮에는 나타나지 않고, 저녁(플레이 12분 30초 = 오후 6시 30분)부터 플레이어에게서 멀고 안 보이는 곳에 서서히', () => {
  const w = createWisp(grid, makeRng(1), safe), p = { x: 35, z: 41, place: 'out' };
  for (let i = 0; i < 30 * 60; i++) assert.equal(w.step(1 / 30, p, isEvening(hourAt(12))), null);
  assert.equal(w.alpha, 0); assert.equal(w.mode, 'off');
  let ev = null; for (let i = 0; i < 30 * 10 && !ev; i++) ev = w.step(1 / 30, p, isEvening(hourAt(13)));
  assert.equal(ev, 'appear'); assert.equal(w.alpha, 0, '처음엔 투명 (갑자기 생기지 않음)');
  const d = Math.hypot(w.x - p.x, w.z - p.z);
  assert.ok(d >= WISP.spawnMin, `멀리 ${d.toFixed(1)}m`); assert.ok(d >= 22 || !clearLine(grid, w.x, w.z, p.x, p.z), '보이지 않는 곳');
  for (const s of safe) assert.ok(Math.hypot(s.x - w.x, s.z - w.z) >= WISP.spawnSafe, '안전지대 문 근처 아님');
  for (let i = 0; i < 30 * 2; i++) w.step(1 / 30, p, true);
  assert.equal(w.alpha, 1, '서서히 밝아짐');
});

test('가까이 가면 정체를 드러내고(한 번), 소리를 들은 14m 안 망태할배는 그 자리로 와서 수색 · 실제 조각·진도는 그대로', () => {
  const g = setupGameFrom(arrange(5).spec, pack, 5, 'mid', { gameTheme: 'seoul', scope: 'unit' });
  const before = [pieces(g), JSON.stringify(progress(g)), g.wrong, g.hearts];
  const w = createWisp(grid, makeRng(2), safe), far = { x: 5, z: 5, place: 'home' };
  w.waitT = 0; w.step(1 / 30, far, true); for (let i = 0; i < 60; i++) w.step(1 / 30, far, true);
  const p = { x: w.x + 1.5, z: w.z, place: 'out' };
  assert.equal(w.step(1 / 30, p, true), 'reveal');
  for (let i = 0; i < 30; i++) assert.notEqual(w.step(1 / 30, p, true), 'reveal', '한 번만');
  const c = makeChaser(grid, [w.x + 8, w.z]), out = makeChaser(grid, [w.x + 30 > 60 ? w.x - 30 : w.x + 30, w.z]);
  for (const k of [c, out]) if (Math.hypot(k.x - w.x, k.z - w.z) <= WISP.hear) lureTo(k, { place: 'out', x: w.x, z: w.z }, WISP.search, 0.9);
  assert.equal(c.mode, 'distract'); assert.notEqual(out.mode, 'distract', '먼 망태할배는 못 들음');
  const d0 = Math.hypot(c.x - w.x, c.z - w.z);
  for (let i = 0; i < 30 * WISP.search + 2; i++) stepChaser(c, { player: far, grid: () => grid, rnd: makeRng(3) }, 1 / 30);
  assert.ok(Math.hypot(c.x - w.x, c.z - w.z) < d0 - 2, '그 자리로 감'); assert.equal(c.mode, 'search');
  assert.deepEqual([pieces(g), JSON.stringify(progress(g)), g.wrong, g.hearts], before, '가짜 조각은 진행에 영향 없음');
  for (let i = 0; i < 30 * 5; i++) w.step(1 / 30, far, true);
  assert.equal(w.mode, 'wait'); assert.ok(w.waitT > WISP.gap - 3, '사라진 뒤 한동안 다시 안 나타남 (연속 발동 방지)');
});

test('다른 골목으로 옮김: 오래 떠 있으면 사라졌다가 다른 자리에 나타남', () => {
  const w = createWisp(grid, makeRng(7), safe), far = { x: 5, z: 5, place: 'home' };
  w.waitT = 0; w.step(1 / 30, far, true); const first = w.spot;
  let appears = w.appears;
  for (let i = 0; i < 30 * (WISP.stay + WISP.fade + WISP.gap + 5) && w.appears === appears; i++) w.step(1 / 30, far, true);
  assert.equal(w.appears, appears + 1); assert.notEqual(w.spot, first);
});
