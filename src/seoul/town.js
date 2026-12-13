// 동네 규칙 (순수): 출입·방문 기록·완료 도장·대화·자전거·발권·추격 따라오기
import { BUILDINGS, byId, INTERIORS, CLUE_ORDER, interiorSpawn, doorOutside, NPCS, CHASER_DEF } from './layout.js';
import { reward, clues } from '../game.js';
import { canMount, mountSpot, gridFlow, nearestCell, nextCell, cellPos } from './move.js';

export function makeTown() {
  return { place: 'home', entered: new Set(['home']), transit: false, bike: { owned: false, riding: false }, npc: {}, lastOut: null };
}
export const isSafe = place => place !== 'out' && !!byId(place)?.safe;
export const chaseable = place => place === 'out' || (byId(place)?.enter && !byId(place).safe);

// 출입 (로딩 중 중복 입력 막음). 반환: 새 위치 { place, x, z, yaw } 또는 null(이미 전환 중)
export function beginTransit(town) { if (town.transit) return false; town.transit = true; return true; }
export function enter(town, id) {
  const b = byId(id);
  if (!b?.enter) throw new Error(`들어갈 수 없는 건물: ${id}`);
  town.place = id; town.entered.add(id); town.transit = false;
  town.bike.riding = false; // 건물에 들어가면 자전거는 자동으로 보관
  return { place: id, ...interiorSpawn(id) };
}
export function exit(town) {
  const b = byId(town.place);
  town.place = 'out'; town.transit = false;
  return { place: 'out', ...doorOutside(b) };
}
export function cancelTransit(town) { town.transit = false; } // 실패 → 출입 전 자리 그대로

// 지도 표시: facade(외관) | unknown(입장 가능, 아직 안 들어감: 이름 숨김) | entered | done(목표 끝: 도장)
export function status(game, town, id) {
  const b = byId(id);
  if (!b.enter) return 'facade';
  if (!town.entered.has(id)) return 'unknown';
  if (CLUE_ORDER.includes(id)) return mainOf(game, id)?.solved ? 'done' : 'entered';
  if (id === 'station') return game.flags.has('finalPrep') && game.flags.has('npc') ? 'done' : 'entered';
  return 'entered'; // 우리 집: 목표 없음
}
export const mapName = (game, town, id) => (status(game, town, id) === 'unknown' ? '?' : status(game, town, id) === 'facade' ? '' : byId(id).name);
export const mainOf = (game, id) => game.objects.find(o => o.room === id && o.kind !== 'furniture');
export const pieces = game => clues(game).filter(o => o.solved).length; // 서로 다른 조각만 셈 (같은 건물 다시 풀어도 늘지 않음)

// 사진관: 인화 담당에게 말을 걸어야 암실 인화지를 쓸 수 있음 (대화 순서는 자유)
export const extraSeal = (game, o) => o.room === 'photo' && o.kind === 'clue' && !game.flags.has('photo');
// 기차역 최종 준비 보상 → finalPrep 표시
export function onReward(game, o, r) { if (r?.reward?.type === 'item' && o.tool === 'finalPrep') game.flags.add('finalPrep'); }

