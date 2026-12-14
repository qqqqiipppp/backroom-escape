// 연탄 괴물 (낮 방해형, 체력 피해 없음): 골목을 돌아다니다 가까이 보이면 잠깐 다가와 부딪혀 화면에 검댕을 묻힘
// 망태할배처럼 끈질기게 쫓지 않음(몇 초 뒤 포기), 부딪힌 뒤 물러나고 한동안 다시 안 부딪힘
// 바깥 길찾기 격자 칸 위로만 걸음(건물·벽 통과 없음). 실내(안전지대 포함)에는 들어가지 않음
// 저녁 교대: 플레이어에게서 먼 쪽으로 걸어가 안 보일 때 서서히 사라짐 (눈앞에서 갑자기 사라지지 않음)
import { gridFlow, nearestCell, cellPos, nextCell } from './move.js';
import { clearLine } from './town.js';

export const BRIQ = {
  grace: 25,        // 집에서 처음 나온 뒤 이만큼(바깥에 있는 시간) 지나야 다가옴
  walk: 0.9,        // 돌아다니기 m/s
  approach: 1.5,    // 다가오기 m/s (플레이어 걷기 1.8보다 느림)
  notice: 7,        // 이 거리 안에서 건물에 가리지 않으면 다가옴
  giveUp: 6,        // 다가오기 최대 시간(초)
  lose: 10,         // 이보다 멀어지면 포기
  hit: 0.8,         // 닿는 거리
  retreat: 8,       // 닿은 뒤 이만큼 떨어진 곳으로 물러남
  cooldown: 12,     // 닿은 뒤 다시 닿을 수 있기까지 (10~15초)
  rest: 6,          // 포기한 뒤 다시 다가오기까지
  replan: 0.5,      // 길 다시 찾는 간격
  hide: 14,         // 저녁에 이보다 멀거나(가려지면) 사라짐
  fade: 1.2,        // 나타나기·사라지기 시간(초)
};
export const BRIQ_STOPS = [[15, 40], [24, 42], [33, 41], [46, 41], [52, 42], [35, 32], [35, 22], [46, 12], [18, 12]];

export function createBriquette(grid, rnd, start = BRIQ_STOPS[3]) {
  let cell = nearestCell(grid, start[0], start[1], 3), next = -1, dist = null, plan = 0, stop = Math.floor(rnd() * BRIQ_STOPS.length);
  const [x0, z0] = cellPos(grid, cell);
  const b = { x: x0, z: z0, yaw: 0, mode: 'roam', state: 'idle', grace: BRIQ.grace, cooldownT: 0, approachT: 0, restT: 0, alpha: 1, hits: 0, gone: false, step };
  const go = (gx, gz) => { const goal = nearestCell(grid, gx, gz, 3); if (goal < 0) { dist = null; return false; } dist = gridFlow(grid, goal); next = -1; return dist[cell] > 0; };
  function walk(sp, dt) {
    if (!dist) return 0;
    if (next < 0) next = nextCell(grid, dist, cell);
    if (next < 0) { dist = null; return 0; }
    const [tx, tz] = cellPos(grid, next), dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz), s = Math.min(d, sp * dt);
    if (d > 1e-6) { const turn = Math.atan2(dx, dz) - b.yaw; b.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 8); }
    if (d <= s) { b.x = tx; b.z = tz; cell = next; next = -1; } else { b.x += dx * s / d; b.z += dz * s / d; }
    return sp;
  }
  // 플레이어에게서 먼 갈 수 있는 칸 (자기 자리에서 한 번 길찾기)
  function away(p, min) {
    const from = gridFlow(grid, cell); let best = -1, bs = -Infinity;
    for (let i = 0; i < from.length; i++) {
      if (!(from[i] > 0) || from[i] * grid.cell > min * 2.5) continue;
      const [x, z] = cellPos(grid, i), d = Math.hypot(x - p.x, z - p.z), sc = Math.min(d, min) - 0.05 * from[i] * grid.cell;
      if (sc > bs) { bs = sc; best = i; }
    }
    if (best >= 0) { dist = gridFlow(grid, best); next = -1; }
  }
  const sees = p => p.place === 'out' && Math.hypot(p.x - b.x, p.z - b.z) < BRIQ.notice && clearLine(grid, b.x, b.z, p.x, p.z);
  // 한 프레임. p = { x, z, place }, day = 낮인지. 반환: 이번에 부딪혔으면 true
  function step(dt, p, day = true, wiping = false) {
    if (b.gone || !(dt > 0)) return false;
    if (p.place === 'out' && b.grace > 0) b.grace = Math.max(0, b.grace - dt);
    b.cooldownT = Math.max(0, b.cooldownT - dt); b.restT = Math.max(0, b.restT - dt); plan -= dt;
    // 닦는 동안 새 얼룩이 덮이지 않도록 하고, 다 닦은 뒤 4초 동안 다시 접근하지 않음.
    if (wiping) b.cooldownT = Math.max(4, b.cooldownT);
    const d = Math.hypot(p.x - b.x, p.z - b.z);
    if (!day && b.mode !== 'leave') { b.mode = 'leave'; away(p, BRIQ.hide + 4); }
    let sp = 0, hit = false;
    if (b.mode === 'leave') {
      const unseen = p.place !== 'out' || (d > BRIQ.hide && !clearLine(grid, b.x, b.z, p.x, p.z)) || d > BRIQ.hide * 1.6;
      if (unseen) { b.alpha = Math.max(0, b.alpha - dt / BRIQ.fade); if (!b.alpha) b.gone = true; }
      else if (!dist) away(p, BRIQ.hide + 4);
      sp = walk(BRIQ.walk, dt);
    } else if (b.mode === 'approach') {
      b.approachT -= dt;
      if (wiping || p.place !== "out" || d > BRIQ.lose || b.approachT <= 0) { b.mode = 'roam'; dist = null; b.restT = BRIQ.rest; }
      else if (d < BRIQ.hit) { // 부딪힘 → 검댕, 물러남
        hit = true; b.hits++; b.cooldownT = BRIQ.cooldown; b.mode = 'retreat'; away(p, BRIQ.retreat);
      } else {
        if (plan <= 0) { plan = BRIQ.replan; go(p.x, p.z); }
        sp = walk(BRIQ.approach, dt);
      }
    } else if (b.mode === 'retreat') {
      sp = walk(BRIQ.approach, dt);
      if (!dist) b.mode = 'roam';
    } else { // roam
      if (!b.grace && !b.cooldownT && !b.restT && sees(p)) { b.mode = 'approach'; b.approachT = BRIQ.giveUp; plan = 0; }
      else {
        if (!dist) go(...BRIQ_STOPS[stop++ % BRIQ_STOPS.length]);
        sp = walk(BRIQ.walk, dt);
      }
    }
    b.state = b.mode === 'leave' && b.alpha < 1 ? 'fade' : sp > 1.2 ? 'run' : sp > 0 ? 'walk' : 'idle';
    return hit;
  }
  return b;
}
