// 2단계 공통 학습 시스템: 테마·범위별 문항 수, 통합 팩 추첨, 복습, 탈출 조건
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateLevel } from '../src/maze.js';
import { setupGame, answer, pick, tryExit, clues, progress, needsAction, sealed } from '../src/game.js';
import { plan, scopeOf, sameKey, checkPack, drawQuestions, LEARNING } from '../src/learning.js';

const idx = JSON.parse(readFileSync(new URL('../data/packs/index.json', import.meta.url)));
const read = id => JSON.parse(readFileSync(new URL(`../data/packs/${id}.json`, import.meta.url)));
// catalog.loadPack과 같은 방식으로 통합 팩 만들기 (원본 단원·학기 표시)
const merge = ids => {
  const tag = id => q => ({ ...q, src: id, semSrc: idx.units.find(u => u.id === id).sem, srcId: q.id });
  return { main: ids.flatMap(id => read(id).main.map(tag(id))), sub: ids.flatMap(id => read(id).sub.map(tag(id))) };
};
const sem1 = idx.units.filter(u => u.id.startsWith('m5-1-') && u.ready).map(u => u.id);
const sem2 = idx.units.filter(u => u.id.startsWith('m5-2-') && u.ready).map(u => u.id);
const right = q => q.type === 'multi' ? q.answer.map(String) : q.type === 'choice' || q.type === 'order' ? q.answer : String([].concat(q.answer)[0]);
const wrong = q => q.type === 'choice' ? (q.answer + 1) % q.options.length : q.type === 'order' ? [...q.answer].reverse() : q.type === 'multi' ? ['-1'] : '틀림-1';
const qsOf = g => g.objects.flatMap(o => [o.question, o.review?.question].filter(Boolean));

test('테마·범위별 확정 문항 수 (설정 한 곳)', () => {
  const want = { attic: [23, 28, 33], house: [25, 30, 35], seoul: [27, 32, 37] };
  for (const [t, [u, s, g]] of Object.entries(want)) {
    assert.deepEqual(['unit', 'semester', 'grade'].map(sc => plan(t, sc).total), [u, s, g], t);
    assert.equal(plan(t, 'unit').sub, 18);
    assert.equal(plan(t, 'unit').main, LEARNING[t].clues + 1);
  }
  assert.equal(scopeOf({ id: 'm5-1-1' }), 'unit');
  assert.equal(scopeOf({ parts: ['a', 'b'], sem: 1 }), 'semester');
  assert.equal(scopeOf({ parts: ['a', 'b'], sem: 0 }), 'grade');
});

test('다락방 개별 단원: 23문제, 복습 없음, 중복 없음', () => {
  for (const seed of [1, 2, 3]) {
    const g = setupGame(generateLevel(seed), read('m5-1-1'), seed, 'mid', { gameTheme: 'attic', scope: 'unit' });
    const qs = qsOf(g);
    assert.equal(qs.length, 23);
    assert.equal(new Set(qs.map(sameKey)).size, 23);
    assert.ok(g.objects.every(o => !o.review));
    assert.deepEqual(progress(g), { done: 0, total: 23 });
  }
});

test('학기 전체: 28문제(복습 5, 서로 다른 기물), 모든 단원 포함·고르게', () => {
  const pack = merge(sem1);
  for (const seed of [4, 5, 6]) {
    const g = setupGame(generateLevel(seed), pack, seed, 'hard', { gameTheme: 'attic', scope: 'semester' });
    const qs = qsOf(g);
    assert.equal(qs.length, 28);
    assert.equal(new Set(qs.map(sameKey)).size, 28, '같은 문제 중복 없음');
    const rv = g.objects.filter(o => o.review);
    assert.equal(rv.length, 5);
    assert.ok(rv.every(o => o.kind === 'furniture'), '복습은 기본 보조 기물에만');
    const per = sem1.map(u => qs.filter(q => q.src === u).length);
    assert.ok(per.every(n => n > 0), `모든 단원 포함 ${per}`);
    assert.ok(Math.max(...per) - Math.min(...per) <= 1, `단원별 고르게 ${per}`);
  }
});

test('학년 전체: 33문제(복습 10), 두 학기 수 차이 1 이내', () => {
  const pack = merge([...sem1, ...sem2]);
  for (const seed of [7, 8]) {
    const g = setupGame(generateLevel(seed), pack, seed, 'easy', { gameTheme: 'attic', scope: 'grade' });
    const qs = qsOf(g);
    assert.equal(qs.length, 33);
    assert.equal(g.objects.filter(o => o.review).length, 10);
    const a = qs.filter(q => q.semSrc === 1).length, b = qs.filter(q => q.semSrc === 2).length;
    assert.ok(Math.abs(a - b) <= 1, `${a} vs ${b}`);
    assert.ok([...sem1, ...sem2].every(u => qs.some(q => q.src === u)), '모든 단원 포함');
  }
});

