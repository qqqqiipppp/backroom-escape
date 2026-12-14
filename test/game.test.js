import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateLevel } from '../src/maze.js';
import { setupGame, answer, tryExit, clues, hurt, MAX_HEARTS, needsAction, answerText, sealed, furnitureOf, pick, reward } from '../src/game.js';

const pack = JSON.parse(readFileSync(new URL('../data/questions.json', import.meta.url)));
const right = q => q.type === 'multi' ? q.answer.map(String) : q.type === 'choice' || q.type === 'order' ? q.answer : String([].concat(q.answer)[0]);
// word 문제는 String(answer)가 곧 정답
const wrong2 = q => q.type === 'choice' ? (q.answer + 1) % q.options.length : q.type === 'order' ? [...q.answer].reverse()
  : q.type === 'multi' ? ['-1'] : '틀림-1';

test('오브젝트 배치: 단서 4·열쇠 1·탈출 1 + 가구 18(단서 방 4개씩, 화장실 2개), 23문제 겹치지 않음, 같은 시드면 같은 결과', () => {
  const lv = generateLevel(7), g = setupGame(lv, pack, 7), g2 = setupGame(lv, pack, 7);
  assert.deepEqual(g.objects.filter(o => o.kind !== 'furniture').map(o => o.kind).sort(), ['clue', 'clue', 'clue', 'clue', 'final', 'key']);
  for (const o of g.objects.filter(o => o.kind === 'clue' || o.kind === 'key'))
    assert.equal(furnitureOf(g, o).length, o.kind === 'key' ? 2 : 4);
  assert.deepEqual(clues(g).map(o => o.theme).sort(), ['bedroom', 'kitchen', 'playroom', 'study']);
  assert.equal(g.objects.filter(o => o.question).length, 23);
  assert.ok(g.objects.filter(o => o.kind === 'furniture').every(o => pack.sub.includes(o.question)));
  const ids = g.objects.filter(o => o.question).map(o => o.question.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(g.code.length, 4);
  assert.ok(g.objects.filter(o => o.question).every(o => ['dial', 'keys', 'order', 'board', 'word'].includes(o.mode)));
  assert.deepEqual(g.objects, g2.objects);
});

test('단어 자물쇠 바퀴: 자리마다 보기 6개, 정답 글자 포함, 중복 없음', () => {
  const lv = generateLevel(5);
  const wordPack = { questions: [{ id: 'w', type: 'word', q: '?', answer: '정사각형' }] };
  for (const o of setupGame(lv, wordPack, 5).objects.filter(o => o.wheels)) {
    assert.equal(o.wheels.length, 4);
    o.wheels.forEach((w, i) => {
      assert.equal(w.length, 6);
      assert.ok(w.includes('정사각형'[i]));
      assert.equal(new Set(w).size, 6);
    });
  }
});

test('단어 문제 1단계 보기: 4개, 정답 1개 포함, 중복 없음', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const wordPack = { questions: [{ id: 'w', type: 'word', q: '?', answer: '정사각형' }, { id: 'v', type: 'word', q: '?', answer: '예각' }] };
    for (const o of setupGame(generateLevel(seed), wordPack, seed).objects.filter(o => o.choices)) {
      assert.equal(o.choices.length, 4);
      assert.equal(new Set(o.choices).size, 4, o.choices.join());
      assert.ok(o.choices.includes(o.question.answer));
    }
  }
});

test('하트: 괴물 1개·먼지 반 개씩 줄고 0 아래로 내려가지 않음', () => {
  const g = setupGame(generateLevel(1), pack, 1);
  assert.equal(g.hearts, MAX_HEARTS);
  for (let i = 0; i < 3; i++) hurt(g);
  assert.equal(hurt(g, 0.5), 1.5);
  assert.equal(hurt(g), 0.5);
  assert.equal(hurt(g), 0);
  assert.equal(hurt(g, 0.5), 0);
});

test('문제가 5개보다 적어도 한 판이 만들어짐', () => {
  const g = setupGame(generateLevel(1), { questions: pack.main.slice(0, 2) }, 1);
  assert.ok(g.objects.filter(o => o.question).every(o => o.question));
});

