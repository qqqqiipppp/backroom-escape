// 집 추격자: 유형별 길찾기 격자(크기·계단 통행)를 따라 걸어서만 움직임. 벽을 지나가지 않음, 시작 방·착지점에는 들어오지 않음
// 상태: patrol(방 단위 순찰, 최근 간 방은 덜 감) → chase(보일 때) → search(놓친 자리 잠시 수색) → patrol
//       retreat(붙잡은 뒤: 플레이어에게서 먼 방으로 걸어감, 그동안 쫓지 않음)
// 보기: 같은 층 · 감지 거리 안 · 벽/바닥/닫힌 덮개에 가리지 않아야 함. 숨은 곳에 들어갈 수 있는지는 자기 크기의 격자로 판단
import { CHASER_TYPES, RIDES, START, ROOMS, levelOf, roomAt } from './layout.js';
import { buildNav, nodeAt, flow, neighbors, isStairNode } from './nav.js';
import { chaseDiff, PROTECT } from '../chase-tuning.js';
import { motionAction } from '../motion-state.js';

export const CHASE = { sight: 4.5, smallSight: 0.6, // 작은 추격자(바퀴벌레)는 눈이 작아 감지 거리 60%
   alertTime: 8, search: 5, retarget: 0.5, patrolSpeed: 0.6, hitPad: 0.06, dwell: 20, recent: 60, stuck: 3 };

// 추격자가 들어가면 안 되는 곳: 시작 방(안전), 지름길 출발·착지점, 시작점 둘레
export function noGo() {
  const pts = [{ x: START.x, z: START.z, r: 0.8, level: levelOf(START.y) }];
  for (const r of RIDES) for (const p of [r.path[0], r.path[r.path.length - 1]]) pts.push({ x: p[0], z: p[2], r: 0.5, level: levelOf(p[1]) });
  return pts;
}

// 순찰 후보: 방마다 안쪽(벽·문·계단에서 0.5m 떨어진) 칸. 출입구·계단에 서서 기다리지 않게
function roomSpots(nav) {
  const spots = new Map();
  for (const r of ROOMS) {
    if (r.safe || r.closed) continue;
    const list = [];
    for (let id = 0; id < nav.N; id++) {
      if (!nav.pass[id] || isStairNode(id)) continue;
      const x = nav.px[id], z = nav.pz[id];
      if (levelOf(nav.py[id]) !== r.level || x < r.x0 + 0.5 || x > r.x1 - 0.5 || z < r.z0 + 0.5 || z > r.z1 - 0.5) continue;
      list.push(id);
    }
    if (list.length) spots.set(r.id, list);
  }
  return spots;
}

export function makeChasers(Wd, list, rnd, diff = 'mid') {
  const navs = {}, tune = chaseDiff(diff);
  const sightBoxes = Wd.solid.filter(b => b.kind === 'wall' || b.kind === 'slab' || b.kind === 'flap');
  return list.map(c => {
    const def = CHASER_TYPES[c.type];
    if (!navs[c.type]) { const nav = buildNav(Wd, { r: def.r, h: def.h, stairs: def.stairs, noRooms: ['myroom'], avoid: noGo() }); navs[c.type] = { nav, spots: roomSpots(nav) }; }
    const { nav, spots } = navs[c.type];
    const y = { B: -2.6, G: 0, U: 2.8 }[c.level];
    const node = nodeAt(nav, c.at[0], y, c.at[1], 0.6);
    return { type: c.type, def, nav, spots, node, next: -1, x: nav.px[node], y: nav.py[node], z: nav.pz[node], spawn: node,
      mode: 'patrol', alertT: 0, searchT: 0, retreatT: 0, goal: -1, goalRoom: null, dist: null, retargetT: 0, rnd, stunT: 0,
      speed: def.speed * tune.speed, sight: CHASE.sight * tune.sight * (c.type === 'small' ? CHASE.smallSight : 1), giveUp: tune.giveUp, notice: tune.notice, noticeT: 0, Wd, sightBoxes,
      clock: 0, visits: {}, room: null, dwellT: 0, stuckT: 0, lastPos: [nav.px[node], nav.pz[node]] };
  });
}

// 선분이 상자를 지나는지 (3D, slab 방식)
function segHits(b, ax, ay, az, bx, by, bz) {
  let t0 = 0, t1 = 1;
  for (const [a, d, lo, hi] of [[ax, bx - ax, b.x0, b.x1], [ay, by - ay, b.y0, b.y1], [az, bz - az, b.z0, b.z1]]) {
    if (Math.abs(d) < 1e-9) { if (a <= lo || a >= hi) return false; continue; }
    let u = (lo - a) / d, v = (hi - a) / d; if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 >= t1) return false;
  }
  return true;
}
// 추격자 눈 → 플레이어 몸이 벽·바닥·닫힌 덮개에 가리지 않는지
export function canSee(c, p) {
  const ey = c.y + Math.min(c.def.h, 1.4) * 0.9, py = p.y + 0.12;
  for (const b of c.sightBoxes) {
    if (c.Wd.removed.has(b)) continue;
    if (Math.max(c.x, p.x) < b.x0 || Math.min(c.x, p.x) > b.x1 || Math.max(c.z, p.z) < b.z0 || Math.min(c.z, p.z) > b.z1) continue;
    if (segHits(b, c.x, ey, c.z, p.x, py, p.z)) return false;
  }
  return true;
}

