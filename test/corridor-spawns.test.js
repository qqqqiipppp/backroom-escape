import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLevel, makeRng } from '../src/maze.js';
import { doorOutside, flowField, walkable } from '../src/monster.js';
import { pickCorridorSpawns } from '../src/corridor-stroll.js';

test('같은 지도에서도 회차마다 두 복도 캐릭터 위치를 새로 고른다', () => {
  const lv = generateLevel(1544), corridor = walkable(lv);
  const locations = new Set();
  for (let run = 1; run <= 30; run++) locations.add(pickCorridorSpawns(lv, corridor, makeRng(run)).join(','));
  assert.ok(locations.size >= 25);
});

test('캐릭터가 시작 방 문과 서로에게서 복도 일곱 칸 이상 떨어져 등장한다', () => {
  const random = makeRng(2026);
  for (let seed = 1; seed <= 64; seed++) {
    const lv = generateLevel(seed), corridor = walkable(lv);
    const door = doorOutside(lv.rooms[0]);
    const dist = flowField(lv, corridor, door.x, door.y);
    const [bogus, otter] = pickCorridorSpawns(lv, corridor, random);
    for (const tile of [bogus, otter]) {
      assert.equal(corridor[tile], 1);
      assert.ok(Number.isFinite(dist[tile]) && dist[tile] >= 7);
      assert.equal(lv.roomOf[tile], -1);
    }
    const apart = flowField(lv, corridor, bogus % lv.size, Math.floor(bogus / lv.size))[otter];
    assert.ok(Number.isFinite(apart) && apart >= 7);
  }
});

test('짧은 복도에서도 두 캐릭터를 다른 칸에 놓는다', () => {
  const size = 10, corridor = new Uint8Array(size * size);
  for (let x = 1; x <= 8; x++) corridor[3 * size + x] = 1;
  const lv = { size, rooms: [{ door: { x: 0, y: 3, dx: 1, dy: 0 } }] };
  const [first, second] = pickCorridorSpawns(lv, corridor, () => 0.4);
  assert.equal(corridor[first], 1);
  assert.equal(corridor[second], 1);
  assert.notEqual(first, second);
});