test('한 판 끝까지: 오답 → 정답 → 열쇠 없이 탈출 불가 → 틀린 비밀번호 → 탈출', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const g = setupGame(generateLevel(seed), pack, seed);
    const c = clues(g);
    assert.ok(sealed(g, c[0]));
    assert.equal(answer(g, c[0], right(c[0].question)), null, '가구를 다 열기 전엔 메인을 못 풂');
    const fs = g.objects.filter(o => o.kind === 'furniture');
    const f0 = fs[0], w1 = g.wrong;
    assert.equal(answer(g, f0, wrong2(f0.question)).ok, false);
    assert.equal(g.wrong, w1 + 1, '가구 1단계 오답도 틀린 횟수');
    for (const f of fs) {
      let r = answer(g, f, right(f.question));
      if (needsAction(f)) r = answer(g, f, right(f.question));
      assert.deepEqual(r.reward, { type: 'part', item: f.item });
    }
    assert.ok(sealed(g, c[0]), '가구를 열기만 하고 재료를 안 주우면 아직 봉인');
    for (const f of fs) { assert.ok(pick(g, f)); assert.ok(!pick(g, f), '같은 재료는 한 번만'); }
    assert.ok(!sealed(g, c[0]));
    const q0 = c[0].question;
    const wrong = q0.type === 'choice' ? (q0.answer + 1) % q0.options.length : q0.type === 'multi' ? ['-1', '-1']
      : q0.type === 'order' ? [...q0.answer].reverse() : q0.type === 'word' ? '틀린답' : '-12345';
    assert.equal(answer(g, c[0], wrong).ok, false);
    for (const o of c) {
      let r = answer(g, o, right(o.question));
      if (needsAction(o)) { // 1단계 → 정답판 기록, 2단계에서 한 번 더
        assert.ok(r.next && o.answered && !o.solved);
        assert.notEqual(answerText(o), '풀지 않음');
        const before = g.wrong;
        assert.equal(answer(g, o, wrong2(o.question)).ok, false, '2단계 오답');
        assert.equal(g.wrong, before, '2단계 실수는 틀린 횟수에 안 넣음');
        r = answer(g, o, right(o.question));
      }
      assert.deepEqual(r.reward, { type: 'digit', no: o.no, digit: o.digit });
    }
    assert.equal(answer(g, c[0], right(c[0].question)), null, '이미 푼 문제는 다시 보상 없음');
    const last = c[c.length - 1];
    last.solved = false; // 단서 하나가 모자라면 열쇠가 있어도 비밀번호를 못 넣음
    g.items.add('key');
    assert.equal(tryExit(g, g.code), 'need-clues');
    last.solved = true; g.items.delete('key');
    assert.equal(tryExit(g, g.code), 'need-key');
    const key = g.objects.find(o => o.kind === 'key');
    if (needsAction(key)) answer(g, key, right(key.question));
    assert.deepEqual(answer(g, key, right(key.question)).reward, { type: 'item', item: 'key' });
    const w0 = g.wrong;
    assert.equal(tryExit(g, g.code === '0000' ? '1111' : '0000'), 'wrong');
    assert.equal(g.wrong, w0, '비밀번호 오입력은 틀린 횟수에 안 넣음');
    assert.equal(tryExit(g, g.code), 'escaped');
    assert.ok(g.escaped);
  }
});

test('가구 재료 위치는 숫자 (이름으로 덮이지 않음)', async () => {
  const { THEMES } = await import('../src/rooms.js');
  for (const t of Object.values(THEMES)) for (const f of t.furniture) {
    assert.ok(f.itemPos.length === 3 && f.itemPos.every(Number.isFinite), f.name);
    assert.equal(typeof f.item[0], 'string');
  }
});

test('보상: 하트가 모자라면 하트, 가득이면 쉴드(최대 1). 쉴드는 한 번 막고 사라짐', () => {
  const g = setupGame(generateLevel(1), pack, 1);
  assert.equal(reward(g), 'shield'); assert.equal(g.shield, 1);
  assert.equal(reward(g), null);
  assert.equal(hurt(g), MAX_HEARTS, '쉴드가 막음'); assert.equal(g.shield, 0);
  assert.equal(hurt(g, 0.5), MAX_HEARTS - 0.5);
  assert.equal(reward(g), 'heart'); assert.equal(g.hearts, MAX_HEARTS, '반 개가 비어도 하트 1개로 가득까지만');
});

