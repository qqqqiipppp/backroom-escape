// 동네 고양이 이브 (선택적 조력자). 화면 모형·관절 움직임은 src/art/pets.js(animatePet)가 맡고, 여기서는 행동만 정함
// 쓰다듬기 동행과 별개로, 가까운 야외 추격에서 7초 간격으로 보호하고 돌아온다.
// 시각 상태(state): idle walk run sit loaf groom watch pet follow hiss distract escape  (motion-state.js 'eve')
// 규칙: 길찾기 격자 칸 위로만 걸음(벽·건물 통과 없음, 순간이동 없음). 플레이어가 실내면 main이 이 함수를 부르지 않아 밖에서 기다림
import { gridFlow, nearestCell, cellPos, nextCell } from './move.js';
import { clearLine, distract } from './town.js';
import { sfx } from '../sound.js';
import { motionAction } from '../motion-state.js';

export const EVE = {
  petRange: 1.3,         // 쓰다듬기 거리 (m)
  auto: 30, spot: 6, rescue: 18, sprint: 4.6,
  companion: 90,         // 동행 시간: 실제 활동 초 (문제·대화·멈춤·실내 중에는 줄지 않음)
  cooldown: 45,          // 동행이 끝난 뒤 다시 동행할 수 있기까지 (쓰다듬기 연타로 늘어나지 않음)
  near: 1.4, far: 2.6,   // 동행 중 플레이어와의 거리
  walk: 0.91, run: 3.6,  // m/s (자전거보다 느림)
  wait: 18,              // 이보다 멀어지면(자전거 등) 쫓아 달리지 않고 앉아 기다림
  guardRange: 7, guardInterval: 7,
  danger: 8,             // 위험 감지 거리
  dangerOff: 10,         // 이보다 멀어져야 다음 경고 가능
  hissGap: 12,           // 하악질 최소 간격 (초)
  lureNear: 7,           // 망태할배가 플레이어에게 이만큼 가까이 쫓아오면 시선 분산
  replan: 0.5,           // 길 다시 찾는 간격 (매 프레임 계산 안 함)
};
const HOME = [28.6, 10.9], STOPS = [[35, 12], [35, 26], [35, 40], [15, 42], [35, 40], [52, 40], [35, 34], [35, 18], [50, 12], [22, 12], HOME];
const REST = ['sit', 'loaf', 'groom', 'watch'];

