// 시작 화면 선택·시작 조건 (src/launch-state.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseUrl, choose, validate, gradeOptions, semOptions, subjectOptions, packUsable } from '../src/launch-state.js';

const THEMES = [{ id: 'attic', ready: true }, { id: 'house', ready: false }, { id: 'seoul', ready: false }];
const units = [
  { id: 'm5-1-1', grade: 5, sem: 1, subject: '수학', ready: true },
  { id: 'm5-1-2', grade: 5, sem: 1, subject: '수학', ready: false },
  { id: 'm5-1-all', grade: 5, sem: 1, subject: '수학', ready: true, parts: ['m5-1-1'] },
  { id: 's4-2-1', grade: 4, sem: 2, subject: '과학', ready: true },
];
const pack = { main: Array(20).fill({}), sub: Array(40).fill({}) };
const full = { grade: 5, sem: 1, subject: '수학', unit: 'm5-1-1', theme: 'attic', diff: 'mid' };
const okCtx = { catalog: { units }, catalogError: false, pack, packFor: 'm5-1-1', packError: false, loading: false, themes: THEMES };

test('모든 값이 맞으면 시작할 수 있음', () => assert.equal(validate(full, okCtx).ok, true));

test('하나라도 빠지거나 상태가 나쁘면 시작할 수 없음', () => {
  for (const k of ['unit', 'theme', 'diff']) assert.equal(validate({ ...full, [k]: null }, okCtx).ok, false, k);
  assert.equal(validate(full, { ...okCtx, catalog: null }).ok, false, '목록 불러오는 중');
  assert.equal(validate(full, { ...okCtx, catalogError: true }).ok, false, '목록 오류');
  assert.equal(validate(full, { ...okCtx, loading: true }).ok, false, '팩 불러오는 중');
  assert.equal(validate(full, { ...okCtx, packError: true, pack: null }).ok, false, '팩 오류');
  assert.equal(validate(full, { ...okCtx, packFor: 'm5-1-all' }).ok, false, '다른 단원의 팩 결과');
  assert.equal(validate(full, { ...okCtx, pack: { main: [], sub: [] } }).ok, false, '빈 팩');
  assert.equal(validate({ ...full, unit: 'm5-1-2' }, okCtx).ok, false, '준비 중 단원');
  assert.equal(validate({ ...full, unit: 'x9-9-9' }, okCtx).ok, false, '없는 단원');
  assert.equal(validate({ ...full, theme: 'house' }, okCtx).ok, false, '준비 중 테마');
  assert.equal(validate({ ...full, diff: 'super' }, okCtx).ok, false, '없는 난이도');
});

test('주소의 잘못된 값은 버리고 기록함 (자동으로 고르지 않음)', () => {
  const u = parseUrl('?pack=m5-1-1&theme=house&diff=wow&seed=-3', THEMES);
  assert.deepEqual([u.pack, u.theme, u.diff, u.seed], ['m5-1-1', null, null, null]);
  assert.deepEqual(u.invalid, ['theme', 'diff', 'seed']);
  const v = parseUrl('?pack=../x&theme=attic&diff=easy&seed=42', THEMES);
  assert.deepEqual([v.pack, v.theme, v.diff, v.seed, v.invalid], [null, 'attic', 'easy', 42, ['pack']]);
  assert.deepEqual(parseUrl('', THEMES), { pack: null, theme: null, diff: null, seed: null, invalid: [] });
});

test('상위 선택을 바꾸면 아래 단원 선택이 지워짐', () => {
  assert.deepEqual(choose(full, 'grade', 4), { ...full, grade: 4, sem: null, subject: null, unit: null });
  assert.equal(choose(full, 'sem', 2).unit, null);
  assert.equal(choose(full, 'subject', '과학').unit, null);
  assert.equal(choose(full, 'theme', 'attic').unit, 'm5-1-1');
});

test('고를 수 있는 값은 준비된 단원 기준', () => {
  assert.deepEqual(gradeOptions(units), [4, 5]);
  assert.deepEqual(semOptions(units, 5), [1]);
  assert.deepEqual(subjectOptions(units, 4, 2), ['과학']);
  assert.equal(packUsable(null), false);
  assert.equal(packUsable(pack), true);
});

test('두 단계 시작: 단원 조건(validateUnit)은 테마·난이도와 무관, 게임 시작은 둘 다 필요', async () => {
  const { validateUnit, validate } = await import('../src/launch-state.js');
  const catalog = { units: [{ id: 'u1', ready: true, grade: 4, sem: 1, subject: '수학' }] };
  const pack = { main: Array(20).fill({}), sub: Array(40).fill({}) };
  const ctx = { catalog, pack, packFor: 'u1', themes: [{ id: 'attic', ready: true }] };
  const none = { unit: 'u1', theme: null, diff: null };
  assert.equal(validateUnit(none, ctx).ok, true, '단원만 골라도 1단계 통과');
  assert.equal(validate(none, ctx).ok, false, '테마·난이도 없으면 시작 못 함');
  assert.equal(validateUnit({ unit: null }, ctx).ok, false);
  assert.equal(validateUnit(none, { ...ctx, loading: true }).ok, false, '문제 불러오는 중에는 확정 못 함');
});