test('난이도: 비율대로 뽑고, 모자란 수준은 가까운 수준에서 채움', async () => {
  const { pickByLevel, DIFF } = await import('../src/game.js');
  const mk = (l, n) => Array.from({ length: n }, (_, i) => ({ id: `${l}-${i}`, lv: l }));
  const id = a => a;
  const count = qs => [0, 1, 2].map(l => qs.filter(q => q.lv === l).length);
  const big = [...mk(0, 72), ...mk(1, 144), ...mk(2, 24)]; // 학년 전체(6단원)만큼
  assert.deepEqual(count(pickByLevel(big, 23, DIFF.hard.ratio, id)), [5, 11, 7]);
  assert.deepEqual(count(pickByLevel(big, 23, DIFF.mid.ratio, id)), [8, 12, 3]);
  assert.deepEqual(count(pickByLevel(big, 23, DIFF.easy.ratio, id)), [16, 7, 0]);
  const unit = [...mk(0, 12), ...mk(1, 24), ...mk(2, 4)]; // 한 단원
  const hard = pickByLevel(unit, 23, DIFF.hard.ratio, id), easy = pickByLevel(unit, 23, DIFF.easy.ratio, id);
  assert.equal(hard.length, 23); assert.deepEqual(count(hard), [5, 14, 4]); // 레벨2 4개뿐 → 레벨1로 채움
  assert.equal(easy.length, 23); assert.deepEqual(count(easy), [12, 11, 0]); // 쉬움 12개뿐 → 레벨1로 채움
  assert.equal(hard[0].lv, 2); // 어려운 문제가 앞(메인 오브젝트)으로
});

test('객관식: 서로 다른 오답을 보기 수-1개 고르면 정답 공개(풀림, revealed), 같은 오답 반복은 세지 않음, 숫자 입력은 해당 없음', () => {
  const g = { objects: [], wrong: 0, hearts: MAX_HEARTS, shield: 0, items: new Set() };
  const choice = { id: 'a', kind: 'clue', mode: 'board', no: 1, digit: 3, question: { type: 'choice', q: '?', options: ['1', '2', '3', '4'], answer: 2 } };
  const two = { id: 't', kind: 'clue', mode: 'board', no: 2, digit: 4, question: { type: 'choice', q: '?', options: ['O', 'X'], answer: 0 } };
  const word = { id: 'w', kind: 'clue', mode: 'board', no: 3, digit: 5, choices: ['가나', '다라', '마바', '사아'], question: { type: 'word', q: '?', answer: '다라' } };
  const num = { id: 'n', kind: 'clue', mode: 'board', no: 4, digit: 6, question: { type: 'number', q: '?', answer: 7 } };
  g.objects.push(choice, two, word, num);
  assert.equal(answer(g, choice, 0).ok, false);
  assert.equal(answer(g, choice, 0).ok, false, '같은 오답 다시: 세지 않음');
  assert.equal(answer(g, choice, 1).ok, false);
  const r = answer(g, choice, 3);
  assert.equal(r.ok, true); assert.equal(r.revealed, true, '오답 3개 → 정답 공개'); assert.equal(choice.solved, true);
  assert.equal(answer(g, two, 1).revealed, true, '2지선다는 오답 1개로 공개');
  assert.equal(answer(g, word, '가나').ok, false); assert.equal(answer(g, word, '마바').ok, false);
  assert.equal(answer(g, word, '사아').revealed, true, '단어 보기도 같음');
  for (const v of [1, 2, 3, 4, 5]) assert.equal(answer(g, num, v).ok, false, '숫자 입력은 계속 틀림');
  assert.equal(answer(g, num, 7).revealed, false, '맞히면 공개 아님');
  assert.equal(g.wrong, 13, '틀린 횟수는 그대로 셈 (정답이 공개된 마지막 오답 포함)');
});
