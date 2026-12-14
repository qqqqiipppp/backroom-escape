// 4단계 그 시절 우리 동네: 건물 수, 출입 왕복, 지도 공개·완료, 실내 상태 보존, 안전지대, 자전거, 도보 완주, 시간대, 기차 탑승
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BUILDINGS, INTERIORS, NPCS, ROADS, CLUE_ORDER, TRAIN_DOOR, outdoorBoxes, interiorBoxes, arrange, doorOutside, interiorSpawn, byId, heightAt, doorPoint, TOWN, START } from '../src/seoul/layout.js';
import { WALK, BIKE, blocked, stepWalk, stepBike, hourAt, lightAt, buildGrid, nearestCell, gridFlow, cellPos, nextCell } from '../src/seoul/move.js';
import { makeTown, beginTransit, enter, exit, status, mapName, pieces, extraSeal, onReward, talk, tryMount, makeChaser, onPlayerMoved, stepChaser, isSafe, FOLLOW } from '../src/seoul/town.js';
import { setupGameFrom, answer, pick, tryExit, progress } from '../src/game.js';
import { sameKey } from '../src/learning.js';
import { makeRng } from '../src/maze.js';

const read = id => JSON.parse(readFileSync(new URL(`../data/packs/${id}.json`, import.meta.url)));
const idx = JSON.parse(readFileSync(new URL('../data/packs/index.json', import.meta.url)));
const merge = ids => { const tag = id => q => ({ ...q, src: id, semSrc: idx.units.find(u => u.id === id).sem }); return { main: ids.flatMap(id => read(id).main.map(tag(id))), sub: ids.flatMap(id => read(id).sub.map(tag(id))) }; };
const sem1 = idx.units.filter(u => u.id.startsWith('m5-1-') && u.ready).map(u => u.id), sem2 = idx.units.filter(u => u.id.startsWith('m5-2-') && u.ready).map(u => u.id);
const right = q => q.type === 'multi' ? q.answer.map(String) : q.type === 'choice' || q.type === 'order' ? q.answer : String([].concat(q.answer)[0]);
const mk = (seed, pack = read('m5-1-1'), scope = 'unit') => setupGameFrom(arrange(seed).spec, pack, seed, 'mid', { gameTheme: 'seoul', scope });
const solve = (g, o) => { let r = answer(g, o, right(o.question)); if (r?.next) r = answer(g, o, right(o.question)); if (r?.review) r = answer(g, o, right(o.review.question)); return r; };
const OUT = outdoorBoxes();
const inBoxes = (_, id) => interiorBoxes(id);
// 목표 둘레(range 안)에 서 있을 수 있는 칸까지 갈 수 있는지
const reach = (grid, dist, x, z, range) => { for (let c = 0; c < dist.length; c++) if (dist[c] >= 0) { const [cx, cz] = cellPos(grid, c); if (Math.hypot(cx - x, cz - z) <= range) return c; } return -1; };

test('건물 20개 = 입장 10(기차역 포함, 문·간판) + 외관 10, 서로 겹치지 않고 도로를 막지 않음', () => {
  assert.equal(BUILDINGS.length, 20);
  const enter = BUILDINGS.filter(b => b.enter);
  assert.equal(enter.length, 10);
  assert.deepEqual(enter.map(b => b.id).sort(), ['arcade', 'bath', 'chinese', 'home', 'hospital', 'photo', 'school', 'station', 'stationery', 'store']);
  for (const b of enter) { assert.ok(b.door >= b.x0-.01 && b.door <= b.x1+.01 && doorPoint(b).z >= b.z0-.01 && doorPoint(b).z <= b.z1+.01 && INTERIORS[b.id], `${b.id} 문·실내`); }
  for (const b of BUILDINGS.filter(b => !b.enter)) assert.ok(b.door === undefined && !INTERIORS[b.id], `${b.id} 외관`);
  for (const a of BUILDINGS) {
    for (const b of BUILDINGS) if (a !== b) assert.ok(a.x1 <= b.x0 || b.x1 <= a.x0 || a.z1 <= b.z0 || b.z1 <= a.z0, `${a.id}·${b.id} 겹침`);
    for (const r of ROADS) assert.ok(a.x1 <= r.x0 || r.x1 <= a.x0 || a.z1 <= r.z0 || r.z1 <= a.z0, `${a.id} 도로 침범`);
  }
  assert.deepEqual(BUILDINGS.filter(b => b.safe).map(b => b.id).sort(), ['home', 'hospital', 'station']);
  assert.equal(NPCS.length, 7); assert.equal(NPCS.filter(n => n.required).length, 2);
});

