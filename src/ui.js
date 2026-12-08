// 창 UI (docs/design/04-ui.md): 1280×800 기준 800×624 창
// 공통 틀: 제목 + 닫기 / 구분선 / 문제 글 / 조작 영역 / 피드백 줄 / 아래 줄(정답판 · 주 버튼)
import { LETTERS, dots } from './game.js';

const panel = document.getElementById('panel'), boardEl = document.getElementById('board');
let onKey = null;          // PC 키보드 입력
export let onBoard = null; // 정답판 내용을 만들어 주는 함수 (main에서 설정)
export const setBoard = fn => (onBoard = fn);

export const isOpen = () => panel.style.display === 'flex' || boardEl.style.display === 'flex';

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
  if (!ok) { fb.classList.remove('shake'); void fb.offsetWidth; fb.classList.add('shake'); }
};

// ---------- 입력 부품 ----------
// 숫자 키패드 (칸 여러 개 가능). 반환: { vals, reset }
function keypad(area, labels, maxLen, autoNext = false) {
  const vals = labels.map(() => ''), row = el('div', 'kp');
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
    if (/^[0-9.]$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('←');
  };
  render();
  return { vals, reset: () => press('지움') };
}

// 눌러서 순서 매기기 (1단계 순서 문제, 2단계 순서 버튼 판). labels: 버튼 글자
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
// view: { choices?(단어 보기), dotted?(순서 항목에 점 무늬), lettered?(보기에 가나다라) }
// check(input) → { ok, next, reward } ; next() → 2단계 창 열기
export function askQuiz(title, q, view, check, onClose, next) {
  const w = frame(title, onClose, { step: view.twoStep ? '1/2 문제 풀기' : '문제 풀기' });
  w.body.append(el('div', 'q', q.q));
  const area = el('div', 'area');
  if (q.img) { const im = el('img', 'qimg'); im.src = q.img; area.append(im); }
  w.body.append(area);
  const done = r => {
    area.querySelectorAll('button').forEach(b => (b.disabled = true));
    feedback(w.fb, true, r.next ? '정답이에요! 정답판에 기록했어요. 이제 오브젝트를 조작해 단서를 얻어요.' : `정답이에요! ${r.reward}`);
    if (q.explain) w.fb.append(el('div', 'explain', q.explain));
    w.primary(r.next ? '2단계 조작하기' : '확인', () => { close(); r.next ? next() : onClose?.(); });
    onKey = e => { if (e.key === 'Enter') w.box.querySelector('.main').click(); };
  };
  const submit = (input, reset) => {
    const r = check(input);
    if (r.ok) return done(r);
    feedback(w.fb, false, '다시 확인해 보세요.' + (q.hint ? `  힌트: ${q.hint}` : ''));
    reset?.();
  };
  const opts = view.choices || (q.type === 'choice' && q.options);
  if (opts) {
    const g = el('div', 'choices');
    opts.forEach((o, i) => {
      const b = el('button', 'choice', `${view.lettered ? LETTERS[i] : i + 1}. ${o}`);
      b.onclick = () => submit(view.choices ? o : i);
      g.append(b);
    });
    area.append(g);
    onKey = e => { const n = Number(e.key); if (n >= 1 && n <= opts.length) submit(view.choices ? opts[n - 1] : n - 1); };
  } else if (q.type === 'order') {
    const p = orderPad(area, q.items.map((t, i) => view.dotted ? `${dots(i)}  ${t}` : t));
    w.primary('제출', () => p.full() ? submit([...p.picked], p.reset) : feedback(w.fb, false, '모두 순서대로 눌러 주세요.'));
    const again = el('button', 'ghost', '처음부터 다시 누르기');
    again.onclick = p.reset;
    area.append(again);
  } else {
    const k = keypad(area, q.type === 'multi' ? q.labels : [q.unit || ''], 10);
    w.primary('제출', () => submit(q.type === 'multi' ? [...k.vals] : k.vals[0], k.reset));
    const prev = onKey;
    onKey = e => (e.key === 'Enter' ? w.box.querySelector('.main').click() : prev(e));
  }
}

