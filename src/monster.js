// 다락방 괴물: 복도만 다님(방과 방 문 칸에는 못 들어감 → 퍼즐 방은 안전)
// 상태: wander(배회) → chase(추격) / lurk(오답이 난 방 문 앞으로 찾아옴) / decoy(놓인 인형에게 감)
import { FLOOR } from './maze.js';
import { CELL } from './physics.js';

export const SPEED = { wander: 1.4, chase: 3.4, lurk: 2.6, decoy: 2.6 }; // m/s (학생 걷기 3, 달리기 5.5)
const HEAR = 7;        // 이 칸 수 안에 학생이 복도에 있으면 추격
const LOSE_TIME = 4;   // 학생이 방에 들어가거나 멀어진 뒤 추격을 포기하기까지(초)
const LURK_TIME = 10, DECOY_TIME = 8;

// 괴물이 다닐 수 있는 칸: 바닥 && 방 안 아님 && 방 문 칸 아님
export function walkable(lv) {
  const ok = new Uint8Array(lv.size * lv.size);
  lv.grid.forEach((v, i) => (ok[i] = v === FLOOR && lv.roomOf[i] < 0 ? 1 : 0));
  for (const r of lv.rooms) ok[r.door.y * lv.size + r.door.x] = 0;
  return ok;
}

// 목표 칸에서 각 칸까지의 걸음 수 (못 가면 Infinity)
export function flowField(lv, ok, tx, ty) {
  const N = lv.size, dist = new Float32Array(N * N).fill(Infinity), start = ty * N + tx;
  if (!ok[start]) return dist;
  dist[start] = 0;
  const q = [start];
  for (let h = 0; h < q.length; h++) {
    const i = q[h];
    for (const j of [i + 1, i - 1, i + N, i - N])
      if (ok[j] && dist[j] === Infinity) { dist[j] = dist[i] + 1; q.push(j); }
  }
  return dist;
}

// 방 문 바로 바깥 복도 칸
export const doorOutside = r => ({ x: r.door.x + r.door.dx, y: r.door.y + r.door.dy });

export function createMonster(lv, ok, rnd, other) {
  // 시작 방 문에서 가장 먼 복도 칸에서 등장. other(먼저 나온 괴물)가 있으면 그 괴물과도 먼 칸
  const s = doorOutside(lv.rooms[0]), d = flowField(lv, ok, s.x, s.y);
  const e = other ? flowField(lv, ok, other.cx, other.cy) : null, score = i => (e ? Math.min(d[i], e[i]) : d[i]);
  let best = -1;
  d.forEach((v, i) => { if (v !== Infinity && (!e || e[i] !== Infinity) && (best < 0 || score(i) > score(best))) best = i; });
  const cx = best % lv.size, cy = Math.floor(best / lv.size);
  return { cx, cy, x: (cx + 0.5) * CELL, z: (cy + 0.5) * CELL, next: null, prev: -1, state: 'wander', t: 0, rnd };
}

// 한 칸씩 이동. ctx: { lv, ok, toPlayer(학생까지 flow, 학생이 방에 있으면 모두 Infinity), lurkFlow, decoyFlow }
export function stepMonster(m, dt, ctx) {
  const N = ctx.lv.size, here = m.cy * N + m.cx, pd = ctx.toPlayer[here];
  // 상태 바꾸기
  if (m.state === 'lurk') { // 문 앞에 도착한 뒤부터 10초를 셈 (가는 길이 너무 길면 25초 뒤 포기)
    if (ctx.lurkFlow && ctx.lurkFlow[here] === 0) m.t -= dt; else m.travel -= dt;
    if (m.t <= 0 || m.travel <= 0) m.state = 'wander';
  }
  if (m.state === 'decoy' && !ctx.decoyFlow) { m.state = 'wander'; m.next = null; } // 가는 중에 학생이 인형을 다시 주움
  if (m.state === 'decoy') {
    m.t -= dt;
    if (m.t <= 0) { if (m.state === 'decoy') m.decoyDone = true; m.state = 'wander'; } // 인형 하나는 한 번만 속임
  }
  if (ctx.decoyFlow && !m.decoyDone && m.state !== 'decoy' && ctx.decoyFlow[here] < 20) { m.state = 'decoy'; m.t = DECOY_TIME + 10; m.next = null; } // 걸어갈 시간 여유
  if (m.state === 'wander' && pd <= HEAR) { m.state = 'chase'; m.t = LOSE_TIME; }
  if (m.state === 'chase') {
    if (pd <= HEAR * 2) m.t = LOSE_TIME; else m.t -= dt;
    if (m.t <= 0) m.state = 'wander';
  }
  const flow = m.state === 'chase' ? ctx.toPlayer : m.state === 'lurk' ? ctx.lurkFlow : m.state === 'decoy' ? ctx.decoyFlow : null;
  // 인형 옆에 도착하면 그 자리에서 머묾
  if (m.state === 'decoy' && flow[here] <= 1 && m.t > DECOY_TIME) m.t = DECOY_TIME;
  if (m.state === 'decoy' && flow[here] <= 1) return;
  if (m.state === 'lurk' && flow && flow[here] === 0) return; // 문 앞에서 기다림

  if (!m.next) { // 다음 칸 고르기
    const nb = [here + 1, here - 1, here + N, here - N].filter(j => ctx.ok[j]);
    if (!nb.length) return;
    let pick;
    if (flow && flow[here] !== Infinity) pick = nb.reduce((a, b) => (flow[b] < flow[a] ? b : a));
    else { // 배회: 되돌아가지 않는 쪽 무작위
      const fwd = nb.filter(j => j !== m.prev);
      const c = fwd.length ? fwd : nb;
      pick = c[Math.floor(m.rnd() * c.length)];
    }
    m.next = pick;
  }
  const tx = (m.next % N + 0.5) * CELL, tz = (Math.floor(m.next / N) + 0.5) * CELL;
  const dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz), step = SPEED[m.state] * dt;
  m.yaw = Math.atan2(dx, dz);
  if (d <= step) {
    m.x = tx; m.z = tz; m.prev = here;
    m.cx = m.next % N; m.cy = Math.floor(m.next / N); m.next = null;
  } else { m.x += dx / d * step; m.z += dz / d * step; }
}

export function alertLurk(m) { m.state = 'lurk'; m.t = LURK_TIME; m.travel = 25; m.next = null; }

// 학생과 부딪힌 뒤: 멀리 떨어진 복도 칸으로 사라졌다 나타남
export function banish(m, ctx) {
  let best = -1;
  ctx.toPlayer.forEach((v, i) => { if (v !== Infinity && v >= 10 && (best < 0 || m.rnd() < 0.05)) best = i; });
  if (best < 0) return;
  const N = ctx.lv.size;
  m.cx = best % N; m.cy = Math.floor(best / N);
  m.x = (m.cx + 0.5) * CELL; m.z = (m.cy + 0.5) * CELL;
  m.next = null; m.state = 'wander';
}