test('학습량: 단서 건물 8 × (메인 1 + 보조 2) + 기차역 3 = 단원 27 · 학기 32 · 학년 37', () => {
  for (const [scope, pack, total, rv] of [['unit', read('m5-1-1'), 27, 0], ['semester', merge(sem1), 32, 5], ['grade', merge([...sem1, ...sem2]), 37, 10]]) {
    const g = mk(4, pack, scope), qs = g.objects.flatMap(o => [o.question, o.review?.question].filter(Boolean));
    assert.equal(qs.length, total); assert.equal(new Set(qs.map(sameKey)).size, total);
    assert.equal(g.objects.filter(o => o.review).length, rv);
    assert.deepEqual(g.bundles.map(b => b.subs.length), Array(9).fill(2));
    assert.deepEqual(g.bundles.map(b => g.objects[b.main].room), [...CLUE_ORDER, 'station']);
    assert.ok(!g.objects.some(o => o.room === 'home'), '우리 집에는 문제 없음');
  }
});

test('지도상 연결: 시드 30개, 바깥 문 10곳 + 실내 모든 기물·NPC·나가는 문·기차 문', () => {
  const og = buildGrid(OUT, TOWN.w, TOWN.d, 0.25, WALK.r), home = doorOutside(byId('home')), od = gridFlow(og, nearestCell(og, home.x, home.z));
  for (const b of BUILDINGS.filter(b => b.enter)) { const o = doorOutside(b); assert.ok(od[nearestCell(og, o.x, o.z, 0.3)] >= 0, `${b.id} 문 앞`); assert.ok(!blocked(OUT, o.x, o.z, WALK.r), `${b.id} 문 앞 빈자리`); }
  for (let seed = 1; seed <= 30; seed++) {
    const g = mk(seed);
    for (const id of Object.keys(INTERIORS)) {
      const I = INTERIORS[id], bx = inBoxes(g, id), grid = buildGrid(bx, I.w, I.d, 0.1, WALK.r), sp = interiorSpawn(id);
      assert.ok(!blocked(bx, sp.x, sp.z, WALK.r), `seed ${seed} ${id} 들어온 자리`);
      const d = gridFlow(grid, nearestCell(grid, sp.x, sp.z));
      for (const o of g.objects.filter(o => o.room === id)) assert.ok(reach(grid, d, o.x, o.z, 1.3 + (o.size ? Math.max(o.size[0], o.size[1]) / 2 : 0.25)) >= 0, `seed ${seed} ${id} ${o.name}`);
      for (const n of NPCS.filter(n => n.place === id)) assert.ok(reach(grid, d, n.at[0], n.at[1], 1.9) >= 0, `seed ${seed} ${n.id}`);
      if (I.train) assert.ok(reach(grid, d, TRAIN_DOOR.x, TRAIN_DOOR.z, 1.5) >= 0, '기차 문');
    }
  }
});

