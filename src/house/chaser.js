// 집 추격자: 유형별 길찾기 격자(크기·계단 통행)를 따라 움직임. 벽을 지나가지 않음, 시작 방·착지점에는 들어오지 않음
import { CHASER_TYPES, RIDES, START, levelOf } from './layout.js';
import { buildNav, nodeAt, flow, neighbors } from './nav.js';

export const CHASE = { sight: 4.5, alertTime: 8, retarget: 0.5, patrolSpeed: 0.6, hitPad: 0.06 };

// 추격자가 들어가면 안 되는 곳: 시작 방(안전), 지름길 출발·착지점, 시작점 둘레
export function noGo() {
  const pts = [{ x: START.x, z: START.z, r: 0.8, level: levelOf(START.y) }];
  for (const r of RIDES) for (const p of [r.path[0], r.path[r.path.length - 1]]) pts.push({ x: p[0], z: p[2], r: 0.5, level: levelOf(p[1]) });
  return pts;
}

export function makeChasers(Wd, list, rnd) {
  const navs = {};
  return list.map(c => {
    const def = CHASER_TYPES[c.type];
    navs[c.type] ||= buildNav(Wd, { r: def.r, h: def.h, stairs: def.stairs, noRooms: ['myroom'], avoid: noGo() });
    const nav = navs[c.type];
    const y = { B: -2.6, G: 0, U: 2.8 }[c.level];
    const node = nodeAt(nav, c.at[0], y, c.at[1], 0.6);
    return { type: c.type, def, nav, node, next: -1, x: nav.px[node], y: nav.py[node], z: nav.pz[node], spawn: node,
      mode: 'patrol', alertT: 0, goal: -1, dist: null, retargetT: 0, rnd, stunT: 0 };
  });
}

// 한 프레임. player = { x, y, z, hidden }. 반환: 닿은 추격자 (없으면 null)
export function stepChasers(cs, player, dt, PR = 0.07) {
  let hit = null;
  for (const c of cs) {
    if (c.stunT > 0) { c.stunT -= dt; continue; }
    c.alertT = Math.max(0, c.alertT - dt);
    const sameLevel = Math.abs(player.y - c.y) < 1.2;
    const near = sameLevel && Math.hypot(player.x - c.x, player.z - c.z) < CHASE.sight;
    const pNode = player.hidden ? -1 : nodeAt(c.nav, player.x, player.y, player.z, 0.2);
    const wantChase = pNode >= 0 && (near || c.alertT > 0);
    if ((c.retargetT -= dt) <= 0 || (wantChase && c.mode !== 'chase')) {
      c.retargetT = CHASE.retarget;
      if (wantChase) { c.mode = 'chase'; c.goal = pNode; c.dist = flow(c.nav, pNode); }
      else if (c.mode === 'chase' || c.goal < 0 || !c.dist || c.dist[c.node] <= 0) { c.mode = 'patrol'; patrolGoal(c); }
      if (c.dist && c.dist[c.node] < 0) patrolGoal(c); // 목표에 못 가면 돌아다님
    }
    move(c, dt, c.mode === 'chase' ? c.def.speed : c.def.speed * CHASE.patrolSpeed);
    if (!hit && Math.abs(player.y - c.y) < 0.3 && Math.hypot(player.x - c.x, player.z - c.z) < c.def.r + PR + CHASE.hitPad) hit = c;
  }
  return hit;
}
function patrolGoal(c) { // 같은 층에서 갈 수 있는 아무 칸
  const nav = c.nav, base = flow(nav, c.node);
  const cand = [];
  for (let id = 0; id < nav.N; id += 7) if (base[id] > 15 && base[id] < 120) cand.push(id);
  if (!cand.length) { c.dist = null; return; }
  c.goal = cand[Math.floor(c.rnd() * cand.length)];
  c.dist = flow(nav, c.goal);
}
const nb = [];
function move(c, dt, speed) {
  if (!c.dist) return;
  const nav = c.nav;
  if (c.next < 0 || Math.hypot(nav.px[c.next] - c.x, nav.pz[c.next] - c.z) < 0.02) {
    if (c.next >= 0) c.node = c.next;
    c.next = -1;
    for (const n of neighbors(nav, c.node, nb)) if (nav.pass[n] && c.dist[n] >= 0 && c.dist[n] < c.dist[c.node] && (c.next < 0 || c.dist[n] < c.dist[c.next])) c.next = n;
    if (c.next < 0) return;
  }
  const tx = nav.px[c.next], tz = nav.pz[c.next], ty = nav.py[c.next];
  const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz), st = Math.min(d, speed * dt);
  if (d > 1e-6) { c.x += dx / d * st; c.z += dz / d * st; c.yaw = Math.atan2(dx, dz); }
  c.y += (ty - c.y) * Math.min(1, dt * 10); // 계단에서 높이를 부드럽게
}
// 오답·소리: 가장 가까운 추격자 하나가 잠시 쫓아옴
export function alertNearest(cs, p) {
  let best = null, bd = Infinity;
  for (const c of cs) { const d = Math.hypot(p.x - c.x, p.z - c.z) + Math.abs(p.y - c.y) * 3; if (d < bd) { bd = d; best = c; } }
  if (best) { best.alertT = CHASE.alertTime; best.retargetT = 0; }
  return best;
}
// 닿은 뒤: 시작 자리로 돌려보내고 잠시 멈춤
export function sendBack(c) { Object.assign(c, { node: c.spawn, next: -1, x: c.nav.px[c.spawn], y: c.nav.py[c.spawn], z: c.nav.pz[c.spawn], stunT: 3, mode: 'patrol', dist: null, alertT: 0 }); }
