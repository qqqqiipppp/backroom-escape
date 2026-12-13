// 시작 화면 두 단계: ① 학년 → 학기 → 과목 → 단원 → '이 단원으로 정하기' ② 테마 → 난이도 → 게임 시작 → 목표 확인 → 플레이
// (한 화면에 다 있으면 아이들이 단원을 안 보고 넘겨서 나눔)
// 게임(테마 모듈)은 '게임 시작'을 누른 뒤에만 불러옴. 시작 조건은 launch-state.js의 validate 한곳에서 검사.
import { loadCatalog, loadPack, unitLabel } from './catalog.js';
import { GAME_THEMES, themeById } from './themes/index.js';
import { parseUrl, choose, validate, validateUnit, gradeOptions, semOptions, subjectOptions, unitOptions, DIFF_IDS } from './launch-state.js';
import { plan, scopeOf, SCOPE_NAME } from './learning.js';

const DIFF_TEXT = { hard: ['어려워요', '어려운 문제가 많아요'], mid: ['할만해요', '보통 문제가 많아요'], easy: ['쉬워요', '쉬운 문제가 많아요'] };
const TOUCH = matchMedia('(pointer: coarse)').matches;
const $ = id => document.getElementById(id);
const startEl = $('start'), box = $('unitBox'), startBtn = $('startBtn'), whyEl = $('startWhy'), brief = $('brief');
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// 뒤로 가기로 돌아온 페이지(bfcache)는 이전 게임 상태가 살아 있으므로 새로 엶 → 다시 선택부터
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
if (!TOUCH) $('startHelp').innerHTML = 'WASD로 걷고 마우스로 둘러봐요. Shift를 누르면 달려요.<br>조사하기 E · 손전등 F · 인형 G';

const url = parseUrl(location.search, GAME_THEMES);
const fixed = url.pack; // QR 링크(?pack=)로 들어온 단원
let sel = { grade: null, sem: null, subject: null, unit: null, theme: url.theme, diff: url.diff };
const ctx = { catalog: null, catalogError: false, pack: null, packFor: null, packError: false, loading: false, themes: GAME_THEMES };
let badLink = false, packToken = 0, starting = false, session = null;
let step = 'unit'; // 'unit'(단원 고르기) → 'play'(테마·난이도). 주소에 단원이 있어도 항상 단원 확인부터

function syncUrl() { // 고른 값을 주소에 남김 (새로고침해도 고른 값만 남고 시작은 하지 않음)
  const q = new URLSearchParams();
  if (sel.unit) q.set('pack', sel.unit);
  if (sel.theme) q.set('theme', sel.theme);
  if (sel.diff) q.set('diff', sel.diff);
  if (url.seed && sel.unit === url.pack) q.set('seed', url.seed);
  history.replaceState(null, '', `${location.pathname}${q.size ? `?${q}` : ''}`);
}

async function loadAll() {
  ctx.catalog = null; ctx.catalogError = false; render();
  try { ctx.catalog = await loadCatalog(); } catch { ctx.catalogError = true; render(); return; }
  if (fixed) {
    const u = ctx.catalog.units.find(x => x.id === fixed);
    badLink = !u || !u.ready;
    if (!badLink) { sel = { ...sel, grade: u.grade, sem: u.sem, subject: u.subject, unit: u.id }; requestPack(u.id); return; }
  }
  render();
}
function requestPack(id) {
  const my = ++packToken; // 이전 요청 결과는 버림
  Object.assign(ctx, { loading: true, pack: null, packFor: null, packError: false }); render();
  loadPack(id).then(p => p, () => null).then(p => {
    if (my !== packToken) return;
    Object.assign(ctx, { loading: false, pack: p, packFor: id, packError: !p }); render();
  });
}
function pick(key, value) {
  if (starting) return;
  if (step === 'play' && !['theme', 'diff'].includes(key)) return; // 2단계에서는 테마·난이도만
  sel = choose(sel, key, value);
  if (key === 'unit') { if (value) requestPack(value); else { packToken++; Object.assign(ctx, { loading: false, pack: null, packFor: null, packError: false }); } }
  else if (key === 'grade' || key === 'sem' || key === 'subject') { packToken++; Object.assign(ctx, { loading: false, pack: null, packFor: null, packError: false }); }
  syncUrl(); render();
}

