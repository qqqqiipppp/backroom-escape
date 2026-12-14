// 소리 (파일 없이 Web Audio로 합성). 소리를 못 내는 기기에서는 조용히 넘어감 — 오디오 실패가 게임을 막지 않음
// 한 경로: 소리 → [배경음 | 환경음 | 효과음] 버스(슬라이더) → 전체(음소거) → 리미터 → 스피커
// 배경음 = 테마별 탐험 곡 + 추격 변주(한 겹) — 상태는 테마가 매 프레임 update()로 알려 줌 (mixTargets 한곳에서 결정)
// 선율은 모두 이 파일에서 직접 만든 것 (외부 음원 없음)
let ctx = null, master = null, buses = null, muted = false, theme = null;
const VOLUME = 2.5; // 전체 기본 음량 (12-11: 태블릿에서 잘 안 들림). 커진 소리가 찢어지지 않게 리미터를 거침
const KEY = { muted: 'attic-muted', bgm: 'attic-vol-bgm', amb: 'attic-vol-amb', sfx: 'attic-vol-sfx' };
const DEFAULT_VOL = { bgm: 0.6, amb: 0.7, sfx: 1 };
const vol = { ...DEFAULT_VOL };
const load = k => { try { return localStorage.getItem(k); } catch { return null; } }; // 저장소가 막혀도 이번 접속에서는 동작
const save = (k, v) => { try { localStorage.setItem(k, v); } catch { /* 저장소 없음 */ } };
muted = load(KEY.muted) === '1';
for (const k of ['bgm', 'amb', 'sfx']) { const v = parseFloat(load(KEY[k])); if (v >= 0 && v <= 1) vol[k] = v; }

// ---------- 섞기 규칙 (순수 함수 · node 테스트) ----------
// 우선순위: 전체 음소거(버스 밖) → 멈춤·종료 → 문제·대화 → 추격 → 탐험
// s = { phase: 'idle'|'play'|'paused'|'ended', ui, chase, evening(0~1) } → 각 층의 목표 음량(0~1)과 바뀌는 데 걸리는 시간(초)
export const DUCK = 0.25; // 문제·대화 중 배경음 약 -12dB
export function mixTargets(s) {
  const e = Math.max(0, Math.min(1, s.evening || 0));
  let explore = 0, chase = 0, amb = 0.5, time = 0.6;
  if (s.phase === 'play') {
    amb = 1;
    if (s.ui) { explore = DUCK; chase = 0; time = 0.3; } // 추격 경고도 멈춤
    else if (s.chase) { explore = DUCK; chase = 1; time = 0.4; }
    else { explore = 1; chase = 0; time = 1.5; } // 추격 해제 후 1~2초에 걸쳐 돌아옴
  } else if (s.phase === 'paused') { explore = 0.15; amb = 0.4; time = 0.4; }
  else if (s.phase === 'ended') { explore = 0; amb = 0.4; time = 1.2; }
  return { day: explore * (1 - e), evening: explore * e, chase, amb, time };
}

// ---------- 시작·음량 ----------
let noiseBuf = null, ticker = 0;
export function start(themeId) {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0; // 처음 소리는 2초에 걸쳐 커짐 (교실에서 여러 대가 동시에 켜져도 갑자기 크지 않게)
      const limit = ctx.createDynamicsCompressor(); // 여러 소리가 겹쳐도 깨지지 않게
      limit.threshold.value = -6; limit.knee.value = 0; limit.ratio.value = 20; limit.attack.value = 0.003; limit.release.value = 0.15;
      master.connect(limit).connect(ctx.destination);
      buses = {};
      for (const k of ['bgm', 'amb', 'sfx']) { buses[k] = ctx.createGain(); buses[k].gain.value = vol[k]; buses[k].connect(master); }
      const n = ctx.sampleRate * 2; noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      setMaster(1.8);
    }
    ctx.resume();
    if (themeId && theme !== themeId) { theme = themeId; buildMusic(themeId); buildAmbience(themeId); }
    if (!ticker) ticker = setInterval(tick, 50);
  } catch { ctx = null; }
}
function setMaster(ramp = 0.05) {
  if (!master) return;
  const g = master.gain, t = ctx.currentTime;
  g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(muted ? 0 : VOLUME, t + ramp);
}
export const isMuted = () => muted;
export function toggleMute() { setMuted(!muted); return muted; }
export function setMuted(m) { muted = !!m; save(KEY.muted, muted ? '1' : '0'); setMaster(0.08); } // 해제하면 개별 음량은 그대로
export const getVolume = k => vol[k];
export function setVolume(k, v) {
  vol[k] = Math.max(0, Math.min(1, +v || 0)); save(KEY[k], String(vol[k]));
  if (buses) buses[k].gain.setTargetAtTime(vol[k], ctx.currentTime, 0.03);
}

