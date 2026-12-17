// 동네 친구 철수 (12-14): 골목 배회·둘러보기·바라보기·손 흔들기·대화 중 정지 · 지도/기차역/조각 수/힌트 안내 · 없어도 탈출
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeRng } from '../src/maze.js';
import { setupGameFrom } from '../src/game.js';
import { arrange, outdoorBoxes, CHASER_DEF } from '../src/seoul/layout.js';
import { buildGrid, gridAt } from '../src/seoul/move.js';
import { makeTown } from '../src/seoul/town.js';
import { createFriend, friendTalk, FRIEND, FRIEND_STOPS } from '../src/seoul/friend.js';

const grid = buildGrid(outdoorBoxes(), 68, 54, 0.5, CHASER_DEF.r);
const pack = JSON.parse(readFileSync(new URL('../data/packs/m5-1-1.json', import.meta.url)));
const mk = s => setupGameFrom(arrange(s).spec, pack, s, 'mid', { gameTheme: 'seoul', scope: 'unit' });

test('골목 위로만 천천히 돌아다니고, 멈추면 둘러봄', () => {
  for (const [x, z] of FRIEND_STOPS) assert.equal(grid.pass[gridAt(grid, x, z)], 1, `${x},${z}`);
  const f = createFriend(grid, makeRng(1)), far = { x: 60, z: 50, place: 'out' }, seen = new Set();
  let px = f.x, pz = f.z, maxV = 0;
  for (let i = 0; i < 30 * 60; i++) {
    f.step(1 / 30, far, false); seen.add(f.state);
    assert.equal(grid.pass[gridAt(grid, f.x, f.z)], 1, '벽·건물 통과 없음');
    maxV = Math.max(maxV, Math.hypot(f.x - px, f.z - pz) * 30); px = f.x; pz = f.z;
  }
  assert.ok(seen.has('walk') && seen.has('look'), [...seen].join());
  assert.ok(maxV <= FRIEND.walk + 0.01, `천천히 ${maxV.toFixed(2)}m/s`);
});

test('가까이 오면 바라보고 손 흔들기(20초에 한 번), 대화 중엔 멈춰 바라보고, 끝나면 다시 돌아다님', () => {
  const f = createFriend(grid, makeRng(2));
  const near = { x: f.x + 1.5, z: f.z, place: 'out' };
  f.step(1 / 30, near, false); assert.equal(f.state, 'wave');
  for (let i = 0; i < 30 * 2; i++) f.step(1 / 30, near, false);
  assert.equal(f.state, 'watch'); assert.ok(Math.abs(Math.atan2(Math.sin(f.yaw - Math.PI / 2), Math.cos(f.yaw - Math.PI / 2))) < 0.2, '플레이어 쪽을 봄');
  const x = f.x, z = f.z;
  for (let i = 0; i < 30 * 5; i++) f.step(1 / 30, near, true);
  assert.equal(f.state, 'talk'); assert.equal(f.x, x); assert.equal(f.z, z, '대화 중 이동 정지');
  const gone = { x: 60, z: 50, place: 'out' }; const seen = new Set();
  for (let i = 0; i < 30 * 10; i++) { f.step(1 / 30, gone, false); seen.add(f.state); }
  assert.ok(seen.has('walk'), '자율 행동 재개');
});

test('대화: 처음엔 지도 읽는 법·서울역 방향, 그다음 모은 조각 수·안 푼 곳 힌트, 다 모으면 서울역으로', () => {
  const g = mk(3), town = makeTown();
  const a = friendTalk(g, town).text;
  assert.match(a, /지도/); assert.match(a, /서울역은/);
  const b = friendTalk(g, town).text;
  assert.match(b, /0\/8/); assert.match(b, /남아 있어요/);
  for (const o of g.objects.filter(o => o.kind === 'clue').slice(0, 7)) o.solved = true;
  assert.match(friendTalk(g, town).text, /7\/8/);
  for (const o of g.objects) { o.solved = true; o.picked = true; }
  assert.match(friendTalk(g, town).text, /다 모았/);
});
