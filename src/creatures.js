// 다락방 생물 (docs/design/03-creatures.md): 거미줄, 먼지 괴물, 생쥐. 모두 복도에만 있음(방은 안전)
import { makeRng } from './maze.js';
import { CELL } from './physics.js';
import { flowField, doorOutside } from './monster.js';

export const WEB_SLOW = 0.65;          // 거미줄을 지나는 동안 이동 속도 배수
export const DUST_SPEED = 0.44 * 3;    // 걷기(3m/s)의 0.44배
export const DUST_HURT = 0.5, MOUSE_HEAL = 1; // 하트 반 개 잃음 · 하트 1개 되찾음
const DUST_SEE = 5, DUST_GIVEUP = 9;   // 칸 수
const MOUSE_SPEED = 1.55 * 3;

const center = (i, N) => ({ x: (i % N + 0.5) * CELL, z: (Math.floor(i / N) + 0.5) * CELL });
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// 배치: 시작 방에서 4칸 이상 떨어진 복도 칸 중에서 고름. 같은 시드 → 같은 배치
export function placeCreatures(lv, ok, seed) {
  const rnd = makeRng((seed + 99991) >>> 0), N = lv.size, s = doorOutside(lv.rooms[0]);
  const fromStart = flowField(lv, ok, s.x, s.y);
  const cells = [];
  ok.forEach((v, i) => v && fromStart[i] >= 4 && fromStart[i] !== Infinity && cells.push(i));
  for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  const used = [];
  const apart = (i, d) => used.every(u => Math.abs(u % N - i % N) + Math.abs(Math.floor(u / N) - Math.floor(i / N)) >= d);
  const walls = i => DIRS.filter(([dx, dy]) => !ok[i + dx + dy * N] && lv.grid[i + dx + dy * N] === 1 && lv.roomOf[i + dx + dy * N] < 0);
  const take = (n, d, test = () => true) => {
    const out = [];
    for (const i of cells) if (out.length < n && apart(i, d) && test(i)) { out.push(i); used.push(i); }
    return out;
  };
  const webs = take(5, 4).map(i => ({ cell: i, ...center(i, N), alive: true }));
  const dusts = take(2, 6, i => walls(i).length >= 2).map(i => ({ home: i, cell: i, ...center(i, N), state: 'pile', t: 0, next: null }));
  const [h] = take(1, 3, i => walls(i).length >= 1);
  const hole = h == null ? null : { cell: h, dir: walls(h)[0], ...center(h, N) };
  return { webs, dusts, hole, mouse: { state: 'hidden', t: 20 + rnd() * 20, trap: false, rnd } };
}

export const webAt = (cr, i) => cr.webs.find(w => w.alive && w.cell === i) || null;

// 한 칸씩 flow가 작아지는 쪽으로 이동. 도착하면 true
function walk(o, flow, speed, dt, ok, N) {
  if (o.next == null) {
    const nb = [o.cell + 1, o.cell - 1, o.cell + N, o.cell - N].filter(j => ok[j] && flow[j] < flow[o.cell]);
    if (!nb.length) return true;
    o.next = nb.reduce((a, b) => (flow[b] < flow[a] ? b : a));
  }
  const t = center(o.next, N), dx = t.x - o.x, dz = t.z - o.z, d = Math.hypot(dx, dz), step = speed * dt;
  if (d <= step) { o.x = t.x; o.z = t.z; o.cell = o.next; o.next = null; return flow[o.cell] === 0; }
  o.x += dx / d * step; o.z += dz / d * step;
  return false;
}

// 먼지 괴물: pile(더미) → roll(굴러와 따라옴) → back(더미로 돌아감) / scatter(빗자루에 흩어짐, 2초 뒤 더미에서 다시 뭉침)
export function stepDust(d, dt, { lv, ok, toPlayer }) {
  const N = lv.size;
  d.cool = Math.max(0, (d.cool || 0) - dt);
  if (d.state === 'scatter') {
    d.t -= dt;
    if (d.t <= 0) { Object.assign(d, { state: 'pile', cell: d.home, next: null, ...center(d.home, N), cool: 3 }); }
    return;
  }
  if (d.state === 'pile' && d.cool <= 0 && toPlayer[d.home] <= DUST_SEE) d.state = 'roll';
  if (d.state === 'roll') {
    if (!(toPlayer[d.cell] <= DUST_GIVEUP)) { d.state = 'back'; d.next = null; }
    else walk(d, toPlayer, DUST_SPEED, dt, ok, N);
  }
  if (d.state === 'back') {
    d.homeFlow ||= flowField(lv, ok, d.home % N, Math.floor(d.home / N));
    if (d.cell === d.home && d.next == null) d.state = 'pile';
    else if (walk(d, d.homeFlow, DUST_SPEED, dt, ok, N)) d.state = 'pile';
  }
}
export function sweepDust(d) { d.state = 'scatter'; d.t = 2; d.next = null; }
export function dustHit(d, lv) { Object.assign(d, { state: 'pile', cell: d.home, next: null, ...center(d.home, lv.size), cool: 5 }); }

// 생쥐: 가끔(학생이 근처 복도에 있을 때) 쥐구멍에서 3칸 떨어진 곳에 나타나 쪽지를 물고 구멍으로 달려감.
// 쥐구멍 앞에 쥐덫이 있으면 잡혀서(다치지 않고 상자에 갇힘) 쪽지를 받을 수 있음
export function stepMouse(cr, dt, { lv, ok, toPlayer }) {
  const m = cr.mouse, h = cr.hole, N = lv.size;
  if (!h || m.state === 'caught' || m.state === 'done') return null;
  if (m.state === 'hidden') {
    m.t -= dt;
    if (m.t > 0 || !(toPlayer[h.cell] <= 7)) return null;
    h.flow ||= flowField(lv, ok, h.cell % N, Math.floor(h.cell / N));
    const starts = [];
    h.flow.forEach((v, i) => v === 3 && starts.push(i));
    if (!starts.length) { m.t = 30; return null; }
    const s = starts[Math.floor(m.rnd() * starts.length)];
    Object.assign(m, { state: 'run', cell: s, next: null, ...center(s, N) });
    return 'appear';
  }
  if (m.state === 'run' && walk(m, h.flow, MOUSE_SPEED, dt, ok, N)) {
    if (cr.mouse.trap) { m.state = 'caught'; return 'caught'; }
    m.state = 'hidden'; m.t = 25 + m.rnd() * 20;
    return 'escaped';
  }
  return null;
}