// ctx: { player() → {x,z,place,riding}, chasers: [망태할배…], busy() → 문제·대화 창이 열렸는지, say(text) }
export function createEve(grid, random, ctx) {
  let cell = nearestCell(grid, ...HOME), next = -1, dist = null, stop = 0, rest = 0, plan = 0, dt = 0;
  const [x0, z0] = cellPos(grid, cell);
  const eve = { x: x0, z: z0, yaw: Math.PI, phase: 0, state: 'walk', mode: 'free', restPose: 'sit',
    extended: false, companionT: 0, cooldownT: 0, guardT: 0, dangerOn: false, hissCD: 0, petT: 0, hissT: 0, modeT: 0, lureTarget: null,
    step, canPet, pet, endCompanion };

  // 이브가 갈 수 있는 칸 가운데 score가 가장 큰 칸 (이브 자리에서 한 번 길찾기) — 갈 수 없는 점을 목표로 잡아 멈추는 일 없게
  function reachableBest(score, maxSteps = 80) {
    const from = gridFlow(grid, cell); let best = -1, bs = -Infinity;
    for (let i = 0; i < from.length; i++) { if (!(from[i] > 0) || from[i] > maxSteps) continue; const [x, z] = cellPos(grid, i), v = score(x, z); if (v > bs) { bs = v; best = i; } }
    if (best < 0) return false;
    dist = gridFlow(grid, best); next = -1; return true;
  }
  const go = (gx, gz) => { const goal = nearestCell(grid, gx, gz, 3); if (goal < 0) { dist = null; return false; } dist = gridFlow(grid, goal); next = -1; return dist[cell] > 0; };
  const dTo = p => Math.hypot(p.x - eve.x, p.z - eve.z);
  const faceTo = p => { eve.yaw = Math.atan2(p.x - eve.x, p.z - eve.z); };

  function canPet(p = ctx.player()) {
    return p.place === 'out' && !p.riding && (eve.mode === 'free' || eve.mode === 'companion') && eve.petT <= 0 && dTo(p) < EVE.petRange;
  }
  function pet() {
    const p = ctx.player(); if (!canPet(p)) return false;
    eve.petT = 1.2; rest = 0; dist = null; faceTo(p);
    motionAction(eve, 'pet'); sfx.purr();
    if (eve.extended) { ctx.say?.('이브가 골골송을 불러요.'); return true; } // 동행 중엔 시간이 늘지 않음
    if (eve.cooldownT > 0) { ctx.say?.('이브가 기분 좋아해요. 조금 뒤에 다시 함께 다닐 수 있어요.'); return true; }
    sfx.meow(); motionAction(eve, 'meow');
    Object.assign(eve, { mode: 'companion', extended: true, companionT: EVE.companion, dangerOn: false, modeT: 0 });
    ctx.say?.('이브가 골골송을 불러요. 90초 동안 함께 다녀요!');
    return true;
  }
  function endCompanion(text = '이브가 제 갈 길로 떠났어요.') {
    Object.assign(eve, { extended: false, companionT: 0, cooldownT: EVE.cooldown });
    if (eve.mode === 'distract' || eve.mode === 'escape') return;
    Object.assign(eve, { mode: 'free', dangerOn: false, lureTarget: null, restPose: 'watch' });
    dist = null; rest = 1;
    if (text) ctx.say?.(text);
  }

  function step(stepDt, contacts = []) {
    dt = stepDt;
    if (dt <= 0) return; // 멈춤: 모든 시간이 멈춤
    const p = ctx.player(), busy = ctx.busy?.() || false, outside = p.place === 'out';
    eve.cooldownT = Math.max(0, eve.cooldownT - dt); eve.hissCD = Math.max(0, eve.hissCD - dt);
    eve.petT = Math.max(0, eve.petT - dt); eve.hissT = Math.max(0, eve.hissT - dt); eve.modeT += dt;
    plan -= dt;
    if (outside && !busy) eve.guardT = Math.max(0, eve.guardT - dt);
    if (eve.companionT > 0) {
      if (outside && !busy) eve.companionT -= dt;
      if (eve.companionT <= 0) endCompanion();

    }
    const range = dTo(p);
    if (outside && !busy && eve.mode === 'free' && !p.riding && !eve.cooldownT &&
        range <= EVE.spot && clearLine(grid,eve.x,eve.z,p.x,p.z)) {
      Object.assign(eve, { mode: 'companion', companionT: EVE.auto, modeT: 0 });
      plan = rest = 0; dist = null;
      ctx.say?.('이브가 30초 동안 따라와요! 쓰다듬으면 90초 동안 함께해요.');
    }
    if (outside && !busy && range <= EVE.guardRange) watchDanger(p, contacts);
    // 추격 소리에 반응해 길을 따라 달린다. 실제 보호는 7m 안에서만 가능하다.
    const rush = outside && !busy && range <= EVE.rescue && !eve.guardT &&
      ctx.chasers.some(c => c.place === 'out' && c.mode === 'chase' && !c.follow && !c.opening &&
        !(c.stunT > 0) && !(c.distractT > 0) && Math.hypot(c.x-p.x,c.z-p.z) <= EVE.dangerOff);
    if (rush && (eve.mode === 'free' || eve.mode === 'companion')) {
      eve.mode = 'rescue'; plan = rest = 0; dist = null;
    } else if (!rush && eve.mode === 'rescue') {
      eve.mode = eve.companionT > 0 ? 'companion' : 'free'; plan = 0; dist = null;
    }
    let speed = 0;
    if (eve.petT > 0) speed = 0; // 쓰다듬는 동안 가만히
    else if (eve.mode === 'distract' || eve.mode === 'escape') speed = returnToPlayer(p);
    else if (eve.mode === 'rescue') {
      if (plan <= 0) { plan = .25; go(p.x,p.z); }
      speed = walk(EVE.sprint);
    }
    else if (eve.mode === 'companion') speed = follow(p);
    else speed = roam(p);
    let st;
    if (eve.petT > 0) st = 'pet';
    else if (eve.hissT > 0) st = 'hiss';
    else if (eve.mode === 'distract' || eve.mode === 'escape') st = eve.mode;
    else if (speed > 0) st = speed > 1.5 ? 'run' : eve.mode === 'companion' ? 'follow' : 'walk';
    else if (eve.mode === 'companion') st = 'sit';
    else st = rest > 0 ? eve.restPose : 'idle';
    eve.state = st;
  }

  // 격자 칸 중심을 따라 한 칸씩 (벽·건물을 지나지 않음)
  function walk(sp) {
    if (!dist) return 0;
    if (next < 0) next = nextCell(grid, dist, cell);
    if (next < 0) { dist = null; return 0; }
    const [tx, tz] = cellPos(grid, next), dx = tx - eve.x, dz = tz - eve.z, d = Math.hypot(dx, dz);
    const turn = Math.atan2(dx, dz) - eve.yaw; eve.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 11);
    const s = Math.min(d, dt * sp); eve.phase += s * 13;
    if (d <= s) { eve.x = tx; eve.z = tz; cell = next; next = -1; } else { eve.x += dx * s / d; eve.z += dz * s / d; }
    return sp;
  }
  // 자율: 정해 둔 곳을 돌며 쉬고(앉기·식빵·그루밍·관찰)
  function roam(p) {
    if (rest > 0) { rest -= dt; if (eve.restPose === 'watch' && p.place === 'out' && dTo(p) < 6) faceTo(p); return 0; }
    if (!dist) go(...STOPS[stop++ % STOPS.length]);
    const sp = walk(EVE.walk);
    if (!sp) { eve.restPose = REST[Math.floor(random() * REST.length)]; rest = 2 + random() * 3; }
    return sp;
  }
  // 동행: 1.4~2.6m 거리 유지, 멀면 달림, 아주 멀면(자전거) 앉아 기다림
  function follow(p) {
    if (p.place !== 'out') return 0;
    const d = dTo(p);
    if (d > EVE.wait) { dist = null; return 0; }
    if (d < (eve.extended ? EVE.near : 1.05) || (!dist && d <= (eve.extended ? EVE.far : 1.2))) { dist = null; faceTo(p); return 0; }
    if (plan <= 0) { plan = EVE.replan; go(p.x, p.z); }
    return walk(d > 3 ? EVE.run : d > 1.8 ? 2.1 : EVE.walk);
  }
  // 위험 감지: 같은 바깥 공간 · 8m 안 · 건물에 가리지 않을 때 한 번 하악질 (멀어졌다 다시 와야 다음 경고)
  function watchDanger(p, contacts) {
    let near = Infinity, seen = null;
    for (const c of ctx.chasers) {
      if (c.place !== 'out' || c.opening || c.follow || c.stunT > 0) continue; // 건물 안·아직 안 나온 추격자는 감지 안 함
      const d = Math.min(dTo(c), Math.hypot(p.x - c.x, p.z - c.z));
      if (d < near && (clearLine(grid, eve.x, eve.z, c.x, c.z) || clearLine(grid, p.x, p.z, c.x, c.z))) { near = d; seen = c; }
    }
    if (seen && near <= EVE.danger && !eve.dangerOn) {
      eve.dangerOn = true;
      if (eve.hissCD <= 0) { eve.hissCD = EVE.hissGap; eve.hissT = 1; motionAction(eve, 'hiss'); sfx.hiss(); ctx.say?.('이브가 하악질해요! 망태할배가 가까이 있어요.'); }
    } else if (!seen || near > EVE.dangerOff) eve.dangerOn = false;
    if (eve.guardT > 1e-8 || dTo(p) > EVE.guardRange || !clearLine(grid,eve.x,eve.z,p.x,p.z)) return;
    // A new chase or a patrol collision can start on this very frame.
    let closest = EVE.lureNear;
    seen = null;
    for (const c of ctx.chasers) {
      if (c.place !== 'out' || c.follow || c.opening || c.grace > 0 || c.stunT > 0 || c.distractT > 0) continue;
      if (c.mode !== 'chase' && !contacts.includes(c)) continue;
      const d = Math.hypot(p.x-c.x,p.z-c.z);
      if (d < closest && clearLine(grid,p.x,p.z,c.x,c.z)) { closest=d; seen=c; }
    }
    if (seen && distract(seen,eve,contacts.includes(seen))) {
      eve.guardT = EVE.guardInterval;
      eve.mode = 'distract'; eve.modeT = 0; eve.lureTarget = seen; eve.hissT = 0; eve.petT = 0;
      const ux = p.x - seen.x, uz = p.z - seen.z, l = Math.hypot(ux, uz) || 1;
      const side = (eve.x - seen.x) * -uz + (eve.z - seen.z) * ux >= 0 ? 1 : -1;
      const cx = seen.x + ux / l * 1.8 - uz / l * 2.2 * side, cz = seen.z + uz / l * 1.8 + ux / l * 2.2 * side; // 망태할배 바로 앞을 가로지르는 점
      if (!go(cx, cz)) reachableBest((x, z) => -Math.hypot(x - cx, z - cz), 30); // 바로 못 가면 그 점에 가장 가까운 갈 수 있는 칸
      motionAction(eve, 'distract'); sfx.catCry(); setTimeout(() => sfx.grumble(), 350);
      ctx.say?.('이브가 망태할배의 눈길을 끌었어요! 7초 뒤 다시 도와줘요.');
    }
  }
  function returnToPlayer(p) {
    if (eve.mode === 'distract' && (!dist || eve.modeT > 1.4)) {
      eve.mode = 'escape'; eve.modeT = 0; plan = 0; dist = null;
      if (eve.lureTarget?.lure === eve) eve.lureTarget.lure = { x: eve.x, z: eve.z }; // 검수 12-14: 이브가 돌아가도 망태할배는 가로지른 자리만 확인 (이브를 따라 플레이어 곁까지 오지 않게)
    }
    if (eve.mode === 'escape') {
      if (dTo(p) < EVE.near || eve.modeT > 3) {
        eve.mode = eve.companionT > 0 ? 'companion' : 'free';
        eve.lureTarget = null; dist = null; rest = eve.guardT; eve.restPose = 'watch';
        return 0;
      }
      if (plan <= 0) { plan = EVE.replan; go(p.x,p.z); }
    }
    return walk(EVE.run * 1.1);
  }
  return eve;
}