// ---------- 악기 ----------
const hz = m => 440 * 2 ** ((m - 69) / 12);
const NOTE = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
const midi = s => { const m = /^([A-G][#b]?)(\d)$/.exec(s); return 12 * (+m[2] + 1) + NOTE[m[1]]; };
function env(g, t, peak, attack, len) { // 클릭음 없는 시작·끝
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0005, t + len);
}
function osc(type, f, t, len, peak, out, attack = 0.005) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = f; env(g, t, peak, attack, len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.05);
}
function noiseHit(t, len, type, freq, peak, out, q = 1) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; env(g, t, peak, 0.003, len);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 1.5); s.stop(t + len + 0.05);
}
const INSTR = {
  box: (f, t, d, v, out) => { osc('sine', f, t, 1.4, 0.10 * v, out); osc('sine', f * 4, t, 0.35, 0.025 * v, out); }, // 오르골
  piano: (f, t, d, v, out) => { osc('triangle', f, t, Math.max(1.2, d), 0.12 * v, out, 0.006); osc('sine', f * 2, t, 0.6, 0.03 * v, out); },
  pizz: (f, t, d, v, out) => { // 피치카토: 짧게 뜯는 현
    const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 6, t); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.2);
    env(g, t, 0.07 * v, 0.004, 0.28); o.connect(lp).connect(g).connect(out); o.start(t); o.stop(t + 0.35);
  },
  xylo: (f, t, d, v, out) => { osc('sine', f, t, 0.45, 0.09 * v, out, 0.002); osc('sine', f * 3.9, t, 0.12, 0.03 * v, out, 0.002); },
  guitar: (f, t, d, v, out) => { // 어쿠스틱 기타: 밝게 뜯고 빨리 어두워짐
    const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.Q.value = 2; lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(500, t + 0.5);
    env(g, t, 0.05 * v, 0.003, 0.9); o.connect(lp).connect(g).connect(out); o.start(t); o.stop(t + 1);
  },
  hat: (f, t, d, v, out) => noiseHit(t, 0.05, 'highpass', 7000, 0.05 * v, out),
  pulse: (f, t, d, v, out) => { // 추격 변주: 낮게 두드림
    const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'square'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 420; env(g, t, 0.09 * v, 0.004, 0.16);
    o.connect(lp).connect(g).connect(out); o.start(t); o.stop(t + 0.2);
  },
};

