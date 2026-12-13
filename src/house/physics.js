// 작은 몸(25cm) 이동 물리: 순수 함수 (렌더링 없음 → node 테스트로 검증)
// 시간 단위 고정 소단계(1/120초)로 계산 → 프레임 수와 무관, 큰 프레임 지연에도 충돌을 건너뛰지 않음
export const PHYS = {
  radius: 0.07, height: 0.25, crouchHeight: 0.14, eye: 0.22, crouchEye: 0.11,
  walk: 0.7, run: 1.4, crouchSpeed: 0.32, // m/s
  accel: 4.5, decel: 10, airControl: 0.35, // 가속·감속(m/s²에 바닥 마찰 곱함): 걷기 시작 약 0.16초(마루)·0.28초(타일), 제동 거리 러그 < 마루 < 타일 (6-B)
  turnSmooth: 14, // 시점 회전 관성 (클수록 바로 따라옴)
  gravity: 9.8, jumpHeight: 0.34, jumpDist: 0.3,
  step: 0.03, // 이만큼 낮은 턱은 그냥 넘음
  climbAuto: 0.21, climbAutoTime: 0.15, // 계단 한 칸(0.2m)은 이동 방향이 맞으면 자동으로 기어오름
  climbHigh: 0.52, climbTime: 0.6, // '기어오르기' 버튼 (침대 등)
  climbDownMax: 0.8, // '내려가기' 버튼
  dropMax: 0.22, // 이보다 높은 가장자리에서는 떨어지지 않고 멈춤
  edgeProbe: 0.12, // 가장자리 앞에서 미리 감속하는 거리
  subStep: 1 / 120, maxDt: 0.25,
  safeEvery: 0.3, // 마지막 안전 지점 갱신 간격(초)
  bounds: { x0: -0.3, x1: 12.3, z0: -0.3, z1: 9.3, y0: -3.5 },
  shake: 0.006, // 걸을 때 카메라 흔들림(작게)
};

// 상자 공간 색인 (1m 격자)
export function makeWorld(boxes) {
  const solid = boxes.filter(b => b.kind !== 'deco');
  const floors = boxes.filter(b => b.kind === 'deco' && b.floor); // 바닥 재질 (마찰만)
  const cell = new Map(), key = (i, j) => i * 1000 + j;
  solid.forEach((b, n) => {
    for (let i = Math.floor(b.x0); i <= Math.floor(b.x1); i++) for (let j = Math.floor(b.z0); j <= Math.floor(b.z1); j++) {
      const k = key(i, j); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(n);
    }
  });
  const seen = new Uint32Array(solid.length); let stamp = 0;
  const near = (x0, x1, z0, z1, fn) => { // 범위와 겹치는 칸의 상자마다 fn (같은 상자 한 번)
    stamp++;
    for (let i = Math.floor(x0); i <= Math.floor(x1); i++) for (let j = Math.floor(z0); j <= Math.floor(z1); j++) {
      const l = cell.get(key(i, j)); if (!l) continue;
      for (const n of l) { if (seen[n] === stamp) continue; seen[n] = stamp; if (fn(solid[n]) === false) return; }
    }
  };
  return { boxes, solid, floors, near, removed: new Set() };
}
export const removeBox = (Wd, b) => Wd.removed.add(b); // 펫도어 덮개 등

