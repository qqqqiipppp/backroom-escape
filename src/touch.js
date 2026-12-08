// 태블릿 조작: 왼쪽 절반 = 조이스틱(누른 자리에 나타남), 오른쪽 절반 = 드래그로 시점 회전
// 조이스틱을 끝까지 밀면 달리기
const R = 70; // 조이스틱 반경(px)

export function setupTouch(surface, stick, knob) {
  const s = { x: 0, y: 0, run: false, lookX: 0, lookY: 0 };
  let moveId = null, lookId = null, ox = 0, oy = 0, lx = 0, ly = 0;

  surface.addEventListener('pointerdown', e => {
    surface.setPointerCapture?.(e.pointerId); // 손가락이 창이나 버튼 위로 가도 손을 뗀 순간을 놓치지 않음
    if (e.clientX < innerWidth / 2 && moveId === null) {
      moveId = e.pointerId; ox = e.clientX; oy = e.clientY;
      stick.style.left = ox + 'px'; stick.style.top = oy + 'px';
      stick.style.display = 'block'; knob.style.transform = '';
    } else if (lookId === null) {
      lookId = e.pointerId; lx = e.clientX; ly = e.clientY;
    }
  });
  surface.addEventListener('pointermove', e => {
    if (e.pointerId === moveId) {
      let dx = e.clientX - ox, dy = e.clientY - oy;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      s.x = dx / R; s.y = dy / R; s.run = d > R * 0.95;
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      knob.classList.toggle('run', s.run);
    } else if (e.pointerId === lookId) {
      s.lookX += e.clientX - lx; s.lookY += e.clientY - ly;
      lx = e.clientX; ly = e.clientY;
    }
  });
  const end = e => {
    if (e.pointerId === moveId) { moveId = null; s.x = s.y = 0; s.run = false; stick.style.display = 'none'; }
    if (e.pointerId === lookId) lookId = null;
  };
  surface.addEventListener('pointerup', end);
  surface.addEventListener('pointercancel', end);
  return s;
}
