// 서울 철가방 (12-14): 대여·설치·유인·회수·재설치·장소 유지·중복 설치 차단·이브 보호와 충돌 없음
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setupGameFrom } from '../src/game.js';
import { arrange, NPCS, outdoorBoxes, interiorBoxes, INTERIORS, CHASER_DEF } from '../src/seoul/layout.js';
import { makeTown, talk, makeChaser, stepChaser, distract, enter, exit } from '../src/seoul/town.js';
import { buildGrid, blocked } from '../src/seoul/move.js';
import { TIFFIN, canDrop, placeSpot, dropTiffin, nearTiffin, pickTiffin, tickTiffin, keepReachable } from '../src/seoul/tiffin.js';
import { makeRng } from '../src/maze.js';

const pack = JSON.parse(readFileSync(new URL('../data/packs/m5-1-1.json', import.meta.url)));
const game = () => { const a = arrange(1); return setupGameFrom(a.spec, pack, 1, 'mid', { gameTheme: 'seoul', scope: 'unit' }); };
const OUT = outdoorBoxes(), grid = buildGrid(OUT, 68, 54, 0.5, CHASER_DEF.r), gridOf = p => p === 'out' ? grid : buildGrid(interiorBoxes(p), INTERIORS[p].w, INTERIORS[p].d, 0.25, CHASER_DEF.r);
const cook = NPCS.find(n => n.role === 'tiffin');

test('대여: 중국집 배달원에게 한 판 하나, 다시 말 걸어도 또 주지 않음 · 중국집 문제 기물과 별개', () => {
  const g = game(), town = makeTown();
  assert.equal(town.tiffin.owned, false);
  assert.match(talk(cook, g, town).text, /빌려줄게/); assert.ok(town.tiffin.owned);
  assert.doesNotMatch(talk(cook, g, town).text, /빌려줄게/);
  const shelf = g.objects.find(o => o.name === '철가방 선반');
  if (shelf) { shelf.solved = true; shelf.picked = true; assert.ok(town.tiffin.owned && !town.tiffin.at, '선반 재료와 상태가 섞이지 않음'); }
});

test('설치: 앞쪽 바닥의 빈 자리(벽·기물·맵 밖 아님), 막히면 발밑 · 설치 중엔 또 못 놓음 · 7초 재사용 대기', () => {
  const t = makeTown().tiffin; t.owned = true;
  const p = { x: 30, z: 41 };
  const s1 = placeSpot(OUT, p, 1, 0); assert.ok(!blocked(OUT, s1.x, s1.z, TIFFIN.r)); assert.ok(Math.abs(s1.x - 30.9) < 0.01, '앞쪽 0.9m');
  const wall = { x: 20, z: 37.7 }; const s2 = placeSpot(OUT, wall, 0, -1); // 건물 벽을 보고 섬
  assert.ok(!blocked(OUT, s2.x, s2.z, TIFFIN.r) || s2.under, '벽 속에 안 놓임');
  assert.equal(dropTiffin(t, 'out', s1), 0); assert.deepEqual(t.at, { place: 'out', x: s1.x, z: s1.z });
  assert.equal(canDrop(t), false); assert.equal(dropTiffin(t, 'out', s1), -1, '설치 중 추가 설치 불가');
  assert.ok(pickTiffin(t, 'out', { x: s1.x + 1, z: s1.z })); assert.equal(t.at, null);
  assert.equal(dropTiffin(t, 'out', s1), -1, '재사용 대기 중');
  for (let i = 0; i < 30 * 7 + 1; i++) tickTiffin(t, 1 / 30);
  assert.ok(canDrop(t)); assert.equal(dropTiffin(t, 'out', s1), 0, '회수 후 다시 설치 (횟수 제한 없음)');
  assert.equal(t.drops, 2);
});

test('유인: 9m 안 망태할배가 철가방 쪽으로 가서 확인(피해 없음) → 5초 뒤 수색·순찰, 멀면 안 옴', () => {
  const t = makeTown().tiffin; t.owned = true;
  const near = makeChaser(grid, [36, 41]), far = makeChaser(grid, [52, 41]);
  near.mode = 'chase';
  const spot = { x: 30, z: 41 };
  assert.equal(dropTiffin(t, 'out', spot, [near, far]), 1);
  assert.equal(near.mode, 'distract'); assert.equal(far.mode, 'patrol');
  const player = { place: 'out', x: near.x + 0.2, z: near.z }; // 바로 옆에 있어도 유인 중엔 안 닿음
  let hit = false; const d0 = Math.hypot(near.x - spot.x, near.z - spot.z);
  for (let i = 0; i < 30 * 4; i++) hit ||= stepChaser(near, { player, grid: gridOf, rnd: makeRng(1) }, 1 / 30);
  assert.equal(hit, false); assert.ok(Math.hypot(near.x - spot.x, near.z - spot.z) < d0 - 2, '철가방 쪽으로 감');
  for (let i = 0; i < 30 * 2; i++) stepChaser(near, { player: { place: 'home', x: 0, z: 0 }, grid: gridOf, rnd: makeRng(1) }, 1 / 30);
  assert.equal(near.distractT, 0); assert.ok(['search', 'patrol'].includes(near.mode), near.mode);
});

test('이브 보호와 충돌 없음: 이브가 끈 망태할배는 철가방이 덮어쓰지 않고, 철가방에 끌린 망태할배는 이브가 다시 끌지 않음', () => {
  const t = makeTown().tiffin; t.owned = true;
  const c = makeChaser(grid, [32, 41]); c.mode = 'chase';
  const eve = { x: 33, z: 40 };
  assert.ok(distract(c, eve)); const lure = c.lure;
  assert.equal(dropTiffin(t, 'out', { x: 30, z: 41 }, [c]), 0); assert.equal(c.lure, lure, '이브 유인 그대로');
  const d = makeChaser(grid, [32, 41]); d.mode = 'chase';
  t.at = null; t.cooldownT = 0;
  assert.equal(dropTiffin(t, 'out', { x: 30, z: 41 }, [d]), 1);
  assert.equal(distract(d, eve), false, '이미 유인 중');
});

test('장소 유지: 건물 안에 놓으면 밖에서는 못 줍고, 그 건물에 다시 들어가면 그대로 · 막힌 자리는 입구로 · 재시작이면 초기화', () => {
  const town = makeTown(), t = town.tiffin; t.owned = true;
  enter(town, 'arcade');
  const p = { x: 3, z: 3 }, s = placeSpot(interiorBoxes('arcade'), p, 0, -1);
  dropTiffin(t, 'arcade', s); exit(town);
  assert.equal(nearTiffin(t, 'out', { x: s.x, z: s.z }), false, '다른 장소에서는 안 보임');
  enter(town, 'arcade'); assert.deepEqual(t.at, { place: 'arcade', x: s.x, z: s.z });
  t.at = { place: 'arcade', x: -5, z: -5 }; // 맵 밖 (손 닿지 않음)
  assert.ok(keepReachable(t, interiorBoxes, () => ({ x: 2, z: 4 }), pl => INTERIORS[pl])); assert.deepEqual(t.at, { place: 'arcade', x: 2, z: 4 });
  assert.deepEqual(makeTown().tiffin, { owned: false, at: null, cooldownT: 0 });
});
