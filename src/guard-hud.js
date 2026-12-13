// 붙잡힌 뒤 보호 시간 표시: 하트 줄 옆 작은 방패 + 남은 초 (번쩍임 없음). 쉴드 아이템 표시와 색·모양을 다르게
export function makeGuardHud() {
  const el = document.createElement('div');
  el.id = 'guard'; el.hidden = true;
  el.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5z"/><path d="M8 12l3 3 5-6" class="tick"/></svg><span></span>';
  document.getElementById('hearts').after(el);
  const num = el.querySelector('span');
  let shown = -1;
  return sec => {
    const s = sec > 0.05 ? Math.ceil(sec) : 0;
    if (s === shown) return; shown = s;
    el.hidden = !s; if (s) { num.textContent = `보호 ${s}초`; el.title = `붙잡힌 뒤 보호: ${s}초 남음`; }
  };
}
