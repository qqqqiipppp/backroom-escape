// 연탄 검댕 화면 (그리기·입력). 규칙(얼룩 모양·닦인 양)은 soot.js
// 3D 화면 바로 위, 하트·조이스틱·버튼 아래에 놓인 캔버스. 문지른 경로를 따라 destination-out으로 지움
// 태블릿: 얼룩 위를 누른 손가락만 닦기(다른 손가락은 이동·시점 그대로). PC: Q로 닦기 모드(마우스 커서) → 끌어서 닦기
import { SOOT, makeSoot, densityAt, claimTouch, wipeSoot, remaining } from './soot.js';

export function createSootUI({ view, rnd, busy, sfx, onWipeMode, onClear }) {
  const c = document.createElement('canvas'); c.id = 'soot';
  view.after(c); // 3D 화면 바로 위 (다른 화면 요소보다 아래)
  const g = c.getContext('2d');
  let f = null, fadeT = 0, pc = false;
  const ptr = new Map(); // 닦는 손가락·마우스: id → 마지막 점 (화면 비율)
  const W = () => c.width, H = () => c.height;

  function size() { c.width = Math.max(2, Math.round(innerWidth / 2)); c.height = Math.max(2, Math.round(innerHeight / 2)); } // 절반 해상도 (태블릿 부담 줄임)
  // 얼룩: 덩어리마다 부드러운 원 여러 개 + 가장자리 석탄 가루 + 굵은 알갱이
  function paint() {
    size(); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W(), H());
    const h = H(), sx = x => x * W(), sy = y => y * h;
    let s = f.seed; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (const l of f.lobes) {
      const gr = g.createRadialGradient(sx(l.x), sy(l.y), 0, sx(l.x), sy(l.y), l.r * h);
      gr.addColorStop(0, `rgba(14,11,9,${l.a})`); gr.addColorStop(0.55, `rgba(18,14,11,${l.a * 0.92})`); gr.addColorStop(1, 'rgba(22,18,14,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(sx(l.x), sy(l.y), l.r * h, 0, Math.PI * 2); g.fill();
    }
    for (const b of f.blobs) { // 번진 가루: 덩어리 둘레에 작은 점
      for (let k = 0; k < 160; k++) {
        const a = r() * Math.PI * 2, d = b.r * (0.7 + 0.75 * Math.sqrt(r())), x = sx(b.x + Math.cos(a) * d / f.aspect), y = sy(b.y + Math.sin(a) * d);
        g.fillStyle = `rgba(20,16,12,${0.25 + 0.45 * r()})`; g.beginPath(); g.arc(x, y, 0.6 + 2.2 * r() * r(), 0, Math.PI * 2); g.fill();
      }
      for (let k = 0; k < 5; k++) { // 손가락으로 쓸린 듯한 짧은 줄
        const a = r() * Math.PI * 2, x = sx(b.x), y = sy(b.y), L = b.r * h * (0.6 + 0.6 * r());
        g.strokeStyle = `rgba(16,13,10,${0.25 + 0.25 * r()})`; g.lineWidth = 1 + 3 * r(); g.lineCap = 'round';
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L * 0.6); g.stroke();
      }
    }
    // Dry charcoal dragged across the glass, clipped to the playable stain.
    g.save();
    g.globalCompositeOperation = 'source-atop';
    for (const l of f.lobes) {
      g.save();
      g.translate(sx(l.x),sy(l.y));
      g.rotate(-.55+r()*.6);
      const radius = l.r*h;
      for (let n=0;n<110;n++) {
        const x=(r()-.5)*radius, y=(r()*2-1)*radius;
        g.strokeStyle = n%4 ? '#08060745' : '#b2a69c27';
        g.lineWidth=.35+r()*1.3;
        g.beginPath();
        g.moveTo(x-radius*.58,y);
        g.quadraticCurveTo(x,y-radius*.16,x+radius*.6*r(),y-radius*.1);
        g.stroke();
      }
      for(let k=0;k<50;k++){
        const x=(r()*2-1)*radius,y=(r()*2-1)*radius,d=.6+r()*radius*.065;
        g.fillStyle='#100f12c0';
        g.beginPath();g.moveTo(x-d,y);g.lineTo(x,y-d);g.lineTo(x+d,y+d*.4);g.lineTo(x,y+d*.65);g.fill();
        g.fillStyle='#b5aaa060';g.fillRect(x,y-d,d,.6);
      }
      g.restore();
    }
    g.restore();
    const im = g.getImageData(0, 0, W(), H()), d = im.data; // 석탄 결: 진한 곳에만 밝고 어두운 잡티
    for (let i = 3; i < d.length; i += 4) if (d[i] > 30) { const v = (r() - 0.5) * 38; d[i - 3] = Math.max(0, d[i - 3] + v); d[i - 2] = Math.max(0, d[i - 2] + v); d[i - 1] = Math.max(0, d[i - 1] + v); }
    g.putImageData(im, 0, 0);
    c.style.opacity = 1; c.classList.add('on');
  }
  function erase(pts) {
    g.globalCompositeOperation = 'destination-out';
    const rad = SOOT.brush * H();
    for (const [x, y] of pts) {
      const gr = g.createRadialGradient(x * W(), y * H(), 0, x * W(), y * H(), rad);
      gr.addColorStop(0, `rgba(0,0,0,${SOOT.stamp})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); // 격자와 같은 세기 (가운데 stamp, 가장자리 0)
      g.fillStyle = gr; g.beginPath(); g.arc(x * W(), y * H(), rad, 0, Math.PI * 2); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
  }
  const norm = e => [e.clientX / innerWidth, e.clientY / innerHeight];
  function down(e) {
    if (!f || f.cleared || busy()) return;
    if (e.target !== view && e.target !== c) return; // 버튼·조이스틱·창은 그대로
    const [x, y] = norm(e);
    if (e.pointerType === 'mouse' ? !pc : !claimTouch(f, x, y)) return; // 깨끗한 곳·조이스틱 자리 → 이동·시점 돌리기
    ptr.set(e.pointerId, [x, y]); e.stopPropagation(); e.preventDefault();
    move(e);
  }
  function move(e) {
    if (!ptr.has(e.pointerId)) return;
    e.stopPropagation();
    if (!f || busy()) { ptr.delete(e.pointerId); return; }
    const [x0, y0] = ptr.get(e.pointerId), [x, y] = norm(e);
    erase(wipeSoot(f, x0, y0, x, y)); ptr.set(e.pointerId, [x, y]);
    if (Math.hypot(x - x0, y - y0) > 0.004) sfx.wipe?.();
    if (f.cleared && !fadeT) finish();
  }
  function up(e) { if (ptr.delete(e.pointerId)) e.stopPropagation(); }
  for (const [t, fn] of [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]]) addEventListener(t, fn, true);
  function finish() { fadeT = 0.6; ptr.clear(); setPc(false); onClear?.(); }
  function setPc(on) { if (pc === on) return; pc = on; c.classList.toggle('pc', on); onWipeMode?.(on); }
  return {
    // 새 검댕 (이미 있으면 새로 덮음)
    splat() { f = makeSoot(rnd, innerWidth / innerHeight); fadeT = 0; paint(); },
    step(dt) {
      if (busy() && ptr.size) ptr.clear(); // 문제·대화 창이 열리면 닦기 멈춤
      if (busy() && pc) setPc(false);
      if (fadeT > 0) { fadeT = Math.max(0, fadeT - dt); c.style.opacity = fadeT / 0.6; if (!fadeT) { f = null; c.classList.remove('on'); g.clearRect(0, 0, W(), H()); } }
    },
    togglePc() { if (f && !f.cleared) setPc(!pc); return pc; },
    get active() { return !!f && !f.cleared; },
    get pcMode() { return pc; },
    get left() { return f ? remaining(f) : 0; },
    get field() { return f; },
    wipeAt(x0, y0, x1, y1) { if (f && !f.cleared) { erase(wipeSoot(f, x0, y0, x1, y1)); if (f.cleared && !fadeT) finish(); } }, // QA·디버그용 (화면 비율)
  };
}