const overlapCircle = (b, x, z, r) => {
  const cx = Math.max(b.x0, Math.min(x, b.x1)), cz = Math.max(b.z0, Math.min(z, b.z1));
  return (x - cx) ** 2 + (z - cz) ** 2 < r * r - 1e-9;
};
// 몸(원기둥)이 상자와 겹치는지: 발밑 step 높이 이하의 상자는 무시(바닥·낮은 턱)
export function blocked(Wd, x, z, feet, h, r = PHYS.radius) {
  let hit = false;
  Wd.near(x - r, x + r, z - r, z + r, b => {
    if (Wd.removed.has(b)) return;
    if (b.y1 > feet + PHYS.step && b.y0 < feet + h && overlapCircle(b, x, z, r)) { hit = true; return false; }
  });
  return hit;
}
// 막는 상자들 가운데 가장 높은 윗면
function blockTop(Wd, x, z, feet, h, r = PHYS.radius) {
  let top = -Infinity;
  Wd.near(x - r, x + r, z - r, z + r, b => {
    if (!Wd.removed.has(b) && b.y1 > feet + PHYS.step && b.y0 < feet + h && overlapCircle(b, x, z, r)) top = Math.max(top, b.y1);
  });
  return top;
}
// (x, z) 아래에서 fromY + step 이하인 가장 높은 윗면 (없으면 -Infinity). r > 0이면 몸 둘레 원 전체로 봄
// (몸이 조금이라도 걸쳐 있으면 받쳐짐 → 계단을 내려갈 때 뒤 칸에 몸이 끼지 않음)
export function groundAt(Wd, x, z, fromY, r = 0) {
  let g = -Infinity;
  Wd.near(x - r, x + r, z - r, z + r, b => {
    if (Wd.removed.has(b) || b.y1 > fromY + PHYS.step + 1e-6) return;
    if (r ? overlapCircle(b, x, z, r) : x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) g = Math.max(g, b.y1);
  });
  return g;
}
const support = (Wd, x, z, y) => groundAt(Wd, x, z, y, PHYS.radius);
export function frictionAt(Wd, x, z, y) {
  for (const f of Wd.floors) if (x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1 && Math.abs(f.y0 - y) < 0.05) return f.mu ?? 1;
  let mu = 1;
  Wd.near(x, x, z, z, b => { if (Math.abs(b.y1 - y) < 0.01 && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.mu) mu = b.mu; });
  return mu;
}

export function makeBody(x, y, z) {
  return { x, y, z, vx: 0, vz: 0, vy: 0, ground: true, crouch: false, climb: null, takeoffY: y, lastSafe: { x, y, z }, safeT: 0, stuckT: 0, moving: 0 };
}
export const bodyHeight = b => (b.crouch ? PHYS.crouchHeight : PHYS.height);
export const eyeHeight = b => (b.crouch ? PHYS.crouchEye : PHYS.eye);

const smooth = t => t * t * (3 - 2 * t);
// 기어오르기·내려가기: 위치가 연속으로 변함 (오를 때 먼저 올라가고 앞으로, 내릴 때 먼저 앞으로 가고 내려감)
function startClimb(b, to, dur, up) { b.climb = { from: { x: b.x, y: b.y, z: b.z }, to, t: 0, dur, up }; b.vx = b.vz = b.vy = 0; }
function stepClimb(b, h) {
  const c = b.climb; c.t = Math.min(1, c.t + h / c.dur);
  const a = c.up ? smooth(Math.min(1, c.t / 0.6)) : smooth(Math.max(0, (c.t - 0.4) / 0.6)); // 높이
  const f = c.up ? smooth(Math.max(0, (c.t - 0.4) / 0.6)) : smooth(Math.min(1, c.t / 0.6)); // 앞으로
  b.x = c.from.x + (c.to.x - c.from.x) * f; b.z = c.from.z + (c.to.z - c.from.z) * f; b.y = c.from.y + (c.to.y - c.from.y) * a;
  if (c.t >= 1) { b.climb = null; b.ground = true; b.y = c.to.y; }
}

// 앞쪽 (dx, dz 단위 벡터)에 기어오를 곳: 윗면 높이가 (lo, hi] 이고 올라선 자리에 몸이 들어가야 함
function climbTarget(Wd, b, dx, dz, lo, hi) {
  const H = bodyHeight(b), r = PHYS.radius;
  const top = blockTop(Wd, b.x + dx * 0.06, b.z + dz * 0.06, b.y, H);
  if (!(top - b.y > lo && top - b.y <= hi)) return null;
  for (let s = r + 0.02; s <= 0.4; s += 0.01) {
    const x = b.x + dx * s, z = b.z + dz * s;
    if (!blocked(Wd, x, z, top, H) && groundAt(Wd, x, z, top) >= top - 0.01) return { x, y: top, z };
  }
  return null;
}
// 앞쪽 아래로 내려갈 곳 (높이 차 dropMax 초과 ~ climbDownMax)
function climbDownTarget(Wd, b, dx, dz) {
  const H = bodyHeight(b);
  for (let s = 0.08; s <= 0.4; s += 0.02) {
    const x = b.x + dx * s, z = b.z + dz * s, g = groundAt(Wd, x, z, b.y), drop = b.y - g;
    if (drop <= PHYS.dropMax) continue;
    if (drop > PHYS.climbDownMax) return null;
    if (!blocked(Wd, x, z, g, H)) return { x, y: g, z };
  }
  return null;
}

