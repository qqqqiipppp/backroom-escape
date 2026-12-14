// 도깨비불 (저녁 방해형, 체력 피해 없음): 골목·길 위에 푸르게 떠서 가짜 기차표 조각을 보여 주며 유인
// 가까이 오면 정체를 드러내고 웃음 → 근처 망태할배가 그 소리를 듣고 그 자리를 수색 (main이 lureTo로 처리)
// 실제 조각 수·정답판·퀴즈·진행 조건은 건드리지 않음 (game을 받지 않음)
// 나타날 때: 플레이어에게서 멀고 안 보이는 골목 칸, 안전지대 문 근처 아님 · 사라질 때: 서서히 (눈앞에서 갑자기 생기거나 없어지지 않음)
import { nearestCell, cellPos } from './move.js';
import { clearLine } from './town.js';

export const WISP = {
  first: 4,        // 저녁이 되고 처음 나타나기까지(초)
  height: 1.15,    // 떠 있는 높이(m)
  bob: 0.12,       // 위아래 흔들림(m)
  reveal: 2.6,     // 이만큼 가까이 오면 정체를 드러냄
  hear: 14,        // 웃음소리를 듣는 망태할배 범위(m)
  search: 5,       // 망태할배가 그 자리로 가 보는 시간(초) → 끝나면 그 둘레 수색
  stay: 45,        // 한 자리에 떠 있는 최대 시간 → 다른 골목으로
  show: 2.4,       // 정체를 드러낸 뒤 사라지기까지
  gap: 20,         // 사라진 뒤 다시 나타나기까지 (연속 발동 방지)
  spawnMin: 12,    // 플레이어에게서 이만큼 떨어진 곳에만
  spawnSafe: 6,    // 안전지대(우리 집·병원·기차역) 문에서 이만큼 떨어진 곳에만
  fade: 1.5,       // 나타나기·사라지기(초)
};
// 골목·길 위 후보 (바깥 길찾기 격자 칸 위, test에서 확인)
export const WISP_SPOTS = [[15, 42], [24, 40], [40, 39.5], [47, 42], [52, 40], [35, 34], [35, 26], [35, 18], [44, 12], [22, 12], [50, 12]];

// grid: 바깥 길찾기 격자, safeDoors: [{x,z}], rnd: 시드 난수
export function createWisp(grid, rnd, safeDoors = []) {
  const w = { x: 0, z: 0, y: WISP.height, alpha: 0, mode: 'off', t: 0, waitT: WISP.first, spot: -1, reveals: 0, appears: 0, phase: 0, step };
  function pickSpot(p) {
    const ok = [];
    WISP_SPOTS.forEach(([x, z], i) => {
      const c = nearestCell(grid, x, z, 1.5); if (c < 0 || i === w.spot) return;
      const [cx, cz] = cellPos(grid, c), d = p.place === 'out' ? Math.hypot(cx - p.x, cz - p.z) : Infinity;
      if (d < WISP.spawnMin || (d < 22 && clearLine(grid, cx, cz, p.x, p.z))) return; // 눈앞에 갑자기 생기지 않게
      if (safeDoors.some(s => Math.hypot(s.x - cx, s.z - cz) < WISP.spawnSafe)) return;
      ok.push([i, cx, cz]);
    });
    if (!ok.length) return false;
    const [i, x, z] = ok[Math.floor(rnd() * ok.length)];
    Object.assign(w, { spot: i, x, z, x0: x, z0: z });
    return true;
  }
  // 한 프레임. p = { x, z, place }, evening = 저녁인지. 반환: 'appear' | 'reveal' | null
  function step(dt, p, evening) {
    if (!(dt > 0)) return null;
    w.phase += dt; w.y = WISP.height + WISP.bob * Math.sin(w.phase * 2.2);
    const d = p.place === 'out' ? Math.hypot(p.x - w.x, p.z - w.z) : Infinity;
    if (w.mode === 'off') { if (!evening) return null; w.mode = 'wait'; }
    if (w.mode === 'wait') {
      if ((w.waitT -= dt) > 0 || !evening) return null;
      if (!pickSpot(p)) { w.waitT = 2; return null; }
      w.mode = 'lure'; w.t = 0; w.alpha = 0; w.appears++;
      return 'appear';
    }
    w.t += dt;
    if (w.mode === 'lure') {
      w.alpha = Math.min(1, w.alpha + dt / WISP.fade);
      w.x = w.x0 + 0.35 * Math.sin(w.phase * 0.6); w.z = w.z0 + 0.35 * Math.cos(w.phase * 0.45); // 제자리에서 천천히 맴돎
      if (d < WISP.reveal) { w.mode = 'reveal'; w.t = 0; w.reveals++; return 'reveal'; }
      if (w.t > WISP.stay && !(d < WISP.spawnMin && clearLine(grid, w.x, w.z, p.x, p.z))) w.mode = 'leave'; // 보고 있을 때는 안 떠남
      return null;
    }
    // reveal(정체 드러냄: 잠깐 보여 준 뒤) · leave(조용히): 서서히 사라짐 → 다른 골목에서 다시
    if (w.mode === 'reveal' && w.t < WISP.show) return null;
    w.alpha = Math.max(0, w.alpha - dt / WISP.fade);
    if (!w.alpha) { w.mode = 'wait'; w.waitT = WISP.gap; }
    return null;
  }
  return w;
}
