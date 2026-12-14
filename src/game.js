// 한 판의 진행: 단서 방 → 비밀번호 숫자, 열쇠 방 → 열쇠, 최종 방 → 열쇠 + 비밀번호로 탈출
import { makeRng } from './maze.js';
import { isCorrect, modeFor } from './questions.js';
import { THEMES, CLUE_THEMES } from './rooms.js';
import { plan as learningPlan, drawQuestions, reviewTargets, checkPack } from './learning.js';

export const MAX_HEARTS = 5; // 하트 5개, 반 개(0.5) 단위로 줄고 늚
// 단어 자물쇠 오답 음절 후보 (정답 글자와 겹치지 않는 것을 고름)
const SYLLABLES = [...'가각사형둔삼정원변직수점선면도분초예평행비율약배합차곱몫길넓이높'];

// 학생이 고르는 난이도 (사용자 요청 12-10): [쉬움(lv0), 레벨1, 레벨2] 비율
export const DIFF = {
  hard: { label: '어려워요', ratio: [0.2, 0.5, 0.3] },
  mid: { label: '할만해요', ratio: [0.35, 0.5, 0.15] },
  easy: { label: '쉬워요', ratio: [0.7, 0.3, 0] },
};
// list에서 n개를 비율대로 고름. 어떤 수준이 모자라면 가까운 수준에서 채움. 어려운 문제부터 앞에 오게 돌려줌
export function pickByLevel(list, n, ratio, shuffle) {
  const by = [0, 1, 2].map(l => shuffle(list.filter(q => (q.lv ?? 1) === l)));
  const want = ratio.map(r => Math.round(r * n));
  want[1] += n - want.reduce((a, b) => a + b, 0);
  const take = want.map((w, l) => Math.min(w, by[l].length));
  let short = n - take.reduce((a, b) => a + b, 0);
  const near = { 0: [1, 2], 1: [0, 2], 2: [1, 0] };
  for (const l of [2, 0, 1]) for (const k of near[l]) { // 모자란 수준의 이웃에서 빌려 옴
    const miss = Math.min(want[l] - Math.min(want[l], by[l].length), short);
    if (miss <= 0) break;
    const add = Math.min(miss, by[k].length - take[k]);
    take[k] += add; short -= add; want[l] -= add;
  }
  return [2, 1, 0].flatMap(l => by[l].slice(0, take[l]));
}

// 문제 팩: { main: [...], sub: [...] } — main은 방의 메인 오브젝트, sub는 가구. (예전 { questions }는 둘 다에 씀)
// diff(hard·mid·easy)가 있고 문제에 lv가 있으면, 한 판 문제를 비율대로 뽑아 어려운 것부터 메인 오브젝트에 줌
// opts = { gameTheme, scope } (2단계: 문항 수는 learning.js의 테마·범위 설정에서 정함, 방 수와 무관)
export function setupGame(lv, pack, seed, diff, opts = {}) {
  const P = learningPlan(opts.gameTheme || 'attic', opts.scope || 'unit');
  const src = questionSource(pack, seed, diff, P);
  const { rnd, shuffle, ask, nextMain, nextSub } = src;
  const themes = shuffle([...CLUE_THEMES]);
  let no = 0;
  const objects = [];
  lv.rooms.forEach((r, room) => {
    if (r.type === 'start') return;
    const o = { id: objects.length, room, kind: r.type, x: r.x + r.w / 2, y: r.y + r.h / 2, solved: false };
    if (r.type !== 'final') {
      ask(o, nextMain());
      o.theme = r.type === 'key' ? 'bathroom' : themes[no % themes.length];
      if (r.type === 'key' && o.mode === 'keys' && rnd() < 0.5) o.look = 'wires';
    }
    if (r.type === 'clue') {
      o.no = ++no;
      o.digit = Math.floor(rnd() * 10);
      // 같은 조작 방식이라도 모습을 바꿔 다양하게: 키패드 문제 → 받침대·액자 뒤 쪽지·숨은 포스터, 순서(4개 이하) → 버튼 판·그림 걸기
      if (o.mode === 'board') o.look = ['board', 'frame', 'poster'][Math.floor(rnd() * 3)];
      if (o.mode === 'order' && o.question.items.length <= 4 && rnd() < 0.5) o.look = 'pictures';
    }
    objects.push(o);
    if (o.theme) THEMES[o.theme].furniture.forEach((f, slot) => { // 가구: 2단계로 풀면 재료가 나옴
      const fo = { id: objects.length, room, kind: 'furniture', theme: o.theme, slot, name: f.name, item: f.item[0], solved: false };
      ask(fo, nextSub());
      if (fo.mode === 'keys' && rnd() < 0.5) fo.look = 'wires'; // 고르기 문제: 열쇠 따기와 전선 잇기를 섞음
      objects.push(fo);
    });
  });
  // 학습 묶음 ↔ 맵 기물 대응표: 단서 묶음 = 단서 번호 순 방, 마지막 = 최종 준비(열쇠 방). 기물 수가 설정과 맞아야 함
  const mains = [...objects.filter(o => o.kind === 'clue').sort((a, b) => a.no - b.no), ...objects.filter(o => o.kind === 'key')];
  const bundles = mains.map((m, i) => ({ id: `b${i + 1}`, main: m.id, subs: objects.filter(f => f.kind === 'furniture' && f.room === m.room).map(f => f.id) }));
  return finishGame(objects, bundles, P, src);
}