test('실제 걸어서: 집 → 단서 건물 8곳 → 기차역 (걷기 물리, 큰 지연 포함) · 자전거 없이 완주 이동 시간', () => {
  const og = buildGrid(OUT, TOWN.w, TOWN.d, 0.25, WALK.r + .15);
  const p = { ...doorOutside(byId('home')), vx: 0, vz: 0 };
  let t = 0;
  for (const id of [...CLUE_ORDER, 'station']) {
    const goal = doorOutside(byId(id)), d = gridFlow(og, nearestCell(og, goal.x, goal.z));
    let c = nearestCell(og, p.x, p.z), i = 0;
    while (Math.hypot(goal.x - p.x, goal.z - p.z) > 0.3 && t < 900) {
      const n = nextCell(og, d, nearestCell(og, p.x, p.z, 0.4)); const [tx, tz] = n >= 0 ? cellPos(og, n) : [goal.x, goal.z];
      const dx = tx - p.x, dz = tz - p.z, l = Math.hypot(dx, dz) || 1, dt = i++ % 40 === 0 ? 0.2 : 1 / 30;
      stepWalk(OUT, p, { mx: dx / l, mz: dz / l, run: true }, dt); t += dt; void c;
    }
    assert.ok(Math.hypot(goal.x - p.x, goal.z - p.z) <= 0.3, `${id} 문 앞 도착`);
    assert.ok(!blocked(OUT, p.x, p.z, WALK.r));
  }
  assert.ok(t < 240, `바깥 이동만 ${t.toFixed(0)}초 (달리기)`);
});

test('출입 10곳 왕복: 들어온 자리·나간 자리 비어 있음, 전환 중 중복 입력 막음, 상태 유지', () => {
  const g = mk(2), town = makeTown();
  town.place = 'out'; town.bike.owned = true;
  const f = g.objects.find(o => o.room === 'school' && o.kind === 'furniture'); solve(g, f); pick(g, f);
  for (let round = 0; round < 2; round++) for (const b of BUILDINGS.filter(b => b.enter)) {
    assert.ok(beginTransit(town)); assert.equal(beginTransit(town), false, '전환 중에는 다시 안 됨');
    const inn = enter(town, b.id); assert.equal(town.place, b.id);
    assert.ok(!blocked(inBoxes(g, b.id), inn.x, inn.z, WALK.r), `${b.id} 실내 자리`);
    assert.ok(beginTransit(town)); const out = exit(town);
    assert.equal(town.place, 'out'); assert.ok(!blocked(OUT, out.x, out.z, WALK.r), `${b.id} 바깥 자리`);
    assert.ok(Math.abs(Math.hypot(out.x - doorPoint(b).x, out.z - doorPoint(b).z) - 1.62) < 0.001, '들어온 문 앞');
  }
  assert.equal(town.entered.size, 10);
  assert.ok(f.solved && f.picked && town.bike.owned, '푼 문제·아이템 유지');
  assert.throws(() => enter(town, 'house1'), '외관 건물은 못 들어감');
});

test('지도: 들어가기 전 이름 숨김, 들어가면 공개, 목표 끝나면 도장, 외관은 완료 없음', () => {
  const g = mk(3), town = makeTown();
  assert.equal(status(g, town, 'school'), 'unknown'); assert.equal(mapName(g, town, 'school'), '?');
  assert.equal(status(g, town, 'house3'), 'facade'); assert.equal(mapName(g, town, 'house3'), '');
  enter(town, 'school'); assert.equal(status(g, town, 'school'), 'entered'); assert.equal(mapName(g, town, 'school'), '국민학교');
  const b = g.bundles[0]; for (const id of b.subs) { solve(g, g.objects[id]); pick(g, g.objects[id]); } solve(g, g.objects[b.main]);
  assert.equal(status(g, town, 'school'), 'done');
  assert.equal(status(g, town, 'home'), 'entered', '우리 집은 목표 없음');
});

