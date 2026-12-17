// 창 UI (docs/design/04-ui.md): 1280×800 기준 800×624 창
// 공통 틀: 제목 + 닫기 / 구분선 / 문제 글 / 조작 영역 / 피드백 줄 / 아래 줄(정답판 · 주 버튼)
import { LETTERS, answerText, clues } from './game.js';
import { sfx } from './sound.js';
import { isCorrect } from './questions.js';

const panel = document.getElementById('panel'), boardEl = document.getElementById('board');
let onKey = null;          // PC 키보드 입력
let pendingReveal = null;  // 오답을 다 고른 뒤 정답을 알려 줄 때 main이 넣는 안내 (markRevealed)
export const markRevealed = (note = '') => { pendingReveal = note; };
export let onBoard = null; // 정답판 내용을 만들어 주는 함수 (main에서 설정)
export const setBoard = fn => (onBoard = fn);
export const setGameBoard = (game, labels) => setBoard(() => boardData(game, labels));

export const isOpen = () => panel.style.display === 'flex' || boardEl.style.display === 'flex';
export const isArmorQuizOpen = () => panel.style.display === 'flex' && panel.firstElementChild?.classList.contains('armorQuiz');

export function close() {
  panel.style.display = 'none';
  panel.innerHTML = '';
  onKey = null;
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

// 공통 창. 반환: { body, fb, primary(label, fn), done(label, fn) }
function frame(title, onClose, { board = true, step = null } = {}) {
  panel.innerHTML = '';
  panel.style.display = 'flex';
  onKey = null;
  const box = el('div', 'box'), head = el('div', 'head'), body = el('div', 'body'), fb = el('div', 'fb'), foot = el('div', 'foot');
  const x = el('button', 'x', '닫기');
  x.onclick = () => { close(); onClose?.(); };
  const tt = el('div', 'tt');
  tt.append(el('div', 'title', title));
  if (step) tt.append(el('div', 'step', step)); // 검수 01: 1/2 문제 풀기 · 2/2 오브젝트 조작
  head.append(tt, x);
  if (board) {
    const b = el('button', 'side', '정답판');
    b.onclick = openBoard;
    foot.append(b);
  } else foot.append(el('span'));
  box.append(head, el('div', 'rule'), body, fb, foot);
  panel.append(box);
  let main = null;
  const primary = (label, fn) => {
    main?.remove();
    main = el('button', 'main', label);
    main.onclick = fn;
    foot.append(main);
    return main;
  };
  return { box, body, fb, primary, x };
}

const feedback = (fb, ok, text) => {
  fb.className = `fb ${ok ? 'yes' : 'no'}`;
  fb.textContent = `${ok ? '✓' : '×'} ${text}`;
  ok ? sfx.right() : sfx.wrong();
  if (!ok) { fb.classList.remove('shake'); void fb.offsetWidth; fb.classList.add('shake'); }
};

// ---------- 입력 부품 ----------
// 숫자 키패드 (칸 여러 개 가능). 반환: { vals, reset }
function keypad(area, labels, maxLen, autoNext = false) {
  const vals = labels.map(() => ''), row = el('div', 'kp');
  if (autoNext) row.classList.add('passcode');
  const fields = el('div', 'fields');
  let cur = 0;
  const fs = labels.map((lb, i) => {
    const f = el('div', 'field');
    f.dataset.unit = lb;
    f.onclick = () => { cur = i; render(); };
    fields.append(f);
    return f;
  });
  const render = () => fs.forEach((f, i) => { f.textContent = vals[i]; f.classList.toggle('on', i === cur && labels.length > 1); });
  const press = k => {
    if (k === '←') { if (!vals[cur] && autoNext && cur > 0) cur--; vals[cur] = vals[cur].slice(0, -1); }
    else if (k === '지움') { vals.fill(''); cur = 0; }
    else if (vals[cur].length < maxLen) {
      vals[cur] += k;
      if (autoNext && vals[cur].length === maxLen && cur < vals.length - 1) cur++;
    }
    render();
  };
  const pad = el('div', 'pad');
  for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', maxLen > 1 ? '.' : '지움', '0', '←']) {
    const b = el('button', 'key', k);
    b.onclick = () => press(k);
    pad.append(b);
  }
  const left = el('div', 'kpleft');
  left.append(fields);
  if (maxLen > 1) { const c = el('button', 'clear', '지움'); c.onclick = () => press('지움'); left.append(c); }
  row.append(left, pad);
  area.append(row);
  onKey = e => {
    if (/^[0-9]$/.test(e.key) || (!autoNext && e.key === '.')) press(e.key);
    else if (e.key === 'Backspace') press('←');
  };
  render();
  return { vals, reset: () => press('지움') };
}

