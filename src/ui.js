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
export function askQuestion(title, q, check, onClose) {
  const box = open(title);
  box.append(el('div', 'q', q.q));
  if (q.img) { const im = el('img', 'qimg'); im.src = q.img; box.append(im); }
  const fb = el('div', 'fb');
  const area = el('div');
  box.append(area, fb);
  const submit = (input, reset) => {
    const reward = check(input);
    if (reward == null) {
      fb.className = 'fb no';
      fb.textContent = '다시 생각해 봐요.' + (q.hint ? `  힌트: ${q.hint}` : '');
      reset?.();
      return;
    }
    area.remove();
    fb.className = 'fb yes';
    fb.textContent = `정답! ${reward}`;
    if (q.explain) box.insertBefore(el('div', 'explain', q.explain), fb.nextSibling);
    closeBtn.textContent = '계속하기';
  };
  if (q.type === 'choice') {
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

export function message(title, text, button = '확인', onClose) {
  const box = open(title);
  box.append(el('div', 'q', text));
  bottomButton(box, button, onClose);
}

addEventListener('keydown', e => { if (isOpen() && onKey) { onKey(e); e.stopPropagation(); } }, true);