// 테마가 묶음 배치를 직접 주는 경우 (house 등): spec = [{ room, main: {kind:'clue'|'key', ...}, subs: [{...}, ...] }, ...] (묶음 순서 = 단서 번호, 마지막 = 최종 준비)
export function setupGameFrom(spec, pack, seed, diff, opts = {}) {
  const P = learningPlan(opts.gameTheme, opts.scope || 'unit');
  const src = questionSource(pack, seed, diff, P);
  const { rnd, ask, nextMain, nextSub } = src;
  const objects = [], bundles = [];
  let no = 0;
  spec.forEach((b, i) => {
    const o = { ...b.main, id: objects.length, room: b.room, solved: false };
    ask(o, nextMain());
    if (o.kind === 'clue') { o.no = ++no; o.digit = Math.floor(rnd() * 10); }
    objects.push(o);
    const subs = b.subs.map(f => { const fo = { ...f, id: objects.length, room: b.room, kind: 'furniture', solved: false }; ask(fo, nextSub()); objects.push(fo); return fo.id; });
    bundles.push({ id: `b${i + 1}`, main: o.id, subs });
  });
  return finishGame(objects, bundles, P, src);
}

// 한 판 문제 공급: 계획한 총량을 한 번에 뽑아 메인·보조·복습으로 나눔
function questionSource(pack, seed, diff, P) {
  const rnd = makeRng((seed ^ 0x9e3779b9) >>> 0);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pool = list => { const qs = shuffle([...list]); let i = 0; return () => qs[i++ % qs.length]; }; // 모자라면 다시 사용
  let nextMain, nextSub, nextReview;
  const all = [...(pack.main || pack.questions || []), ...(pack.sub || [])];
  if (DIFF[diff] && all.length && all.every(q => q.lv !== undefined)) {
    // 계획한 총량(메인 + 기본 보조 + 복습)을 한 번에 뽑음: 맵 배치와 무관하게 같은 팩·난이도·시드면 같은 문제
    const chk = checkPack(pack, P);
    if (!chk.ok) throw new Error(chk.reason);
    const picked = drawQuestions(pack, P.total, DIFF[diff].ratio, shuffle);
    if (picked.length < P.total) throw new Error(`문제가 모자라요: ${picked.length}/${P.total}`);
    const mainQs = picked.slice(0, P.main), rest = shuffle(picked.slice(P.main));
    const subQs = rest.slice(0, P.sub), reviewQs = rest.slice(P.sub);
    let mi = 0, si = 0, ri = 0;
    shuffle(mainQs);
    nextMain = () => mainQs[mi++]; nextSub = () => subQs[si++]; nextReview = () => reviewQs[ri++];
  } else { // 레벨 정보가 없는 옛 팩: 예전처럼 모자라면 다시 씀 (복습 없음)
    nextMain = pool(pack.main || pack.questions); nextSub = pool(pack.sub || pack.questions); nextReview = () => null;
  }
  const ask = (o, q) => {
    o.question = q;
    o.mode = modeFor(q);
    if (o.mode === 'word') { // 글자 바퀴마다 정답 1 + 오답 5 (02-objects.md)
      const ans = [...String(q.answer)];
      o.wheels = ans.map(ch => shuffle([ch, ...shuffle(SYLLABLES.filter(s => s !== ch)).slice(0, 5)]));
      // 1단계 문제 창은 보기에서 고름: 문제 팩에 options가 없으면 바퀴 글자로 오답 3개를 만듦
      o.choices = q.options ? [...q.options] : shuffle([ans.join(''), ...[1, 2, 3].map(k => {
        const w = [...ans], p = (k - 1) % w.length;
        w[p] = o.wheels[p][(o.wheels[p].indexOf(w[p]) + k) % 6];
        return w.join('');
      })]);
    }
  };
  return { rnd, shuffle, ask, nextMain, nextSub, nextReview };
}