test('같은 팩·난이도·시드면 맵 배치가 달라도 같은 문제를 뽑음', () => {
  const pack = merge(sem1);
  const keys = lvSeed => qsOf(setupGame(generateLevel(lvSeed), pack, 99, 'mid', { gameTheme: 'attic', scope: 'semester' })).map(sameKey).sort();
  assert.deepEqual(keys(1), keys(2));
});

test('난이도 비율은 전체 목표량에 적용 (모자라면 가까운 수준에서)', () => {
  const pack = read('m5-1-1');
  const lvCount = (d) => { const g = setupGame(generateLevel(3), pack, 3, d, { gameTheme: 'attic', scope: 'unit' }); return [0, 1, 2].map(l => qsOf(g).filter(q => q.lv === l).length); };
  assert.deepEqual(lvCount('easy'), [16, 7, 0]);
  assert.deepEqual(lvCount('hard'), [5, 11, 7]);
});

test('문제가 모자라면 조용히 시작하지 않음', () => {
  const small = { main: read('m5-1-1').main.slice(0, 5), sub: read('m5-1-1').sub.slice(0, 10) };
  const chk = checkPack(small, plan('attic', 'unit'));
  assert.equal(chk.ok, false);
  assert.match(chk.reason, /15개/);
  assert.throws(() => setupGame(generateLevel(1), small, 1, 'mid', { gameTheme: 'attic', scope: 'unit' }));
});

test('복습 기물: 기본 조작 뒤 복습을 맞혀야 재료 1번, 진도는 따로 셈', () => {
  const g = setupGame(generateLevel(4), merge(sem1), 4, 'mid', { gameTheme: 'attic', scope: 'semester' });
  const f = g.objects.find(o => o.review);
  let r = answer(g, f, right(f.question));
  if (needsAction(f)) r = answer(g, f, right(f.question));
  assert.equal(r.review, true, '같은 창에서 복습으로');
  assert.ok(!f.solved && !pick(g, f), '복습 전에는 재료를 못 주움');
  assert.equal(progress(g).done, 1);
  const w = g.wrong;
  assert.equal(answer(g, f, wrong(f.review.question)).ok, false);
  assert.equal(g.wrong, w + 1, '복습 오답도 틀린 횟수');
  assert.deepEqual(answer(g, f, right(f.review.question)).reward, { type: 'part', item: f.item });
  assert.equal(progress(g).done, 2);
  assert.equal(answer(g, f, right(f.review.question)), null, '같은 보상은 한 번만');
  assert.ok(pick(g, f)); assert.ok(!pick(g, f));
});

test('탈출 조건: 빠진 조건마다 거절, 다 갖추면 탈출 (테마 설정)', () => {
  const mk = (theme, code) => ({ plan: plan(theme, 'unit'), objects: Array.from({ length: plan(theme, 'unit').clues }, (_, i) => ({ kind: 'clue', no: i + 1, solved: true })), items: new Set(), flags: new Set(), code, escaped: false });
  const h = mk('house', '012345');
  assert.equal(tryExit(h, '012345'), 'need-item:tool');
  h.items.add('tool');
  h.objects[2].solved = false; assert.equal(tryExit(h, '012345'), 'need-clues'); h.objects[2].solved = true;
  assert.equal(tryExit(h, '012345'), 'need-flag:npc');
  h.flags.add('npc');
  assert.equal(tryExit(h, '12345'), 'wrong', '앞자리 0을 잃으면 틀림');
  assert.equal(tryExit(h, '012345'), 'escaped');
  const s = mk('seoul', '');
  assert.equal(tryExit(s), 'need-flag:finalPrep');
  s.flags.add('finalPrep'); assert.equal(tryExit(s), 'need-flag:npc');
  s.flags.add('npc'); assert.equal(tryExit(s), 'escaped', '서울은 숫자 암호 없음');
});

test('다락방 정상 탈출과 다시 시작 초기화', () => {
  const pack = merge(sem1);
  const g = setupGame(generateLevel(9), pack, 9, 'mid', { gameTheme: 'attic', scope: 'semester' });
  const solve = o => { let r = answer(g, o, right(o.question)); if (r?.next) r = answer(g, o, right(o.question)); if (r?.review) r = answer(g, o, right(o.review.question)); return r; };
  for (const f of g.objects.filter(o => o.kind === 'furniture')) { solve(f); assert.ok(pick(g, f)); }
  for (const o of g.objects.filter(o => o.kind === 'clue' || o.kind === 'key')) { assert.ok(!sealed(g, o)); solve(o); }
  assert.deepEqual(progress(g), { done: 28, total: 28 });
  assert.equal(tryExit(g, g.code), 'escaped');
  const g2 = setupGame(generateLevel(9), pack, 9, 'mid', { gameTheme: 'attic', scope: 'semester' });
  assert.ok(g2.objects.every(o => !o.answered && !o.solved && !o.picked && (!o.review || !o.review.answered)), '새 판은 처음 상태');
  assert.equal(g2.wrong, 0);
  assert.equal(clues(g2).filter(o => o.solved).length, 0);
});
