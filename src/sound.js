// 효과음·배경음 (파일 없이 Web Audio로 합성). 소리를 못 내는 기기에서는 조용히 넘어감
let ctx = null, master = null, muted = false;
const VOLUME = 2.5; // 기본 음량 (사용자 요청 12-11: 태블릿에서 잘 안 들림). 커진 소리가 찢어지지 않게 리미터를 거침
try { muted = localStorage.getItem('attic-muted') === '1'; } catch { /* 저장소 없음 */ }

// 첫 터치(게임 시작) 때 켬 — 브라우저는 사용자 동작 전에는 소리를 막음
export function start() {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : VOLUME;
      const limit = ctx.createDynamicsCompressor(); // 여러 소리가 겹쳐도 깨지지 않게
      limit.threshold.value = -6; limit.knee.value = 0; limit.ratio.value = 20; limit.attack.value = 0.003; limit.release.value = 0.15;
      master.connect(limit).connect(ctx.destination);
      wind();
    }
    ctx.resume();
  } catch { ctx = null; }
}

export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem('attic-muted', muted ? '1' : '0'); } catch { /* 저장소 없음 */ }
  if (master) master.gain.value = muted ? 0 : VOLUME;
  return muted;
}

// 음 하나: 높이(Hz), 길이(초), 파형, 크기, 시작(초 뒤), 끝 높이(미끄러짐)
function tone(freq, len, { type = 'sine', vol = 0.15, at = 0, to, pan = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  p.pan.value = pan;
  o.connect(g).connect(p).connect(master);
  o.start(t); o.stop(t + len + 0.02);
}
// 잡음 한 번 (쓸기·덜컹): 길이, 필터 높이, 크기
function noise(len, freq, vol = 0.2, at = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + at, n = Math.ceil(ctx.sampleRate * len), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol;
  s.connect(f).connect(g).connect(master);
  s.start(t);
}
// 다락방 바람: 낮게 걸러 낸 잡음이 천천히 커졌다 작아짐 (계속)
function wind() {
  const n = ctx.sampleRate * 4, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
  s.buffer = buf; s.loop = true;
  f.type = 'lowpass'; f.frequency.value = 380;
  g.gain.value = 0.035;
  lfo.frequency.value = 0.12; lg.gain.value = 0.025; // 약 8초마다 바람이 불었다 잦아듦
  lfo.connect(lg).connect(g.gain);
  s.connect(f).connect(g).connect(master);
  s.start(); lfo.start();
}

export const sfx = {
  click: () => tone(1800, 0.03, { type: 'square', vol: 0.12 }),          // 열쇠 따기 딸깍
  clack: () => { tone(900, 0.08, { type: 'square', vol: 0.14 }); noise(0.08, 2000, 0.15); }, // 철컥
  rattle: () => noise(0.35, 500, 0.35),                                   // 덜컹 (3번 놓침)
  right: () => { tone(660, 0.12, { vol: 0.12 }); tone(990, 0.18, { vol: 0.12, at: 0.1 }); },  // 정답
  wrong: () => tone(220, 0.25, { type: 'triangle', vol: 0.15, to: 150 }), // 오답
  open: () => { noise(0.4, 300, 0.25); tone(140, 0.4, { type: 'sawtooth', vol: 0.04, to: 110 }); }, // 끼익 열림
  pick: () => { tone(880, 0.08, { vol: 0.1 }); tone(1320, 0.14, { vol: 0.1, at: 0.07 }); }, // 줍기
  unseal: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, { vol: 0.1, at: i * 0.09 })), // 봉인 해제
  hit: () => { noise(0.25, 160, 0.5); tone(90, 0.3, { type: 'triangle', vol: 0.25, to: 50 }); }, // 붙잡힘
  sweep: () => noise(0.3, 2500, 0.2),                                     // 빗자루
  win: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.35, { vol: 0.11, at: i * 0.12 })),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.35, { type: 'triangle', vol: 0.13, at: i * 0.18 })),
  // 괴물 발소리: 가까울수록 크게(vol 0~1), pan -1(왼쪽)~1(오른쪽)
  step: (vol, pan) => tone(70, 0.16, { type: 'triangle', vol: 0.05 + 0.3 * vol, to: 45, pan }),
};
