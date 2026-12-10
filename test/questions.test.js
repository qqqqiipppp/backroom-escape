import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isCorrect, modeFor } from '../src/questions.js';

test('객관식: 보기 번호로 판정', () => {
  const q = { type: 'choice', options: ['a', 'b', 'c'], answer: 1 };
  assert.ok(isCorrect(q, 1));
  assert.ok(!isCorrect(q, 0));
});

test('숫자: 소수·허용값 여러 개·빈칸', () => {
  assert.ok(isCorrect({ type: 'number', answer: 4.25 }, '4.25'));
  assert.ok(isCorrect({ type: 'number', answer: 4.25 }, '4.250'));
  assert.ok(!isCorrect({ type: 'number', answer: 0 }, ''), '빈칸은 0으로 치지 않음');
  assert.ok(isCorrect({ type: 'number', answer: [10, 20] }, '20'));
  assert.ok(!isCorrect({ type: 'number', answer: 900 }, '90'));
});

test('여러 칸: 모든 칸이 맞아야 정답', () => {
  const q = { type: 'multi', answer: [60, 60] };
  assert.ok(isCorrect(q, ['60', '60']));
  assert.ok(!isCorrect(q, ['60', '']));
});

test('순서: 순서와 개수가 모두 맞아야 정답', () => {
  const q = { type: 'order', items: ['a', 'b', 'c'], answer: [2, 0, 1] };
  assert.ok(isCorrect(q, [2, 0, 1]));
  assert.ok(!isCorrect(q, [0, 2, 1]));
  assert.ok(!isCorrect(q, [2, 0]));
});

test('정답 형태에 따라 오브젝트가 정해짐', () => {
  assert.equal(modeFor({ type: 'number', answer: 900 }), 'dial');
  assert.equal(modeFor({ type: 'number', answer: 4.25 }), 'board', '소수는 다이얼로 못 맞춤');
  assert.equal(modeFor({ type: 'number', answer: 12345 }), 'board', '5자리 이상');
  assert.equal(modeFor({ type: 'number', answer: [10, 20] }), 'board', '허용 답이 여럿');
  assert.equal(modeFor({ type: 'choice', options: ['a', 'b', 'c', 'd'] }), 'keys');
  assert.equal(modeFor({ type: 'choice', options: ['a', 'b', 'c', 'd', 'e'] }), 'board');
  assert.equal(modeFor({ type: 'order', items: ['a', 'b', 'c'] }), 'order');
  assert.equal(modeFor({ type: 'multi', labels: ['a'], answer: [1] }), 'board');
  assert.equal(modeFor({ type: 'word', answer: '예각' }), 'word');
  assert.equal(modeFor({ type: 'word', answer: '직사각형모양' }), 'board', '5글자 이상은 키패드로');
});

test('글자 답 (단어 자물쇠 대비)', () => {
  assert.ok(isCorrect({ type: 'number', answer: '사과' }, ' 사과 '));
  assert.ok(isCorrect({ type: 'word', answer: '예각' }, '예각'));
  assert.ok(!isCorrect({ type: 'word', answer: '예각' }, '둔각'));
});

test('샘플 문제 팩: 형식이 맞고 각 문제의 정답이 실제로 정답 처리됨', () => {
  const pack = JSON.parse(readFileSync(new URL('../data/questions.json', import.meta.url)));
  assert.ok(pack.main.length >= 5 && pack.sub.length >= 18, '한 판에 메인 5 + 가구 18문제 필요');
  for (const q of [...pack.main, ...pack.sub]) {
    assert.ok(['choice', 'number', 'multi', 'order', 'word'].includes(q.type), q.id);
    if (q.type === 'order') assert.deepEqual([...q.answer].sort(), q.items.map((_, i) => i), q.id);
    if (q.type === 'choice') assert.ok(q.answer >= 0 && q.answer < q.options.length, q.id);
    if (q.type === 'multi') assert.equal(q.labels.length, q.answer.length, q.id);
    const input = q.type === 'multi' ? q.answer.map(String) : q.type === 'choice' || q.type === 'order' ? q.answer : String([].concat(q.answer)[0]);
    assert.ok(isCorrect(q, input), q.id);
  }
});

test('단원 목록: id가 겹치지 않고, 준비된 단원은 문제 파일(메인 5·가구 18 이상)이 있고 모두 올바름', async () => {
  const fs = await import('node:fs');
  const cat = JSON.parse(fs.readFileSync(new URL('../data/packs/index.json', import.meta.url)));
  const ids = cat.units.map(u => u.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const u of cat.units) {
    const f = new URL(`../data/packs/${u.id}.json`, import.meta.url);
    assert.equal(fs.existsSync(f), !!u.ready, `${u.id} ready 표시와 파일이 다름`);
    if (!u.ready) continue;
    const p = JSON.parse(fs.readFileSync(f));
    assert.ok(p.main.length >= 5 && p.sub.length >= 18, u.id);
    for (const q of [...p.main, ...p.sub]) assert.ok(isCorrect(q, q.answer), `${u.id} ${q.id} 정답이 스스로 맞지 않음`);
  }
});

test('단원 문제 팩: 모든 문제가 자기 정답으로 맞음 처리되고, 조작 방식이 정해짐', () => {
  const idx = JSON.parse(readFileSync('data/packs/index.json', 'utf8'));
  const ready = idx.units.filter(u => u.ready);
  assert.ok(ready.length >= 12);
  for (const u of ready) {
    const p = JSON.parse(readFileSync(`data/packs/${u.id}.json`, 'utf8'));
    assert.ok(p.main.length >= 5 && p.sub.length >= 18, u.id);
    for (const q of [...p.main, ...p.sub]) {
      const input = q.type === 'multi' ? q.answer.map(String) : q.type === 'number' ? String(q.answer) : q.answer;
      assert.ok(isCorrect(q, input), `${u.id} ${q.id}`);
      assert.ok(['dial', 'keys', 'order', 'word', 'board'].includes(modeFor(q)), `${u.id} ${q.id}`);
    }
  }
});
