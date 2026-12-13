// 시작 화면의 선택 상태와 시작 조건 검사 (DOM 없이 테스트할 수 있게 따로 둠)
// 순서: 학년 → 학기 → 과목 → 단원 → 테마 → 난이도. 아무것도 자동으로 고르지 않음.

import { plan, checkPack, scopeOf } from './learning.js';

export const DIFF_IDS = ['hard', 'mid', 'easy'];
const PACK_ID = /^[a-z0-9-]{1,20}$/;

// 주소에서 읽기. 잘못된 값은 버리고 invalid에 적어 둠 (잘못된 값으로는 시작하지 않음)
export function parseUrl(search, themes) {
  const q = new URLSearchParams(search), out = { pack: null, theme: null, diff: null, seed: null, invalid: [] };
  const take = (key, ok) => { const v = q.get(key); if (v === null) return null; if (ok(v)) return v; out.invalid.push(key); return null; };
  out.pack = take('pack', v => PACK_ID.test(v));
  out.theme = take('theme', v => themes.some(t => t.id === v && t.ready));
  out.diff = take('diff', v => DIFF_IDS.includes(v));
  const s = take('seed', v => /^\d{1,10}$/.test(v) && +v > 0);
  out.seed = s ? +s : null;
  return out;
}

// 상위 선택을 바꾸면 그 아래 단원 선택을 지움 (테마·난이도는 단원과 무관해 그대로 둠)
export function choose(sel, key, value) {
  const next = { ...sel, [key]: value };
  if (key === 'grade') Object.assign(next, { sem: null, subject: null, unit: null });
  if (key === 'sem') Object.assign(next, { subject: null, unit: null });
  if (key === 'subject') next.unit = null;
  return next;
}

// 고를 수 있는 값들 (준비된 단원 기준). units: loadCatalog().units
export const gradeOptions = units => [...new Set(units.filter(u => u.ready).map(u => u.grade))].sort();
export const semOptions = (units, g) => [...new Set(units.filter(u => u.ready && u.grade === g).map(u => u.sem))].sort((a, b) => (a || 9) - (b || 9));
export const subjectOptions = (units, g, s) => ['수학', '과학', '사회'].filter(x => units.some(u => u.ready && u.grade === g && u.sem === s && u.subject === x));
export const unitOptions = (units, g, s, x) => units.filter(u => u.grade === g && u.sem === s && u.subject === x);

// 팩이 게임에 쓸 수 있는지 (본 문제와 보조 문제가 있어야 함)
export const packUsable = p => !!p && Array.isArray(p.main) && Array.isArray(p.sub) && p.main.length > 0 && p.main.length + p.sub.length >= 10;

// 시작해도 되는지 한곳에서 검사. ctx = { catalog, catalogError, packFor, pack, packError, loading, themes }
// → { ok, reason } (reason: 화면에 보여 줄 다음 할 일)
// 1단계(단원 확정) 조건: 단원이 있고 준비됐고 문제를 불러왔음
export function validateUnit(sel, ctx) {
  if (ctx.catalogError) return { ok: false, reason: '단원 목록을 불러오지 못했어요.' };
  if (!ctx.catalog) return { ok: false, reason: '단원 목록을 불러오는 중이에요.' };
  const unit = ctx.catalog.units.find(u => u.id === sel.unit);
  if (!sel.unit) return { ok: false, reason: '단원을 골라 주세요.' };
  if (!unit) return { ok: false, reason: '없는 단원이에요. 단원을 다시 골라 주세요.' };
  if (!unit.ready) return { ok: false, reason: '아직 준비 중인 단원이에요.' };
  if (ctx.loading) return { ok: false, reason: '문제를 불러오는 중이에요.' };
  if (ctx.packError || ctx.packFor !== sel.unit) return { ok: false, reason: '문제를 불러오지 못했어요.' };
  if (!packUsable(ctx.pack)) return { ok: false, reason: '이 단원 문제 자료가 비어 있어요.' };
  return { ok: true, reason: '' };
}
// 2단계(게임 시작) 조건: 단원 조건 + 테마·문항 수·난이도
export function validate(sel, ctx) {
  const u = validateUnit(sel, ctx);
  if (!u.ok) return u;
  const unit = ctx.catalog.units.find(x => x.id === sel.unit);
  const theme = ctx.themes.find(t => t.id === sel.theme);
  if (!sel.theme) return { ok: false, reason: '테마를 골라 주세요.' };
  if (!theme || !theme.ready) return { ok: false, reason: '아직 준비 중인 테마예요.' };
  const chk = checkPack(ctx.pack, plan(theme.id, scopeOf(unit))); // 테마·범위로 정한 문항 수를 낼 수 있는지
  if (!chk.ok) return { ok: false, reason: chk.reason };
  if (!DIFF_IDS.includes(sel.diff)) return { ok: false, reason: '난이도를 골라 주세요.' };
  return { ok: true, reason: '' };
}