test('안전지대: 들어가면 추격 해제·문 앞에서 기다리지 않음 / 추격 가능 건물: 잠시 뒤 문으로 들어옴, 겹쳐 나타나지 않음', () => {
  const og = buildGrid(OUT, TOWN.w, TOWN.d, 0.5, 0.4), rnd = makeRng(5);
  const ig = {}; const grid = pl => pl === 'out' ? og : (ig[pl] ||= buildGrid(interiorBoxes(pl), INTERIORS[pl].w, INTERIORS[pl].d, 0.25, 0.4));
  const hosp = doorOutside(byId('hospital'));
  const c = makeChaser(og, [hosp.x + 5, hosp.z]);
  const pl = { place: 'out', x: hosp.x, z: hosp.z };
  for (let i = 0; i < 30; i++) stepChaser(c, { player: pl, grid, rnd }, 1 / 30);
  assert.equal(c.mode, 'chase');
  onPlayerMoved(c, 'out', 'hospital'); Object.assign(pl, { place: 'hospital', x: 3, z: 1 });
  assert.equal(c.mode, 'patrol'); assert.equal(c.follow, null);
  for (let i = 0; i < 30 * 12; i++) stepChaser(c, { player: pl, grid, rnd }, 1 / 30);
  assert.ok(Math.hypot(c.x - hosp.x, c.z - hosp.z) > 6, `문 앞을 떠남 ${Math.hypot(c.x - hosp.x, c.z - hosp.z).toFixed(1)}m`);
  assert.equal(c.place, 'out');
  // 추격 가능 건물(오락실)
  const arc = doorOutside(byId('arcade')), d = makeChaser(og, [arc.x + 4, arc.z]), p2 = { place: 'out', x: arc.x, z: arc.z };
  for (let i = 0; i < 30; i++) stepChaser(d, { player: p2, grid, rnd }, 1 / 30);
  onPlayerMoved(d, 'out', 'arcade', { rnd: () => 0, grid, at: arc }); const sp = interiorSpawn('arcade'); Object.assign(p2, { place: 'arcade', x: sp.x, z: sp.z });
  assert.ok(d.follow, '추격 중·가까움·보임·쿨타임 지남·확률 통과 → 따라옴');
  for (let i = 0; i < 30 * 4; i++) stepChaser(d, { player: p2, grid, rnd }, 1 / 30);
  assert.equal(d.place, 'out', '플레이어가 문 바로 앞이면 기다림');
  p2.x = sp.x - 3.2; p2.z = 3.0; // 문에서 3m 넘게 떨어져야 들어옴 (FOLLOW.gap)
  let hit = false; for (let i = 0; i < 30 * 6 && !hit; i++) hit = stepChaser(d, { player: p2, grid, rnd }, 1 / 30);
  assert.equal(d.place, 'arcade', '문으로 들어옴'); assert.ok(hit, '쫓아와 닿음');
  // 문제·대화 중(가림)이면 안 닿음
  const e = makeChaser(og, [arc.x + 1, arc.z]), p3 = { place: 'out', x: arc.x + 1.2, z: arc.z };
  for (let i = 0; i < 60; i++) assert.equal(stepChaser(e, { player: p3, grid, rnd, sheltered: true }, 1 / 30), false);
  assert.ok(isSafe('station') && isSafe('home') && !isSafe('arcade'));
});

