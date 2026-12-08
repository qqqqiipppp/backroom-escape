import { isWall } from './maze.js';

export const CELL = 3; // 칸 한 변 길이(m)

// 원(반지름 r)이 벽 칸이나 오브젝트(lv.solids: {x, z, r} 원)와 겹치는지
export function hits(lv, x, z, r) {
  for (const s of lv.solids || []) if (Math.hypot(x - s.x, z - s.z) < r + s.r) return true;
  for (let gy = Math.floor((z - r) / CELL); gy <= Math.floor((z + r) / CELL); gy++)
    for (let gx = Math.floor((x - r) / CELL); gx <= Math.floor((x + r) / CELL); gx++)
      if (isWall(lv, gx, gy)) return true;
  return false;
}

// 축별로 따로 이동 → 벽에 비비며 미끄러짐. 한 번에 r보다 크게 움직이지 않도록 나눠서 처리
export function move(lv, x, z, dx, dz, r = 0.35) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r * 0.5)));
  for (let i = 0; i < n; i++) {
    if (!hits(lv, x + dx / n, z, r)) x += dx / n;
    if (!hits(lv, x, z + dz / n, r)) z += dz / n;
  }
  return [x, z];
}
