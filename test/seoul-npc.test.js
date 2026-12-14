// 서울 NPC 역할 교정 (12-14): 리어카 아저씨 자전거 퀴즈 · 할머니 안내 · 문방구 길 안내 · 간호사 · 중국집 배달원 · 매표원 · 사진사 없음
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setupGameFrom, answer, pick, progress, tryExit, clues } from '../src/game.js';
import { isCorrect } from '../src/questions.js';
import { arrange, NPCS, byId } from '../src/seoul/layout.js';
import { makeTown, talk, bonusQuestion, bikeAnswer, progressHint, whereIs, pieces, onReward } from '../src/seoul/town.js';
import { neighborsOutside } from '../src/seoul/street.js';
import { makeRng } from '../src/maze.js';

const pack = JSON.parse(readFileSync(new URL('../data/packs/m5-1-1.json', import.meta.url)));
const mk = seed => { const a = arrange(seed); return setupGameFrom(a.spec, pack, seed, 'mid', { gameTheme: 'seoul', scope: 'unit' }); };
const key = q => q.type === 'multi' ? q.answer.map(String) : ['order', 'choice'].includes(q.type) ? q.answer : String([].concat(q.answer)[0]);
const role = r => NPCS.find(n => n.role === r) || neighborsOutside.find(n => n.role === r);

test('배치: 사진사 없음, 고물상=자전거 퀴즈, 할머니=안내, 문방구=길 안내, 간호사=치료, 배달원=철가방, 매표원=발권', () => {
  assert.ok(!NPCS.some(n => n.role === 'photo' || n.place === 'photo'), '사진관 NPC 없음');
  assert.equal(role('bikeQuiz').id, 'collector');
  assert.deepEqual(['grocer', 'guide', 'doctor', 'cook', 'ticket'], ['bikeInfo', 'guide', 'heal', 'tiffin', 'ticket'].map(r => role(r).id));
  assert.deepEqual(['store', 'stationery', 'hospital', 'chinese', 'station'], ['bikeInfo', 'guide', 'heal', 'tiffin', 'ticket'].map(r => role(r).place));
});

test('리어카 아저씨: 퀴즈 제안 → 오답은 하트·틀린 횟수·진도 그대로, 정답이면 자전거 한 번만', () => {
  const g = mk(3), town = makeTown(), c = role('bikeQuiz');
  const r1 = talk(c, g, town); assert.equal(r1.offer, 'bikeQuiz'); assert.equal(town.bike.owned, false, '말만 걸어서는 안 줌');
  const before = { hearts: g.hearts, wrong: g.wrong, prog: progress(g), pieces: pieces(g) };
  const q = bonusQuestion(g, pack, makeRng(1));
  const bad = q.type === 'choice' ? (q.answer + 1) % q.options.length : '-999';
  assert.equal(bikeAnswer(town, q, isCorrect(q, bad)), 'wrong');
  assert.deepEqual({ hearts: g.hearts, wrong: g.wrong, prog: progress(g), pieces: pieces(g) }, before);
  assert.equal(town.bike.owned, false);
  assert.match(talk(c, g, town).text, /다른 문제/, '나중에 다시 도전');
  assert.equal(bikeAnswer(town, q, isCorrect(q, key(q))), 'bike'); assert.ok(town.bike.owned);
  assert.equal(bikeAnswer(town, q, true), 'owned', '다시 맞혀도 재지급 없음');
  assert.equal(talk(c, g, town).offer, undefined);
  assert.deepEqual(progress(g), before.prog, '선택 퀴즈는 27문제 진도와 무관');
});