// 상황별 상호작용 버튼에 넣을 동작: 'climb' | 'down' | 'crouch' | 'stand' | null (face = 바라보는 수평 단위 벡터)
export function contextAction(Wd, b, face) {
  if (b.climb || !b.ground) return null;
  if (b.crouch) return blocked(Wd, b.x, b.z, b.y, PHYS.height) ? null : { type: 'stand', label: '일어서기' };
  // 앞이 서서는 못 지나가고 웅크리면 지나갈 수 있는 틈 (소파 아래 등: 위로 오르기보다 먼저)
  const x = b.x + face[0] * 0.12, z = b.z + face[1] * 0.12;
  if (blocked(Wd, x, z, b.y, PHYS.height) && !blocked(Wd, x, z, b.y, PHYS.crouchHeight)) return { type: 'crouch', label: '웅크리기' };
  const up = climbTarget(Wd, b, face[0], face[1], PHYS.climbAuto, PHYS.climbHigh);
  if (up) return { type: 'climb', label: '기어오르기', to: up };
  const down = climbDownTarget(Wd, b, face[0], face[1]);
  if (down) return { type: 'down', label: '내려가기', to: down };
  return null;
}
export function doContext(Wd, b, act) {
  if (!act) return false;
  if (act.type === 'stand') { if (blocked(Wd, b.x, b.z, b.y, PHYS.height)) return false; b.crouch = false; return true; }
  if (act.type === 'crouch') { b.crouch = true; return true; }
  if (act.type === 'climb') { startClimb(b, act.to, PHYS.climbTime, true); return true; }
  if (act.type === 'down') { startClimb(b, act.to, PHYS.climbTime, false); return true; }
  return false;
}

