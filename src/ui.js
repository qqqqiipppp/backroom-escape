// 문제 창 · 비밀번호 창 · 알림 (태블릿 기준: 버튼 64px 이상, 문제 글 24px 이상)
const panel = document.getElementById('panel');
let onKey = null; // PC 키보드 입력을 받을 함수

export const isOpen = () => panel.style.display === 'flex';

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

function open(title) {
  panel.innerHTML = '';
  panel.style.display = 'flex';
  const box = el('div', 'box');
  box.append(el('div', 'title', title));
  panel.append(box);
  return box;
}

function bottomButton(box, label, onClick) {
  const b = el('button', 'wide', label);
  b.onclick = () => { close(); onClick?.(); };
  box.append(b);
  return b;
}

// 숫자 키패드: 칸(labels)마다 값 입력. onSubmit(값 배열)
function keypad(box, labels, maxLen, onSubmit, autoNext = false) {
  const vals = labels.map(() => ''), fields = el('div', 'fields');
  let cur = 0;
  const fs = labels.map((lb, i) => {
    const f = el('div', 'field');
    f.dataset.unit = lb;
    f.onclick = () => { cur = i; render(); };
    fields.append(f);
    return f;
  });
  const render = () => fs.forEach((f, i) => { f.textContent = vals[i]; f.classList.toggle('on', i === cur); });
  const press = k => {
    if (k === '⌫') { if (!vals[cur] && autoNext && cur > 0) cur--; vals[cur] = vals[cur].slice(0, -1); }
    else if (k === '확인') return onSubmit(vals, () => { vals.fill(''); cur = 0; render(); });
    else if (vals[cur].length < maxLen) {
      vals[cur] += k;
      if (autoNext && vals[cur].length === maxLen && cur < vals.length - 1) cur++;
    }
    render();
  };
  const pad = el('div', 'pad');
  for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫']) {
    const b = el('button', 'key', k);
    b.onclick = () => press(k);
    pad.append(b);
  }
  const ok = el('button', 'key ok', '확인');
  ok.onclick = () => press('확인');
  pad.append(ok);
  box.append(fields, pad);
  onKey = e => {
    if (/^[0-9.]$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('⌫');
    else if (e.key === 'Enter') press('확인');
  };
  render();
}

// 문제 창. check(input) → 정답이면 보상 설명 문자열, 오답이면 null
// mode: dial(숫자 자물쇠 금고) | arrows(방향 자물쇠) | order(순서 버튼 판) | word(단어 자물쇠, wheels 필요)
//       | pictures(그림 걸기) | board(키패드·보기 버튼)
export function askQuestion(title, q, check, onClose, mode = 'board', wheels = null) {
  const box = open(title);
  box.append(el('div', 'q', q.q));
  if (q.img) { const im = el('img', 'qimg'); im.src = q.img; box.append(im); }
  const fb = el('div', 'fb');
  const area = el('div', 'area');
  box.append(area, fb);
  const submit = (input, reset) => {
    const reward = check(input);
    if (reward == null) {
      fb.className = 'fb no';
      fb.textContent = '다시 확인해 보세요.' + (q.hint ? `  힌트: ${q.hint}` : '');
      fb.classList.remove('shake'); void fb.offsetWidth; fb.classList.add('shake');
      reset?.();
      return;
    }
    area.remove();
    fb.className = 'fb yes';
    fb.textContent = `✔ ${mode === 'board' ? '정답!' : '열림!'} ${reward}`;
    if (q.explain) box.insertBefore(el('div', 'explain', q.explain), fb.nextSibling);
    closeBtn.textContent = '계속하기';
  };
  if (mode === 'dial') dials(area, String(q.answer).length, submit);
  else if (mode === 'word') wordWheels(area, wheels, submit);
  else if (mode === 'pictures') pictureHang(area, q.items, submit);
  else if (mode === 'arrows') arrows(area, q.options, submit);
  else if (mode === 'order') orderButtons(area, q.items, submit);
  else if (q.type === 'choice') {
    const g = el('div', 'choices');
    q.options.forEach((o, i) => {
      const b = el('button', 'choice', `${i + 1}. ${o}`);
      b.onclick = () => submit(i);
      g.append(b);
    });
    area.append(g);
    onKey = e => { const n = Number(e.key); if (n >= 1 && n <= q.options.length) submit(n - 1); };
  } else {
    const labels = q.type === 'multi' ? q.labels : [q.unit || ''];
    keypad(area, labels, 10, (vals, reset) => submit(q.type === 'multi' ? vals : vals[0], reset));
  }
  const closeBtn = bottomButton(box, '닫기', onClose);
}

// 숫자 자물쇠 금고: 다이얼마다 ▲▼를 누르거나 숫자를 위아래로 밀어서 돌림
function dials(area, n, submit) {
  const vals = Array(Math.max(2, n)).fill(0), row = el('div', 'dials');
  vals.forEach((_, i) => {
    const up = el('button', 'dbtn', '▲'), num = el('div', 'dnum', '0'), dn = el('button', 'dbtn', '▼');
    const turn = d => { vals[i] = (vals[i] + d + 10) % 10; num.textContent = vals[i]; };
    up.onclick = () => turn(1);
    dn.onclick = () => turn(-1);
    let sy = null;
    num.onpointerdown = e => { sy = e.clientY; num.setPointerCapture(e.pointerId); };
    num.onpointermove = e => { if (sy != null && Math.abs(e.clientY - sy) > 28) { turn(e.clientY < sy ? 1 : -1); sy = e.clientY; } };
    num.onpointerup = num.onpointercancel = () => (sy = null);
    const col = el('div', 'dial');
    col.append(up, num, dn);
    row.append(col);
  });
  const go = el('button', 'wide go', '열기');
  go.onclick = () => submit(vals.join(''));
  area.append(row, go);
  onKey = e => { if (e.key === 'Enter') go.onclick(); };
}

