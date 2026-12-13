// 길찾기 격자: 세 층 바닥 칸(0.1m) + 계단 디딤판 마디. 몸 크기(r, h)마다 지나갈 수 있는 칸이 다름
// 추격자 이동과 테스트(지도상 연결)에 씀. 실제로 걸어서 가는지는 physics.step으로 따로 확인
import { LEVELS, W, D, STAIRS, stepSpan, ROOMS } from './layout.js';
import { groundAt, PHYS } from './physics.js';

export const CELL = 0.1;
const NX = Math.round(W / CELL), NZ = Math.round(D / CELL), PER = NX * NZ;
const LV = ['B', 'G', 'U'];

// agent = { r, h, stairs, avoid: [{x, z, r, level}], noRooms: [roomId] }
export function buildNav(Wd, agent) {
  const nStair = STAIRS.reduce((a, s) => a + s.n, 0);
  const N = PER * 3 + nStair;
  const pass = new Uint8Array(N), px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N);
  const links = new Map(); // 계단 연결 (마디 → 이웃 목록)
  const link = (a, b) => { for (const [p, q] of [[a, b], [b, a]]) { if (!links.has(p)) links.set(p, []); links.get(p).push(q); } };
  const banned = ROOMS.filter(r => agent.noRooms?.includes(r.id));
  for (let L = 0; L < 3; L++) {
    const y = LEVELS[LV[L]];
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const id = L * PER + j * NX + i, x = (i + 0.5) * CELL, z = (j + 0.5) * CELL;
      px[id] = x; py[id] = y; pz[id] = z;
      if (Math.abs(groundAt(Wd, x, z, y) - y) > 0.01) continue; // 바닥 없음(구멍·계단 아래)
      if (banned.some(r => r.level === LV[L] && x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1)) continue;
      if (agent.avoid?.some(a => a.level === LV[L] && Math.hypot(a.x - x, a.z - z) < a.r)) continue;
      if (clear(Wd, x, z, y, agent)) pass[id] = 1;
    }
  }
  let id = PER * 3;
  for (const s of STAIRS) {
    const zc = (s.z0 + s.z1) / 2, first = id;
    for (let i = 0; i < s.n; i++, id++) {
      const p = stepSpan(s, i);
      px[id] = p.xc; py[id] = p.top; pz[id] = zc; pass[id] = agent.stairs ? 1 : 0;
      if (i > 0) link(id - 1, id);
    }
    const lowL = LV.indexOf(levelName(s.yb)), highL = LV.indexOf(levelName(s.yb + s.n * s.rise));
    const off = Math.max(0.15, agent.r + 0.06); // 몸이 큰 추격자는 첫 디딤판에 몸이 걸리지 않게 조금 더 떨어진 칸과 이음
    const below = cellAt(lowL, s.xb - s.dir * off, zc), above = cellAt(highL, s.xb + s.dir * (s.n * s.run + off), zc);
    link(first, below); link(id - 1, above);
  }
  return { N, pass, px, py, pz, links, agent };
}
const levelName = y => LV.find(l => Math.abs(LEVELS[l] - y) < 0.01);
export const cellAt = (L, x, z) => L * PER + Math.min(NZ - 1, Math.max(0, Math.floor(z / CELL))) * NX + Math.min(NX - 1, Math.max(0, Math.floor(x / CELL)));
function clear(Wd, x, z, y, agent) { // 몸이 들어가는 칸: 둘레에 높이 h 안쪽을 막는 상자가 없음
  let ok = true;
  const r = agent.r;
  Wd.near(x - r, x + r, z - r, z + r, b => {
    if (Wd.removed.has(b)) return;
    if (b.y1 > y + PHYS.step && b.y0 < y + agent.h && b.x1 > x - r && b.x0 < x + r && b.z1 > z - r && b.z0 < z + r) { ok = false; return false; }
  });
  return ok;
}

export function neighbors(nav, id, out = []) {
  out.length = 0;
  if (id < PER * 3) {
    const L = Math.floor(id / PER), rem = id % PER, j = Math.floor(rem / NX), i = rem % NX;
    if (i > 0) out.push(id - 1); if (i < NX - 1) out.push(id + 1);
    if (j > 0) out.push(id - NX); if (j < NZ - 1) out.push(id + NX);
    void L;
  }
  const l = nav.links.get(id);
  if (l) out.push(...l);
  return out;
}

// 위치 → 가장 가까운 지나갈 수 있는 마디 (같은 층, 반경 rad 안). 계단 위면 디딤판 마디
export function nodeAt(nav, x, y, z, rad = 0.35) {
  let best = -1, bd = Infinity;
  for (let id = PER * 3; id < nav.N; id++) { // 계단
    if (!nav.pass[id]) continue;
    const d = Math.hypot(nav.px[id] - x, nav.pz[id] - z) + Math.abs(nav.py[id] - y) * 2;
    if (d < 0.2 && d < bd) { bd = d; best = id; }
  }
  if (best >= 0) return best;
  const L = y < -1.3 ? 0 : y < 1.4 ? 1 : 2;
  const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL), R = Math.ceil(rad / CELL);
  for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) {
    const i = ci + di, j = cj + dj;
    if (i < 0 || j < 0 || i >= NX || j >= NZ) continue;
    const id = L * PER + j * NX + i;
    if (!nav.pass[id]) continue;
    const d = Math.hypot(nav.px[id] - x, nav.pz[id] - z);
    if (d < bd) { bd = d; best = id; }
  }
  return best;
}

// 목표 마디까지의 거리장 (BFS). dist[id] = 걸음 수, 못 가면 -1
export function flow(nav, goal) {
  const dist = new Int32Array(nav.N).fill(-1);
  if (goal < 0 || !nav.pass[goal]) return dist;
  const q = new Int32Array(nav.N); let h = 0, t = 0;
  q[t++] = goal; dist[goal] = 0;
  const nb = [];
  while (h < t) {
    const c = q[h++];
    for (const n of neighbors(nav, c, nb)) if (nav.pass[n] && dist[n] < 0) { dist[n] = dist[c] + 1; q[t++] = n; }
  }
  return dist;
}
// 출발 마디에서 거리장을 따라 내려가는 길 (마디 목록)
export function pathTo(nav, dist, start, max = 20000) {
  if (start < 0 || dist[start] < 0) return null;
  const out = [start], nb = [];
  let c = start;
  while (dist[c] > 0 && out.length < max) {
    let next = -1;
    for (const n of neighbors(nav, c, nb)) if (nav.pass[n] && dist[n] >= 0 && dist[n] < dist[c] && (next < 0 || dist[n] < dist[next])) next = n;
    if (next < 0) return null;
    out.push(c = next);
  }
  return out;
}
export const isStairNode = id => id >= PER * 3;
