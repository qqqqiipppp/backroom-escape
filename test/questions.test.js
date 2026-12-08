import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isCorrect } from '../src/questions.js';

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

test('글자 답 (단어 자물쇠 대비)', () => {
  assert.ok(isCorrect({ type: 'number', answer: '사과' }, ' 사과 '));
});

test('샘플 문제 팩: 형식이 맞고 각 문제의 정답이 실제로 정답 처리됨', () => {
  const pack = JSON.parse(readFileSync(new URL('../data/questions.json', import.meta.url)));
  assert.ok(pack.questions.length >= 5, '한 판에 문제 5개 필요');
  for (const q of pack.questions) {
    assert.ok(['choice', 'number', 'multi'].includes(q.type), q.id);
    if (q.type === 'choice') assert.ok(q.answer >= 0 && q.answer < q.options.length, q.id);
    if (q.type === 'multi') assert.equal(q.labels.length, q.answer.length, q.id);
    const input = q.type === 'multi' ? q.answer.map(String) : q.type === 'choice' ? q.answer : String([].concat(q.answer)[0]);
    assert.ok(isCorrect(q, input), q.id);
  }
});
