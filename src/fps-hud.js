// 성능 확인용 (주소에 &fps=1): 화면 왼쪽 아래에 초당 프레임·가장 느린 프레임·그리기 호출·삼각형 수. 평소에는 아무것도 하지 않음
export function attachFpsHud(renderer) {
  if (!new URLSearchParams(location.search).has('fps')) return;
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:9;padding:4px 8px;border-radius:6px;background:rgba(0,0,0,.65);color:#9f9;font:14px/1.3 monospace;pointer-events:none;white-space:pre';
  document.body.append(el);
  let frames = 0, worst = 0, last = performance.now(), t0 = last;
  const tick = now => {
    const d = now - last; last = now; frames++; if (d > worst) worst = d;
    if (now - t0 >= 1000) {
      const i = renderer.info.render, m = renderer.info.memory;
      el.textContent = `${(frames * 1000 / (now - t0)).toFixed(0)} fps  최악 ${worst.toFixed(0)}ms\n호출 ${i.calls}  삼각형 ${(i.triangles / 1000).toFixed(0)}k\n도형 ${m.geometries}  텍스처 ${m.textures}  배율 ${renderer.getPixelRatio().toFixed(2)}`;
      frames = 0; worst = 0; t0 = now;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
