// 동네 이동 (사람 크기, 평지 + 완만한 언덕): 걷기·자전거·시간대·길찾기. 순수 함수 (node 테스트로 검증)
export const WALK = { r: 0.3, walk: 1.8, run: 3.2, accel: 10, decel: 14, eye: 1.5, subStep: 1 / 60, maxDt: 0.25 };
export const BIKE = {
  r: 0.45, eye: 1.65, pedal: 2.6, // 페달 가속 m/s²
  brake: 5, roll: 0.25, drag: 0.04, // 감속: 브레이크, 구름 마찰(m/s²), 공기 저항(v²에 곱함)
  max: 6.5, back: 0.8, // 최고 속도, 뒤로 살살
  slope: 9.8 * 0.7, // 경사 영향
  turn: 1.6, turnAtSpeed: 0.9, // 회전 rad/s (느릴 때 / 빠를 때 줄어듦)
  lean: 0.22, // 회전 시 기울기 최대(rad)
  mountClear: 0.7, // 탈 수 있는 빈 자리 반경
};

// 2D 상자 충돌
const hitBox = (b, x, z, r) => { const cx = Math.max(b.x0, Math.min(x, b.x1)), cz = Math.max(b.z0, Math.min(z, b.z1)); return (x - cx) ** 2 + (z - cz) ** 2 < r * r; };
export const blocked = (boxes, x, z, r) => boxes.some(b => !b.open && hitBox(b, x, z, r));
// 축별로 나눠 이동 (벽을 따라 미끄러짐), 한 번에 r/2보다 크게 움직이지 않음 → 큰 지연에도 통과 없음
export function move2(boxes, x, z, dx, dz, r) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r * 0.5)));
  let hitX = false, hitZ = false;
  for (let i = 0; i < n; i++) {
    if (!blocked(boxes, x + dx / n, z, r)) x += dx / n; else hitX = true;
    if (!blocked(boxes, x, z + dz / n, r)) z += dz / n; else hitZ = true;
  }
  return { x, z, hitX, hitZ };
}

// 걷기: p = { x, z, vx, vz }, inp = { mx, mz (월드 방향, 크기 ≤ 1), run }
export function stepWalk(boxes, p, inp, dt) {
  dt = Math.min(dt, WALK.maxDt);
  if (!(dt > 0)) return;
  const m = Math.min(1, Math.hypot(inp.mx || 0, inp.mz || 0)), sp = inp.run ? WALK.run : WALK.walk;
  const tx = m ? inp.mx / Math.hypot(inp.mx, inp.mz) * sp * m : 0, tz = m ? inp.mz / Math.hypot(inp.mx, inp.mz) * sp * m : 0;
  const a = (m ? WALK.accel : WALK.decel) * dt, dvx = tx - p.vx, dvz = tz - p.vz, dl = Math.hypot(dvx, dvz);
  if (dl > a) { p.vx += dvx / dl * a; p.vz += dvz / dl * a; } else { p.vx = tx; p.vz = tz; }
  const r = move2(boxes, p.x, p.z, p.vx * dt, p.vz * dt, WALK.r);
  if (r.hitX) p.vx = 0; if (r.hitZ) p.vz = 0;
  p.x = r.x; p.z = r.z;
}

// 자전거: bk = { x, z, yaw, v, lean }, inp = { pedal(-1~1: 앞=페달, 뒤=브레이크), steer(-1~1: 오른쪽 +) }, height(x, z)
export function stepBike(boxes, bk, inp, dt, height = () => 0) {
  dt = Math.min(dt, WALK.maxDt);
  if (!(dt > 0)) return;
  const n = Math.max(1, Math.ceil(dt / WALK.subStep)), h = dt / n;
  for (let i = 0; i < n; i++) {
    const fx = -Math.sin(bk.yaw), fz = -Math.cos(bk.yaw);
    let a = 0;
    if (inp.pedal > 0) a += BIKE.pedal * inp.pedal;
    if (inp.pedal < 0) a += bk.v > 0.05 ? -BIKE.brake * -inp.pedal : -BIKE.pedal * 0.5 * -inp.pedal; // 멈춘 뒤에는 살살 뒤로
    const grade = (height(bk.x + fx * 0.5, bk.z + fz * 0.5) - height(bk.x - fx * 0.5, bk.z - fz * 0.5)); // 1m 앞뒤 높이 차 ≈ 경사
    a -= BIKE.slope * grade;
    const fr = BIKE.roll + BIKE.drag * bk.v * bk.v;
    if (Math.abs(bk.v) <= fr * h && !inp.pedal && Math.abs(grade) < 0.02) bk.v = 0; else bk.v -= Math.sign(bk.v) * Math.min(Math.abs(bk.v), fr * h);
    bk.v = Math.max(-BIKE.back, Math.min(BIKE.max, bk.v + a * h));
    const turn = (inp.steer || 0) * BIKE.turn / (1 + BIKE.turnAtSpeed * Math.abs(bk.v) / 3) * Math.min(1, Math.abs(bk.v) / 0.6 + 0.15);
    bk.yaw -= turn * Math.sign(bk.v || 1) * h;
    const leanT = Math.max(-BIKE.lean, Math.min(BIKE.lean, -turn * Math.abs(bk.v) * 0.12)); // 회전 시 가볍게 기울임
    bk.lean += (leanT - bk.lean) * Math.min(1, h * (Math.abs(bk.v) < 0.3 ? 20 : 6)); // 멈추면 차체가 바로 섬
    const r = move2(boxes, bk.x, bk.z, fx * bk.v * h, fz * bk.v * h, BIKE.r);
    if (r.hitX || r.hitZ) bk.v *= 0.3; // 부딪히면 거의 멈춤
    bk.x = r.x; bk.z = r.z;
  }
}
export const canMount = (boxes, x, z) => !blocked(boxes, x, z, BIKE.mountClear);
// 근처에서 탈 수 있는 자리 (좁은 곳 안내용)
export function mountSpot(boxes, x, z) {
  if (canMount(boxes, x, z)) return { x, z };
  for (let r = 0.5; r <= 4; r += 0.5) for (let k = 0; k < 12; k++) {
    const a = k / 12 * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    if (canMount(boxes, px, pz)) return { x: px, z: pz };
  }
  return null;
}

