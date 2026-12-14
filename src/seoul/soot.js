// 연탄 검댕 (순수 규칙): 화면에 묻는 얼룩 모양과 닦인 정도. 그리기·입력은 soot-ui.js
// 좌표는 화면 비율(0~1). 얼룩 = 여러 개의 부드러운 덩어리(겹친 원) — 격자(gw×gh)에 남은 진하기를 기록해 닦인 양을 셈
export const SOOT = {
  gw: 64, gh: 40,           // 진하기 격자
  cover: [0.25, 0.35],      // 처음 화면 가림 비율 (진하기 > see 인 칸)
  see: 0.35,                // 이만큼 진하면 가린 것으로 셈
  stamp: 0.3,               // 문지르기 한 점(도장)이 가운데에서 지우는 비율 → 한 번 터치로는 다 안 지워짐
  brush: 0.065,             // 도장 반지름 (화면 높이 비율)
  spacing: 0.35,            // 경로를 따라 도장 간격 (반지름 비율)
  done: 0.15,               // 처음 진하기의 이만큼 이하로 남으면(85% 닦음) 나머지 자동 정리
  area: { x0: 0.3, x1: 0.94, y0: 0.22, y1: 0.86 }, // 얼룩 중심 범위 (하트·지도 자리 피함)
  stickZone: { x1: 0.5, y0: 0.5 }, // 왼쪽 아래(조이스틱 자리)에는 얼룩 중심을 두지 않음
  touchMin: 0.05,           // 이 진하기 이상인 곳(또는 얼룩 덩어리 가장자리 안)을 누르면 닦기 (아니면 시점 돌리기 그대로)
};

const lobeAlpha = (l, x, y, aspect) => {
  const d = Math.hypot((x - l.x) * aspect, y - l.y) / l.r;
  if (d >= 1) return 0;
  const t = Math.min(1, (1 - d) / 0.45); // 가장자리 45%는 번짐
  return l.a * t * t * (3 - 2 * t);
};
const cellXY = i => [((i % SOOT.gw) + 0.5) / SOOT.gw, (Math.floor(i / SOOT.gw) + 0.5) / SOOT.gh];

// rnd: 시드 난수. aspect: 화면 가로/세로
export function makeSoot(rnd, aspect = 1.6) {
  const lobes = [], blobs = [], grid = new Float32Array(SOOT.gw * SOOT.gh), A = SOOT.area;
  const target = SOOT.cover[0] + (SOOT.cover[1] - SOOT.cover[0]) * (0.3 + 0.4 * rnd());
  for (let k = 0; k < 30 && coverOf(grid) < target; k++) {
    let cx, cy;
    do { cx = A.x0 + (A.x1 - A.x0) * rnd(); cy = A.y0 + (A.y1 - A.y0) * rnd(); } while (cx < SOOT.stickZone.x1 && cy > SOOT.stickZone.y0);
    const R = 0.09 + 0.08 * rnd(), n = 5 + Math.floor(rnd() * 5), mine = [];
    for (let j = 0; j < n; j++) { // 덩어리마다 크기·자리가 다른 원 여러 개 → 울퉁불퉁한 얼룩
      const a = rnd() * Math.PI * 2, d = j ? R * (0.35 + 0.6 * rnd()) : 0;
      const l = { x: cx + Math.cos(a) * d / aspect, y: cy + Math.sin(a) * d, r: R * (j ? 0.45 + 0.4 * rnd() : 0.8), a: 0.75 + 0.2 * rnd() };
      if (l.x - l.r / aspect < SOOT.stickZone.x1 && l.y + l.r > SOOT.stickZone.y0 - 0.05) continue; // 검수 12-14: 조이스틱 자리로 번지는 원은 빼서 손가락으로 다 닦을 수 있게
      mine.push(l);
    }
    for (let i = 0; i < grid.length; i++) {
      const [x, y] = cellXY(i);
      let keep = 1 - grid[i];
      for (const l of mine) keep *= 1 - lobeAlpha(l, x, y, aspect);
      grid[i] = 1 - keep;
    }
    if (!mine.length) continue;
    lobes.push(...mine); blobs.push({ x: cx, y: cy, r: R });
  }
  const total = grid.reduce((a, b) => a + b, 0);
  return { lobes, blobs, grid, total, aspect, cleared: false, seed: Math.floor(rnd() * 1e9) };
}
export function coverOf(grid) { let n = 0; for (const v of grid) if (v > SOOT.see) n++; return n / grid.length; }
export const densityAt = (f, x, y) => { const i = Math.floor(x * SOOT.gw), j = Math.floor(y * SOOT.gh); return i < 0 || j < 0 || i >= SOOT.gw || j >= SOOT.gh ? 0 : f.grid[j * SOOT.gw + i]; };
export const remaining = f => f.cleared ? 0 : f.grid.reduce((a, b) => a + b, 0) / (f.total || 1);

// 도장 하나 (그리기 쪽도 같은 자리·세기로 지움). 반환: 지운 양
export function stampSoot(f, x, y) {
  const r = SOOT.brush, gw = SOOT.gw, gh = SOOT.gh;
  const i0 = Math.max(0, Math.floor((x - r / f.aspect) * gw)), i1 = Math.min(gw - 1, Math.floor((x + r / f.aspect) * gw));
  const j0 = Math.max(0, Math.floor((y - r) * gh)), j1 = Math.min(gh - 1, Math.floor((y + r) * gh));
  let out = 0;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const cx = (i + 0.5) / gw, cy = (j + 0.5) / gh, d = Math.hypot((cx - x) * f.aspect, cy - y) / r;
    if (d >= 1) continue;
    const k = j * gw + i, w = SOOT.stamp * (1 - d * d), before = f.grid[k];
    f.grid[k] = before * (1 - w); out += before - f.grid[k];
  }
  return out;
}
// 문지른 경로 (이전 점 → 지금 점)를 따라 도장. 반환: 찍은 도장 자리들 (그리기용)
export function wipeSoot(f, x0, y0, x1, y1) {
  const len = Math.hypot((x1 - x0) * f.aspect, y1 - y0), step = SOOT.brush * SOOT.spacing, n = Math.max(1, Math.ceil(len / step)), pts = [];
  for (let s = 1; s <= n; s++) { const x = x0 + (x1 - x0) * s / n, y = y0 + (y1 - y0) * s / n; stampSoot(f, x, y); pts.push([x, y]); }
  if (!f.cleared && remaining(f) <= SOOT.done) f.cleared = true; // 나머지는 자동 정리 (그리기 쪽에서 서서히 사라짐)
  return pts;
}

// 손가락 하나를 닦기로 가져갈지 (검수 12-14: 얼룩 가장자리에서 문지르기 시작하면 시점이 돌던 문제)
// 조이스틱 자리(왼쪽 아래)는 늘 이동 우선, 얼룩 위·덩어리 가장자리 안이면 닦기, 깨끗한 곳은 시점 돌리기
export function claimTouch(f, x, y) {
  if (!f || f.cleared) return false;
  if (x < SOOT.stickZone.x1 && y > SOOT.stickZone.y0 - 0.05) return false;
  if (densityAt(f, x, y) >= SOOT.touchMin) return true;
  return f.blobs.some(b => Math.hypot((x - b.x) * f.aspect, y - b.y) < b.r * 1.15);
}