test('리어카 아저씨 문제는 이번 판 필수·복습 문제와 겹치지 않는 것부터, 같은 팩에서', () => {
  for (const seed of [1, 2, 5, 9]) {
    const g = mk(seed), K = q => JSON.stringify([q.q, q.answer]);
    const used = new Set(g.objects.flatMap(o => [o.question, o.review?.question]).filter(Boolean).map(K));
    const all = new Set([...pack.main, ...pack.sub].map(K));
    const skip = new Set();
    for (let i = 0; i < 6; i++) {
      const q = bonusQuestion(g, pack, makeRng(seed * 10 + i), skip);
      assert.ok(all.has(K(q)), '같은 팩'); assert.ok(!used.has(K(q)), '필수 문제와 안 겹침'); assert.notEqual(q.type, 'word');
      skip.add(JSON.stringify([q.q, q.options ?? q.items ?? q.labels ?? null, q.img ?? null, q.answer]));
    }
  }
});

test('구멍가게 할머니: 자전거를 주지 않고 리어카 아저씨를 안내, 자전거가 있으면 생활 힌트', () => {
  const g = mk(1), town = makeTown(), gr = role('bikeInfo');
  for (let i = 0; i < 3; i++) assert.match(talk(gr, g, town).text, /리어카 아저씨/);
  assert.equal(town.bike.owned, false, '할머니는 자전거를 주지 않음');
  town.bike.owned = true;
  const a = talk(gr, g, town).text, b = talk(gr, g, town).text;
  assert.doesNotMatch(a, /리어카 아저씨에게/); assert.notEqual(a, b, '힌트가 바뀜');
});

test('문방구 주인: 길 안내 + 주요 건물 방향 + 진행에 맞는 힌트', () => {
  const g = mk(4), town = makeTown(), gd = role('guide');
  const t0 = talk(gd, g, town).text;
  assert.match(t0, /기차역/); assert.match(t0, /국민학교/); assert.match(t0, /지도에서/);
  const f = g.objects.find(o => o.kind === 'furniture'); f.solved = true;
  assert.match(talk(gd, g, town).text, new RegExp(f.item), '두고 온 재료를 먼저 알려 줌');
  for (const o of g.objects) { o.solved = true; o.picked = true; }
  assert.match(progressHint(g, town), /기차역/);
  assert.match(whereIs('station'), /오른쪽/); assert.match(whereIs('school'), /왼쪽/);
});

test('간호사: 하트가 가득이면 쓰지 않고, 다쳤을 때 한 판에 한 번 1개 회복', () => {
  const g = mk(1), town = makeTown(), d = role('heal');
  assert.match(talk(d, g, town).text, /다친 데는 없/); assert.equal(g.hearts, 5); assert.equal(g.shield, 0, '가득일 때 쉴드도 안 씀');
  g.hearts = 3; talk(d, g, town); assert.equal(g.hearts, 4);
  g.hearts = 2; assert.match(talk(d, g, town).text, /끝났/); assert.equal(g.hearts, 2, '두 번째는 회복 없음');
});

test('사진사 없이 사진관 재료·문제만으로 조각을 얻고 탈출까지 (선택 NPC·선택 아이템 없이)', () => {
  const g = mk(12), town = makeTown();
  for (const b of g.bundles) {
    for (const id of [...b.subs, b.main]) {
      const o = g.objects[id];
      let r = answer(g, o, key(o.question)); if (r?.next) r = answer(g, o, key(o.question)); if (r?.review) r = answer(g, o, key(o.review.question));
      assert.ok(r?.ok, o.name); if (o.kind === 'furniture') pick(g, o); onReward(g, o, r);
    }
  }
  assert.ok(g.objects.find(o => o.room === 'photo' && o.kind === 'clue').solved);
  assert.equal(pieces(g), clues(g).length);
  talk(role('ticket'), g, town); assert.equal(tryExit(g), 'escaped');
  assert.equal(town.bike.owned, false); assert.equal(town.tiffin.owned, false);
});

test('매표원: 서로 다른 조각 8개 + 승차 준비가 있어야 발권', () => {
  const g = mk(2), town = makeTown(), t = role('ticket');
  assert.match(talk(t, g, town).text, /8개/); assert.ok(!g.flags.has('npc'));
  for (const o of clues(g)) o.solved = true;
  assert.match(talk(t, g, town).text, /서류함/); assert.ok(!g.flags.has('npc'));
  g.flags.add('finalPrep'); talk(t, g, town); assert.ok(g.flags.has('npc'));
});
