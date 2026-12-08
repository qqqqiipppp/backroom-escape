import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateLevel } from '../src/maze.js';
import { setupGame, answer, tryExit, clues } from '../src/game.js';

const pack = JSON.parse(readFileSync(new URL('../data/questions.json', import.meta.url)));
const right = q => q.type === 'multi' ? q.answer.map(String) : q.type === 'choice' || q.type === 'order' ? q.answer : String([].concat(q.answer)[0]);

test('오브젝트 배치: 단서 4·열쇠 1·탈출 1, 문제는 겹치지 않음, 같은 시드면 같은 결과', () => {
  const lv = generateLevel(7), g = setupGame(lv, pack, 7), g2 = setupGame(lv, pack, 7);
  assert.deepEqual(g.objects.map(o => o.kind).sort(), ['clue', 'clue', 'clue', 'clue', 'final', 'key']);
  const ids = g.objects.filter(o => o.question).map(o => o.question.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(g.code.length, 4);
  assert.ok(g.objects.filter(o => o.question).every(o => ['dial', 'arrows', 'order', 'board'].includes(o.mode)));
  assert.deepEqual(g.objects, g2.objects);
});

test('문제가 5개보다 적어도 한 판이 만들어짐', () => {
  const g = setupGame(generateLevel(1), { questions: pack.questions.slice(0, 2) }, 1);
  assert.ok(g.objects.filter(o => o.question).every(o => o.question));
});

test('한 판 끝까지: 오답 → 정답 → 열쇠 없이 탈출 불가 → 틀린 비밀번호 → 탈출', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const g = setupGame(generateLevel(seed), pack, seed);
    const c = clues(g);
    const q0 = c[0].question;
    const wrong = q0.type === 'choice' ? (q0.answer + 1) % q0.options.length : q0.type === 'multi' ? ['-1', '-1']
      : q0.type === 'order' ? [...q0.answer].reverse() : '-12345';
    assert.equal(answer(g, c[0], wrong).ok, false);
    for (const o of c) {
      const r = answer(g, o, right(o.question));
      assert.deepEqual(r.reward, { type: 'digit', no: o.no, digit: o.digit });
    }
    assert.equal(answer(g, c[0], right(c[0].question)), null, '이미 푼 문제는 다시 보상 없음');
    assert.equal(tryExit(g, g.code), 'need-key');
    const key = g.objects.find(o => o.kind === 'key');
    assert.deepEqual(answer(g, key, right(key.question)).reward, { type: 'item', item: 'key' });
    assert.equal(tryExit(g, g.code === '0000' ? '1111' : '0000'), 'wrong');
    assert.equal(tryExit(g, g.code), 'escaped');
    assert.ok(g.escaped);
  }
});