// 눌러서 순서 매기기 (1단계 순서 문제, 2단계 순서 버튼 판). labels: 버튼 글자
const BOOK_COLORS = ['#8b3a3a', '#2f5d62', '#6b4f8a', '#b07a2a', '#3f6b3a', '#4a5a8c']; // 책 표지 색
function orderPad(area, labels, cls = 'obtn') {
  const picked = [], grid = el('div', 'order');
  const btns = labels.map((t, i) => {
    const b = el('button', cls);
    b.append(el('span', 'badge'), el('span', 'lbl', t));
    b.onclick = () => {
      if (picked.includes(i)) return;
      picked.push(i);
      b.classList.add('on');
      b.firstChild.textContent = picked.length;
    };
    grid.append(b);
    return b;
  });
  area.append(grid);
  const reset = () => { picked.length = 0; btns.forEach(b => { b.classList.remove('on'); b.firstChild.textContent = ''; }); };
  return { picked, reset, full: () => picked.length === labels.length };
}

// ---------- 1단계: 문제 창 ----------
// view: { choices?(단어 보기), lettered?(보기에 가나다라) }
// check(input) → { ok, next, reward } ; next() → 2단계 창 열기
export function askQuiz(title, q, view, check, onClose, next) {
  const w = frame(title, onClose, { step: view.twoStep ? '1/2 문제 풀기' : '문제 풀기' });
  w.body.append(el('div', q.q.length > 70 ? 'q long' : 'q', q.q));
  const area = el('div', 'area');
  if (q.img) { const im = el('img', 'qimg'); im.src = q.img; area.append(im); }
  w.body.append(area);
  const done = r => {
    area.querySelectorAll('button').forEach(b => (b.disabled = true));
    const rv = pendingReveal; pendingReveal = null;
    const head = rv != null ? `정답은 ‘${answerLabel()}’이에요. ${rv}` : '정답이에요!'; // 오답을 다 고른 뒤 정답 알려 줌
    if (rv != null) area.querySelectorAll('button.choice')[rightIndex()]?.classList.add('rightChoice');
    feedback(w.fb, true, r.next ? `${head} 정답판에 적어 두었어요. 이제 장치에 답을 옮겨 넣어 열어요.` : `${head} ${r.reward}`);
    if (q.explain) w.fb.append(el('div', 'explain', q.explain));
    // r.then = [버튼 글자, 이어서 열 창] (복습 문제처럼 같은 자리에서 이어지는 다음 단계)
    w.primary(r.next ? '2단계: 장치 열기' : r.then ? r.then[0] : '확인', () => { close(); r.next ? next() : r.then ? r.then[1]() : onClose?.(); });
    onKey = e => { if (e.key === 'Enter') w.box.querySelector('.main').click(); };
  };
  const opts = view.choices || (q.type === 'choice' && q.options);
  const rightIndex = () => (view.choices ? opts.indexOf(q.answer) : q.answer);
  const answerLabel = () => `${view.lettered ? LETTERS[rightIndex()] : rightIndex() + 1}. ${opts[rightIndex()]}`;
  const submit = (input, reset, btn) => {
    const r = check(input);
    if (r.ok) return done(r);
    if (view.endOnWrong && opts) {
      const buttons = area.querySelectorAll('button.choice');
      buttons.forEach(b => { b.disabled = true; });
      buttons[rightIndex()]?.classList.add('rightChoice');
      btn?.classList.add('triedChoice');
      feedback(w.fb, false, `정답은 ‘${answerLabel()}’이에요. ${r.message || ''}`.trim());
      if (q.explain) w.fb.append(el('div', 'explain', q.explain));
      const next = w.primary('확인', () => { close(); onClose?.(); });
      onKey = e => { if (e.key === 'Enter') next.click(); };
      return;
    }
    if (btn) { btn.disabled = true; btn.classList.add('triedChoice'); } // 고른 오답은 다시 누르지 않게
    feedback(w.fb, false, '다시 생각해 봐요.' + (q.hint ? `  힌트: ${q.hint}` : ''));
    reset?.();
  };
  if (opts) {
    const g = el('div', 'choices');
    opts.forEach((o, i) => {
      const b = el('button', 'choice', `${view.lettered ? LETTERS[i] : i + 1}. ${o}`);
      b.onclick = () => submit(view.choices ? o : i, null, b);
      g.append(b);
    });
    area.append(g);
    onKey = e => { const n = Number(e.key); const b = g.children[n - 1]; if (n >= 1 && n <= opts.length && !b.disabled) submit(view.choices ? opts[n - 1] : n - 1, null, b); };
  } else if (q.type === 'order') {
    const p = orderPad(area, q.items);
    w.primary('정답 확인', () => p.full() ? submit([...p.picked], p.reset) : feedback(w.fb, false, '모두 순서대로 눌러요.'));
    const again = el('button', 'ghost', '처음부터 다시 누르기');
    again.onclick = p.reset;
    area.append(again);
  } else {
    const k = keypad(area, q.type === 'multi' ? q.labels : [q.unit || ''], 10);
    const qimg = area.querySelector('.qimg'), left = area.querySelector('.kpleft');
    if (qimg && left) left.prepend(qimg); // 그림은 입력 칸 위(왼쪽 칸)에: 키패드가 창 밖으로 밀리지 않게
    w.primary('정답 확인', () => submit(q.type === 'multi' ? [...k.vals] : k.vals[0], k.reset));
    const prev = onKey;
    onKey = e => (e.key === 'Enter' ? w.box.querySelector('.main').click() : prev(e));
  }
}