// 묶음 대응표 검사 · 복습 배정 · 암호
function finishGame(objects, bundles, P, { shuffle, ask, nextReview }) {
  if (bundles.length !== P.main || bundles.some((b, i) => b.subs.length !== P.bundles[i])) throw new Error('맵 기물 수가 학습 묶음 설정과 달라요.');
  bundles.forEach(b => { objects[b.main].bundle = b.id; for (const id of b.subs) objects[id].bundle = b.id; });
  // 복습: 통합 팩이면 기본 보조 기물 중 서로 다른 P.review개에 문제 하나씩 더 (같은 창에서 기본 조작 뒤 이어 풂)
  for (const id of reviewTargets(bundles.map(b => b.subs), P.review, shuffle)) {
    const q = nextReview();
    if (!q) continue;
    const view = {}; ask(view, q); // 보기·조작 방식 계산 (복습은 문제 창에서 바로 답함)
    objects[id].review = { question: q, mode: view.mode, choices: view.choices, answered: false };
  }
  const code = objects.filter(o => o.kind === 'clue').sort((a, b) => a.no - b.no).map(o => o.digit).join('');
  return { objects, code, bundles, plan: P, items: new Set(), flags: new Set(), escaped: false, wrong: 0, hearts: MAX_HEARTS, shield: 0 };
}

// 2단계 진행: 1단계(문제 창)에서 맞히면 정답판에 기록(answered),
// 2단계(조작 창)에서 그 답을 오브젝트 방식으로 넣으면 풀림(solved). 키패드 받침대(board)는 1단계로 끝.
export const needsAction = o => o.mode !== 'board';

// 메인 오브젝트는 같은 방 가구를 다 열고 재료를 주워 받침에 모아야 봉인이 풀림 (08-rooms-furniture.md)
export const furnitureOf = (game, o) => game.objects.filter(f => f.kind === 'furniture' && (o.bundle && f.bundle ? f.bundle === o.bundle : f.room === o.room)); // 묶음 기준 (다락방은 방 = 묶음)
export const sealed = (game, o) => o.kind !== 'furniture' && furnitureOf(game, o).some(f => !f.picked);
// 열린 가구에서 재료 줍기 (한 번만). 반환: 주웠으면 true
export function pick(game, f) {
  if (f.kind !== 'furniture' || !f.solved || f.picked) return false;
  f.picked = true;
  return true;
}

// 객관식(보기 고르기): 서로 다른 오답을 보기 수 - 1개 고르면 남은 하나가 정답이므로 정답을 알려 주고 풀린 것으로 처리 (revealed → 하트 1개는 각 main이 처리) (12-14)
// 숫자·순서·여러 칸 입력 문제는 해당 없음. 기본 문제와 복습 문제는 따로 셈
function missAll(game, holder, q, choices, input) {
  game.wrong++;
  const n = choices ? choices.length : q.type === 'choice' ? q.options.length : 0;
  if (n < 2) return false;
  (holder.missed ||= new Set()).add(String(input));
  return holder.missed.size >= n - 1;
}
export function answer(game, o, input) {
  if (o.solved || !o.question || sealed(game, o)) return null;
  let revealed = false;
  if (!o.baseDone) {
    if (!o.answered) {
      if (!isCorrect(o.question, input)) { if (!missAll(game, o, o.question, o.choices, input)) return { ok: false, stage: 1 }; revealed = true; }
      o.answered = true;
      if (needsAction(o)) return { ok: true, stage: 1, next: true, revealed };
    } else if (!isCorrect(o.question, input)) return { ok: false, stage: 2 }; // 옮겨 넣다 실수: 틀린 횟수에 넣지 않음
    o.baseDone = true;
    if (o.review) return { ok: true, review: true, revealed }; // 기본 조작 끝 → 같은 창에서 복습 문제 (재료는 복습까지 맞혀야)
  } else { // 복습 문제: 오답 규칙은 같음, 추가 조작 없음
    if (!isCorrect(o.review.question, input)) { if (!missAll(game, o.review, o.review.question, o.review.choices, input)) return { ok: false, stage: 'review' }; revealed = true; }
    o.review.answered = true;
  }
  o.solved = true;
  if (o.kind === 'furniture') return { ok: true, reward: { type: 'part', item: o.item }, revealed };
  if (o.kind === 'clue') return { ok: true, reward: { type: 'digit', no: o.no, digit: o.digit }, revealed };
  const it = o.tool || 'key'; // 최종 준비 기물이 주는 도구 (다락방 열쇠, 집 잠금 해제 도구)
  game.items.add(it);
  return { ok: true, reward: { type: 'item', item: it }, revealed };
}

