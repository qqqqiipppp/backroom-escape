// 망태 탈출 미니게임 화면 (그리기·입력만, 규칙은 sack.js)
// 순서: 조작 방식 고르기(태블릿: 기울이기/버튼, PC: 시작) → 7초 흔들기 → 결과 1초 → onEnd('win'|'lose')
// 기울이기는 버튼을 누른 순간 권한을 요청하고, 센서 값이 실제로 들어온 뒤부터 시간을 셈. 거부·미지원·값 없음 → 바로 버튼 조작
import { SACK, makeSack, startSack, feedSack, tickSack, nextSide } from './sack.js';

export function createSackUI({ touch, makeTilt, sfx, onEnd }) {
  let root = null, s = null, mode = null, phase = 'off', endT = 0, shownT = -1;
  const $ = sel => root.querySelector(sel);
  const tilt = makeTilt(reason => toButtons(reason === 'denied' ? '기울기 권한이 없어 버튼으로 흔들어요.' : '기울기 센서를 쓸 수 없어 버튼으로 흔들어요.'));

  function build() {
    root = document.createElement('div');
    root.id = 'sack';
    root.innerHTML = `<canvas></canvas><div class="sk wood">
      <div class="st">망태할배에게 붙잡혔어요!</div>
      <div class="ss">망태 안에 들어왔어요. 망태를 좌우로 흔들어 빠져나가요!</div>
      <div class="choose"></div>
      <div class="play">
        <div class="dirs"><b class="l">◀</b><div class="bar"><i></i></div><b class="r">▶</b></div>
        <div class="time"></div><div class="guide"></div>
        <div class="tb"><button class="bl">◀ 왼쪽</button><button class="sw"></button><button class="br">오른쪽 ▶</button></div>
      </div>
      <div class="res"></div></div>`;
    document.body.append(root);
    const hold = (sel, v) => $(sel).addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); push(v); });
    hold('.bl', -1); hold('.br', 1);
    $('.sw').addEventListener('click', e => { e.stopPropagation(); mode === 'tilt' ? toButtons() : useTilt(); });
  }
  // 대나무 망태 속: 틈새 바깥 불빛 + 엇갈려 엮은 대나무 살 + 가장자리 어둡게 (한 번만 그림)
  function paint() {
    const c = $('canvas'), w = c.width = Math.round(innerWidth), h = c.height = Math.round(innerHeight), g = c.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#ffe8a8'); sky.addColorStop(1, '#c98c40');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const band = Math.round(Math.min(w, h) / 10), gap = Math.max(5, Math.round(band * 0.2)), R = Math.hypot(w, h), step = band + gap;
    const strip = (x, y0, len, dark) => {
      const gr = g.createLinearGradient(x, 0, x + band, 0);
      gr.addColorStop(0, '#2a1709'); gr.addColorStop(0.45, dark ? '#5e3b1c' : '#6e4825'); gr.addColorStop(1, '#24140a');
      g.fillStyle = gr; g.fillRect(x, y0, band, len);
      g.strokeStyle = 'rgba(18,9,3,.28)'; g.lineWidth = 1;
      for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x + band * k / 4, y0); g.lineTo(x + band * k / 4, y0 + len); g.stroke(); }
    };
    for (const [dir, dark] of [[1, false], [-1, true]]) {
      g.save(); g.translate(w / 2, h / 2); g.rotate(dir * Math.PI / 4);
      let i = 0;
      for (let x = -R; x < R; x += step, i++) {
        if (dir > 0) { strip(x, -R, 2 * R, dark); continue; }
        let j = 0; // 두 번째 방향은 한 칸씩 위·아래로 엇갈려 엮음
        for (let y = -R; y < R; y += step, j++) if ((i + j) % 2 === 0) strip(x, y - gap / 2, step + gap, dark);
      }
      g.restore();
    }
    const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, R / 2);
    v.addColorStop(0, 'rgba(20,10,4,.15)'); v.addColorStop(1, 'rgba(10,5,2,.88)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
  }

  function open() {
    if (!root) build();
    paint();
    s = makeSack(); mode = null; phase = 'pick'; endT = 0; shownT = -1;
    root.className = 'on sk-pick';
    $('.choose').innerHTML = '';
    const btn = (text, fn, main) => { const b = document.createElement('button'); b.textContent = text; if (main) b.className = 'main'; b.addEventListener('click', e => { e.stopPropagation(); fn(); }); $('.choose').append(b); };
    if (touch) { btn('기울여서 흔들기', useTilt, true); btn('버튼으로 흔들기', () => toButtons()); }
    else btn('시작하기 (스페이스)', () => begin('keys'), true);
    addEventListener('keydown', onKey, true);
    sfx.grumble?.();
  }
  const begin = m => {
    mode = m || mode;
    if (phase === 'pick' || phase === 'wait') { phase = 'play'; root.classList.remove('sk-pick'); startSack(s); }
    s.paused = false; draw();
  };
  function useTilt() { // 사용자 입력(버튼) 안에서 권한 요청 → 값이 들어오면 시작
    mode = 'tilt';
    if (phase === 'pick') { phase = 'wait'; root.classList.remove('sk-pick'); }
    else s.paused = true; // 흔들던 중 바꿈: 센서 준비 동안 시간 멈춤
    tilt.start(); draw();
  }
  function toButtons(msg) {
    tilt.stop();
    if (phase === 'off' || phase === 'end') return;
    mode = touch ? 'touch' : 'keys';
    begin(); if (msg) $('.guide').textContent = msg;
    shownT = msg ? 2.2 : -1;
  }
  function push(v) {
    if (phase !== 'play' || mode === 'tilt') return;
    if (feedSack(s, v)) swung();
  }
  const swung = () => { sfx.sackSwing?.(); $('canvas').style.transform = `rotate(${s.side * 1.6}deg) scale(1.05)`; };
  function onKey(e) {
    if (phase === 'off') return;
    e.stopPropagation(); // 미니게임 동안 게임 단축키 막음
    if (e.repeat) return;
    if (phase === 'pick' && !touch && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); begin('keys'); return; }
    if (phase === 'end' && !touch && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); close(); return; }
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') push(-1);
    if (e.code === 'KeyD' || e.code === 'ArrowRight') push(1);
  }
  function draw() {
    const tiltOn = mode === 'tilt';
    root.classList.toggle('sk-tilt', tiltOn);
    $('.bar i').style.width = `${Math.round(s.gauge * 100)}%`;
    $('.time').textContent = phase === 'wait' || s.paused ? '센서를 준비하고 있어요…' : `남은 시간 ${Math.ceil(s.t)}초`;
    const want = nextSide(s);
    $('.l').classList.toggle('go', want <= 0); $('.r').classList.toggle('go', want >= 0);
    if (shownT < 0) $('.guide').textContent = tiltOn ? '태블릿을 좌우로 기울여 탈출하세요!' : touch ? '◀ ▶ 버튼을 번갈아 눌러 탈출하세요!' : 'A·D 키나 ← → 키를 번갈아 눌러 탈출하세요!';
    $('.sw').textContent = tiltOn ? '버튼으로 하기' : '기울여서 하기';
    $('.sw').style.display = touch ? '' : 'none';
  }
  // 매 프레임 (main 루프). 반환: 진행 중이면 true
  function step(dt) {
    if (phase === 'off') return false;
    if (phase === 'end') {
      if (touch && (endT -= dt) <= 0) close(); // PC는 '계속하기'(스페이스)를 눌러야 닫음 → 그 입력으로 마우스 시점 다시 잠금
      return true;
    }
    if (phase === 'wait' && tilt.ready) begin();
    if (phase === 'play' && mode === 'tilt' && s.paused && tilt.ready) s.paused = false;
    if (phase === 'play' && mode === 'tilt' && tilt.ready && feedSack(s, tilt.value)) swung();
    tickSack(s, dt);
    if (shownT > 0 && (shownT -= dt) <= 0) shownT = -1;
    if (phase !== 'pick') draw();
    if (s.done) {
      phase = 'end'; endT = SACK.show; tilt.stop();
      root.classList.add('sk-end');
      $('.res').textContent = s.done === 'win' ? '망태에서 탈출했어요!' : '빠져나오지 못했어요…';
      if (!touch) { const b = document.createElement('button'); b.className = 'main'; b.textContent = '계속하기 (스페이스)'; b.addEventListener('click', e => { e.stopPropagation(); close(); }); $('.res').append(document.createElement('br'), b); }
      if (s.done === 'win') sfx.sackOut?.();
    }
    return true;
  }
  function close() {
    const r = s?.done || 'lose';
    phase = 'off'; tilt.stop(); removeEventListener('keydown', onKey, true);
    if (root) { root.className = ''; $('canvas').style.transform = ''; }
    onEnd(r);
  }
  addEventListener('pagehide', () => tilt.stop());
  // 다른 앱·탭으로 갔다 오면: 숨어 있는 동안 남은 시간이 줄지 않음 (센서 준비 중 멈춤과 따로 기억)
  let hiddenPause = false;
  document.addEventListener('visibilitychange', () => {
    if (phase !== 'play' || !s) return;
    if (document.hidden) { if (!s.paused) { s.paused = true; hiddenPause = true; } }
    else if (hiddenPause) { hiddenPause = false; s.paused = mode === 'tilt' && !tilt.ready; }
  });
  return {
    open, step,
    get active() { return phase !== 'off'; },
    get state() { return s && { ...s, mode, phase }; },
    push, // QA·디버그: 버튼 한 번 누름과 같음
  };
}