export function askExhibitQuiz({ title, credit, quiz, onPass, onClose }) {
  function render() {
    const w = frame(title, onClose, { board: false, step: `맞힌 문제 ${quiz.correct}/2` });
    if (credit) w.body.append(el('p', 'explain', credit));
    const [question, options] = quiz.question;
    w.body.append(el('div', question.length > 70 ? 'q long' : 'q', question));
    const choices = el('div', 'choices');
    const buttons = options.map((option, index) => {
      const button = el('button', 'choice', `${index + 1}. ${option}`);
      button.type = 'button';
      button.onclick = () => submit(index);
      return button;
    });
    choices.append(...buttons);
    w.body.append(choices);

    let submitted = false;
    function submit(index) {
      if (submitted) return;
      submitted = true;
      const result = quiz.answer(index);
      buttons.forEach((button, i) => {
        button.disabled = true;
        if (options[i] === result.solution) button.classList.add('rightChoice');
        else if (i === index) button.classList.add('triedChoice');
      });
      w.box.querySelector('.step').textContent = `맞힌 문제 ${result.correct}/2`;
      const text = result.passed ? onPass() : result.right
        ? '정답이에요! 한 문제 더 맞혀 보세요.'
        : `정답은 ‘${result.solution}’이에요. 새 문제에 도전해 봐요.`;
      feedback(w.fb, result.right, text);
      if (result.explain) w.fb.append(el('div', 'explain', result.explain));
      const next = result.passed
        ? w.primary('확인', () => { close(); onClose?.(); })
        : w.primary(result.right ? '다음 문제' : '새 문제', render);
      onKey = event => { if (event.key === 'Enter') next.click(); };
    }
    onKey = event => {
      const i = Number(event.key) - 1;
      if (Number.isInteger(i) && i >= 0 && i < buttons.length) buttons[i].click();
    };
  }
  render();
}