// 정답판에 적히는 답 (조작 창에서 그대로 옮겨 넣을 수 있는 모양)
export const LETTERS = ['가', '나', '다', '라'];
export function answerText(o) {
  const q = o.question;
  if (!o.answered) return '아직 안 풀었어요';
  if (o.mode === 'keys') return `${LETTERS[q.answer]} 열쇠 (${q.options[q.answer]})`;
  if (q.type === 'order') return q.answer.map(i => q.items[i]).join(' → ');
  if (q.type === 'choice') return `${q.answer + 1}번 (${q.options[q.answer]})`;
  if (q.type === 'multi') return q.answer.map((a, i) => `${a}${q.labels[i]}`).join(', ');
  return `${[].concat(q.answer)[0]}${q.unit ? ' ' + q.unit : ''}`;
}

export const clues = game => game.objects.filter(o => o.kind === 'clue');
// 교과 문항 진도 (단서 수와 따로): 맞힌 기본 문제 + 맞힌 복습 문제 / 계획한 총량
export const progress = game => ({
  done: game.objects.reduce((n, o) => n + (o.answered ? 1 : 0) + (o.review?.answered ? 1 : 0), 0),
  total: game.plan?.total ?? game.objects.filter(o => o.question).length,
});

// 탈출 시도: 'need-key' | 'need-clues' | 'wrong' | 'escaped'
// 단서 4개를 다 모아야 비밀번호를 넣을 수 있음 (오입력 벌칙이 없어 남은 자리를 찍어 맞히는 것을 막음)
// 탈출 조건은 테마 설정(plan.exit)을 따름: 필요한 아이템·진행 표시(NPC 등)·암호. 암호는 문자열로 비교(앞자리 0 보존)
export function tryExit(game, code) {
  const ex = game.plan?.exit || { items: ['key'], flags: [], code: true };
  for (const it of ex.items) if (!game.items.has(it)) return it === 'key' ? 'need-key' : `need-item:${it}`;
  if (!clues(game).every(o => o.solved)) return 'need-clues';
  for (const f of ex.flags) if (!game.flags?.has(f)) return `need-flag:${f}`;
  if (ex.code && String(code) !== game.code) return 'wrong'; // 교과 문제가 아니므로 틀린 횟수에 넣지 않음
  game.escaped = true;
  return 'escaped';
}

// 보상 (복도 상식 퀴즈·쥐덫): 하트가 모자라면 하트 1개, 가득이면 쉴드(최대 1개). 반환: 'heart' | 'shield' | null(둘 다 가득)
export function reward(game) {
  if (game.hearts < MAX_HEARTS) { game.hearts = Math.min(MAX_HEARTS, game.hearts + 1); return 'heart'; }
  if (!game.shield) { game.shield = 1; return 'shield'; }
  return null;
}
// 괴물에게 닿음(하트 1개) · 먼지 괴물(반 개). 쉴드가 있으면 쉴드가 대신 막음 → 남은 하트 (0이면 게임 오버)
export function hurt(game, amount = 1) {
  if (game.shield) { game.shield = 0; return game.hearts; }
  game.hearts = Math.max(0, game.hearts - amount);
  return game.hearts;
}
