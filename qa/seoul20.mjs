// 서울 맵 전용 시뮬레이션 (12-14): 길찾기 봇이 실제 규칙 모듈(망태할배·망태 미니게임·이브·연탄 괴물·검댕·철가방·도깨비불·철수)을 함께 돌림
// 화면·UI 시간은 건너뜀(문제는 정답표로 풂). 시각은 빠르게 흐르게 해서(기본 4배) 한 판 안에 저녁 교대까지 지나가게 함
// 판마다 봇 성향: 조작 속도(망태 흔들기 간격), 선택 NPC·철가방 사용 여부, 도깨비불에 속는지. 규칙 위반은 오류로 멈춤
// 실행: node qa/seoul20.mjs  (N=판 수, 기본 24 · CLOCK=시각 배속 · V=1 판별 자세히)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeRng } from '../src/maze.js';
import { setupGameFrom, pick, answer, tryExit, hurt, progress, MAX_HEARTS } from '../src/game.js';
import { PROTECT } from '../src/chase-tuning.js';
import * as L from '../src/seoul/layout.js';
import * as S from '../src/seoul/town.js';
import { buildGrid, nearestCell, cellPos, nextCell, gridFlow, stepWalk, hourAt } from '../src/seoul/move.js';
import { createEve } from '../src/seoul/eve.js';
import { rollSack, makeSack, startSack, feedSack, tickSack } from '../src/seoul/sack.js';
import { createBriquette } from '../src/seoul/briquette.js';
import { makeSoot, wipeSoot, coverOf } from '../src/seoul/soot.js';
import { TIFFIN, placeSpot, dropTiffin, pickTiffin, tickTiffin, canDrop } from '../src/seoul/tiffin.js';
import { createWisp, WISP } from '../src/seoul/wisp.js';
import { isEvening } from '../src/seoul/night.js';
import { createFriend, friendTalk } from '../src/seoul/friend.js';
import { pieces } from '../src/seoul/town.js';

const pack = JSON.parse(readFileSync(new URL('../data/packs/m5-1-1.json', import.meta.url)));
const key = q => q.type === 'multi' ? q.answer.map(String) : ['order', 'choice'].includes(q.type) ? q.answer : String([].concat(q.answer)[0]);
const dt = 1 / 30, CLOCK = +(process.env.CLOCK || 4);

