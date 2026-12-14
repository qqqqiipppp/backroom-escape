// 태블릿 기울기 입력 (지름길에서만). 시작 각도를 중립으로, 가로 화면 방향 반영, 손 떨림 무시, 값은 점진적으로
// 센서 미지원·거부·데이터 없음 → 바로 터치 조작으로 이어 감 (onFail)
export const TILT = { dead: 3, full: 20, tau: 0.15, waitMs: 1200 };

// 순수 계산: 중력 벡터(기기 좌표)와 화면 회전각 → -1~1
export function makeTiltCore(sign = -1) {
  const s = { neutral: null, value: 0, last: 0 };
  s.feed = (gx, gy, gz, angle, t) => {
    if (![gx, gy, gz].every(Number.isFinite)) return null;
    const g = Math.hypot(gx, gy, gz);
    if (g < 3) return null; // 이상한 값
    const sx = angle === 90 ? -gy : angle === 180 ? -gx : angle === 270 || angle === -90 ? gy : gx; // 화면 가로 방향 성분
    const deg = sign * Math.asin(Math.max(-1, Math.min(1, sx / g))) * 180 / Math.PI;
    if (s.neutral === null) s.neutral = deg;
    let rel = deg - s.neutral;
    rel = Math.abs(rel) < TILT.dead ? 0 : rel - Math.sign(rel) * TILT.dead;
    const target = Math.max(-1, Math.min(1, rel / (TILT.full - TILT.dead)));
    const dt = s.last ? Math.min(0.2, (t - s.last) / 1000) : 0.016; s.last = t;
    s.value += (target - s.value) * (1 - Math.exp(-dt / TILT.tau));
    return s.value;
  };
  return s;
}

// 브라우저 연결: start()는 사용자 입력(버튼 누름) 안에서 불러야 함 (권한 요청)
export function makeTilt(onFail) {
  let core = null, timer = 0, on = false, got = false;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const angle = () => (screen.orientation?.angle ?? window.orientation ?? 0);
  const handler = e => {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x === null) return;
    if (core.feed(a.x, a.y, a.z, angle(), performance.now()) !== null) got = true;
  };
  const api = {
    get value() { return on && got ? core.value : 0; },
    get active() { return on; },
    get ready() { return on && got; }, // 실제 센서 값이 들어오기 시작함 (서울 망태 미니게임: 이때부터 시간 셈)
    async start() {
      api.stop();
      if (typeof DeviceMotionEvent === 'undefined') return onFail('unsupported');
      core = makeTiltCore(ios ? 1 : -1); got = false;
      try {
        if (typeof DeviceMotionEvent.requestPermission === 'function') {
          const r = await DeviceMotionEvent.requestPermission();
          if (r !== 'granted') return onFail('denied');
        }
      } catch { return onFail('denied'); }
      on = true;
      addEventListener('devicemotion', handler);
      timer = setTimeout(() => { if (on && !got) { api.stop(); onFail('nodata'); } }, TILT.waitMs);
    },
    stop() { on = false; clearTimeout(timer); globalThis.removeEventListener?.('devicemotion', handler); }, // 끝·멈춤·다시 시작 때 구독 해제
  };
  return api;
}