function selectHtml(key, label, opts, value, disabled) {
  return `<label>${label}<select data-k="${key}"${disabled ? ' disabled' : ''}><option value=""${value == null ? ' selected' : ''}>골라 주세요</option>` +
    opts.map(([v, t, off]) => `<option value="${v}"${String(v) === String(value) ? ' selected' : ''}${off ? ' disabled' : ''}>${esc(t)}</option>`).join('') + '</select></label>';
}
function render() {
  let h = '';
  if (ctx.catalogError) {
    h = '<div class="hd">단원 고르기</div><div class="warn">단원 목록을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.</div><button class="openUnit" data-act="retryAll">다시 시도</button>';
  } else if (!ctx.catalog) {
    h = '<div class="hd">단원 고르기</div><div class="now">단원 목록을 불러오는 중…</div>';
  } else if (fixed && badLink) {
    h = `<div class="hd">단원 고르기</div><div class="warn">링크의 단원(${esc(fixed)})을 찾을 수 없거나 아직 준비 중이에요.</div><a href="?" data-act="choose">단원 직접 고르기</a>`;
  } else {
    const U = ctx.catalog.units, selUnit = U.find(u => u.id === sel.unit);
    if (step === 'unit') { // ① 단원 고르기
      if (fixed) h += `<div class="step">1 / 2</div><div class="hd">선생님이 고른 단원</div><div class="now">${esc(unitLabel(U.find(u => u.id === fixed)))}</div>`;
      else {
        h += '<div class="step">1 / 2</div><div class="hd">어떤 단원 문제를 풀까요?</div>';
        h += selectHtml('grade', '학년', gradeOptions(U).map(g => [g, `${g}학년`]), sel.grade, false);
        h += selectHtml('sem', '학기', sel.grade ? semOptions(U, sel.grade).map(s => [s, s ? `${s}학기` : '1·2학기 통합']) : [], sel.sem, !sel.grade);
        h += selectHtml('subject', '과목', sel.sem != null ? subjectOptions(U, sel.grade, sel.sem).map(x => [x, x]) : [], sel.subject, sel.sem == null);
        h += selectHtml('unit', '단원', sel.subject ? unitOptions(U, sel.grade, sel.sem, sel.subject).map(u => [u.id, u.ready ? u.title : `${u.title} (준비 중)`, !u.ready]) : [], sel.unit, !sel.subject);
      }
      if (ctx.loading) h += '<div class="now small">문제를 불러오는 중…</div>';
      if (ctx.packError && ctx.packFor === sel.unit) h += `<div class="warn">이 단원 문제를 불러오지 못했어요.</div><button class="openUnit" data-act="retryPack">다시 시도</button>${fixed ? '<a href="?">단원 직접 고르기</a>' : ''}`;
      const vu = validateUnit(sel, ctx);
      h += `<button class="openUnit next" data-act="confirmUnit"${vu.ok ? '' : ' disabled'}>이 단원으로 정하기 ▶</button>`;
      if (fixed) h += '<a href="?">다른 단원 고르기</a>';
      h += '<a href="teacher.html">선생님: 단원 QR 만들기</a>';
    } else { // ② 테마·난이도
      h += `<div class="step">2 / 2</div><div class="picked"><span>고른 단원</span><b>${esc(unitLabel(selUnit))}</b><a href="#" data-act="back">단원 바꾸기</a></div>`;
      h += '<div class="hd2">테마</div><div class="opts">' + GAME_THEMES.map(t =>
        `<button class="opt${sel.theme === t.id ? ' on' : ''}" data-k="theme" data-v="${t.id}"${t.ready ? '' : ' disabled'}>${esc(t.name)}${t.ready ? '' : '<small>준비 중</small>'}</button>`).join('') + '</div>';
      const selTheme = themeById(sel.theme);
      if (selUnit && selTheme?.ready) { // 예상 문항 수 (테마·범위로 정해짐, 난이도와 무관)
        const P = plan(selTheme.id, scopeOf(selUnit));
        h += `<div class="now small">이번 판 교과 문제 <b>${P.total}개</b> · ${SCOPE_NAME[P.scope]} (메인 ${P.main} + 보조 ${P.sub}${P.review ? ` + 복습 ${P.review}` : ''})</div>`;
      }
      h += '<div class="hd2">난이도</div><div class="opts">' + DIFF_IDS.map(d =>
        `<button class="opt${sel.diff === d ? ' on' : ''}" data-k="diff" data-v="${d}"><b>${DIFF_TEXT[d][0]}</b><small>${DIFF_TEXT[d][1]}</small></button>`).join('') + '</div>';
    }
    if (url.invalid.length) h += `<div class="warn small">주소의 ${url.invalid.join('·')} 값이 올바르지 않아 비워 두었어요. 직접 골라 주세요.</div>`;
  }
  box.innerHTML = h;
  for (const s of box.querySelectorAll('select')) s.onchange = () => pick(s.dataset.k, s.value === '' ? null : s.dataset.k === 'unit' || s.dataset.k === 'subject' ? s.value : +s.value);
  for (const b of box.querySelectorAll('button.opt')) b.onclick = () => pick(b.dataset.k, b.dataset.v);
  box.querySelector('[data-act="retryAll"]')?.addEventListener('click', loadAll);
  box.querySelector('[data-act="retryPack"]')?.addEventListener('click', () => requestPack(sel.unit));
  box.querySelector('[data-act="confirmUnit"]')?.addEventListener('click', () => { if (validateUnit(sel, ctx).ok && !starting) { step = 'play'; render(); } });
  box.querySelector('[data-act="back"]')?.addEventListener('click', e => { e.preventDefault(); if (!starting) { step = 'unit'; render(); } });
  startEl.classList.toggle('stepUnit', step === 'unit'); // 1단계에서는 '게임 시작' 버튼을 숨김
  const v = step === 'unit' ? validateUnit(sel, ctx) : validate(sel, ctx);
  startBtn.disabled = step === 'unit' || !v.ok || starting;
  whyEl.textContent = starting ? '게임을 준비하는 중…' : step === 'unit' ? (v.ok ? '단원을 확인하고 「이 단원으로 정하기」를 눌러요.' : v.reason) : v.reason;
}