// 대화 (교과 문제 없음). 반환 { title, text }
export function talk(npc, game, town) {
  const title = npc.label, st = (town.npc[npc.id] ||= {});
  const n = pieces(game);
  switch (npc.role) {
    case 'photo':
      if (!game.flags.has('photo')) { game.flags.add('photo'); return { title, text: '어서 와요! 암실을 써도 좋아요.\n인화지 문제를 풀면 기차표 조각이 종이에 서서히 나타날 거예요.' }; }
      return { title, text: mainOf(game, 'photo')?.solved ? '조각이 아주 선명하게 나왔네요!' : '암실의 인화지를 살펴봐요. 가구의 재료부터 모아야 해요.' };
    case 'ticket':
      if (n < CLUE_ORDER.length) return { title, text: `기차표를 만들려면 서로 다른 조각 ${CLUE_ORDER.length}개가 필요해요.\n지금 ${n}개 모았어요.` };
      if (!game.flags.has('finalPrep')) return { title, text: '조각은 다 모았네요! 역 안의 승차 준비 서류함을 먼저 정리해 줄래요?' };
      if (!game.flags.has('npc')) { game.flags.add('npc'); return { title, text: '발권 완료! 기차표를 받았어요.\n승강장으로 가서 기차에 타요.' }; }
      return { title, text: '승강장 기차 문으로 가서 타면 돼요.' };
    case 'guide': return { title, text: '동네 길을 알려 줄게요.\n· 큰길 동쪽 끝에 기차역이 있어요.\n· 큰길 서쪽 끝에는 국민학교가 있어요.\n· 문과 간판이 있는 건물만 들어갈 수 있어요.\n· 지도에서 ?는 아직 안 가 본 곳이에요.' };
    case 'heal': {
      if (st.used) return { title, text: '오늘 치료는 끝났어요. 조심해서 다녀요!' };
      const r = reward(game); if (r) st.used = true;
      return { title, text: r === 'heart' ? '하트를 1개 채워 줄게요.' : r === 'shield' ? '하트가 가득하네요. 쉴드를 하나 줄게요.' : '하트도 쉴드도 가득해요!' };
    }
    case 'bike':
      if (!town.bike.owned) { town.bike.owned = true; return { title, text: '자전거를 빌려 줄게요! 이번 판 내내 써도 돼요.\n밖에서 자전거 버튼(B)으로 타고 내려요. 건물에 들어가면 자동으로 보관돼요.' }; }
      return { title, text: '자전거는 잘 타고 있지요? 밖에서 타요.' };
    case 'hint': {
      const left = CLUE_ORDER.filter(id => !mainOf(game, id)?.solved);
      const seen = left.filter(id => town.entered.has(id)).map(id => byId(id).name), unseen = left.length - seen.length;
      if (!left.length) return { title, text: '조각을 다 모았구나! 기차역으로 가 봐요.' };
      return { title, text: `${seen.length ? `들어가 봤는데 아직 남은 곳: ${seen.join(', ')}\n` : ''}${unseen ? `아직 안 가 본 단서 건물이 ${unseen}곳 있어요.` : ''}` };
    }
    case 'howto': return { title, text: '조작 안내\n· 걷기: 왼쪽 조이스틱(PC는 WASD), 끝까지 밀면 달리기\n· 문·기물·사람: 조사하기(E)\n· 자전거(얻은 뒤): 자전거 버튼(B)\n· 지도의 도장은 그 건물 목표를 끝냈다는 뜻이에요.' };
    default: return { title, text: '안녕!' };
  }
}

// 자전거 타기: 밖에서만, 둘레가 비어 있어야 (좁으면 탈 수 있는 곳 안내)
export function tryMount(town, boxes, x, z) {
  if (!town.bike.owned) return { ok: false, reason: 'none' };
  if (town.place !== 'out') return { ok: false, reason: 'inside' };
  if (!canMount(boxes, x, z)) return { ok: false, reason: 'narrow', spot: mountSpot(boxes, x, z) };
  town.bike.riding = true;
  return { ok: true };
}
export function dismount(town) { town.bike.riding = false; } // 내리면 바로 보관 (끌기·주차 없음)