// 단어 자물쇠: 바퀴마다 보기 음절 6개를 ▲▼로 돌려 맞추고 열기
function wordWheels(area, wheels, submit) {
  const idx = wheels.map(() => 0), row = el('div', 'dials word');
  wheels.forEach((w, i) => {
    const up = el('button', 'dbtn', '▲'), face = el('div', 'dnum', w[0]), dn = el('button', 'dbtn', '▼');
    const turn = d => { idx[i] = (idx[i] + d + w.length) % w.length; face.textContent = w[idx[i]]; };
    up.onclick = () => turn(-1);
    dn.onclick = () => turn(1);
    const col = el('div', 'dial');
    col.append(up, face, dn);
    row.append(col);
  });
  const go = el('button', 'wide go', '열기');
  go.onclick = () => submit(wheels.map((w, i) => w[idx[i]]).join(''));
  area.append(row, go);
  onKey = e => { if (e.key === 'Enter') go.onclick(); };
}

// 그림 걸기: 카드를 누르면 빈 액자에 차례로 걸리고, 걸린 카드를 누르면 다시 내려옴. 다 걸고 확인
function pictureHang(area, items, submit) {
  const slots = items.map(() => null), frames = el('div', 'frames'), shelf = el('div', 'shelf');
  const go = el('button', 'wide go', '확인');
  const render = () => {
    frames.innerHTML = '';
    slots.forEach((it, k) => {
      const f = el('button', 'pframe' + (it == null ? ' empty' : ''), it == null ? `${k + 1}` : items[it]);
      f.onclick = () => { slots[k] = null; render(); };
      frames.append(f);
    });
    shelf.innerHTML = '';
    items.forEach((t, i) => {
      if (slots.includes(i)) return;
      const c = el('button', 'pcard', t);
      c.onclick = () => { slots[slots.indexOf(null)] = i; render(); };
      shelf.append(c);
    });
    go.disabled = slots.includes(null);
  };
  go.onclick = () => submit([...slots]); // 틀려도 걸어 둔 배치는 그대로 (02-objects.md)
  area.append(frames, shelf, go);
  render();
}

// 방향 자물쇠: 보기마다 화살표 키 하나. 정답 보기의 화살표를 누름
function arrows(area, options, submit) {
  const ARROWS = [['▲', 'up'], ['▶', 'right'], ['▼', 'down'], ['◀', 'left']];
  const cross = el('div', 'cross');
  options.forEach((o, i) => {
    const [a, pos] = ARROWS[i];
    const b = el('button', `arrow ${pos}`);
    b.append(el('span', 'ar', a), el('span', null, o));
    b.onclick = () => submit(i);
    cross.append(b);
  });
  cross.append(el('div', 'knob'));
  area.append(cross);
  const KEYS = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 };
  onKey = e => { if (KEYS[e.key] < options.length) submit(KEYS[e.key]); };
}

// 순서 버튼 판: 누른 순서대로 번호가 붙고, 다 누르면 채점. 틀리면 처음부터
function orderButtons(area, items, submit) {
  const picked = [], grid = el('div', 'order');
  const btns = items.map((t, i) => {
    const b = el('button', 'obtn');
    b.append(el('span', 'badge'), el('span', null, t));
    b.onclick = () => {
      if (picked.includes(i)) return;
      picked.push(i);
      b.classList.add('on');
      b.firstChild.textContent = picked.length;
      if (picked.length === items.length) submit([...picked], reset);
    };
    grid.append(b);
    return b;
  });
  const reset = () => { picked.length = 0; btns.forEach(b => { b.classList.remove('on'); b.firstChild.textContent = ''; }); };
  const again = el('button', 'wide', '처음부터 다시 누르기');
  again.onclick = reset;
  area.append(grid, again);
}

// 비밀번호 창: 한 칸에 숫자 하나. check(code) → 결과 문자열이 null이면 성공(창 닫힘)
export function askCode(title, len, hintText, check, onClose) {
  const box = open(title);
  box.append(el('div', 'q', hintText));
  const fb = el('div', 'fb');
  keypad(box, Array(len).fill(''), 1, (vals, reset) => {
    const msg = check(vals.join(''));
    if (msg == null) return;
    fb.className = 'fb no'; fb.textContent = msg; reset();
  }, true);
  box.append(fb);
  bottomButton(box, '닫기', onClose);
}

export function message(title, text, button = '확인', onClose, second) {
  const box = open(title);
  box.append(el('div', 'q', text));
  bottomButton(box, button, onClose);
  if (second) bottomButton(box, second[0], second[1]); // [글자, 누르면 할 일]
}

addEventListener('keydown', e => { if (isOpen() && onKey) { onKey(e); e.stopPropagation(); } }, true);
