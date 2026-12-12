// 공통 학습 설정과 문제 추첨 (2단계). 시작 화면·목표 안내·정답판·진도·채점·탈출 검사가 모두 이 설정을 씀.
// 난이도는 출제 수준에만 영향을 줌. 문항 수는 테마와 학습 범위로만 정해짐.

// 테마별 학습 묶음: clues = 단서 수, bundles = 묶음마다 기본 보조 문제 수(마지막이 최종 준비 묶음)
// 메인 = 단서마다 1 + 최종 준비 1. 기본 보조는 모두 18.
export const LEARNING = {
  attic: { clues: 4, bundles: [4, 4, 4, 4, 2], exit: { items: ['key'], flags: [], code: true } },
  house: { clues: 6, bundles: [3, 3, 3, 3, 2, 2, 2], exit: { items: ['tool'], flags: ['npc'], code: true } },
  seoul: { clues: 8, bundles: [2, 2, 2, 2, 2, 2, 2, 2, 2], exit: { items: [], flags: ['finalPrep', 'npc'], code: false } },
};
export const REVIEW = { unit: 0, semester: 5, grade: 10 }; // 범위별 복습 문제 수 (통합 팩에서만)
export const SCOPE_NAME = { unit: '개별 단원', semester: '학기 전체', grade: '학년 전체' };

// 범위: catalog의 parts와 학기 정보로 판정 (sem 0 = 학년 전체)
export const scopeOf = unit => (!unit?.parts ? 'unit' : unit.sem === 0 ? 'grade' : 'semester');

export function plan(themeId, scope) {
  const L = LEARNING[themeId];
  if (!L || !(scope in REVIEW)) throw new Error(`알 수 없는 테마·범위: ${themeId}/${scope}`);
  const main = L.clues + 1, sub = L.bundles.reduce((a, b) => a + b, 0), review = REVIEW[scope];
  if (L.bundles.length !== main) throw new Error(`${themeId}: 묶음 수(${L.bundles.length})가 메인 수(${main})와 달라요.`);
  return { themeId, scope, clues: L.clues, main, sub, review, total: main + sub + review, bundles: [...L.bundles], exit: L.exit };
}

// 같은 판에 나오면 안 되는 "같은 문제" 판정 열쇠: 발문·보기·자료(그림)·정답을 함께 봄
export const sameKey = q => JSON.stringify([q.q, q.options ?? q.items ?? q.labels ?? null, q.img ?? null, q.answer]);
// 출처: 통합 팩은 loadPack이 붙인 src(원본 단원)·semSrc(학기)를 씀
const srcOf = q => q.src ?? '_';

// 겹치지 않는 문제 목록 (먼저 나온 것을 남김)
export function uniqueQuestions(pack) {
  const seen = new Set(), out = [];
  for (const q of [...(pack.main || pack.questions || []), ...(pack.sub || [])]) {
    const k = sameKey(q);
    if (!seen.has(k)) { seen.add(k); out.push(q); }
  }
  return out;
}

// 이 팩으로 계획한 문항 수를 낼 수 있는지 (시작 화면 검사용). 레벨 정보가 없는 옛 팩은 예전처럼 다시 써서 채움
export function checkPack(pack, p) {
  const all = uniqueQuestions(pack);
  if (!all.length) return { ok: false, have: 0, reason: '문제가 하나도 없어요.' };
  if (!all.every(q => q.lv !== undefined)) return { ok: true, have: all.length, legacy: true };
  if (all.length < p.total) return { ok: false, have: all.length, reason: `이 범위에서 낼 수 있는 문제가 ${all.length}개라 ${p.total}문제를 만들 수 없어요.` };
  return { ok: true, have: all.length };
}

// 난이도 비율로 수준별 목표 수 (모자란 수준은 가까운 수준에서 채움: 2→1→0, 0→1→2, 1→0→2)
function levelTargets(avail, n, ratio) {
  const want = ratio.map(r => Math.round(r * n));
  want[1] += n - want.reduce((a, b) => a + b, 0);
  const take = want.map((w, l) => Math.min(w, avail[l]));
  let short = n - take.reduce((a, b) => a + b, 0);
  const near = { 0: [1, 2], 1: [0, 2], 2: [1, 0] };
  for (const l of [2, 0, 1]) for (const k of near[l]) {
    if (short <= 0) break;
    const add = Math.min(want[l] - take[l], avail[k] - take[k], short);
    if (add > 0) { take[k] += add; short -= add; want[l] -= add; }
  }
  return take;
}

// 한 판 문제 추첨. 학기·단원별로 고르게(학기 간 1문항 이내 차), 수준 비율 지킴, 같은 문제 중복 없음.
// 반환: 어려운 문제부터 정렬된 목록 (앞의 main개가 메인)
export function drawQuestions(pack, n, ratio, shuffle) {
  const all = shuffle(uniqueQuestions(pack));
  const avail = [0, 1, 2].map(l => all.filter(q => (q.lv ?? 1) === l).length);
  const need = levelTargets(avail, n, ratio);
  // 학기 → 단원 → 수준별 대기열
  const sems = new Map();
  for (const q of all) {
    const s = q.semSrc ?? 0, u = srcOf(q);
    if (!sems.has(s)) sems.set(s, new Map());
    const units = sems.get(s);
    if (!units.has(u)) units.set(u, [[], [], []]);
    units.get(u)[q.lv ?? 1].push(q);
  }
  const picked = [], semCount = new Map([...sems.keys()].map(s => [s, 0])), unitCount = new Map();
  while (picked.length < n) {
    let got = null;
    // 지금까지 적게 뽑힌 학기 → 그 학기에서 적게 뽑힌 단원 순으로, 아직 모자란 수준의 문제를 찾음
    const semOrder = [...sems.keys()].sort((a, b) => semCount.get(a) - semCount.get(b));
    for (const s of semOrder) {
      const units = [...sems.get(s).entries()].sort((a, b) => (unitCount.get(a[0]) || 0) - (unitCount.get(b[0]) || 0));
      for (const [u, byLv] of units) {
        const lv = [2, 1, 0].filter(l => need[l] > 0 && byLv[l].length).sort((a, b) => need[b] - need[a])[0];
        if (lv === undefined) continue;
        got = byLv[lv].pop(); need[lv]--; semCount.set(s, semCount.get(s) + 1); unitCount.set(u, (unitCount.get(u) || 0) + 1);
        break;
      }
      if (got) break;
    }
    if (!got) break; // 남은 문제가 없음 (checkPack에서 미리 막음)
    picked.push(got);
  }
  return [2, 1, 0].flatMap(l => picked.filter(q => (q.lv ?? 1) === l));
}

// 복습 문제를 붙일 가구: 묶음을 고르게 돌며 한 번에 한 기물씩, 서로 다른 기물 n개 (한 기물에 최대 두 문항)
// slots: 묶음마다 기물 목록 [[a,b,c,d], [e,f], …] → 고른 기물 목록
export function reviewTargets(slots, n, shuffle) {
  const order = shuffle(slots.map((s, i) => i)), lists = slots.map(s => shuffle([...s]));
  const out = [];
  for (let round = 0; out.length < n && lists.some(l => l.length > round); round++)
    for (const b of order) if (out.length < n && lists[b][round] !== undefined) out.push(lists[b][round]);
  return out;
}
