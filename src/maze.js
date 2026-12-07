// 시드 기반 레벨 생성: 백룸 미로 + 방탈출 방
export const FLOOR = 0, WALL = 1;

export const DEFAULT_ROOMS = ['start', 'clue', 'clue', 'clue', 'clue', 'key', 'final'];

// mulberry32: 같은 시드 → 같은 난수열
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateLevel(seed, { size = 45, roomSize = 5, rooms = DEFAULT_ROOMS, loops = 0.2 } = {}) {
  const rnd = makeRng(seed);
  const ri = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  const grid = new Uint8Array(size * size).fill(WALL);
  const roomOf = new Int16Array(size * size).fill(-1); // 방 내부 칸 → 방 번호
  const at = (x, y) => y * size + x;

  // 1) 방 배치: 내부는 홀수 좌표에서 시작, 다른 방과 한 칸 이상 통로를 둠
  const placed = [];
  for (const type of rooms) {
    let ok = false;
    for (let t = 0; t < 1000 && !ok; t++) {
      const x = ri(0, (size - roomSize - 2) >> 1) * 2 + 1;
      const y = ri(0, (size - roomSize - 2) >> 1) * 2 + 1;
      ok = placed.every(r => x + roomSize + 1 < r.x - 1 || r.x + roomSize + 1 < x - 1 ||
                             y + roomSize + 1 < r.y - 1 || r.y + roomSize + 1 < y - 1);
      if (ok) placed.push({ type, x, y, w: roomSize, h: roomSize });
    }
    if (!ok) throw new Error(`방 배치 실패: seed=${seed}`);
  }
  placed.forEach((r, id) => {
    for (let y = r.y; y < r.y + r.h; y++)
      for (let x = r.x; x < r.x + r.w; x++) { grid[at(x, y)] = FLOOR; roomOf[at(x, y)] = id; }
  });
  const inRoomBox = (x, y) => placed.some(r => x >= r.x - 1 && x <= r.x + r.w && y >= r.y - 1 && y <= r.y + r.h);

  // 2) 방 바깥 홀수 칸으로 미로 파기 (DFS)
  const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
  const free = (x, y) => x > 0 && y > 0 && x < size - 1 && y < size - 1 && !inRoomBox(x, y);
  let sx = 1, sy = 1;
  while (!free(sx, sy)) { sx += 2; if (sx >= size - 1) { sx = 1; sy += 2; } }
  const stack = [[sx, sy]];
  grid[at(sx, sy)] = FLOOR;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const next = dirs.map(([dx, dy]) => [cx + dx, cy + dy, dx, dy])
      .filter(([nx, ny]) => free(nx, ny) && grid[at(nx, ny)] === WALL);
    if (!next.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = next[Math.floor(rnd() * next.length)];
    grid[at(cx + dx / 2, cy + dy / 2)] = FLOOR;
    grid[at(nx, ny)] = FLOOR;
    stack.push([nx, ny]);
  }

  // 3) 벽 일부 허물기: 막다른 길 대신 순환로 → 백룸 특유의 탁 트인 느낌
  for (let y = 1; y < size - 1; y++)
    for (let x = 1; x < size - 1; x++) {
      if (grid[at(x, y)] !== WALL || inRoomBox(x, y) || rnd() >= loops) continue;
      const h = grid[at(x - 1, y)] === FLOOR && grid[at(x + 1, y)] === FLOOR;
      const v = grid[at(x, y - 1)] === FLOOR && grid[at(x, y + 1)] === FLOOR;
      if (h !== v) grid[at(x, y)] = FLOOR;
    }

  // 4) 방마다 문 하나: 테두리의 홀수 칸 중 바깥이 통로인 곳
  for (const r of placed) {
    const c = [];
    for (let i = 1; i < r.w; i += 2) {
      c.push([r.x + i - 1, r.y - 1, 0, -1], [r.x + i - 1, r.y + r.h, 0, 1]);
      c.push([r.x - 1, r.y + i - 1, -1, 0], [r.x + r.w, r.y + i - 1, 1, 0]);
    }
    const ok = c.filter(([x, y, dx, dy]) => free(x + dx, y + dy) && grid[at(x + dx, y + dy)] === FLOOR);
    const [x, y, dx, dy] = ok[Math.floor(rnd() * ok.length)];
    grid[at(x, y)] = FLOOR;
    r.door = { x, y, dx, dy };
  }

  const s = placed[0];
  return { seed, size, grid, roomOf, rooms: placed, start: { x: s.x + (s.w >> 1), y: s.y + (s.h >> 1) } };
}

export const isWall = (lv, x, y) =>
  x < 0 || y < 0 || x >= lv.size || y >= lv.size || lv.grid[y * lv.size + x] === WALL;