// ---------- 곡 ----------
// 사건 = [박, 음, 길이(박), 악기, 세기]. 층 = { bpm, beats(반복 길이), ev }
const seq = (instr, list, v = 1) => list.map(([b, n, d = 1]) => [b, n, d, instr, v]);
const chords = (instr, roots, pattern, beatsEach, v) => roots.flatMap((r, i) => pattern.map(([b, iv]) => [i * beatsEach + b, hz(midi(r) + iv), 1, instr, v]));
function song(id) {
  if (id === 'house') return { // 피치카토 현 · 실로폰 · 가벼운 스윙 (C장조, 112)
    day: { bpm: 112, beats: 16, ev: [
      ...seq('pizz', ['C3', 'E3', 'G3', 'A3', 'F3', 'A3', 'C4', 'A3', 'G3', 'B3', 'D4', 'B3', 'C3', 'G3', 'E3', 'C3'].map((n, i) => [i, n])),
      ...seq('xylo', [[0.66, 'E5'], [1, 'G5'], [2, 'A5'], [3.66, 'G5'], [4.66, 'F5'], [5, 'A5'], [6, 'C6'], [8.66, 'D5'], [9, 'G5'], [10, 'B5'], [11.66, 'A5'], [12, 'G5'], [13, 'E5'], [14, 'C5']]),
      ...Array.from({ length: 16 }, (_, i) => [i + 0.66, 0, 0.1, 'hat', 1])] },
    chase: { bpm: 112, beats: 4, ev: [...['C3', 'C3', 'Eb3', 'C3', 'C3', 'C3', 'F#3', 'C3'].flatMap((n, i) => [[i * 0.5, n], [i * 0.5 + 0.25, n]]).map(([b, n]) => [b, hz(midi(n)), 0.25, 'pizz', 1.3]), [0, hz(36), 1, 'pulse', 1], [2, hz(36), 1, 'pulse', 1]] },
  };
  if (id === 'seoul') return { // 낮: 어쿠스틱 기타·피아노 (G장조, 88) · 저녁: 같은 선율을 느슨하게 (70, 화음 순서·음역 바꿈)
    day: { bpm: 88, beats: 16, ev: [
      ...chords('guitar', ['G2', 'E2', 'C3', 'D3'], [[0, 0], [0.5, 7], [1, 12], [1.5, 16], [2, 19], [2.5, 16], [3, 12], [3.5, 7]], 4, 1),
      ...seq('piano', [[0, 'B4', 1.5], [2, 'D5'], [3, 'E5'], [4, 'D5', 2], [6, 'B4', 2], [8, 'C5', 1.5], [10, 'E5'], [11, 'G5'], [12, 'F#5', 2], [14, 'D5', 2]])] },
    evening: { bpm: 70, beats: 16, ev: [
      ...chords('guitar', ['E2', 'C3', 'G2', 'D3'], [[0, 0], [1, 7], [2, 12], [3, 15]], 4, 0.8),
      ...seq('piano', [[0, 'B4', 2], [2.5, 'D5'], [4, 'D5', 2], [6.5, 'B4', 1.5], [8, 'C5', 2], [10.5, 'E5'], [12, 'F#5', 3], [15, 'D5']], 0.7)] },
    chase: { bpm: 88, beats: 4, ev: Array.from({ length: 16 }, (_, i) => [i * 0.25, hz(i % 4 === 3 ? 39 : 38), 0.25, 'pulse', i % 4 ? 0.7 : 1.1]) },
  };
  return { // 다락방: 간격 넓은 오르골 · 낮은 피아노 (A단조, 72)
    day: { bpm: 72, beats: 16, ev: [
      ...seq('box', [[0, 'A5'], [1.5, 'C6'], [3, 'B5'], [4, 'E5'], [6, 'G5'], [7, 'F5'], [8, 'E5'], [10, 'C6'], [11.5, 'B5'], [12, 'A5'], [14, 'E5']]),
      ...seq('piano', [[0, 'A2', 4], [4, 'F2', 4], [8, 'C3', 4], [12, 'E2', 4]], 0.8)] },
    chase: { bpm: 72, beats: 4, ev: [...Array.from({ length: 16 }, (_, i) => [i * 0.25, hz(i % 8 === 6 ? 46 : 45), 0.25, 'pulse', i % 4 ? 0.7 : 1.1]), [0, hz(midi('Bb4')), 1, 'box', 0.8], [2, hz(midi('A4')), 1, 'box', 0.8]] },
  };
}
let layers = {}, mixNow = { day: 0, evening: 0, chase: 0, amb: 0.5, time: 0.6 };
function buildMusic(id) {
  for (const L of Object.values(layers)) { L.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.3); setTimeout(() => L.gain.disconnect(), 2000); } // 테마 바뀜: 이전 곡 정리
  layers = {};
  const S = song(id), t0 = ctx.currentTime + 0.1;
  for (const [k, L] of Object.entries(S)) {
    const g = ctx.createGain(); g.gain.value = 0; g.connect(buses.bgm);
    const ev = L.ev.map(([b, n, d, ins, v]) => [b, typeof n === 'string' ? hz(midi(n)) : n, d, ins, v]).sort((a, b) => a[0] - b[0]);
    layers[k] = { ...L, ev, gain: g, i: 0, t0 };
  }
}
function scheduleLayer(L, until) {
  const spb = 60 / L.bpm;
  for (let guard = 0; guard < 400; guard++) {
    const e = L.ev[L.i], t = L.t0 + e[0] * spb;
    if (t > until) return;
    if (t >= ctx.currentTime - 0.01 && L.gain.gain.value > 0.002) INSTR[e[3]](e[1], t, e[2] * spb, e[4], L.gain); // 지난 음은 건너뜀 (탭 복귀 때 몰아 나오지 않음)
    if (++L.i >= L.ev.length) { L.i = 0; L.t0 += L.beats * spb; }
  }
}

