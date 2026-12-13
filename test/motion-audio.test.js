// 6-B 움직임·소리: 가속·제동 거리, 계단 시간, 자전거 바로 서기, 소리 섞기 우선순위·공간 감쇠
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBoxes, STAIRS } from '../src/house/layout.js';
import { PHYS, makeWorld, makeBody, step } from '../src/house/physics.js';
import { stepBike } from '../src/seoul/move.js';
import { mixTargets, spatial, DUCK } from '../src/sound.js';

const Wd = makeWorld(buildBoxes());
// 바닥 한가운데: 러그(1.3) · 마루(1) · 욕실 타일(0.55)
const SPOTS = { carpet: [2.75, 0, 2.7], wood: [3.0, 0, 6.6], tile: [8.6, 2.8, 6.9] };
function brake(at) {
  const b = makeBody(...at);
  for (let i = 0; i < 60; i++) step(Wd, b, { mx: 1, mz: 0 }, 1 / 60); // 걷는 속도까지
  const x0 = b.x, v0 = b.moving;
  for (let i = 0; i < 120; i++) step(Wd, b, { mx: 0, mz: 0 }, 1 / 60);
  return { d: b.x - x0, v0, end: b.moving };
}
test('집: 같은 속도에서 제동 거리 러그 < 마루 < 타일, 손을 떼면 계속 밀리지 않음', () => {
  const c = brake(SPOTS.carpet), w = brake(SPOTS.wood), t = brake(SPOTS.tile);
  for (const r of [c, w, t]) { assert.ok(Math.abs(r.v0 - PHYS.walk) < 1e-6, '걷는 속도 도달'); assert.equal(r.end, 0); assert.ok(r.d < 0.06, `제동 거리 ${r.d}`); }
  assert.ok(c.d < w.d && w.d < t.d, `${c.d} < ${w.d} < ${t.d}`);
});
test('집: 마루에서 걷기 시작은 0.15~0.25초에 걸쳐 가속', () => {
  const b = makeBody(...SPOTS.wood); let t = 0;
  while (b.moving < PHYS.walk - 1e-6 && t < 1) { step(Wd, b, { mx: 1, mz: 0 }, 1 / 120); t += 1 / 120; }
  assert.ok(t >= 0.14 && t <= 0.25, `${t}s`);
});
test('집: 계단 한 층을 걸어 오르는 시간 5~8초 (자동 오르기 + 디딤판)', () => {
  const s = STAIRS.find(s => s.id === 'up'), per = PHYS.climbAutoTime + s.run / PHYS.walk;
  const t = per * s.n;
  assert.ok(t >= 5 && t <= 8, `${t.toFixed(2)}s`);
});
test('동네 자전거: 멈추면 차체가 0.3초 안에 바로 섬', () => {
  const bk = { x: 10, z: 10, yaw: 0, v: 0, lean: 0.2 };
  stepBike([], bk, { pedal: 0, steer: 1 }, 0.3);
  assert.ok(Math.abs(bk.lean) < 0.01, `lean ${bk.lean}`);
});
test('소리 섞기: 목표 확인 전엔 곡·추격음 없음, 문제 중 약 -12dB·추격 경고 멈춤, 추격은 한 겹', () => {
  const idle = mixTargets({ phase: 'idle', chase: true });
  assert.equal(idle.day + idle.evening, 0); assert.equal(idle.chase, 0);
  const q = mixTargets({ phase: 'play', ui: true, chase: true });
  assert.equal(q.chase, 0); assert.ok(Math.abs(20 * Math.log10(q.day) - -12) < 0.5, `${20 * Math.log10(DUCK)} dB`);
  const ch = mixTargets({ phase: 'play', chase: true });
  assert.equal(ch.chase, 1); // 괴물 수와 상관없이 0/1
  const back = mixTargets({ phase: 'play' });
  assert.ok(back.time >= 1 && back.time <= 2, '추격 해제 후 1~2초에 걸쳐 복귀');
  for (const ph of ['paused', 'ended']) assert.equal(mixTargets({ phase: ph, chase: true }).chase, 0);
  const eve = mixTargets({ phase: 'play', evening: 1 });
  assert.equal(eve.day, 0); assert.equal(eve.evening, 1);
});
test('공간 소리: 오른쪽이면 오른쪽, 멀수록 작게, 벽 너머는 작고 둔하게', () => {
  const L = { x: 0, z: 0, yaw: 0 }; // 앞 = -z, 오른쪽 = +x
  assert.ok(spatial(L, { x: 3, z: 0, range: 8 }).pan > 0.5);
  assert.ok(spatial(L, { x: -3, z: 0, range: 8 }).pan < -0.5);
  const near = spatial(L, { x: 0, z: -1, range: 8 }), far = spatial(L, { x: 0, z: -6, range: 8 }), out = spatial(L, { x: 0, z: -9, range: 8 });
  assert.ok(near.gain > far.gain && out.gain === 0);
  const wall = spatial(L, { x: 0, z: -1, range: 8, blocked: true });
  assert.ok(wall.gain < near.gain && wall.cutoff < near.cutoff);
});

test('난간 미끄럼길: 내려가는 동안 점점 빨라짐 · 눈높이 경로가 벽·바닥·난간 속을 지나지 않음 · 브레이크면 느리게', async () => {
  const { RIDES, buildBoxes } = await import('../src/house/layout.js');
  const { pathLength, pathPoint, stepRide, RIDE } = await import('../src/house/physics.js');
  const def = RIDES.find(r => r.id === 'slide'), L = pathLength(def.path);
  const run = lean => { const r = { def, kind: 'slide', L, s: 0, v: 0, oneWay: true }, vs = []; let t = 0, res = null; while (!res && t < 30) { res = stepRide(r, lean, 1 / 30); t += 1 / 30; vs.push(r.v); } return { t, vs }; };
  const n = run(0), fast = run(1), slow = run(-1);
  const down = n.vs.slice(n.vs.findIndex(v => v < RIDE.mount)); // 올라탄 뒤 내려가는 구간
  for (let i = 1; i < down.length; i++) assert.ok(down[i] >= down[i - 1] - 1e-9, '내려가며 속도가 줄지 않음');
  assert.ok(down.at(-1) > down[0] * 3, `처음 ${down[0]} → 끝 ${down.at(-1).toFixed(2)} m/s`);
  assert.ok(fast.t < n.t && n.t < slow.t, `빠르게 ${fast.t.toFixed(1)} < 보통 ${n.t.toFixed(1)} < 천천히 ${slow.t.toFixed(1)}초`);
  const solid = buildBoxes().filter(b => ['wall', 'rail', 'slab', 'stair'].includes(b.kind));
  for (let s = 0; s <= L; s += 0.02) {
    const [x, y, z] = pathPoint(def.path, s), ey = y + 0.22;
    assert.ok(!solid.some(b => x > b.x0 - 0.05 && x < b.x1 + 0.05 && z > b.z0 - 0.05 && z < b.z1 + 0.05 && ey > b.y0 && ey < b.y1 + 0.02), `s=${s.toFixed(2)} 눈이 상자 속`);
  }
});