// 시간대: 실제 플레이 0·5·10·15·20분 → 1988년 여름 오후 5시 30분~9시 15분, 그 뒤로 유지
const CLOCK = [[0, 17.5], [5, 18.5], [10, 19.5], [15, 20.5], [20, 21.25]];
export function hourAt(min) {
  if (min <= 0) return CLOCK[0][1];
  for (let i = 1; i < CLOCK.length; i++) if (min <= CLOCK[i][0]) { const [m0, h0] = CLOCK[i - 1], [m1, h1] = CLOCK[i]; return h0 + (h1 - h0) * (min - m0) / (m1 - m0); }
  return CLOCK[CLOCK.length - 1][1];
}
// 시각 → 하늘·해·주변광·가로등(0~1). 초저녁에도 탐색 가능한 밝기
const SKY = [ // [시, 하늘색, 해 밝기, 해 색, 주변광, 가로등]
  [17.5, 0x9cc8ec, 1.6, 0xfff2d8, 1.3, 0], [18.5, 0xa8c4e0, 1.4, 0xffe2b8, 1.2, 0], [19.5, 0xe8b088, 1.0, 0xffb878, 1.0, 0.2],
  [20.5, 0xc87868, 0.55, 0xff8a58, 0.8, 0.8], [21.25, 0x4a4a78, 0.25, 0xd08070, 0.65, 1],
];
const mix = (a, b, t) => { const ca = [a >> 16, (a >> 8) & 255, a & 255], cb = [b >> 16, (b >> 8) & 255, b & 255]; return ca.map((v, i) => Math.round(v + (cb[i] - v) * t)).reduce((s, v) => s * 256 + v, 0); };
export function lightAt(hour) {
  let i = SKY.findIndex(s => s[0] >= hour); if (i <= 0) i = Math.max(1, i < 0 ? SKY.length - 1 : 1);
  const a = SKY[i - 1], b = SKY[i], t = Math.max(0, Math.min(1, (hour - a[0]) / (b[0] - a[0])));
  return { sky: mix(a[1], b[1], t), sun: a[2] + (b[2] - a[2]) * t, sunColor: mix(a[3], b[3], t), amb: a[4] + (b[4] - a[4]) * t, lamps: a[5] + (b[5] - a[5]) * t };
}
export const clockText = h => { const hh = Math.floor(h), mm = Math.floor((h - hh) * 60); return `오후 ${hh - 12}시${mm ? ` ${mm}분` : ''}`; };

// 2D 길찾기 격자 (바깥 0.5m, 실내 0.25m). 몸 반경 r이 들어가는 칸만
export function buildGrid(boxes, w, d, cell, r, avoid = []) {
  const nx = Math.ceil(w / cell), nz = Math.ceil(d / cell), pass = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = (i + 0.5) * cell, z = (j + 0.5) * cell;
    if (avoid.some(a => Math.hypot(a.x - x, a.z - z) < a.r)) continue;
    if (!blocked(boxes, x, z, r)) pass[j * nx + i] = 1;
  }
  return { nx, nz, cell, pass };
}
export const gridAt = (g, x, z) => { const i = Math.floor(x / g.cell), j = Math.floor(z / g.cell); return i < 0 || j < 0 || i >= g.nx || j >= g.nz ? -1 : j * g.nx + i; };
export function nearestCell(g, x, z, rad = 1.5) {
  const c = gridAt(g, x, z); if (c >= 0 && g.pass[c]) return c;
  let best = -1, bd = Infinity;
  const R = Math.ceil(rad / g.cell), ci = Math.floor(x / g.cell), cj = Math.floor(z / g.cell);
  for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) {
    const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= g.nx || j >= g.nz || !g.pass[j * g.nx + i]) continue;
    const d = Math.hypot(di, dj); if (d < bd) { bd = d; best = j * g.nx + i; }
  }
  return best;
}
export function gridFlow(g, goal) { // 4방향 BFS 거리
  const dist = new Float32Array(g.nx * g.nz).fill(-1);
  if (goal < 0 || !g.pass[goal]) return dist;
  const q = [goal]; dist[goal] = 0;
  for (let h = 0; h < q.length; h++) {
    const c = q[h], i = c % g.nx, j = (c - i) / g.nx;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= g.nx || nj >= g.nz) continue;
      const n = nj * g.nx + ni; if (g.pass[n] && dist[n] < 0) { dist[n] = dist[c] + 1; q.push(n); }
    }
  }
  return dist;
}
export const cellPos = (g, c) => [((c % g.nx) + 0.5) * g.cell, (Math.floor(c / g.nx) + 0.5) * g.cell];
export function nextCell(g, dist, c) {
  const i = c % g.nx, j = (c - i) / g.nx; let best = -1;
  for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= g.nx || nj >= g.nz) continue;
    const n = nj * g.nx + ni; if (g.pass[n] && dist[n] >= 0 && dist[n] < dist[c] && (best < 0 || dist[n] < dist[best])) best = n;
  }
  return best;
}