export function askArmorQuiz(questions, { onClose, onPass, onRetry }) {
  const title = '갑옷 아저씨 · 상식 퀴즈', pass = 2;
  let score = 0, rewardColor = null;
  const finish = () => { close(); onClose(); };
  function quizFrame(step) {
    const w = frame(title, onClose, { board: false, step });
    w.box.classList.add('armorQuiz');
    w.fb.setAttribute('aria-live', 'polite');
    return w;
  }
  function showScore() {
    const w = quizFrame('결과');
    w.body.append(el('div', 'q', questions.length + '문제 중 ' + score + '문제를 맞혔어요.'));
    if (rewardColor) {
      w.body.append(el('div', 'armorReward ' + rewardColor, (rewardColor === 'blue' ? '파랑' : '분홍') + ' 토벌봉을 받았어요!'),
        el('div', 'q long', '괴물 앞에서 봉 끝이 보이면 밀어내기를 눌러요. 한 번 쓰면 3초 뒤에 다시 쓸 수 있어요.'));
    } else {
      w.body.append(el('div', 'q long', '2문제 이상 맞히면 토벌봉을 받을 수 있어요. 다른 문제에 도전해 봐요.'));
    }
    const next = rewardColor ? w.primary('계속 탐색', finish) : w.primary('다시 도전', onRetry);
    onKey = e => {
      if (e.repeat) return;
      if (e.key === 'Enter') { e.preventDefault(); next.click(); }
      if (e.key === 'Escape') finish();
    };
  }
  function showQuestion(index) {
    const q = questions[index];
    const w = quizFrame(String(index + 1) + ' / ' + questions.length + ' 문제');
    const choices = el('div', 'choices');
    const buttons = [];
    let next = null;
    function submit(choice) {
      if (next) return;
      const correct = isCorrect(q, choice);
      if (correct) score++;
      buttons.forEach(b => { b.disabled = true; });
      buttons[q.answer].classList.add('rightChoice');
      feedback(w.fb, correct, correct ? '정답이에요!' : '정답은 ‘' + q.options[q.answer] + '’입니다.');
      if (q.explain) w.fb.append(el('div', 'explain', q.explain));
      const last = index + 1 === questions.length;
      if (last && score >= pass) rewardColor = onPass();
      next = w.primary(last ? '결과 보기' : '다음 문제', () => last ? showScore() : showQuestion(index + 1));
    }
    q.options.forEach((option, i) => {
      const b = el('button', 'choice', String(i + 1) + '. ' + option);
      b.onclick = () => submit(i);
      buttons.push(b);
      choices.append(b);
    });
    w.body.append(el('div', 'q', q.q), choices);
    onKey = e => {
      if (e.repeat) return;
      if (e.key === 'Escape') finish();
      if (e.key === 'Enter' && next) { e.preventDefault(); next.click(); }
      const choice = Number(e.key) - 1;
      if (buttons[choice]) { e.preventDefault(); buttons[choice].click(); }
    };
  }
  showQuestion(0);
}