export function play(seed, diff, bot, pk = pack) {
  const a = L.arrange(seed), g = setupGameFrom(a.spec, pk, seed, diff, { gameTheme: 'seoul', scope: 'unit' });
  const town = S.makeTown(), out = L.outdoorBoxes(), rnd = makeRng(seed ^ 0x5e01);
  const grids = { out: buildGrid(out, 68, 54, 0.5, 0.4) }, grid = id => grids[id] ??= buildGrid(L.interiorBoxes(id), L.INTERIORS[id].w, L.INTERIORS[id].d, 0.25, 0.4);
  const streets = buildGrid(out, 68, 54, 0.25, 0.45);
  const c = S.makeChaser(grids.out, a.chasers[0].at, true, diff), chasers = [c];
  const p = { ...L.START, vx: 0, vz: 0 };
  const eve = createEve(grids.out, makeRng(seed ^ 55), { player: () => ({ x: p.x, z: p.z, place: town.place, riding: false }), chasers, busy: () => false, say: () => {} });
  const briq = createBriquette(grids.out, makeRng(seed ^ 0xb71c));
  const wisp = createWisp(grids.out, makeRng(seed ^ 0x3157), ['home', 'hospital', 'station'].map(id => L.doorOutside(L.byId(id))));
  const friend = createFriend(grids.out, makeRng(seed ^ 0xc501));
  const sackRnd = makeRng(seed ^ 0x5ac4), botRnd = makeRng(seed ^ 0xb07);
  const st = { time: 0, hits: 0, normal: 0, sack: 0, sackWin: 0, sackLose: 0, shieldBlock: 0, eveSaves: 0, soot: 0, wiped: 0, sootMaxCover: 0, drops: 0, picks: 0, lured: 0, wispAppear: 0, wispReveal: 0, wispLured: 0, briqGone: false, friendTalks: 0 };
  let invuln = 0, sootField = null, sootT = 0, eveOff = false;
  const hour = () => hourAt(st.time / 60 * CLOCK);

  // 한 프레임 진행 (봇 이동 뒤 부름) — main.js 프레임과 같은 순서: 추격 → 이브 → 접촉 판정(이브 보호 → 보호 시간 → 쉴드 → 50% 분기) → 연탄 괴물 → 도깨비불
  function tick() {
    st.time += dt; invuln = Math.max(0, invuln - dt);
    const player = { place: town.place, x: p.x, z: p.z }, contacts = [];
    for (const k of chasers) if (S.stepChaser(k, { player, grid, rnd }, dt)) contacts.push(k);
    if (town.place === 'out' && !eveOff) { const before = chasers.map(k => k.distractT); eve.step(dt, contacts); chasers.forEach((k, i) => { if (!before[i] && k.distractT && contacts.includes(k)) st.eveSaves++; }); }
    for (const k of contacts) {
      if (invuln > 0 || k.distractT) continue;
      if (S.isSafe(town.place)) throw Error('안전지대에서 피격');
      invuln = PROTECT.afterHit; S.sendBack(k, grids.out); st.hits++;
      if (g.shield) { hurt(g, 1); st.shieldBlock++; continue; }
      if (rollSack(sackRnd)) { st.sack++; runSack(); }
      else { st.normal++; if (!hurt(g, 1)) throw Error('하트 소진'); }
    }
    if (briq.step(dt, player, !isEvening(hour()))) { // 연탄 괴물: 검댕만
      const h = g.hearts; sootField = makeSoot(makeRng(seed + st.soot), 1.6); st.soot++; sootT = 0;
      st.sootMaxCover = Math.max(st.sootMaxCover, coverOf(sootField.grid)); assert.equal(g.hearts, h, '검댕은 하트 그대로');
    }
    if (briq.gone) st.briqGone = true;
    if (sootField && (sootT += dt) > 1.5) { // 1.5초 뒤부터 걸으면서 문질러 닦음 (봇 손: 한 줄에 0.25초)
      if (Math.floor(sootT / 0.25) !== Math.floor((sootT - dt) / 0.25)) { const y = 0.2 + botRnd() * 0.66; wipeSoot(sootField, 0.28, y, 0.96, y + 0.03); }
      if (sootField.cleared) { st.wiped++; sootField = null; }
    }
    const ev = wisp.step(dt, player, isEvening(hour()));
    if (ev === 'appear') st.wispAppear++;
    if (ev === 'reveal') { st.wispReveal++; for (const k of chasers) if (k.place === 'out' && Math.hypot(k.x - wisp.x, k.z - wisp.z) <= WISP.hear && S.lureTo(k, { place: 'out', x: wisp.x, z: wisp.z }, WISP.search, 0.9)) st.wispLured++; }
    friend.step(dt, player, false);
    tickTiffin(town.tiffin, dt);
    if (bot.tiffin && town.tiffin.owned && canDrop(town.tiffin) && c.place === town.place && c.mode === 'chase' && Math.hypot(c.x - p.x, c.z - p.z) < 7) { // 쫓기면 철가방
      const spot = placeSpot(town.place === 'out' ? out : L.interiorBoxes(town.place), p, (c.x - p.x) / 7, (c.z - p.z) / 7);
      const n = dropTiffin(town.tiffin, town.place, spot, chasers); st.drops++; st.lured += n;
    }
    if (town.tiffin.at && pickTiffin(town.tiffin, town.place, p)) st.picks++;
  }
  // 망태 미니게임: 봇 조작 간격(bot.swing초)마다 반대쪽으로 흔듦. 그동안 다른 것은 모두 멈춤 (시간도 안 흐름)
  function runSack() {
    const s = makeSack(); startSack(s); let t = 0, side = botRnd() < 0.5 ? 1 : -1;
    while (!s.done) { tickSack(s, dt); t += dt; if (t >= bot.swing * (s.swings + 1)) { feedSack(s, side); side = -side; } }
    if (s.done === 'win') st.sackWin++; else { st.sackLose++; if (!hurt(g, 1)) throw Error('하트 소진'); }
    invuln = PROTECT.afterHit; // 끝난 때부터 보호
  }
  function transit(id) {
    const from = town.place, before = { x: p.x, z: p.z };
    Object.assign(p, id === 'out' ? S.exit(town) : S.enter(town, id), { vx: 0, vz: 0 });
    S.onPlayerMoved(c, from, id, { rnd, grid, at: before }); invuln = Math.max(invuln, id === 'out' ? S.FOLLOW.protectExit : S.FOLLOW.protect);
  }
  function walk(x, z, range) {
    const id = town.place, I = L.INTERIORS[id], boxes = I ? L.interiorBoxes(id) : out, map = I ? buildGrid(boxes, I.w, I.d, 0.1, 0.325) : streets;
    let goal = nearestCell(map, x, z, 2);
    if (I) { const r = gridFlow(map, nearestCell(map, p.x, p.z)); let best = Infinity; for (let n = 0; n < r.length; n++) { if (r[n] < 0) continue; const [u, v] = cellPos(map, n), d = Math.hypot(x - u, z - v); if (d < best && L.sameSpace(I, { x: u, z: v }, x, z)) { goal = n; best = d; } } }
    const d = gridFlow(map, goal);
    for (let i = 0; Math.hypot(p.x - x, p.z - z) > range || (I && !L.sameSpace(I, p, x, z)); i++) {
      assert.ok(i < 2400, 'stuck ' + [id, x, z, p.x, p.z]);
      const n = nextCell(map, d, nearestCell(map, p.x, p.z)), [tx, tz] = n < 0 ? [x, z] : cellPos(map, n), dx = tx - p.x, dz = tz - p.z, l = Math.hypot(dx, dz) || 1;
      stepWalk(boxes, p, { mx: dx / l, mz: dz / l, run: true }, dt); tick();
    }
  }
  const solve = o => {
    S.backOff(c, { place: town.place, x: p.x, z: p.z }, grid, rnd); invuln = Math.max(invuln, PROTECT.afterUI);
    let r = answer(g, o, key(o.question)); if (r?.next) r = answer(g, o, key(o.question)); if (r?.review) r = answer(g, o, key(o.review.question));
    assert.ok(r?.ok, o.name); if (o.kind === 'furniture') assert.ok(pick(g, o)); S.onReward(g, o, r);
  };
  const npc = role => { const n = L.NPCS.find(n => n.role === role); walk(...n.at, 1.6); S.talk(n, g, town); };
  const goOut = () => { const I = L.INTERIORS[town.place]; walk(I.door, I.d, 1.3); transit('out'); };
  let result = '탈출';
  try {
    if (bot.tiffin) { goOut(); const d = L.doorOutside(L.byId('chinese')); walk(d.x, d.z, 0.3); transit('chinese'); npc('tiffin'); assert.ok(town.tiffin.owned); }
    for (const b of g.bundles) {
      if (town.place !== 'out') goOut();
      if (bot.bait && wisp.mode === 'lure' && Math.hypot(wisp.x - p.x, wisp.z - p.z) < 25) walk(wisp.x, wisp.z, 2); // 가짜 조각에 속아 가 봄
      if (bot.friend && st.friendTalks < 2 && Math.hypot(friend.x - p.x, friend.z - p.z) < 15) { walk(friend.x, friend.z, 2); friendTalk(g, town); st.friendTalks++; }
      const id = g.objects[b.main].room, door = L.doorOutside(L.byId(id)); walk(door.x, door.z, 0.3); transit(id);
      for (const i of [...b.subs, b.main]) { const o = g.objects[i]; walk(o.x, o.z, 1.25 + (o.size ? Math.max(...o.size) / 2 : 0)); solve(o); }
    }
    const pc = pieces(g);
    npc('ticket'); walk(L.TRAIN_DOOR.x, L.TRAIN_DOOR.z, 1.4);
    assert.equal(tryExit(g), 'escaped'); assert.equal(pc, 8, '가짜 조각은 조각 수에 안 들어감');
  } catch (e) { result = e.message.slice(0, 80); if (result !== '하트 소진') console.error(seed, diff, e.stack.slice(0, 400)); }
  assert.ok(g.hearts >= 0 && g.hearts <= MAX_HEARTS);
  return { seed, diff, bot: bot.name, result, sec: Math.round(st.time), hearts: g.hearts, ...progress(g), ...st, sootMaxCover: +st.sootMaxCover.toFixed(2) };
}