// 추격자: 같은 장소에서만 쫓음. 추격 중 플레이어가 건물(추격 가능)로 들어가거나 나오면 잠시 뒤 문으로 따라 들어옴
export const FOLLOW = { delay: 2.5, gap: 1.6, protect: 1.5, leaveSafe: 15, hitPad: 0.15 };
export function makeChaser(grid, at, opening=false) {
  const c = nearestCell(grid, at[0], at[1], 3); const [x, z] = cellPos(grid, c);
  return { opening, grace:0, place: 'out', x, z, cell: c, next: -1, mode: 'patrol', alertT: 0, follow: null, stunT: 0, goal: -1, dist: null, retargetT: 0, spawn: [x, z] };
}
// 플레이어가 장소를 옮긴 순간 (main에서 부름)
export function onPlayerMoved(c, from, to) {
  if (c.opening && from==='home' && to==='out') {
    c.opening=false;
    c.grace=10;
  }
  if (isSafe(to)) { c.mode = 'patrol'; c.follow = null; c.leaveDoor = to; c.alertT = 0; return; } // 안전지대: 추격 해제, 문 앞에서 기다리지 않음
  if (c.place === from && c.mode === 'chase' && chaseable(to)) c.follow = { to, from, t: FOLLOW.delay };
}
// 한 프레임. ctx = { player: {place, x, z}, grid(place) → 격자, rnd, sheltered }. 반환: 닿았으면 true
export function stepChaser(c, ctx, dt) {
  if (c.opening) return false;
  if (c.grace>0) {
    if (ctx.player.place==='out') c.grace=Math.max(0,c.grace-dt);
    return false;
  }
  if (c.stunT > 0) { c.stunT -= dt; return false; }
  const p = ctx.player;
  if (c.follow) {
    if ((c.follow.t -= dt) > 0) return false;
    const spot = c.follow.to === 'out' ? doorOutside(byId(c.follow.from)) : interiorSpawn(c.follow.to);
    if (p.place !== c.follow.to) { c.follow = null; return false; }
    if (Math.hypot(p.x - spot.x, p.z - spot.z) < FOLLOW.gap) return false; // 플레이어와 겹쳐 나타나지 않게 기다림
    const g = ctx.grid(c.follow.to), cell = nearestCell(g, spot.x, spot.z, 2);
    [c.x, c.z] = cellPos(g, cell); c.cell = cell; c.next = -1; c.place = c.follow.to; c.follow = null; c.retargetT = 0;
  }
  const g = ctx.grid(c.place);
  const same = c.place === p.place && !ctx.sheltered && !isSafe(p.place);
  const near = same && Math.hypot(p.x - c.x, p.z - c.z) < CHASER_DEF.sight;
  c.alertT = Math.max(0, c.alertT - dt);
  if ((c.retargetT -= dt) <= 0) {
    c.retargetT = 0.5;
    if (same && (near || c.alertT > 0)) { c.mode = 'chase'; c.dist = gridFlow(g, nearestCell(g, p.x, p.z)); }
    else {
      if (c.mode === 'chase') c.mode = 'patrol';
      if (c.place !== 'out' && c.place !== p.place) { // 실내에 남은 추격자는 바깥 제자리로 돌아감 (문 앞에 겹쳐 나타나지 않게)
        const og = ctx.grid('out'), oc = nearestCell(og, c.spawn[0], c.spawn[1], 3);
        [c.x, c.z] = cellPos(og, oc); c.cell = oc; c.place = 'out'; c.next = -1; c.dist = null;
      }
      if (!c.dist || c.dist[c.cell] <= 0) patrol(c, ctx.grid(c.place), ctx.rnd);
    }
  }
  if (c.dist) walkFlow(c, ctx.grid(c.place), dt, c.mode === 'chase' ? CHASER_DEF.speed : CHASER_DEF.speed * 0.5);
  return same && Math.hypot(p.x - c.x, p.z - c.z) < CHASER_DEF.r + 0.3 + FOLLOW.hitPad;
}
function patrol(c, g, rnd) { // 갈 수 있는 아무 칸 (안전지대 문에서 먼 곳)
  const away = c.leaveDoor ? doorOutside(byId(c.leaveDoor)) : null;
  for (let k = 0; k < 40; k++) {
    const cell = Math.floor(rnd() * g.nx * g.nz);
    if (!g.pass[cell]) continue;
    const [x, z] = cellPos(g, cell);
    if (away && Math.hypot(x - away.x, z - away.z) < FOLLOW.leaveSafe) continue;
    const d = gridFlow(g, cell);
    if (d[c.cell] > 0) { c.dist = d; c.goal = cell; c.leaveDoor = null; return; }
  }
}
function walkFlow(c, g, dt, speed) {
  if (c.next < 0 || Math.hypot(cellPos(g, c.next)[0] - c.x, cellPos(g, c.next)[1] - c.z) < 0.05) {
    if (c.next >= 0) c.cell = c.next;
    c.next = nextCell(g, c.dist, c.cell);
    if (c.next < 0) return;
  }
  const [tx, tz] = cellPos(g, c.next), dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz), s = Math.min(d, speed * dt);
  if (d > 1e-6) { c.x += dx / d * s; c.z += dz / d * s; c.yaw = Math.atan2(dx, dz); }
}
export function sendBack(c, grid) { const cell = nearestCell(grid, c.spawn[0], c.spawn[1], 3); [c.x, c.z] = cellPos(grid, cell); Object.assign(c, { place: 'out', cell, next: -1, stunT: 3, mode: 'patrol', dist: null, follow: null, alertT: 0 }); }
export const npcsIn = place => NPCS.filter(n => n.place === place);
export { INTERIORS, BUILDINGS };