test('자전거: 한 번 얻음, 밖에서만·넓은 곳에서만 탐, 건물에 들어가면 자동 보관, 페달·마찰·경사·기울기', () => {
  const g = mk(1), town = makeTown(), grocer = NPCS.find(n => n.role === 'bike');
  assert.equal(tryMount(town, OUT, 30, 41).reason, 'none');
  talk(grocer, g, town); talk(grocer, g, town); assert.ok(town.bike.owned);
  enter(town, 'store'); assert.equal(tryMount(town, OUT, 30, 41).reason, 'inside');
  exit(town);
  const narrow = tryMount(town, OUT, 20.0, 36.43); assert.equal(narrow.reason, 'narrow'); assert.ok(narrow.spot && !blocked(OUT, narrow.spot.x, narrow.spot.z, BIKE.mountClear));
  assert.ok(tryMount(town, OUT, 30, 41).ok); assert.ok(town.bike.riding);
  enter(town, 'arcade'); assert.equal(town.bike.riding, false, '들어가면 자동 보관');
  const flat = { x: 14, z: 41, yaw: -Math.PI / 2, v: 0, lean: 0 };
  for (let i = 0; i < 90; i++) stepBike(OUT, flat, { pedal: 1, steer: 0 }, 1 / 30);
  assert.ok(flat.v > WALK.run, `페달로 걷기보다 빠름 ${flat.v.toFixed(1)}`);
  const v0 = flat.v; for (let i = 0; i < 30; i++) stepBike(OUT, flat, { pedal: 0, steer: 0 }, 1 / 30);
  assert.ok(flat.v < v0 && flat.v > 0, '손 떼면 서서히 느려짐');
  for (let i = 0; i < 30 * 30; i++) stepBike(OUT, flat, { pedal: 0, steer: 0 }, 1 / 30);
  assert.equal(flat.v, 0, '결국 멈춤');
  const up = { x: 35, z: 28, yaw: 0, v: 0, lean: 0 }, lv = { x: 20, z: 41, yaw: -Math.PI / 2, v: 0, lean: 0 }; // 언덕 북쪽(-z)으로 오르기 vs 평지
  for (let i = 0; i < 60; i++) { stepBike(OUT, up, { pedal: 1 }, 1 / 30, heightAt); stepBike(OUT, lv, { pedal: 1 }, 1 / 30, heightAt); }
  assert.ok(heightAt(up.x, up.z) > 0.2 && up.v < lv.v, `오르막이 더 느림 ${up.v.toFixed(2)} < ${lv.v.toFixed(2)}`);
  const tr = { x: 30, z: 41, yaw: 0, v: 4, lean: 0 }; for (let i = 0; i < 20; i++) stepBike(OUT, tr, { pedal: 0.5, steer: 1 }, 1 / 30);
  assert.ok(Math.abs(tr.lean) > 0.03 && Math.abs(tr.lean) <= BIKE.lean, '회전하면 가볍게 기울어짐');
  const wall = { x: 20, z: 37, yaw: 0, v: 6, lean: 0 }; stepBike(OUT, wall, { pedal: 1 }, 1.0);
  assert.ok(!blocked(OUT, wall.x, wall.z, BIKE.r) && wall.z > 35.6, '큰 지연에도 건물을 지나가지 않음');
});

test('시간대: 0·5·10·15·20분 → 오후 4·5·6·7시·초저녁, 그 뒤 유지 · 가로등·밝기', () => {
  assert.deepEqual([0, 5, 10, 15, 20, 35].map(hourAt), [16, 17, 18, 19, 19.75, 19.75]);
  assert.ok(hourAt(2.5) > 16 && hourAt(2.5) < 17, '부드럽게');
  assert.equal(lightAt(16).lamps, 0); assert.equal(lightAt(19.75).lamps, 1);
  assert.ok(lightAt(19.75).amb >= 0.6, '초저녁에도 탐색 가능한 밝기');
  assert.ok(lightAt(18.5).lamps > 0 && lightAt(18.5).lamps < 1);
});

