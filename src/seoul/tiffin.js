// 중국집 철가방 (서울 전용 선택 아이템, 재사용): 내려놓으면 쨍그랑 소리로 근처 망태할배를 그 자리로 부름 → 잠깐 확인 뒤 수색·순찰로
// 한 판에 하나. 내려놓은 동안은 또 내려놓을 수 없고, 가까이 가서 주우면 다시 쓸 수 있음. 장소(바깥·건물 안)와 위치를 기억함
// 중국집 문제 기물 '철가방 선반'(재료 '철가방 고리')과는 별개 상태 (town.tiffin)
import { blocked } from './move.js';
import { lureTo } from './town.js';

export const TIFFIN = {
  lure: 9,        // 유인 범위(m)
  time: 5,        // 유인 시간(초): 이 동안 망태할배는 철가방 쪽으로 걸어가 확인 (피해 없음)
  cooldown: 7,    // 다시 내려놓기까지(초)
  ahead: 0.9,     // 플레이어 앞 바닥 거리(m)
  r: 0.22,        // 철가방 바닥 반경: 벽·기물과 겹치지 않게
  pick: 1.4,      // 줍기 거리(m)
  speed: 0.9,     // 유인 중 망태할배 걸음 (추격 속도 비율)
};

export const canDrop = t => t.owned && !t.at && t.cooldownT <= 0;
// 앞쪽 바닥의 안전한 자리: 벽·기물·맵 밖이 아니고, 플레이어에서 그 자리까지 막힘이 없으며 같은 공간(sameSpace)
// 못 찾으면 플레이어 발밑 (늘 주울 수 있음). fx,fz = 바라보는 방향
export function placeSpot(boxes, p, fx, fz, same = () => true) {
  const free = (x, z) => !blocked(boxes, x, z, TIFFIN.r) && same(x, z);
  const clearTo = (x, z) => { for (let k = 1; k <= 6; k++) { const t = k / 6; if (blocked(boxes, p.x + (x - p.x) * t, p.z + (z - p.z) * t, 0.12)) return false; } return true; };
  for (const d of [TIFFIN.ahead, 0.7, 0.5]) for (const a of [0, 0.45, -0.45, 0.9, -0.9]) {
    const c = Math.cos(a), s = Math.sin(a), dx = fx * c - fz * s, dz = fx * s + fz * c, x = p.x + dx * d, z = p.z + dz * d;
    if (free(x, z) && clearTo(x, z)) return { x, z };
  }
  return { x: p.x, z: p.z, under: true };
}
// 내려놓기. 반환: 유인한 망태할배 수 (내려놓지 못하면 -1)
export function dropTiffin(t, place, spot, chasers = []) {
  if (!canDrop(t)) return -1;
  t.at = { place, x: spot.x, z: spot.z }; t.cooldownT = TIFFIN.cooldown; t.drops = (t.drops || 0) + 1;
  let n = 0;
  for (const c of chasers) if (Math.hypot(c.x - spot.x, c.z - spot.z) <= TIFFIN.lure && lureTo(c, t.at, TIFFIN.time, TIFFIN.speed)) n++;
  return n;
}
export const nearTiffin = (t, place, p) => !!t.at && t.at.place === place && Math.hypot(p.x - t.at.x, p.z - t.at.z) <= TIFFIN.pick;
export function pickTiffin(t, place, p) { if (!nearTiffin(t, place, p)) return false; t.at = null; return true; }
export function tickTiffin(t, dt) { if (dt > 0) t.cooldownT = Math.max(0, t.cooldownT - dt); }
// 저장된 자리가 막혔거나 맵 밖이면(손 닿지 않는 곳) 그 장소 입구로 옮김 — entrance(place) → {x,z}, size(place) → {w,d}
export function keepReachable(t, boxesOf, entrance, size) {
  if (!t.at) return false;
  const { x, z, place } = t.at, sz = size?.(place), outside = sz && (x < 0 || z < 0 || x > sz.w || z > sz.d);
  if (!outside && !blocked(boxesOf(place), x, z, TIFFIN.r)) return false;
  Object.assign(t.at, entrance(t.at.place)); return true;
}