// ---------- 환경음 (테마별 계속 소리 + 위치가 있는 소리) ----------
let amb = null, emitters = [], randT = 0;
function loopNoise(type, freq, q, out) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = noiseBuf; s.loop = true;
  f.type = type; f.frequency.value = freq; f.Q.value = q; s.connect(f).connect(out); s.start(); return f;
}
function buildAmbience(id) {
  if (amb) { amb.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.3); const old = amb.gain; setTimeout(() => old.disconnect(), 2000); }
  for (const e of emitters) setTimeout(() => e.out.disconnect(), 2000);
  emitters = [];
  const g = ctx.createGain(); g.gain.value = 0; g.connect(buses.amb);
  amb = { gain: g, id, day: null, eve: null };
  if (id === 'attic') { // 바람이 천천히 불었다 잦아듦
    const w = ctx.createGain(); w.gain.value = 0.035; loopNoise('lowpass', 380, 0.7, w); w.connect(g);
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.12; lg.gain.value = 0.025; lfo.connect(lg).connect(w.gain); lfo.start();
  } else if (id === 'seoul') { // 낮 매미 → 저녁 귀뚜라미 (evening 값으로 섞음)
    const day = ctx.createGain(); day.gain.value = 0; day.connect(g);
    const cic = ctx.createGain(); cic.gain.value = 0.02; loopNoise('bandpass', 5200, 6, cic); cic.connect(day);
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 7; lg.gain.value = 0.012; lfo.connect(lg).connect(cic.gain); lfo.start();
    const eve = ctx.createGain(); eve.gain.value = 0; eve.connect(g);
    amb.day = day; amb.eve = eve;
  } else { // 집: 조용한 실내 공기
    const air = ctx.createGain(); air.gain.value = 0.012; loopNoise('lowpass', 250, 0.5, air); air.connect(g);
  }
}
// 위치가 있는 소리: kind = 'fridge' | 'washer' | 'train' | 'fan', room = 같은 방이 아니면 벽 너머(작고 둔하게)
export function addEmitter(e) {
  if (!ctx) return null;
  try {
    const out = ctx.createGain(), lp = ctx.createBiquadFilter(), pan = ctx.createStereoPanner(), src = ctx.createGain();
    out.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 12000;
    src.connect(lp).connect(out).connect(pan).connect(buses.amb);
    if (e.kind === 'fridge') { osc2('sawtooth', 60, 0.02, src); loopNoise('lowpass', 180, 1, src); }
    else if (e.kind === 'washer') { const v = ctx.createGain(); v.gain.value = 0.05; loopNoise('lowpass', 90, 3, v); v.connect(src); const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 1.6; lg.gain.value = 0.04; l.connect(lg).connect(v.gain); l.start(); }
    else if (e.kind === 'fan') { const v = ctx.createGain(); v.gain.value = 0.03; loopNoise('bandpass', 900, 0.8, v); v.connect(src); }
    else if (e.kind === 'scuttle') { // 바퀴벌레 사각사각: 높은 잡음을 불규칙하게 잘게 끊음 (움직일 때만 vol>0)
      const v = ctx.createGain(); v.gain.value = 0.03; loopNoise('bandpass', 5200, 1.5, v); v.connect(src);
      for (const [f, a] of [[11, 0.022], [17.3, 0.016]]) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.type = 'square'; l.frequency.value = f; lg.gain.value = a; l.connect(lg).connect(v.gain); l.start(); }
    }
    else if (e.kind === 'train') { const v = ctx.createGain(); v.gain.value = 0.06; loopNoise('lowpass', 140, 1, v); v.connect(src); const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 2.2; lg.gain.value = 0.04; l.connect(lg).connect(v.gain); l.start(); }
    const em = { ...e, out, lp, pan, range: e.range || 8, vol: e.vol ?? 1 };
    emitters.push(em); return em;
  } catch { return null; }
}
function osc2(type, f, v, out) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.value = v; o.connect(g).connect(out); o.start(); }
// 듣는 위치 기준 좌우·거리 감쇠 (순수 함수): 앞 = (-sin yaw, -cos yaw) 이 게임 카메라 기준
export function spatial(L, e) {
  const dx = e.x - L.x, dy = (e.y ?? L.y ?? 0) - (L.y ?? 0), dz = e.z - L.z, d = Math.hypot(dx, dy, dz);
  const k = Math.max(0, 1 - d / e.range), gain = k * k * (e.blocked ? 0.4 : 1);
  const rx = Math.cos(L.yaw), rz = -Math.sin(L.yaw); // 오른쪽
  const pan = d > 0.01 ? Math.max(-1, Math.min(1, (dx * rx + dz * rz) / d)) * 0.8 : 0;
  return { gain, pan, cutoff: e.blocked ? 900 : 12000, d };
}