// 한 프레임 이동. inp = { mx, mz: 원하는 수평 방향(월드, 크기 ≤ 1), run, jump(이번 프레임에 누름), face: [x, z] }
// 반환: 이벤트 목록 ('jump' | 'jump-low' | 'jump-short' | 'edge' | 'climb' | 'landed' | 'recovered')
export function step(Wd, b, inp, dt) {
  const ev = [];
  dt = Math.min(dt, PHYS.maxDt);
  if (!(dt > 0)) return ev;
  const n = Math.max(1, Math.ceil(dt / PHYS.subStep)), h = dt / n;
  let jump = !!inp.jump;
  for (let k = 0; k < n; k++) {
    if (b.climb) { stepClimb(b, h); continue; }
    const H = bodyHeight(b);
    // 점프: 머리 위 여유 → 착지면·경로 검사. 앞이 막혔거나 떨어지는 곳이면 제자리 점프
    if (jump && b.ground && !b.crouch) {
      jump = false;
      if (blocked(Wd, b.x, b.z, b.y + PHYS.jumpHeight, H)) ev.push('jump-low');
      else {
        const sp = Math.hypot(b.vx, b.vz), d = sp > 0.05 ? [b.vx / sp, b.vz / sp] : null;
        if (d) {
          const lx = b.x + d[0] * PHYS.jumpDist, lz = b.z + d[1] * PHYS.jumpDist;
          const mx = b.x + d[0] * PHYS.jumpDist * 0.5, mz = b.z + d[1] * PHYS.jumpDist * 0.5;
          const pathOk = !blocked(Wd, mx, mz, b.y + PHYS.jumpHeight * 0.6, H);
          const landOk = groundAt(Wd, lx, lz, b.y + PHYS.jumpHeight) >= b.y - PHYS.dropMax;
          if (!pathOk || !landOk) { b.vx = b.vz = 0; ev.push('jump-short'); }
        }
        b.vy = Math.sqrt(2 * PHYS.gravity * PHYS.jumpHeight); b.ground = false; b.takeoffY = b.y; ev.push('jump');
      }
    }
    // 수평 속도: 목표 속도로 가속·감속 (바닥 마찰 반영)
    const mag = Math.min(1, Math.hypot(inp.mx || 0, inp.mz || 0));
    const speed = b.crouch ? PHYS.crouchSpeed : inp.run ? PHYS.run : PHYS.walk;
    const tvx = mag ? (inp.mx / Math.hypot(inp.mx, inp.mz)) * speed * mag : 0, tvz = mag ? (inp.mz / Math.hypot(inp.mx, inp.mz)) * speed * mag : 0;
    const mu = b.ground ? frictionAt(Wd, b.x, b.z, b.y) : PHYS.airControl;
    const a = (mag ? PHYS.accel : PHYS.decel) * mu * h;
    const dvx = tvx - b.vx, dvz = tvz - b.vz, dl = Math.hypot(dvx, dvz);
    if (dl > a) { b.vx += dvx / dl * a; b.vz += dvz / dl * a; } else { b.vx = tvx; b.vz = tvz; }
    // 축별 이동 (벽을 따라 미끄러짐)
    for (const axis of ['x', 'z']) {
      const v = axis === 'x' ? b.vx : b.vz;
      if (!v) continue;
      const d = v * h, nx = axis === 'x' ? b.x + d : b.x, nz = axis === 'z' ? b.z + d : b.z;
      if (blocked(Wd, nx, nz, b.y, H)) {
        // 계단 한 칸 자동 오르기: 땅에 있고, 입력이 이 축 방향을 향함
        const inAxis = axis === 'x' ? inp.mx || 0 : inp.mz || 0;
        if (b.ground && !b.crouch && mag > 0.3 && Math.sign(inAxis) === Math.sign(d) && Math.abs(inAxis) > 0.6 * mag) {
          const dir = Math.sign(d), t = climbTarget(Wd, b, axis === 'x' ? dir : 0, axis === 'z' ? dir : 0, PHYS.step, PHYS.climbAuto);
          if (t) { startClimb(b, t, PHYS.climbAutoTime, true); ev.push('climb'); break; }
        }
        if (axis === 'x') b.vx = 0; else b.vz = 0;
        continue;
      }
      // 가장자리: 떨어질 높이면 그 방향으로는 멈춤 (옆걸음·뒤로는 됨)
      const ref = b.ground ? b.y : b.takeoffY;
      if (ref - support(Wd, nx, nz, b.y) > PHYS.dropMax) { if (axis === 'x') b.vx = 0; else b.vz = 0; ev.push('edge'); continue; }
      if (axis === 'x') b.x = nx; else b.z = nz;
      if (b.ground) { // 가장자리 앞에서 부드럽게 감속
        const s = Math.sign(d), px = axis === 'x' ? b.x + s * PHYS.edgeProbe : b.x, pz = axis === 'z' ? b.z + s * PHYS.edgeProbe : b.z;
        if (b.y - support(Wd, px, pz, b.y) > PHYS.dropMax) { const f = Math.max(0, 1 - 8 * h); if (axis === 'x') b.vx *= f; else b.vz *= f; }
      }
    }
    if (b.climb) continue;
    // 세로: 발밑이 꺼지면 떨어짐(낮은 단차만 가능), 공중이면 중력
    if (b.ground) {
      const g = support(Wd, b.x, b.z, b.y);
      if (g > b.y) b.y = g;
      else if (g < b.y - 1e-4) { b.ground = false; b.vy = 0; b.takeoffY = b.y; }
    }
    if (!b.ground) {
      b.vy -= PHYS.gravity * h;
      let ny = b.y + b.vy * h;
      if (b.vy > 0 && blocked(Wd, b.x, b.z, ny, H)) { b.vy = 0; ny = b.y; }
      const g = support(Wd, b.x, b.z, b.y);
      if (ny <= g) { b.y = g; b.ground = true; b.vy = 0; ev.push('landed'); } else b.y = ny;
    }
  }
  // 예외 복구: 지형 밖·끼임 → 마지막 안전 지점으로 (손실 없음)
  const B = PHYS.bounds;
  const out = b.y < B.y0 || b.x < B.x0 || b.x > B.x1 || b.z < B.z0 || b.z > B.z1;
  const stuck = !b.climb && blocked(Wd, b.x, b.z, b.y, PHYS.crouchHeight);
  b.stuckT = stuck ? b.stuckT + dt : 0;
  if (out || b.stuckT > 0.5) {
    Object.assign(b, { x: b.lastSafe.x, y: b.lastSafe.y, z: b.lastSafe.z, vx: 0, vz: 0, vy: 0, ground: true, climb: null, stuckT: 0, crouch: false });
    ev.push('recovered');
  } else if (b.ground && !b.climb && !stuck && (b.safeT += dt) > PHYS.safeEvery && !blocked(Wd, b.x, b.z, b.y, PHYS.height)) {
    b.safeT = 0; b.lastSafe = { x: b.x, y: b.y, z: b.z };
  }
  b.moving = Math.hypot(b.vx, b.vz);
  return ev;
}

