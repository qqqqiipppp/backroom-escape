// 캐릭터 시각 상태 (모션 연결용). 게임 판정은 각 AI의 mode·noticeT·retreatT·stunT 등이 그대로 맡고,
// 여기서는 그 값을 읽어 "보이는 상태"만 뽑아냄 → 이 파일을 지우거나 바꿔도 게임 결과는 같음.
//
// 쓰는 법 (모션 담당):
//   import { getMotionState, forEachMotion } from './motion-state.js';
//   const ms = getMotionState(entity);   // { state, stateTime, speed, normalizedSpeed, moving, turnRate, yaw, dirX, dirZ, actionId, action, actionTime }
//   forEachMotion((root, ms, kind, entity) => { /* root = 화면 모형(Object3D) */ });
// 상태 값은 프레임마다 같은 객체를 고쳐 씀(새 객체를 만들지 않음). 상태가 바뀔 때만 stateTime이 0부터 다시 셈.
// actionId: 일회성 동작(notice·attack·bark·meow·hiss…)이 일어날 때마다 1씩 늘어남 → 값이 바뀌면 그 동작을 한 번 재생.

const list = [];          // { entity, kind, root, resolve, max, ms, mem }
const byEntity = new WeakMap();

// kind: 'house-chaser' | 'mangtae' | 'attic-monster' | 'sawol' | 'eve' (아래 RESOLVE) 또는 직접 resolve(entity, mem) 함수
export function trackMotion(entity, kind, root = null, opts = {}) {
  if (byEntity.has(entity)) return byEntity.get(entity).ms;
  const resolve = typeof kind === 'function' ? kind : RESOLVE[kind];
  const t = { entity, kind: typeof kind === 'string' ? kind : 'custom', root, resolve, max: opts.maxSpeed || 1,
    ms: { state: 'idle', stateTime: 0, speed: 0, normalizedSpeed: 0, moving: false, turnRate: 0, yaw: entity.yaw || 0, dirX: 0, dirZ: 1, actionId: 0, action: null, actionTime: 0 },
    mem: { x: entity.x, z: entity.z, yaw: entity.yaw || 0, hold: null, holdT: 0, prev: null, t: 0 } };
  list.push(t); byEntity.set(entity, t);
  return t.ms;
}
export const getMotionState = entity => byEntity.get(entity)?.ms || null;
export function forEachMotion(fn) { for (const t of list) fn(t.root, t.ms, t.kind, t.entity); }
export function resetMotionStates() { for (const t of list) byEntity.delete(t.entity); list.length = 0; } // 새 게임 (페이지를 다시 열 때도 비어서 시작)

// 일회성 동작: actionId를 올리고, hold초 동안은 그 이름을 state로 보여 줌 (예: attack 0.6초)
export function motionAction(entity, name, hold = 0) {
  const t = byEntity.get(entity); if (!t) return;
  const ms = t.ms; ms.actionId++; ms.action = name; ms.actionTime = 0;
  if (hold > 0) { t.mem.hold = name; t.mem.holdT = hold; }
}