// ---------- 2단계: 조작 창 ----------
// mode: dial | keys | order | word | pictures. data: { q, wheels }
export function askAction(title, prompt, mode, data, check, onClose) {
  const w = frame(title, onClose, { step: '2/2 장치 열기' });
  w.body.append(el('div', 'q', prompt));
  const area = el('div', 'area');
  w.body.append(area);
  const q = data.q;
  const submit = (input, reset, wrongText = '장치가 열리지 않아요. 정답판을 보고 다시 해 봐요.') => {
    const r = check(input);
    if (!r.ok) { feedback(w.fb, false, wrongText); reset?.(); return; }
    area.querySelectorAll('button').forEach(b => (b.disabled = true));
    area.classList.add('done'); // 끌기 조작(열쇠 등)도 멈춤
    feedback(w.fb, true, `열렸어요! ${r.reward}`);
    w.primary(r.then ? r.then[0] : '확인', () => { close(); r.then ? r.then[1]() : onClose?.(); });
  };
  if (mode === 'dial' || mode === 'word') { // 다이얼 · 글자 바퀴
    const faces = mode === 'dial' ? Array.from({ length: Math.max(2, String(q.answer).length) }, () => [...'0123456789']) : data.wheels;
    const idx = faces.map(() => 0), row = el('div', `dials m-${mode}`);
    faces.forEach((f, i) => {
      const up = el('button', 'dbtn', '▲'), num = el('div', 'dnum', f[0]), dn = el('button', 'dbtn', '▼');
      const turn = d => { idx[i] = (idx[i] + d + f.length) % f.length; num.textContent = f[idx[i]]; };
      up.onclick = () => turn(mode === 'dial' ? 1 : -1);
      dn.onclick = () => turn(mode === 'dial' ? -1 : 1);
      let sy = null; // 위아래로 밀어서 돌리기
      num.onpointerdown = e => { sy = e.clientY; num.setPointerCapture(e.pointerId); };
      num.onpointermove = e => { if (sy != null && Math.abs(e.clientY - sy) > 28) { turn(e.clientY < sy ? 1 : -1); sy = e.clientY; } };
      num.onpointerup = num.onpointercancel = () => (sy = null);
      const col = el('div', 'dial');
      col.append(up, num, dn);
      row.append(col);
    });
    area.append(row);
    w.primary('열기', () => submit(faces.map((f, i) => f[idx[i]]).join('')));
    onKey = e => { if (e.key === 'Enter') w.box.querySelector('.main').click(); };
  } else if (mode === 'keys') { // 열쇠 따기: 맞는 열쇠가 꽂혀 좌우로 흔들림 → 금색 칸(딸깍)에 있을 때 누르면 열림. 3번 놓치면 괴물
    const ZONE = [56, 70], PERIOD = 1700; // 각도(°): 0~70 왕복, 금색 칸에 약 0.5초 머묾
    const wrap = el('div', 'pick'), key = el('div', 'pkey'), img = el('img'), tag = el('span', 'tag', LETTERS[q.answer]);
    const pop = el('div', 'pop', '딸깍!'), bar = el('div', 'pbar'), gold = el('i', 'gold'), ptr = el('b', 'ptr');
    img.src = 'assets/icons/key-ring-key.png';
    img.draggable = false;
    key.append(img, tag);
    gold.style.left = `${(ZONE[0] / ZONE[1]) * 100}%`; // 바늘이 금색 칸에 있을 때 = 딸깍
    bar.append(gold, ptr);
    wrap.append(key, pop);
    area.append(wrap, bar);
    const t0 = performance.now();
    const angle = t => 35 + 35 * Math.sin(((t - t0) / PERIOD) * 2 * Math.PI);
    const inZone = t => angle(t) >= ZONE[0];
    wrap.__inZone = () => inZone(performance.now()); // 검증용
    let misses = 0, done = false, wasHot = false;
    const loop = () => {
      if (done || !wrap.isConnected) return;
      const now = performance.now(), hot = inZone(now);
      key.style.transform = `rotate(${angle(now)}deg)`;
      ptr.style.left = `${(angle(now) / ZONE[1]) * 100}%`;
      wrap.classList.toggle('hot', hot);
      if (hot && !wasHot) sfx.click(); // 딸깍
      wasHot = hot;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    const tap = () => {
      if (done) return;
      if (inZone(performance.now())) {
        done = true;
        key.style.transform = 'rotate(90deg)';
        sfx.clack();
        pop.textContent = '철컥!';
        wrap.classList.add('hot');
        submit(q.answer);
        return;
      }
      misses++;
      wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake');
      if (misses >= 3) { misses = 0; sfx.rattle(); data.onMiss?.(); feedback(w.fb, false, '자물쇠가 크게 덜컹했어요! 괴물이 소리를 들었을지도 몰라요.'); }
      else feedback(w.fb, false, `놓쳤어요. 바늘이 금색 칸에 있을 때 눌러요. (${misses}/3)`);
    };
    wrap.onpointerdown = tap;
    bar.onpointerdown = tap;
    w.primary('돌리기', tap);
    onKey = e => { if (e.key === 'Enter' || e.key === ' ') tap(); };
  } else if (mode === 'wires') { // 전선 잇기: 플러그를 끌어 정답 글자 단자에 꽂기. 틀린 단자는 불꽃, 3번 틀리면 괴물
    const box = el('div', 'wires'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const cable = document.createElementNS('http://www.w3.org/2000/svg', 'path'), plug = el('div', 'plug'), lamp = el('div', 'lamp');
    const col = el('div', 'terms');
    svg.append(cable);
    const terms = q.options.map((t, i) => {
      const b = el('div', 'term'); b.dataset.i = i;
      b.append(el('b', '', LETTERS[i]), el('span', '', t), el('i', 'hole'));
      col.append(b);
      return b;
    });
    box.append(svg, el('div', 'src'), lamp, plug, col);
    area.append(box);
    let misses = 0, done = false, at = null; // at: 플러그 위치(상자 기준 px), null이면 제자리
    const home = () => ({ x: 74, y: box.clientHeight / 2 });
    const draw = () => {
      const p = at || home(), s = { x: 34, y: box.clientHeight / 2 };
      plug.style.left = `${p.x}px`; plug.style.top = `${p.y}px`;
      cable.setAttribute('d', `M${s.x},${s.y} C${s.x + 90},${s.y + 70} ${p.x - 90},${p.y + 70} ${p.x - 30},${p.y}`);
    };
    requestAnimationFrame(draw);
    const k = () => box.getBoundingClientRect().width / box.offsetWidth || 1; // 화면 배율
    const local = e => { const r = box.getBoundingClientRect(); return { x: (e.clientX - r.left) / k(), y: (e.clientY - r.top) / k() }; };
    const hit = e => terms.find(b => { const r = b.getBoundingClientRect(); return e.clientX >= r.left - 20 && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
    let drag = false;
    box.onpointerdown = e => { if (done) return; drag = true; try { box.setPointerCapture(e.pointerId); } catch {} at = local(e); draw(); terms.forEach(b => b.classList.remove('spark')); };
    box.onpointermove = e => { if (!drag || done) return; at = local(e); draw(); const h = hit(e); terms.forEach(b => b.classList.toggle('near', b === h)); };
    box.onpointerup = box.onpointercancel = e => {
      if (!drag || done) return;
      drag = false; terms.forEach(b => b.classList.remove('near'));
      const h = hit(e);
      if (!h) { at = null; draw(); return; }
      const i = +h.dataset.i, hr = h.querySelector('.hole').getBoundingClientRect(), br = box.getBoundingClientRect();
      at = { x: (hr.left - br.left + hr.width / 2) / k(), y: (hr.top - br.top + hr.height / 2) / k() }; draw();
      if (i === q.answer) { done = true; h.classList.add('on'); lamp.classList.add('on'); sfx.clack(); submit(i); return; }
      h.classList.add('spark'); sfx.wrong();
      setTimeout(() => { if (!done) { at = null; draw(); } }, 450);
      misses++;
      if (misses >= 3) { misses = 0; sfx.rattle(); data.onMiss?.(); feedback(w.fb, false, '불꽃이 크게 튀었어요! 괴물이 소리를 들었을지도 몰라요.'); }
      else feedback(w.fb, false, `찌직! 다른 단자예요. 정답판을 다시 봐요. (${misses}/3)`);
    };
    box.__connect = i => { // 검증용: i번 단자에 꽂기
      const r = terms[i].getBoundingClientRect(), c = { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 1 };
      box.onpointerdown({ ...c, clientX: box.getBoundingClientRect().left + 74 * k() }); box.onpointerup(c);
    };
  } else if (mode === 'pictures' || mode === 'order') { // 카드를 빈 액자에 걸기 / 책을 책꽂이에 꽂기 (틀려도 배치 유지)
    const books = mode === 'order', slots = q.items.map(() => null);
    const frames = el('div', books ? 'frames bookshelf' : 'frames'), shelf = el('div', books ? 'shelf pile' : 'shelf');
    const look = (b, i) => { if (books) b.style.setProperty('--c', BOOK_COLORS[i % BOOK_COLORS.length]); return b; };
    const render = () => {
      frames.innerHTML = '';
      slots.forEach((it, k) => {
        const f = look(el('button', (books ? 'pframe book' : 'pframe') + (it == null ? ' empty' : ''), it == null ? `${k + 1}` : q.items[it]), it);
        f.onclick = () => { slots[k] = null; render(); };
        frames.append(f);
      });
      shelf.innerHTML = '';
      q.items.forEach((t, i) => {
        if (slots.includes(i)) return;
        const c = look(el('button', books ? 'pcard book' : 'pcard', t), i);
        c.onclick = () => { slots[slots.indexOf(null)] = i; render(); };
        shelf.append(c);
      });
      w.box.querySelector('.main').disabled = slots.includes(null);
    };
    area.append(frames, shelf);
    w.primary('확인', () => submit([...slots]));
    render();
  }
}

// 비밀번호 4칸. check(code) → 오류 문장 또는 null(성공)
export function askCode(title, len, text, check, onClose) {
  const w = frame(title, onClose);
  w.body.append(el('div', 'q', text));
  const area = el('div', 'area');
  w.body.append(area);
  const k = keypad(area, Array(len).fill(''), 1, true);
  w.primary('탈출하기', () => {
    if (k.vals.includes('')) return feedback(w.fb, false, `${len}칸을 모두 채워 주세요.`);
    const msg = check(k.vals.join(''));
    if (msg) { feedback(w.fb, false, msg); k.reset(); }
  });
  const prev = onKey;
  onKey = e => (e.key === 'Enter' ? w.box.querySelector('.main').click() : prev(e));
}

// 스토리 쪽지 읽기 창 (05-D: 680×440)
export function storyNote(n, total, text, onClose) {
  const w = frame(`이야기 쪽지 ${n}/${total}`, onClose, { board: false });
  w.box.classList.add('note');
  w.body.append(el('div', 'paper', text));
  w.primary('확인', () => { close(); onClose?.(); });
}

// 응원 쪽지 (생쥐 보상): 본문 28px + 실제 회복 줄
export function cheerNote(text, gainText, onClose) {
  const w = frame('응원 쪽지', onClose, { board: false });
  w.box.classList.add('note');
  w.body.append(el('div', 'paper', text), el('div', 'heal', gainText));
  w.primary('확인', () => { close(); onClose?.(); });
}

// 짧은 안내 창. second: [글자, 할 일]
export function chooseFloor(up, depart, cancel) {
  const w = frame(up ? '이동 봉 · 지하 세탁실' : '이동 봉 · 1층 주방', cancel, { board: false });
  w.box.classList.add('transit');
  const go = w.primary(up ? '↑ 주방으로 올라가기' : '↓ 지하로 내려가기', () => { close(); depart(); });
  onKey = e => {
    if (e.repeat) return;
    if (e.key === (up ? 'ArrowUp' : 'ArrowDown')) { e.preventDefault(); go.click(); }
    if (e.key === 'Escape') w.x.click();
  };
}

export function message(title, text, button = '확인', onClick, second) {
  const w = frame(title, second ? second[1] : onClick, { board: false });
  w.body.append(el('div', 'q', text));
  w.primary(button, () => { close(); onClick?.(); });
  if (second) w.x.textContent = second[0];
}

// 결과 화면 (탈출 성공 · 하트 소진). stats: [[이름, 값], ...]
export function result(kind, title, text, stats, button, onClick) {
  panel.innerHTML = '';
  panel.style.display = 'flex';
  onKey = null;
  kind === 'win' ? sfx.win() : sfx.lose();
  const box = el('div', `box result ${kind}`);
  box.append(el('div', 'mark', kind === 'win' ? '✓' : '!'), el('div', 'rtitle', title));
  if (text) box.append(el('div', 'rtext', text));
  if (stats) {
    const s = el('div', 'stats');
    for (const [k, v] of stats) { const c = el('div', 'stat'); c.append(el('small', null, k), el('b', null, v)); s.append(c); }
    box.append(s);
  }
  const b = el('button', 'main', button);
  b.onclick = () => { close(); onClick(); };
  box.append(b);
  panel.append(box);
}

// 정답판은 문제 창을 그대로 두고 그 위에 열어 입력값을 보존한다.
function boardData(game, { roomName, objectName, ticketPieces }) {
  const isTicket = Boolean(ticketPieces);
  const slots = clues(game).sort((a, b) => a.no - b.no).map(o => ({
    no: o.no,
    place: o.solved ? roomName(o) : '',
    value: o.solved ? (isTicket ? ticketPieces[o.no - 1] : String(o.digit)) : null,
  }));

  const entries = [];
  for (const o of game.objects) {
    if (!o.question || (!o.answered && !o.review?.answered)) continue;
    const name = o.kind === 'clue' ? `단서 ${o.no}번 문제` : objectName(o);
    const label = `${roomName(o)} · ${name}`;
    if (o.answered) entries.push({ label, value: answerText(o) });
    const review = o.review;
    if (review?.answered) {
      const mode = review.mode === 'keys' ? 'quiz' : review.mode;
      entries.push({ label: `${label} · 복습`, value: answerText({ ...review, mode }) });
    }
  }
  return { isTicket, slots, entries };
}

function appendClues(scroller, { isTicket, slots }) {
  const section = el('section', isTicket ? 'board-tickets' : 'board-codes');
  const head = el('div', 'board-clue-head');
  const foundCount = slots.filter(slot => slot.value !== null).length;
  head.append(
    el('h3', null, isTicket ? '기차표 조각' : '탈출 단서'),
    el('span', 'board-count', `${slots.length}개 중 ${foundCount}개 발견`),
  );
  const guide = isTicket
    ? '조각을 모아 서울역에서 승차권을 받아요.'
    : '출구에서 1번부터 차례대로 입력해요.';
  const list = el('ol', slots.length === 6 ? 'board-clues six' : 'board-clues');
  for (const slot of slots) {
    const found = slot.value !== null;
    const card = el('li', found ? 'board-clue found' : 'board-clue');
    card.append(
      el('span', 'board-clue-no', `${slot.no}번`),
      el('strong', 'board-clue-value', found ? slot.value : '—'),
      el('span', 'board-clue-place', found ? slot.place : '미발견'),
    );
    list.append(card);
  }
  section.append(head, el('p', 'board-guide', guide), list);
  scroller.append(section);
}

function appendAnswers(scroller, entries) {
  const section = el('section', 'board-answers');
  section.append(el('h3', null, '확인한 문제 정답'));
  if (!entries.length) {
    section.append(el('p', 'board-empty', '아직 기록된 정답이 없어요.'));
  } else {
    const list = el('ul', 'board-list');
    for (const entry of entries) {
      const row = el('li', 'board-answer');
      row.append(el('span', null, entry.label), el('strong', null, entry.value));
      list.append(row);
    }
    section.append(list);
  }
  scroller.append(section);
}

let boardOpener = null;
function closeBoard() {
  boardEl.style.display = 'none';
  boardOpener?.focus({ preventScroll: true });
  boardOpener = null;
}

export function openBoard() {
  if (!onBoard || boardEl.style.display === 'flex') return;
  const data = onBoard();
  const sheet = el('section', 'board-sheet');
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-labelledby', 'board-heading');

  const header = el('header', 'board-head');
  const title = el('h2', null, '정답판');
  title.id = 'board-heading';
  header.append(title);

  const scroller = el('div', 'board-scroll');
  scroller.tabIndex = 0;
  scroller.setAttribute('role', 'group');
  scroller.setAttribute('aria-label', '단서와 문제 정답');
  if (Array.isArray(data)) { // 이전 버전 테마 모듈이 브라우저에 캐시돼 있을 때도 정답과 단서를 표시한다.
    const entries = data.filter(row => row.answer !== '아직 안 풀었어요').map(row => ({
      label: row.digit && row.digit !== '?' ? `${row.room} · ${row.digit}` : row.room,
      value: row.answer,
    }));
    appendAnswers(scroller, entries);
  } else {
    appendClues(scroller, data);
    appendAnswers(scroller, data.entries);
  }

  const footer = el('footer', 'board-foot');
  const back = el('button', 'board-back', panel.style.display === 'flex' ? '이전 화면으로 돌아가기' : '탐색 계속하기');
  back.type = 'button';
  back.onclick = closeBoard;
  footer.append(back);

  sheet.append(header, scroller, footer);
  boardOpener = document.activeElement;
  boardEl.replaceChildren(sheet);
  boardEl.style.display = 'flex';
  scroller.focus({ preventScroll: true });
}

addEventListener('keydown', e => {
  if (boardEl.style.display === 'flex') {
    e.stopImmediatePropagation();
    if (e.key === 'Escape' || e.key === 'Enter') {
      e.preventDefault();
      closeBoard();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const back = boardEl.querySelector('.board-back');
      const target = document.activeElement === back ? boardEl.querySelector('.board-scroll') : back;
      target.focus();
    }
    return;
  }
  if (panel.style.display === 'flex' && onKey) { onKey(e); e.stopPropagation(); }
}, true);