test('기차표: 조각 7개면 거부, 같은 건물 다시 풀어도 조각 안 늘어남, 사진관은 인화 담당 대화 필요(순서 자유), 발권만으로 끝나지 않고 탑승해야 끝', () => {
  const g = mk(6, merge(sem1), 'semester'), town = makeTown();
  const printer = NPCS.find(n => n.role === 'photo'), ticket = NPCS.find(n => n.role === 'ticket');
  for (const b of g.bundles) for (const id of b.subs) { solve(g, g.objects[id]); pick(g, g.objects[id]); }
  const mains = g.bundles.map(b => g.objects[b.main]);
  const photo = mains.find(o => o.room === 'photo');
  assert.ok(extraSeal(g, photo), '대화 전에는 인화지 못 씀');
  for (const m of mains.filter(o => o.kind === 'clue' && o.room !== 'photo')) solve(g, m);
  assert.equal(pieces(g), 7);
  assert.equal(solve(g, mains[0]), null, '다시 풀어도 보상 없음'); assert.equal(pieces(g), 7);
  assert.match(talk(ticket, g, town).text, /7개/); assert.ok(!g.flags.has('npc'), '7개로는 발권 안 됨');
  assert.equal(tryExit(g), 'need-clues');
  talk(printer, g, town); assert.ok(!extraSeal(g, photo)); solve(g, photo); assert.equal(pieces(g), 8);
  assert.equal(tryExit(g), 'need-flag:finalPrep');
  const prep = mains.find(o => o.kind === 'key'); onReward(g, prep, solve(g, prep)); assert.ok(g.flags.has('finalPrep'));
  assert.equal(tryExit(g), 'need-flag:npc', '발권 전');
  talk(ticket, g, town); assert.ok(g.flags.has('npc'));
  assert.equal(g.escaped, false, '발권만으로는 끝나지 않음');
  assert.equal(tryExit(g), 'escaped', '기차 문에서 탑승');
  assert.deepEqual(progress(g), { done: 32, total: 32 });
  assert.equal(status(g, Object.assign(town, { entered: new Set(['station']) }), 'station'), 'done');
});

test('시작은 우리 집(안전지대) 안, 선택 NPC 없이도 완주 가능 (필수 NPC 2명만)', () => {
  assert.equal(START.place, 'home'); assert.ok(byId('home').safe);
  const g = mk(8), town = makeTown();
  for (const b of g.bundles) { for (const id of b.subs) { solve(g, g.objects[id]); pick(g, g.objects[id]); } }
  talk(NPCS.find(n => n.role === 'photo'), g, town);
  for (const b of g.bundles) { const m = g.objects[b.main]; onReward(g, m, solve(g, m)); }
  talk(NPCS.find(n => n.role === 'ticket'), g, town);
  assert.equal(tryExit(g), 'escaped');
  assert.equal(Object.keys(town.npc).length, 2, '대화한 NPC는 필수 2명뿐');
});

test('0·음수 시간 간격에도 위치가 NaN이 되지 않음', () => {
  const p = { x: 30, z: 41, vx: 0, vz: 0 }; stepWalk(OUT, p, { mx: 0, mz: 0 }, -0.01); stepWalk(OUT, p, { mx: 0, mz: 0 }, 0);
  assert.ok(Number.isFinite(p.x) && Number.isFinite(p.vx));
  const b = { x: 30, z: 41, yaw: 0, v: 0, lean: 0 }; stepBike(OUT, b, { pedal: 0 }, -0.01); assert.ok(Number.isFinite(b.x));
});

import {neighborsOutside, dropPoint} from '../src/seoul/street.js';
test('거리 자전거 지급은 가게와 공유하며 배달 힌트는 두고 온 물건 우선',()=>{
  const game=mk(1), town=makeTown(), [collector,delivery]=neighborsOutside;
  assert.match(talk(collector,game,town).text,/빌려/);
  assert.equal(town.bike.owned,true);
  assert.doesNotMatch(talk(NPCS.find(n=>n.role==='bike'),game,town).text,/빌려/);
  const o=game.objects.find(o=>o.kind==='furniture'&&o.room==='stationery');
  o.solved=true;
  assert.ok(talk(delivery,game,town).text.includes(o.item));
  o.picked=true;
  assert.ok(!talk(delivery,game,town).text.includes(o.item));
});

test('만물 문구상 공책은 진열대 바깥의 손 닿는 바닥에 나온다',()=>{
  const o=mk(123).objects.find(o=>o.name==='공책 진열대');
  const player={x:6.06,z:3.31}, boxes=interiorBoxes('stationery');
  const at=dropPoint(o,player,INTERIORS.stationery,boxes);
  assert.equal(blocked(boxes,at.x,at.z,.19),false);
  const d=Math.hypot(at.x-player.x,at.z-player.z);
  assert.ok(d>.35 && d<1.65);
});