export const N = +(process.env.N || 24), DIFFS = ['easy', 'mid', 'hard'];
export const BOTS = [ // 조작 속도(초/흔들기: 7번을 7초 안에 → 1초 넘게 걸리면 실패)·선택 요소 사용
  { name: '빠름·철가방', swing: 0.5, tiffin: true, bait: true, friend: true },
  { name: '보통·선택없음', swing: 0.7, tiffin: false, bait: false, friend: false },
  { name: '느림·속음', swing: 1.05, tiffin: false, bait: true, friend: true },
  { name: '보통·철가방', swing: 0.8, tiffin: true, bait: false, friend: false },
];
if (import.meta.url === `file://${process.argv[1]}`) {
const rows = Array.from({ length: N }, (_, i) => play(1000 + i * 37, DIFFS[i % 3], BOTS[i % BOTS.length]));
const show = ({ seed, diff, bot, result, sec, hearts, done, hits, normal, sack, sackWin, sackLose, eveSaves, soot, wiped, drops, picks, lured, wispReveal, wispLured, briqGone }) => ({ seed, diff, bot, result, sec, hearts, done, hits, normal, sack, sackWin, sackLose, eveSaves, soot, wiped, drops, picks, lured, wispReveal, wispLured, briqGone });
console.table(rows.map(show));
const sum = k => rows.reduce((a, r) => a + (r[k] || 0), 0);
console.log(`판 ${rows.length} · 탈출 ${rows.filter(r => r.result === '탈출').length} · 하트 소진 ${rows.filter(r => r.result === '하트 소진').length} · 오류 ${rows.filter(r => !['탈출', '하트 소진'].includes(r.result)).length}`);
console.log(`피격 ${sum('hits')} = 일반 ${sum('normal')} + 망태 ${sum('sack')}(성공 ${sum('sackWin')}·실패 ${sum('sackLose')}) + 쉴드 ${sum('shieldBlock')} · 이브가 막음 ${sum('eveSaves')}`);
console.log(`검댕 ${sum('soot')}번(다 닦음 ${sum('wiped')}, 최대 가림 ${Math.max(...rows.map(r => r.sootMaxCover))}) · 철가방 내려놓기 ${sum('drops')}·줍기 ${sum('picks')}·유인 ${sum('lured')} · 도깨비불 등장 ${sum('wispAppear')}·정체 ${sum('wispReveal')}·망태할배 수색 ${sum('wispLured')} · 연탄 괴물 퇴장 ${rows.filter(r => r.briqGone).length}판 · 철수 대화 ${sum('friendTalks')}`);
if (process.env.V) for (const r of rows) console.log(JSON.stringify(r));
if (rows.some(r => !['탈출', '하트 소진'].includes(r.result))) process.exitCode = 1;
}
