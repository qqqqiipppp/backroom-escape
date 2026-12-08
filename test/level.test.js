import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLevel, makeRng, isWall, FLOOR } from '../src/maze.js';
import { move, hits, CELL } from '../src/physics.js';

const SEEDS = Array.from({ length: 300 }, (_, i) => i * 7919 + 1);

test('같은 시드 → 같은 맵, 다른 시드 → 다른 맵', () => {
  const a = generateLevel(42), b = generateLevel(42), c = generateLevel(43);
  assert.deepEqual(a.grid, b.grid);
  assert.deepEqual(a.rooms, b.rooms);
  assert.notDeepEqual(a.grid, c.grid);
});

test('방 7개, 각 방 테두리에 열린 칸은 문 하나뿐', () => {
  for (const seed of SEEDS) {
    const lv = generateLevel(seed);
    assert.deepEqual(lv.rooms.map(r => r.type), ['start', 'clue', 'clue', 'clue', 'clue', 'key', 'final']);
    for (const r of lv.rooms) {
      let open = 0;
      for (let y = r.y - 1; y <= r.y + r.h; y++)
        for (let x = r.x - 1; x <= r.x + r.w; x++) {
          const border = x === r.x - 1 || x === r.x + r.w || y === r.y - 1 || y === r.y + r.h;
          if (border && !isWall(lv, x, y)) open++;
        }
      assert.equal(open, 1, `seed ${seed} ${r.type} 방의 열린 칸 ${open}개`);
    }
  }
});

test('시작 방에서 모든 바닥 칸(모든 방 포함)에 갈 수 있음', () => {
  for (const seed of SEEDS) {
    const lv = generateLevel(seed), N = lv.size;
    const seen = new Uint8Array(N * N), q = [lv.start.y * N + lv.start.x];
    seen[q[0]] = 1;
    while (q.length) {
      const i = q.pop();
      for (const j of [i + 1, i - 1, i + N, i - N])
        if (lv.grid[j] === FLOOR && !seen[j]) { seen[j] = 1; q.push(j); }
    }
    lv.grid.forEach((v, i) => v === FLOOR && assert.ok(seen[i], `seed ${seed}: 도달 못하는 칸 ${i}`));
  }
});

test('무작위로 오래 움직여도 벽을 통과하지 않음', () => {
  for (const seed of SEEDS.slice(0, 30)) {
    const lv = generateLevel(seed), rnd = makeRng(seed);
    let x = (lv.start.x + 0.5) * CELL, z = (lv.start.y + 0.5) * CELL;
    lv.solids = [{ x: x + 1.5, z, r: 0.6 }]; // 시작 방 안의 오브젝트도 통과하지 않아야 함
    for (let i = 0; i < 3000; i++) {
      [x, z] = move(lv, x, z, (rnd() - 0.5) * 2, (rnd() - 0.5) * 2); // 한 프레임 최대 1m (매우 큰 값)
      assert.ok(!hits(lv, x, z, 0.35), `seed ${seed} step ${i}: 벽과 겹침`);
    }
  }
});