// 한 프레임. player = { x, y, z, hidden }. 반환: 닿은 추격자 (없으면 null) — 보호 시간은 부르는 쪽(main·QA)이 처리
export function stepChasers(cs, player, dt, PR = 0.07) {
  let hit = null;
  for (const c of cs) {
    c.clock += dt;
    trackRoom(c, dt);
    if (c.stunT > 0) { c.stunT -= dt; continue; }
    c.alertT = Math.max(0, c.alertT - dt);
    c.retreatT = Math.max(0, c.retreatT - dt);
    if (c.retreatT <= 0) c.fleeFrom = null;
    const sameLevel = Math.abs(player.y - c.y) < 1.2, d = Math.hypot(player.x - c.x, player.z - c.z);
    const pNode = player.hidden ? -1 : nodeAt(c.nav, player.x, player.y, player.z, 0.2); // 내 크기로 갈 수 없는 곳(가구 아래·쥐구멍 너머)이면 -1
    const sees = pNode >= 0 && sameLevel && d < c.sight && canSee(c, player);
    const wantChase = c.retreatT <= 0 && pNode >= 0 && (sees || c.alertT > 0);
    if ((c.retargetT -= dt) <= 0 || (wantChase && c.mode !== 'chase')) {
      c.retargetT = CHASE.retarget;
      if (wantChase && c.mode === 'patrol' && sees && c.alertT <= 0) { c.noticeT = c.notice; c.yaw = Math.atan2(player.x - c.x, player.z - c.z); } // 처음 발견: 잠깐 멈춰 바라봄
      if (wantChase) { c.mode = 'chase'; c.goal = pNode; c.dist = flow(c.nav, pNode); c.searchT = CHASE.search * c.giveUp; }
      else if (c.mode === 'chase') c.mode = 'search'; // 놓침: 마지막으로 본 자리까지 가서 잠시 둘러봄
      if (c.mode === 'search') {
        if (c.dist?.[c.node] === 0 || !c.dist || c.dist[c.node] < 0) c.searchT -= CHASE.retarget * 2; // 도착했거나 못 가면 더 빨리 포기
        if ((c.searchT -= CHASE.retarget) <= 0) { c.mode = 'patrol'; patrolGoal(c); }
      } else if (c.mode === 'retreat' || c.mode === 'patrol') {
        if (c.mode === 'retreat' && c.retreatT <= 0) c.mode = 'patrol';
        if (!c.dist || c.dist[c.node] <= 0 || c.dist[c.node] < 0) patrolGoal(c);
        else if (c.mode === 'patrol' && ((c.dwellT > CHASE.dwell && c.goalRoom === c.room) || c.stuckT > CHASE.stuck)) patrolGoal(c, true); // 목표 방 안에서 오래 머물거나 막히면 다른 방으로 (지나가는 중은 제외)
      }
    }
    if (c.noticeT > 0) { c.noticeT -= dt; continue; }
    const sp = c.fleeFrom ? .85 : c.mode === 'chase' || c.mode === 'retreat' ? c.speed : c.speed * CHASE.patrolSpeed; // 물러날 때는 서둘러 멀어짐
    const ox = c.x, oz = c.z;
    move(c, dt, sp);
    c.stuckT = Math.hypot(c.x - ox, c.z - oz) < sp * dt * 0.2 && c.mode !== 'chase' ? c.stuckT + dt : 0;
    if (!hit && c.retreatT <= 0 && Math.abs(player.y - c.y) < 0.3 && Math.hypot(player.x - c.x, player.z - c.z) < c.def.r + PR + CHASE.hitPad) hit = c;
  }
  return hit;
}
function trackRoom(c, dt) {
  const r = roomAt(c.x, c.y, c.z)?.id || null;
  if (r !== c.room) { c.room = r; c.dwellT = 0; } else c.dwellT += dt;
  if (r) c.visits[r] = c.clock;
}
// 순찰 목표: 갈 수 있는 방 가운데 최근에 안 간 방일수록 잘 고름 (지금 방 제외). away = 플레이어에게서 먼 방 우선
function patrolGoal(c, leave = false, away = null) {
  const nav = c.nav, base = flow(nav, c.node), opts = [];
  for (const [room, list] of c.spots) {
    if (room === c.room && (leave || c.spots.size > 1)) continue;
    const cand = list.filter(id => base[id] > 0);
    if (!cand.length) continue;
    const since = c.clock - (c.visits[room] ?? -1e9);
    let w = Math.min(1, since / CHASE.recent) ** 2 + 0.05;
    if (away) { const id = cand[cand.length >> 1]; w *= (Math.hypot(nav.px[id] - away.x, nav.pz[id] - away.z) + Math.abs(nav.py[id] - away.y) * 4) ** 2; } // 먼 방일수록 훨씬 잘 고름
    opts.push({ room, cand, w });
  }
  if (!opts.length) { c.dist = null; return; }
  let r = c.rnd() * opts.reduce((s, o) => s + o.w, 0), pick = opts[0];
  for (const o of opts) { if ((r -= o.w) <= 0) { pick = o; break; } }
  c.goal = pick.cand[Math.floor(c.rnd() * pick.cand.length)];
  c.goalRoom = pick.room; c.dist = flow(nav, c.goal); c.dwellT = 0; c.stuckT = 0;
}
const nb = [];
function move(c, dt, speed) {
  if (!c.dist) return;
  const nav = c.nav;
  if (c.next < 0 || Math.hypot(nav.px[c.next] - c.x, nav.pz[c.next] - c.z) < 0.02) {
    if (c.next >= 0) c.node = c.next;
    c.next = -1;
    for (const n of neighbors(nav, c.node, nb)) if (nav.pass[n] && c.dist[n] >= 0 && c.dist[n] < c.dist[c.node] && (c.next < 0 || c.dist[n] < c.dist[c.next])) c.next = n;
    if (c.fleeFrom && c.retreatT > 0 && c.next >= 0) {
      const gap = n => Math.hypot(nav.px[n]-c.fleeFrom.x,nav.pz[n]-c.fleeFrom.z);
      for (const n of nb) {
        if (nav.pass[n] && c.dist[n] === c.dist[c.next] && gap(n)>gap(c.next)) c.next=n;
      }
    }
    if (c.next < 0) return;
  }
  const tx = nav.px[c.next], tz = nav.pz[c.next], ty = nav.py[c.next];
  const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz), st = Math.min(d, speed * dt);
  if (d > 1e-6) { c.x += dx / d * st; c.z += dz / d * st; c.yaw = Math.atan2(dx, dz); }
  c.y += (ty - c.y) * Math.min(1, dt * 10); // 계단에서 높이를 부드럽게
}
// 오답·소리: 가장 가까운 추격자 하나가 잠시 쫓아옴 (물러나는 중이면 제외)
export function alertNearest(cs, p) {
  let best = null, bd = Infinity;
  for (const c of cs) { if (c.retreatT > 0) continue; const d = Math.hypot(p.x - c.x, p.z - c.z) + Math.abs(p.y - c.y) * 3; if (d < bd) { bd = d; best = c; } }
  if (best) { best.alertT = CHASE.alertTime * best.giveUp; best.retargetT = 0; }
  return best;
}
// 문제·대화 창을 열 때: 쫓던(또는 가까이 있던) 추격자는 멈추지 않고 먼 방으로 물러남 (창을 닫자마자 부딪히지 않게)
export function backOff(cs, p) {
  for (const c of cs) {
    const near = Math.abs(p.y - c.y) < 1.2 && Math.hypot(p.x - c.x, p.z - c.z) < c.sight;
    if (c.mode !== 'chase' && c.mode !== 'search' && !near) continue;
    Object.assign(c, { mode: 'retreat', retreatT: Math.max(c.retreatT, PROTECT.retreat), alertT: 0, noticeT: 0, next: -1, retargetT: 0 });
    patrolGoal(c, true, p);
  }
}
// 닿은 뒤: 순간이동 없이 잠깐 멈췄다가 플레이어에게서 먼 방으로 걸어감. 그동안 쫓지 않음
export function afterHit(c, p) {
  motionAction(c, 'attack', 0.6); // 시각 상태: 붙잡기 0.6초 → stunned (판정 무관)
  Object.assign(c, { stunT: 1, mode: 'retreat', retreatT: PROTECT.retreat, alertT: 0, next: -1, retargetT: 0 });
  patrolGoal(c, true, p);
}

// Only the insect reached by Sawol loses its attack. Vicky remains dangerous.
export function fleeDog(c, dog) {
  if (c.type !== 'small') return;
  Object.assign(c, {mode:'retreat', fleeFrom:{x:dog.x,z:dog.z}, retreatT:8, alertT:0, noticeT:0, searchT:0, retargetT:0, next:-1});
  // Choose a reachable point away from the dog before resuming room patrol.
  // Following a random room route can otherwise send the insect through Sawol.
  const nav = c.nav, steps = flow(nav, c.node);
  let goal = -1, best = -Infinity;
  for (let i=0; i<nav.N; i++) {
    if (steps[i]<1 || steps[i]>30 || Math.abs(nav.py[i]-c.y)>.3) continue;
    const distance = Math.hypot(nav.px[i]-dog.x,nav.pz[i]-dog.z);
    const score = distance - .035 * steps[i];
    if (score>best) { best=score; goal=i; }
  }
  if (goal<0) return patrolGoal(c,true,dog);
  c.goal=goal;
  c.dist=flow(nav,goal);
}
