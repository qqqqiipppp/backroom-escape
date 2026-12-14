// 서울 망태 탈출 미니게임 (12-14): 피격 분기·흔들기 판정·7초 제한
import test from 'node:test';
import assert from 'node:assert/strict';
import { SACK, rollSack, makeSack, startSack, feedSack, tickSack, nextSide } from '../src/seoul/sack.js';
import { makeRng } from '../src/maze.js';

test('피격 분기: 시드 난수로 약 절반이 미니게임, 같은 시드면 같은 결과', () => {
  const r = makeRng(77); let n = 0;
  for (let i = 0; i < 2000; i++) n += rollSack(r);
  assert.ok(n > 900 && n < 1100, `미니게임 ${n}/2000`);
  const a = makeRng(5), b = makeRng(5);
  assert.deepEqual(Array.from({ length: 20 }, () => rollSack(a)), Array.from({ length: 20 }, () => rollSack(b)));
});

test('시작 전(조작 방식 고르기·센서 준비)에는 시간이 흐르지 않고 입력도 안 셈', () => {
  const s = makeSack();
  tickSack(s, 30); assert.equal(s.t, SACK.time);
  assert.equal(feedSack(s, 1), false); assert.equal(s.swings, 0);
  startSack(s); s.paused = true; tickSack(s, 2); assert.equal(s.t, SACK.time, '도중에 센서로 바꿔 준비하는 동안 멈춤');
});

test('좌우를 번갈아 7번 흔들면 탈출, 한쪽만 유지하거나 같은 쪽을 여러 번 눌러도 1번', () => {
  const s = makeSack(); startSack(s);
  for (let i = 0; i < 20; i++) feedSack(s, 1);
  assert.equal(s.swings, 1, '한쪽만 유지');
  for (const v of [0.3, -0.3, 0.2, -0.44, 0.44]) feedSack(s, v); // 손떨림 (on 미만)
  assert.equal(s.swings, 1, '작은 흔들림 무시');
  for (let i = 0; i < 6; i++) feedSack(s, i % 2 ? 1 : -1);
  assert.equal(s.swings, 7); assert.equal(s.done, 'win'); assert.equal(s.gauge, 1);
  assert.equal(feedSack(s, -1), false, '끝난 뒤 입력 무시');
});

test('7초 안에 못 채우면 실패 · 다음 방향 안내', () => {
  const s = makeSack(); startSack(s);
  assert.equal(nextSide(s), -0); feedSack(s, -1); assert.equal(nextSide(s), 1);
  for (let i = 0; i < 6; i++) { tickSack(s, 1); feedSack(s, i % 2 ? -1 : 1); } // 1초에 한 번: 6초째에 7번째
  assert.equal(s.done, 'win'); assert.equal(s.t, 1);
  const t = makeSack(); startSack(t);
  for (let i = 0; i < 71; i++) tickSack(t, 0.1);
  assert.equal(t.done, 'lose'); assert.equal(t.t, 0);
});

test('밸런스: 0.6초마다 한 번씩 번갈아 흔들면 4~6초 안에 성공, 1.2초마다면 실패', () => {
  const run = gap => { const s = makeSack(); startSack(s); let t = 0, side = -1;
    while (!s.done) { tickSack(s, 1 / 60); t += 1 / 60; if (t >= gap * (s.swings + 1)) { feedSack(s, side); side = -side; } } return [s.done, t]; };
  const [ok, t1] = run(0.6); assert.equal(ok, 'win'); assert.ok(t1 >= 4 && t1 <= 6, `${t1.toFixed(1)}초`);
  assert.equal(run(1.2)[0], 'lose');
});