// 게임 시작: 버튼 비활성화와 같은 조건으로 다시 검사 (빠른 연속 누름·Enter도 여기서 막힘)
async function start() {
  if (starting || session || step !== 'play') return;
  const v = validate(sel, ctx);
  if (!v.ok) { render(); return; }
  starting = true; render();
  for (const el of box.querySelectorAll('select, button')) el.disabled = true;
  const theme = themeById(sel.theme), unit = ctx.catalog.units.find(u => u.id === sel.unit);
  const seed = (sel.unit === url.pack && url.seed) || (crypto.getRandomValues(new Uint32Array(1))[0] % 1e9) + 1;
  url.seed = seed; url.pack = sel.unit; syncUrl(); // '다시 하기'가 같은 단원·테마·난이도(·맵)로 돌아오도록
  try {
    const mod = await theme.load();
    session = await mod.create({ unitId: sel.unit, unitLabel: unitLabel(unit), pack: ctx.pack, gameTheme: theme.id, scope: scopeOf(unit), diff: sel.diff, seed });
  } catch (e) {
    console.error(e);
    whyEl.innerHTML = '게임을 불러오지 못했어요. <a href="">새로고침</a>해서 다시 시도해 주세요.';
    return; // 테마 모듈은 한 페이지에서 한 번만 만들 수 있어 새로고침으로 다시 시작
  }
  startEl.style.display = 'none';
  document.body.classList.add('ingame');
  session.onPause = () => showBrief('pause');
  showBrief('start');
}
startBtn.addEventListener('click', start);

// 목표 안내: 처음 시작할 때와 플레이 중 다시 볼 때. 확인 버튼을 눌러야 시작·복귀 (그동안 게임은 멈춰 있음)
let briefShownAt = 0, briefMode = null;
function showBrief(mode) {
  const t = themeById(sel.theme);
  briefMode = mode; briefShownAt = performance.now();
  brief.querySelector('.bt').textContent = mode === 'start' ? `${t.name} — 목표` : '잠깐 멈춤 — 목표';
  brief.querySelector('.bu').textContent = `${unitLabel(ctx.catalog.units.find(u => u.id === sel.unit))} · ${DIFF_TEXT[sel.diff][0]}`;
  const P = plan(t.id, scopeOf(ctx.catalog.units.find(u => u.id === sel.unit)));
  brief.querySelector('ul').innerHTML = [...t.goal, `교과 문제 ${P.total}개를 풀며 진행해요. 시간 제한은 없어요.`].map(g => `<li>${esc(g)}</li>`).join('');
  $('briefGo').textContent = mode === 'start' ? '확인하고 시작하기' : '계속하기';
  brief.hidden = false;
}
$('briefGo').addEventListener('click', () => {
  if (brief.hidden || performance.now() - briefShownAt < 400) return; // 앞의 누름이 이어져 바로 넘어가지 않게
  brief.hidden = true;
  if (briefMode === 'start') session.start(); else session.resume(); // 클릭 처리 안에서 불러야 PC 포인터 잠금이 됨
});
$('goalBtn').addEventListener('click', e => { e.stopPropagation(); if (session?.isPlaying()) session.pause(); });

loadAll();