// 매 프레임 한 번 (게임 루프 끝, AI가 움직인 뒤). dt=0(멈춤)이면 시간이 흐르지 않음
export function updateMotionStates(dt) {
  for (const t of list) {
    const e = t.entity, ms = t.ms, m = t.mem;
    if (dt > 0) {
      const dx = e.x - m.x, dz = e.z - m.z, d = Math.hypot(dx, dz);
      const sp = d / dt, k = Math.min(1, dt * 10);
      ms.speed += ((d > 2 ? 0 : sp) - ms.speed) * k; // 2m 넘게 한 번에 바뀌면 순간이동(출입·되돌림) → 속도로 치지 않음
      if (d > 1e-4 && d <= 2) { ms.dirX = dx / d; ms.dirZ = dz / d; }
      const yaw = e.yaw ?? m.yaw, dy = Math.atan2(Math.sin(yaw - m.yaw), Math.cos(yaw - m.yaw));
      ms.turnRate += (dy / dt - ms.turnRate) * k; ms.yaw = yaw; m.yaw = yaw;
      ms.actionTime += dt; m.t += dt;
      if (m.holdT > 0 && (m.holdT -= dt) <= 0) m.hold = null;
    }
    m.x = e.x; m.z = e.z;
    ms.moving = ms.speed > 0.05;
    ms.normalizedSpeed = Math.min(1, ms.speed / t.max);
    const s = m.hold || t.resolve(e, m, ms) || 'idle';
    if (s !== ms.state) {
      if (!m.hold && ONE_SHOT.has(s) && s !== ms.action) { ms.actionId++; ms.action = s; ms.actionTime = 0; } // 상태로 들어오는 일회성 동작(발견 등)
      m.prev = ms.state; ms.state = s; ms.stateTime = 0;
    } else if (dt > 0) ms.stateTime += dt;
  }
}
const ONE_SHOT = new Set(['notice', 'attack', 'bark', 'hiss', 'pet', 'distract']);
const walkOr = (ms, moving, still = 'idle') => (ms.moving ? moving : still);
const noticeThen = ms => (ms.state !== 'chase' && ms.state !== 'notice') || (ms.state === 'notice' && ms.stateTime < 0.5) ? 'notice' : 'chase';

// 캐릭터별: 게임 값 → 시각 상태 (게임 값은 읽기만 함)
export const RESOLVE = {
  // 집 비키(large)·바퀴벌레(small): src/house/chaser.js
  'house-chaser'(c, m, ms) {
    if (c.stunT > 0) return 'stunned';
    if (c.noticeT > 0) return 'notice';
    if (c.mode === 'retreat') return c.fleeFrom ? 'flee' : 'retreat';
    if (c.mode === 'chase') return 'chase';
    if (c.mode === 'search') return walkOr(ms, 'search', 'search');
    return walkOr(ms, 'patrol');
  },
  // 동네 망태할배: src/seoul/town.js
  mangtae(c, m, ms) {
    if (c.opening || c.follow) return 'idle';      // 첫 외출 전 대기 · 건물 앞에서 들어오려고 기다림(화면에 없음)
    if (c.stunT > 0) return 'stunned';
    if (c.distractT > 0) return 'distracted';
    if (c.mode === 'chase') return noticeThen(ms); // 발견 0.5초 뒤 추격 (보이기만)
    if (c.mode === 'leave') return 'retreat';
    if (c.mode === 'search') return 'search';
    return walkOr(ms, 'patrol');
  },
  // 다락방 괴물 둘: src/monster.js (state: wander·chase·lurk·decoy·repelled)
  'attic-monster'(e, m, ms) {
    if (e.repel || e.state === 'repelled') return 'stunned';
    if (e.state === 'decoy') return 'distracted';
    if (e.state === 'chase') return noticeThen(ms);
    if (e.state === 'lurk') return walkOr(ms, 'search', 'idle');
    return walkOr(ms, 'patrol');
  },
  // 집 사월이: src/house/sawol.js (pose: walk·play·sniff·nap·watch, target = 쫓는 바퀴벌레)
  sawol(d, m, ms) {
    if (d.petT>0) return d.pose;
    if (d.target) return 'chaseRoach';
    if (d.pose === 'nap') return 'nap';
    if (ms.state === 'nap' || (ms.state === 'stretch' && ms.stateTime < 0.9)) return 'stretch'; // 낮잠 뒤 기지개 (보이기만)
    if (d.pose === 'sniff') return 'sniff';
    if (d.pose === 'watch') return 'watch';
    if (d.following && ms.moving) return 'play';
    return ms.moving ? (ms.speed > 1.1 ? 'run' : 'walk') : 'idle';
  },
  // 동네 이브: src/seoul/eve.js 가 state를 직접 정함
  eve(e) { return e.state; },
};