// ---------- 매 프레임 상태 (테마가 부름) ----------
// st = { phase, ui, chase, evening, listener: { x, y, z, yaw, room } }
let state = { phase: 'idle', ui: false, chase: false, evening: 0 };
export function update(st) {
  if (!ctx) return;
  state = st;
  const m = mixTargets(st), t = ctx.currentTime;
  if (m.day !== mixNow.day || m.evening !== mixNow.evening || m.chase !== mixNow.chase || m.amb !== mixNow.amb) {
    const tc = m.time / 3;
    if (layers.day) layers.day.gain.gain.setTargetAtTime(layers.evening ? m.day : m.day + m.evening, t, tc);
    if (layers.evening) layers.evening.gain.gain.setTargetAtTime(m.evening, t, tc);
    if (layers.chase) layers.chase.gain.gain.setTargetAtTime(m.chase, t, m.chase ? 0.12 : tc);
    if (amb) amb.gain.gain.setTargetAtTime(m.amb, t, 0.4);
    mixNow = m;
  }
  if (amb?.day) { const e = st.evening || 0; amb.day.gain.setTargetAtTime(1 - e, t, 1); amb.eve.gain.setTargetAtTime(e, t, 1); }
  const L = st.listener;
  if (L) { // 가까운 소리만 계산 (멀면 0)
    for (const e of emitters) {
      const s = spatial(L, { ...e, blocked: e.blocked ?? (e.room && L.room !== e.room) }); // blocked: 테마가 직접 정하면(벽·다른 층) 그 값
      e.out.gain.setTargetAtTime(s.gain * e.vol, t, 0.15); e.pan.pan.setTargetAtTime(s.pan, t, 0.15); e.lp.frequency.setTargetAtTime(s.cutoff, t, 0.15);
    }
  }
}
function tick() {
  if (!ctx || ctx.state !== 'running') return;
  const until = ctx.currentTime + 0.3;
  for (const L of Object.values(layers)) scheduleLayer(L, until);
  if (state.phase !== 'play' || !amb) return;
  if ((randT -= 0.05) > 0) return; // 가끔 나는 공간 소리
  randT = 2 + Math.random() * 5;
  const p = Math.random() * 1.6 - 0.8;
  if (amb.id === 'attic') { Math.random() < 0.6 ? creak(p) : knock(p); }
  else if (amb.id === 'seoul' && (state.evening || 0) > 0.4) cricket(p, (state.evening - 0.4) / 0.6);
}
function panned(p, out = buses.amb) { const n = ctx.createStereoPanner(); n.pan.value = p; n.connect(out); return n; }
function creak(p) { // 마루 삐걱임
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(180 + Math.random() * 60, t); o.frequency.linearRampToValueAtTime(140 + Math.random() * 80, t + 0.5);
  f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 4; env(g, t, 0.02, 0.08, 0.6); o.connect(f).connect(g).connect(panned(p)); o.start(t); o.stop(t + 0.7);
}
function knock(p) { const t = ctx.currentTime, out = panned(p); noiseHit(t, 0.12, 'bandpass', 300, 0.05, out, 3); noiseHit(t + 0.18, 0.1, 'bandpass', 280, 0.03, out, 3); } // 멀리서 나무 소리
function cricket(p, k) { const t = ctx.currentTime, out = panned(p); for (let i = 0; i < 3; i++) osc('sine', 4300, t + i * 0.09, 0.05, 0.012 * Math.min(1, k + 0.3), out, 0.005); }

