// 동네 친구 철수 (선택 NPC): 주택가 골목을 천천히 돌아다니며 멈춰 둘러보고, 플레이어가 오면 바라보고 손을 흔듦. 대화 중에는 멈춤
// 역할: 지도 읽는 법 · 기차역 방향 · 모은 조각 수 · 아직 안 푼 곳 힌트 · 다 모으면 기차역으로. 대화하지 않아도 탈출 가능
// 시각 상태(state): walk · look(둘러보기) · watch(바라보기) · wave(손 흔들기) · talk · idle — 모형은 src/art/cheolsu.js
import { gridFlow, nearestCell, cellPos, nextCell } from './move.js';
import { CLUE_ORDER } from './layout.js';
import { pieces, progressHint, whereIs } from './town.js';

export const FRIEND = {
  walk: 0.7,        // m/s (천천히)
  pause: [2, 4],    // 멈춰 둘러보는 시간(초)
  notice: 4,        // 이만큼 가까우면 바라봄
  wave: 2.4,        // 이만큼 가까이 오면 손 흔들기
  waveTime: 1.6, waveGap: 20,
  talk: 3,          // 대화 창이 열렸을 때 이 거리 안이면 멈춰 바라봄
};
// 주택가·언덕 골목 위쪽 (망태할배가 덜 다니는 안전한 골목)
export const FRIEND_STOPS = [[24, 11.8], [30, 11.8], [38, 11.8], [45, 11.8], [35, 16], [35, 21]];
export const FRIEND_NPC = { id: 'cheolsu', role: 'friend', label: '동네 친구 철수' };

export function createFriend(grid, rnd) {
  let cell = nearestCell(grid, ...FRIEND_STOPS[1], 2), next = -1, dist = null, stop = 2;
  const [x0, z0] = cellPos(grid, cell);
  const f = { x: x0, z: z0, yaw: 0, state: 'idle', pauseT: 1, waveT: 0, waveCD: 0, phase: 0, look: 0, step };
  const go = ([gx, gz]) => { const goal = nearestCell(grid, gx, gz, 2); dist = goal < 0 ? null : gridFlow(grid, goal); next = -1; };
  const turnTo = (yaw, k) => { const d = yaw - f.yaw; f.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, k); };
  function walk(dt) {
    if (!dist) return false;
    if (next < 0) next = nextCell(grid, dist, cell);
    if (next < 0) { dist = null; return false; }
    const [tx, tz] = cellPos(grid, next), dx = tx - f.x, dz = tz - f.z, d = Math.hypot(dx, dz), s = Math.min(d, FRIEND.walk * dt);
    if (d > 1e-6) turnTo(Math.atan2(dx, dz), dt * 6);
    if (d <= s) { f.x = tx; f.z = tz; cell = next; next = -1; } else { f.x += dx * s / d; f.z += dz * s / d; }
    f.phase += s * 9;
    return true;
  }
  // p = { x, z, place }, busy = 문제·대화 창이 열렸는지
  function step(dt, p, busy) {
    if (!(dt > 0)) return;
    f.waveCD = Math.max(0, f.waveCD - dt); f.waveT = Math.max(0, f.waveT - dt);
    const out = p.place === 'out', d = out ? Math.hypot(p.x - f.x, p.z - f.z) : Infinity, face = Math.atan2(p.x - f.x, p.z - f.z);
    if (busy) { if (d < FRIEND.talk) { turnTo(face, dt * 8); f.state = 'talk'; } else if (f.state !== 'idle') f.state = 'idle'; return; } // 창이 열린 동안 멈춤
    if (d < FRIEND.wave && f.waveCD <= 0) { f.waveT = FRIEND.waveTime; f.waveCD = FRIEND.waveGap; }
    if (f.waveT > 0) { turnTo(face, dt * 8); f.state = 'wave'; return; }
    if (d < FRIEND.notice) { turnTo(face, dt * 6); f.state = 'watch'; return; } // 가까이 오면 멈춰 바라봄 (말 걸기 쉬움)
    if (f.pauseT > 0) { f.pauseT -= dt; f.look += dt; f.state = 'look'; return; }
    if (!dist) go(FRIEND_STOPS[stop++ % FRIEND_STOPS.length]);
    if (walk(dt)) f.state = 'walk';
    else { f.pauseT = FRIEND.pause[0] + (FRIEND.pause[1] - FRIEND.pause[0]) * rnd(); f.look = 0; f.state = 'look'; }
  }
  return f;
}

// 대화 (교과 문제 없음). 처음엔 지도 읽는 법, 그다음엔 모은 조각 수 + 진행 힌트, 다 모으면 기차역으로
export function friendTalk(game, town) {
  const st = (town.npc.cheolsu ||= {}), n = pieces(game), total = CLUE_ORDER.length, title = FRIEND_NPC.label;
  st.n = (st.n || 0) + 1;
  if (n >= total) return { title, text: `우아, 기차표 조각 ${total}개를 다 모았구나!\n기차역은 ${whereIs('station')}이야. 매표원 아저씨한테 표 받고 기차 타!` };
  if (st.n === 1) return { title, text: `안녕! 나는 철수야. 이 동네는 내가 제일 잘 알지!\n지도 보는 법: 하얀 세모가 너고, 뾰족한 쪽이 보는 방향이야.\n?는 아직 안 가 본 곳, 빨간 동그라미는 다 끝낸 곳!\n기차역은 ${whereIs('station')}이야.` };
  return { title, text: `지금 기차표 조각 ${n}/${total}개 모았네!\n${progressHint(game, town)}${n >= total - 2 ? '\n조금만 더! 다 모으면 기차역으로 가자.' : ''}` };
}
