// 다락방 생물 (docs/design/03-creatures.md): 거미줄, 먼지 괴물, 생쥐 여러 마리 + 복도 상식 퀴즈 자리(명화 액자·화분). 모두 복도에만 있음(방은 안전)
import { makeRng } from './maze.js';
import { CELL } from './physics.js';
import { flowField, doorOutside } from './monster.js';

export const WEB_SLOW = 0.65;          // 거미줄을 지나는 동안 이동 속도 배수
export const DUST_SPEED = 0.44 * 3;    // 걷기(3m/s)의 0.44배
export const DUST_HURT = 0.5;        // 하트 반 개 잃음
const DUST_SEE = 5, DUST_GIVEUP = 9;   // 칸 수
export const MICE = 4;                 // 복도를 돌아다니는 생쥐 수 (사용자 요청 12-09)
const MOUSE_SPEED = 2.4, MOUSE_LURE = 4, MOUSE_CATCH = 0.6, MOUSE_RESPAWN = 45; // m/s · 쥐덫 미끼가 닿는 칸 수 · 잡히는 거리(m) · 새 생쥐까지 초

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
  const mice = take(MICE, 5).map(i => ({ cell: i, ...center(i, N), next: null, prev: -1, state: 'roam', t: rnd() * 2 }));
  // 복도 상식 퀴즈 자리: 벽이 있는 칸, 명화 액자 3 + 화분 3
  const quiz = take(6, 6, i => walls(i).length >= 1).map((i, k) => ({ cell: i, dir: walls(i)[0], ...center(i, N), look: k % 2 ? 'pot' : 'painting' }));
  return { webs, dusts, mice, quiz, cells, rnd, respawn: 0 };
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

// 생쥐 여러 마리: 복도를 이리저리 돌아다니며 가끔 멈춤. 쥐덫(trap: { x, z, cell, flow, mouse })이 있으면
// 미끼 냄새가 닿는 칸(MOUSE_LURE) 안의 생쥐는 쥐덫 쪽으로 가고, 0.6m 안에 들어오면 잡힘(다치지 않게 가둠).
// 잡혀서 줄어든 만큼 45초 뒤 학생에게서 먼 복도에 새 생쥐가 나타남. 반환: 잡힌 생쥐 또는 null
export function stepMice(cr, dt, { lv, ok, toPlayer, trap }) {
  const N = lv.size;
  let caught = null;
  for (const m of cr.mice) {
    if (m.state !== 'roam') continue;
    if (m.t > 0) { m.t -= dt; continue; }
    if (m.next == null) {
      const nb = [m.cell + 1, m.cell - 1, m.cell + N, m.cell - N].filter(j => ok[j]);
      const lured = trap && !trap.mouse && trap.flow[m.cell] <= MOUSE_LURE;
      if (lured) m.next = nb.reduce((a, b) => (trap.flow[b] < trap.flow[a] ? b : a), m.cell);
      else { const fwd = nb.filter(j => j !== m.prev); const pick = fwd.length ? fwd : nb; m.next = pick[Math.floor(cr.rnd() * pick.length)]; }
      if (m.next === m.cell) m.next = null;
    }
    if (m.next != null) {
      const t = center(m.next, N), dx = t.x - m.x, dz = t.z - m.z, d = Math.hypot(dx, dz), step = MOUSE_SPEED * dt;
      m.yaw = Math.atan2(dx, dz);
      if (d <= step) { m.x = t.x; m.z = t.z; m.prev = m.cell; m.cell = m.next; m.next = null; if (cr.rnd() < 0.15) m.t = 0.5 + cr.rnd(); }
      else { m.x += dx / d * step; m.z += dz / d * step; }
    }
    if (trap && !trap.mouse && m.cell === trap.cell && m.next == null) { // 쥐덫 칸에 오면 쥐덫까지 마저 걸어감 (쥐덫은 칸 가운데에서 어긋나 있을 수 있음)
      const dx = trap.x - m.x, dz = trap.z - m.z, d = Math.hypot(dx, dz), step = MOUSE_SPEED * dt;
      if (d > step) { m.yaw = Math.atan2(dx, dz); m.x += dx / d * step; m.z += dz / d * step; } else { m.x = trap.x; m.z = trap.z; }
    }
    if (trap && !trap.mouse && Math.hypot(m.x - trap.x, m.z - trap.z) < MOUSE_CATCH) { m.state = 'caught'; m.x = trap.x; m.z = trap.z; trap.mouse = m; caught = m; }
  }
  const roaming = cr.mice.filter(m => m.state === 'roam').length;
  if (roaming < MICE && (cr.respawn += dt) >= MOUSE_RESPAWN) { // 새 생쥐: 학생에게서 8칸 넘게 떨어진 복도
    cr.respawn = 0;
    const far = cr.cells.filter(i => !(toPlayer[i] <= 8));
    if (far.length) { const i = far[Math.floor(cr.rnd() * far.length)]; cr.mice.push({ cell: i, ...center(i, N), next: null, prev: -1, state: 'roam', t: 0 }); }
  } else if (roaming >= MICE) cr.respawn = 0;
  return caught;
}
// 쥐덫 놓기: 미끼 냄새가 퍼지는 길(flow)을 미리 계산
export function makeTrap(lv, ok, cell) {
  const N = lv.size;
  return { cell, ...center(cell, N), flow: flowField(lv, ok, cell % N, Math.floor(cell / N)), mouse: null };
}