// 꺾은선 길 따라가기 (지름길): 길 밖으로 나가지 않음. s = 지나온 길이
export function pathLength(path) { let L = 0; for (let i = 1; i < path.length; i++) L += Math.hypot(...path[i].map((v, k) => v - path[i - 1][k])); return L; }
export function pathPoint(path, s) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], c = path[i], l = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    if (s <= l || i === path.length - 1) { const t = Math.max(0, Math.min(1, s / l)); return [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t]; }
    s -= l;
  }
  return path[path.length - 1];
}
// 지름길 진행 한 프레임: lean(-1~1, 기울기·터치·방향키를 합친 값)
// 미끄럼길: 오르는 구간(난간에 올라타기)은 일정한 속도, 내려가는 구간은 경사(중력)로 점점 빨라짐. lean은 마찰을 바꿈 (◀ 천천히 = 브레이크, 빠르게 ▶)
export const RIDE = { mount: 1.2, slideStart: 0.4, slideMu: 0.58, slideMuLean: 0.12, slideMin: 0.3, slideMax: 2.8, gravity: 9.8, rope: 0.6, chute: 2.2, response: 3 };
export function segmentAt(path, s) { // 지금 구간의 기울기: sin(아래로 +), cos
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], c = path[i], l = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    if (s < l || i === path.length - 1) return { sin: (a[1] - c[1]) / l, cos: Math.hypot(c[0] - a[0], c[2] - a[2]) / l };
    s -= l;
  }
}
export function stepRide(ride, lean, dt) {
  if (ride.kind === 'slide') {
    const g = segmentAt(ride.def.path, ride.s);
    if (g.sin <= 0) { ride.v = RIDE.mount; ride.mounted = true; } // 난간에 올라타는 짧은 오르막
    else {
      if (ride.mounted) { ride.mounted = false; ride.v = RIDE.slideStart; } // 올라탄 뒤 천천히 출발해서 점점 빨라짐
      const mu = RIDE.slideMu - lean * RIDE.slideMuLean;
      ride.v = Math.max(RIDE.slideMin, Math.min(RIDE.slideMax, ride.v + RIDE.gravity * (g.sin - mu * g.cos) * dt));
    }
  } else {
    const target = ride.kind === 'rope' ? lean * RIDE.rope : RIDE.chute;
    ride.v += (target - ride.v) * Math.min(1, dt * RIDE.response);
  }
  if (ride.oneWay) ride.v = Math.max(0, ride.v);
  ride.s = Math.max(0, Math.min(ride.L, ride.s + ride.v * dt));
  return ride.s >= ride.L && ride.v > 0 ? 'end' : ride.s <= 0 && ride.v < 0 ? 'start' : null; // 움직이는 방향의 끝에 닿았을 때만
}