// ---------- 효과음 ----------
function tone(freq, len, { type = 'sine', vol = 0.15, at = 0, to, pan = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  p.pan.value = pan;
  o.connect(g).connect(p).connect(buses.sfx);
  o.start(t); o.stop(t + len + 0.02);
}
function noise(len, freq, vol = 0.2, at = 0) { if (ctx) noiseHit(ctx.currentTime + at, len, 'bandpass', freq, vol, buses.sfx); }
// 결과 음악: 한 번만 (반복 곡은 줄여 끔)
let ended = false;
function finale(win) {
  if (!ctx || ended) return; ended = true;
  for (const L of Object.values(layers)) L.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
  const ins = theme === 'house' ? 'xylo' : theme === 'seoul' ? 'guitar' : 'box', out = buses.bgm, t = ctx.currentTime + 0.25;
  const notes = win ? ['C5', 'E5', 'G5', 'C6', 'E6'] : ['A4', 'F4', 'D4', 'A3'];
  notes.forEach((n, i) => INSTR[ins](hz(midi(n)), t + i * (win ? 0.14 : 0.22), 1, 1.2, out));
  INSTR.piano(hz(midi(win ? 'C3' : 'D3')), t, 2, 1, out);
}
// 발소리: 바닥 재질별 — 'wood'(마루) | 'carpet'(부드럽게) | 'tile'(짧은 잔향) | 'ground'(흙길)
function footstep(surface = 'wood', v = 1) {
  if (!ctx) return;
  const t = ctx.currentTime, o = buses.sfx, k = 0.8 + Math.random() * 0.4;
  if (surface === 'carpet') noiseHit(t, 0.08, 'lowpass', 500 * k, 0.05 * v, o);
  else if (surface === 'tile') { noiseHit(t, 0.05, 'bandpass', 2400 * k, 0.06 * v, o, 2); noiseHit(t + 0.045, 0.06, 'bandpass', 2200 * k, 0.025 * v, o, 2); noiseHit(t + 0.09, 0.06, 'bandpass', 2000 * k, 0.012 * v, o, 2); }
  else if (surface === 'ground') noiseHit(t, 0.07, 'bandpass', 1100 * k, 0.05 * v, o, 1);
  else { noiseHit(t, 0.06, 'bandpass', 900 * k, 0.06 * v, o, 1.5); tone(120 * k, 0.06, { type: 'triangle', vol: 0.03 * v }); }
}
// 같은 소리가 겹치거나 연달아 나지 않게 (gap초 안에는 한 번만)
const lastPlay = {};
const limited = (key, gap, fn) => () => { if (!ctx) return; const t = ctx.currentTime; if (t - (lastPlay[key] ?? -1e9) < gap) return; lastPlay[key] = t; fn(); };
function meowAt(at, f0, f1, len, vol) { // 야옹: 톱니파를 입 모양 필터로 거르고 음높이를 올렸다 내림
  const t = ctx.currentTime + at, o = ctx.createOscillator(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + len * 0.35); o.frequency.linearRampToValueAtTime(f0 * 0.9, t + len);
  bp.type = 'bandpass'; bp.Q.value = 2.5; bp.frequency.setValueAtTime(900, t); bp.frequency.linearRampToValueAtTime(1500, t + len * 0.35); bp.frequency.linearRampToValueAtTime(800, t + len);
  env(g, t, vol, 0.04, len); o.connect(bp).connect(g).connect(buses.sfx); o.start(t); o.stop(t + len + 0.05);
}
export const sfx = {
  // 동네 이브 (6-D): 야옹 · 골골송 · 하악질 · 짧은 울음 / 망태할배 반응음
  meow: limited('meow', 1.2, () => meowAt(0, 560, 840, 0.45, 0.07)),
  purr: limited('purr', 1.6, () => { // 골골: 낮은 잡음을 1초에 25번 떨게
    const t = ctx.currentTime, g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    env(g, t, 0.07, 0.15, 1.4); lfo.type = 'square'; lfo.frequency.value = 25; lg.gain.value = 0.035; lfo.connect(lg).connect(g.gain); lfo.start(t); lfo.stop(t + 1.5);
    noiseHit(t, 1.4, 'lowpass', 160, 1, g, 0.7); g.connect(buses.sfx);
  }),
  hiss: limited('hiss', 1.0, () => { if (!ctx) return; noiseHit(ctx.currentTime, 0.55, 'highpass', 2800, 0.12, buses.sfx, 0.7); }),
  catCry: limited('catCry', 1.0, () => meowAt(0, 700, 1050, 0.28, 0.08)),
  grumble: limited('grumble', 2.0, () => { tone(150, 0.2, { type: 'triangle', vol: 0.08, to: 120 }); tone(130, 0.3, { type: 'triangle', vol: 0.08, to: 190, at: 0.2 }); }), // 망태할배 "어흠?"
  // 서울 (12-14): 망태 흔들기·탈출 · 연탄 검댕·닦기 · 철가방 · 도깨비불
  sackSwing: () => { noise(0.16, 900, 0.14); noise(0.1, 2400, 0.05, 0.05); }, // 대나무 망태 바스락
  sackOut: () => { noise(0.25, 1400, 0.15); tone(520, 0.12, { vol: 0.1 }); tone(780, 0.18, { vol: 0.1, at: 0.1 }); }, // 빠져나옴
  soot: () => { noise(0.45, 260, 0.3); tone(110, 0.25, { type: 'triangle', vol: 0.06, to: 70 }); }, // 퍽 (검댕)
  wipe: limited('wipe', 0.25, () => noise(0.12, 3200, 0.035)), // 문지르기
  tiffin: () => { tone(1250, 0.55, { type: 'triangle', vol: 0.07, to: 1190 }); tone(1870, 0.4, { type: 'triangle', vol: 0.035 }); noise(0.07, 4200, 0.12); tone(1240, 0.3, { type: 'triangle', vol: 0.035, at: 0.2 }); }, // 철가방 쨍그랑
  wispLaugh: limited('wispLaugh', 2, () => [0, 0.15, 0.3, 0.45].forEach((a, i) => tone(900 - i * 55, 0.13, { vol: 0.045, at: a, to: 1010 - i * 55 }))), // 히히히
  wispChime: limited('wispChime', 1.5, () => { tone(1568, 0.7, { vol: 0.03 }); tone(2093, 0.6, { vol: 0.02, at: 0.12 }); }), // 신비로운 반짝임
  bark: () => {
    for (const at of [0,.22]) {
      tone(310,.11,{type:'triangle',to:570,at,vol:.17});
      tone(570,.09,{type:'triangle',to:185,at:at+.07,vol:.14});
      noise(.12,860,.09,at+.015);
    }
  },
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
  win: () => finale(true),
  lose: () => finale(false),
  // 괴물 발소리: 가까울수록 크게(vol 0~1), pan -1(왼쪽)~1(오른쪽)
  step: (vol, pan) => tone(70, 0.16, { type: 'triangle', vol: 0.05 + 0.3 * vol, to: 45, pan }),
  footstep,
  hinge: () => { tone(320, 0.35, { type: 'sawtooth', vol: 0.03, to: 210 }); noise(0.2, 1200, 0.08, 0.25); }, // 펫도어 경첩 끼익 + 탁
  rope: () => noise(0.25, 1600, 0.06),                                    // 줄 마찰
  chain: () => { noise(0.03, 3500, 0.05); tone(2200, 0.02, { type: 'square', vol: 0.015 }); }, // 자전거 체인 딸깍
  bell: () => { tone(2100, 0.6, { vol: 0.06 }); tone(2650, 0.5, { vol: 0.04 }); tone(2100, 0.6, { vol: 0.06, at: 0.18 }); tone(2650, 0.5, { vol: 0.04, at: 0.18 }); }, // 따르릉
  spotted: () => { tone(880, 0.1, { type: 'triangle', vol: 0.09 }); tone(1320, 0.16, { type: 'triangle', vol: 0.09, at: 0.09 }); }, // 비키가 발견함 (짧고 밝게, 무섭지 않게)
  doorBell: () => { tone(1500, 0.5, { vol: 0.05 }); tone(1900, 0.5, { vol: 0.04, at: 0.12 }); },
  train: () => { [0, 0.5].forEach(a => tone(520, 0.45, { type: 'triangle', vol: 0.08, at: a })); noise(1.5, 200, 0.2, 0.6); }, // 출발 기적 + 덜컹
};