// ---------- 2단계: 조작 창 ----------
// mode: dial | keys | order | word | pictures. data: { q, wheels }
export function askAction(title, prompt, mode, data, check, onClose) {
  const w = frame(title, onClose, { step: '2/2 오브젝트 조작' });
  w.body.append(el('div', 'q', prompt));
  const area = el('div', 'area');
  w.body.append(area);
  const q = data.q;
  const submit = (input, reset, wrongText = '조작이 달라요. 정답판을 보고 다시 해 보세요.') => {
    const r = check(input);
    if (!r.ok) { feedback(w.fb, false, wrongText); reset?.(); return; }
    area.querySelectorAll('button').forEach(b => (b.disabled = true));
    area.classList.add('done'); // 끌기 조작(열쇠 등)도 멈춤
    feedback(w.fb, true, `열렸어요! ${r.reward}`);
    w.primary('확인', () => { close(); onClose?.(); });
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
  } else if (mode === 'keys') { // 열쇠 꾸러미 (06-keyring.md): 정답 글자 열쇠를 끌어(또는 눌러) 꽂고, 오른쪽으로 70px 밀어(또는 돌리기) 90° 돌림
    const wrap = el('div', 'keyring'), ring = el('div', 'ring'), lock = el('div', 'lock'), hole = el('div', 'hole'), hint = el('div', 'lockhint', '여기에 꽂으세요');
    lock.append(hole, hint);
    wrap.append(ring, lock);
    area.append(wrap);
    let inserted = null;
    const slots = [], keys = q.options.map((_, i) => {
      const slot = el('div', 'kslot'), k = el('div', 'rkey'), img = el('img');
      img.src = 'assets/icons/key-ring-key.png';
      img.draggable = false;
      k.append(img, el('span', 'tag', LETTERS[i]));
      slot.append(k);
      ring.append(slot);
      slots.push(slot);
      return k;
    });
    const turnBtn = w.primary('돌리기', () => turn());
    turnBtn.disabled = true;
    const putBack = () => { // 원래 자리로 (0.22초)
      if (inserted == null) return;
      const k = keys[inserted];
      k.classList.remove('in'); k.style.transform = '';
      slots[inserted].append(k);
      inserted = null;
      turnBtn.disabled = true;
      hint.textContent = '여기에 꽂으세요';
    };
    const insert = i => { putBack(); inserted = i; keys[i].classList.add('in'); hole.append(keys[i]); turnBtn.disabled = false; hint.textContent = '오른쪽으로 밀기 →'; };
    const turn = () => {
      if (inserted == null) return;
      const k = keys[inserted];
      k.style.transform = 'rotate(90deg)';
      submit(inserted, () => { // 다른 열쇠: 20°에서 막히고 흔들린 뒤 원래 걸이로
        k.style.transform = 'rotate(20deg)';
        k.classList.remove('wiggle'); void k.offsetWidth; k.classList.add('wiggle');
        setTimeout(putBack, 460);
      }, '이 열쇠는 돌아가지 않아요. 정답판을 다시 보세요.');
    };
    keys.forEach((k, i) => {
      let sx = 0, sy = 0, moved = false, drag = false;
      k.onpointerdown = e => { sx = e.clientX; sy = e.clientY; moved = false; drag = true; k.setPointerCapture(e.pointerId); };
      k.onpointermove = e => {
        if (!drag) return;
        const dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.hypot(dx, dy) > 8) { moved = true; if (k.parentNode !== hole) lock.classList.add('drop'); }
        if (k.parentNode === hole) k.style.transform = `rotate(${Math.max(0, Math.min(70, dx)) / 70 * 90}deg)`; // 0~70px → 0~90°
        else k.style.transform = `translate(${dx}px, ${dy}px)`;
      };
      k.onpointerup = k.onpointercancel = e => {
        if (!drag) return;
        drag = false;
        lock.classList.remove('drop');
        if (k.parentNode === hole) {
          if (e.clientX - sx >= 70) turn(); else k.style.transform = ''; // 70px 전에 떼면 원래 각도
          return;
        }
        k.style.transform = '';
        const r = lock.getBoundingClientRect();
        const onLock = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        if (!moved || onLock) insert(i); // 8px 안에서 떼면 누르기 → 꽂힘
      };
    });
    onKey = e => { const n = Number(e.key); if (n >= 1 && n <= keys.length) insert(n - 1); else if (e.key === 'Enter') turn(); };
  } else if (mode === 'order') { // 점 무늬 버튼을 순서대로
    const p = orderPad(area, q.items.map((_, i) => dots(i)), 'obtn dotbtn');
    w.primary('확인', () => (p.full() ? submit([...p.picked], p.reset) : feedback(w.fb, false, '버튼을 모두 순서대로 눌러 주세요.')));
  } else if (mode === 'pictures') { // 카드를 빈 액자에 걸기 (틀려도 배치 유지)
    const slots = q.items.map(() => null), frames = el('div', 'frames'), shelf = el('div', 'shelf');
    const render = () => {
      frames.innerHTML = '';
      slots.forEach((it, k) => {
        const f = el('button', 'pframe' + (it == null ? ' empty' : ''), it == null ? `${k + 1}` : q.items[it]);
        f.onclick = () => { slots[k] = null; render(); };
        frames.append(f);
      });
      shelf.innerHTML = '';
      q.items.forEach((t, i) => {
        if (slots.includes(i)) return;
        const c = el('button', 'pcard', t);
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
    const msg = check(k.vals.join(''));
    if (msg) { feedback(w.fb, false, msg); k.reset(); }
  });
  const prev = onKey;
  onKey = e => (e.key === 'Enter' ? w.box.querySelector('.main').click() : prev(e));
}

// 스토리 쪽지 읽기 창 (05-D: 680×440)
export function storyNote(n, total, text, onClose) {
  const w = frame(`스토리 쪽지 ${n}/${total}`, onClose, { board: false });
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
export function message(title, text, button = '확인', onClick, second) {
  const w = frame(title, second ? second[1] : onClick, { board: false });
  w.body.append(el('div', 'q', text));
  w.primary(button, () => { close(); onClick?.(); });
  if (second) w.x.textContent = second[0];
}

// 결과 화면 (탈출 성공 · ENERGY 소진). stats: [[이름, 값], ...]
export function result(kind, title, text, stats, button, onClick) {
  panel.innerHTML = '';
  panel.style.display = 'flex';
  onKey = null;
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

// 정답판: 지금 창 위에 겹쳐 열고, 돌아가면 아래 창의 입력이 그대로 남음
export function openBoard() {
  const rows = onBoard ? onBoard() : [];
  boardEl.innerHTML = '';
  boardEl.style.display = 'flex';
  const box = el('div', 'box'), head = el('div', 'head'), body = el('div', 'body'), foot = el('div', 'foot');
  const x = el('button', 'x', '닫기');
  const back = () => (boardEl.style.display = 'none');
  x.onclick = back;
  head.append(el('div', 'title', '정답판'), x);
  body.append(el('div', 'desc', '문제에서 확인한 정답과 모은 단서를 다시 볼 수 있어요.'));
  const table = el('div', 'rows');
  table.append(Object.assign(el('div', 'row hdr'), { innerHTML: '<span>방</span><span>확인한 정답</span><span>모은 단서</span>' }));
  for (const r of rows) {
    const d = el('div', 'row');
    d.append(el('span', null, r.room), el('span', 'ans', r.answer), el('span', 'dig', r.digit));
    table.append(d);
  }
  body.append(table);
  const b = el('button', 'main', '돌아가기');
  b.onclick = back;
  foot.append(el('span'), b);
  box.append(head, el('div', 'rule'), body, foot);
  boardEl.append(box);
}

addEventListener('keydown', e => {
  if (boardEl.style.display === 'flex') { if (e.key === 'Escape' || e.key === 'Enter') boardEl.style.display = 'none'; e.stopPropagation(); return; }
  if (panel.style.display === 'flex' && onKey) { onKey(e); e.stopPropagation(); }
}, true);
