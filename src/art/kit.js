// 6-A 공통 미술 도구: 공유 텍스처(목재 결·직물·타일·벽돌·회벽·기와), 둥근 상자, 큰 실루엣 외곽선
// 표시 전용 — 충돌·상호작용과 무관 (모든 메시는 장식)
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeRng } from '../maze.js';

const texCache = new Map();
// 512 캔버스에 그린 뒤 낮은 대비 잡음 → 반복 텍스처
export function paint(id, draw, { grain = 10, size = 512 } = {}) {
  if (texCache.has(id)) return texCache.get(id);
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), rng = makeRng(id.length * 7919 + 13);
  draw(g, rng, size);
  if (grain) { const im = g.getImageData(0, 0, size, size); for (let i = 0; i < im.data.length; i += 4) { const v = (rng() - 0.5) * grain; im.data[i] += v; im.data[i + 1] += v; im.data[i + 2] += v; } g.putImageData(im, 0, 0); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
  texCache.set(id, t); return t;
}
const hex = n => `#${n.toString(16).padStart(6, '0')}`;
const shade = (n, k) => { const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * k)))); return `rgb(${c})`; };

// 목재 결: 가로 방향(u)으로 결이 흐름 → 판재 긴 축에 맞춰 회전해서 씀
export const woodTex = (base, id = 'wood') => paint(`${id}-${base}`, (g, r, S) => {
  g.fillStyle = hex(base); g.fillRect(0, 0, S, S);
  for (let i = 0; i < 70; i++) { const y = r() * S, a = 0.05 + r() * 0.07; g.strokeStyle = `rgba(40,22,10,${a})`; g.lineWidth = 1 + r() * 2.5; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= S; x += 32) g.lineTo(x, y + Math.sin(x / 70 + i) * (2 + r() * 3)); g.stroke(); }
  for (let i = 0; i < 4; i++) { const x = r() * S, y = r() * S; g.strokeStyle = 'rgba(50,28,12,.12)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, 10 + r() * 10, 4 + r() * 3, 0, 0, 7); g.stroke(); }
});
// 마루판: 판자 줄 + 판마다 약간 다른 톤 (긴 축 = u)
export const plankTex = (base, rows = 8) => paint(`plank-${base}-${rows}`, (g, r, S) => {
  const h = S / rows;
  for (let j = 0; j < rows; j++) { const off = r() * S; g.fillStyle = shade(base, 0.9 + r() * 0.18); g.fillRect(0, j * h, S, h);
    for (let i = 0; i < 18; i++) { const y = j * h + r() * h; g.strokeStyle = 'rgba(40,22,10,.07)'; g.lineWidth = 1 + r() * 2; g.beginPath(); g.moveTo(0, y); g.lineTo(S, y + (r() - 0.5) * 4); g.stroke(); }
    g.fillStyle = 'rgba(30,18,8,.35)'; g.fillRect(0, j * h, S, 2); g.fillRect(off, j * h, 2, h); }
});
export const fabricTex = (base, id = 'fab') => paint(`${id}-${base}`, (g, r, S) => {
  g.fillStyle = hex(base); g.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 4) { g.fillStyle = `rgba(255,255,255,${0.025 + r() * 0.02})`; g.fillRect(0, y, S, 1); }
  for (let x = 0; x < S; x += 4) { g.fillStyle = `rgba(0,0,0,${0.025 + r() * 0.02})`; g.fillRect(x, 0, 1, S); }
}, { grain: 14 });
// 타일: 줄눈은 약하게
export const tileTex = (base, grout = 0xd8d4c8, n = 8) => paint(`tile-${base}-${n}`, (g, r, S) => {
  g.fillStyle = hex(grout); g.fillRect(0, 0, S, S); const s = S / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { g.fillStyle = shade(base, 0.95 + r() * 0.08); g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4); }
}, { grain: 6 });
export const brickTex = (base = 0x985544) => paint(`brick-${base}`, (g, r, S) => {
  g.fillStyle = '#b8a890'; g.fillRect(0, 0, S, S); const h = S / 16, w = S / 6;
  for (let j = 0; j < 16; j++) for (let i = -1; i < 7; i++) { g.fillStyle = shade(base, 0.82 + r() * 0.3); g.fillRect(i * w + (j % 2) * w / 2 + 2, j * h + 2, w - 4, h - 4); }
}, { grain: 12 });
export const plasterTex = (base = 0xd8c8a7) => paint(`plaster-${base}`, (g, r, S) => {
  g.fillStyle = hex(base); g.fillRect(0, 0, S, S);
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '80,60,40'},${0.012 + r() * 0.015})`; /* 낮은 대비 */ g.beginPath(); g.ellipse(r() * S, r() * S, 10 + r() * 40, 6 + r() * 20, r() * 3, 0, 7); g.fill(); }
  const grd = g.createLinearGradient(0, S * 0.75, 0, S); grd.addColorStop(0, 'rgba(70,50,30,0)'); grd.addColorStop(1, 'rgba(70,50,30,.1)'); g.fillStyle = grd; g.fillRect(0, 0, S, S); // 아래쪽 약한 때
}, { grain: 16 });
export const roofTileTex = (base = 0x4a4a52) => paint(`giwa-${base}`, (g, r, S) => {
  const w = S / 10; for (let i = 0; i < 10; i++) { const grd = g.createLinearGradient(i * w, 0, (i + 1) * w, 0); grd.addColorStop(0, shade(base, 0.7)); grd.addColorStop(0.5, shade(base, 1.15)); grd.addColorStop(1, shade(base, 0.7)); g.fillStyle = grd; g.fillRect(i * w, 0, w, S); }
  for (let j = 0; j < S; j += S / 8) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, j, S, 3); }
});
// 벽지: 단색 + 아주 옅은 무늬 (강한 무늬 옆에는 단색 면)
export const wallpaperTex = (base, motif = null) => paint(`wp-${base}-${motif}`, (g, r, S) => {
  g.fillStyle = hex(base); g.fillRect(0, 0, S, S);
  if (motif === 'stripe') for (let x = 0; x < S; x += 64) { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x, 0, 24, S); }
  if (motif === 'dot') for (let y = 32; y < S; y += 128) for (let x = 32 + (y / 128 % 2) * 64; x < S; x += 128) { g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
}, { grain: 8 });

const matCache = new Map();
// 재질: 금속은 좁은 반사띠(높은 shininess), 플라스틱은 넓은 하이라이트, 천은 무광
export function mat(kind, color, map = null, repeat = null) {
  const key = `${kind}-${color}-${map?.uuid}-${repeat}`;
  if (matCache.has(key)) return matCache.get(key);
  let m;
  if (kind === 'metal') m = new T.MeshPhongMaterial({ color, shininess: 90, specular: 0x777777 });
  else if (kind === 'plastic') m = new T.MeshPhongMaterial({ color, shininess: 22, specular: 0x333333 });
  else if (kind === 'glass') m = new T.MeshPhongMaterial({ color, shininess: 100, specular: 0xffffff, transparent: true, opacity: 0.25, depthWrite: false });
  else if (kind === 'glow') m = new T.MeshBasicMaterial({ color });
  else m = new T.MeshLambertMaterial({ color });
  if (map) { m.map = map; if (repeat) { m.map = map.clone(); m.map.needsUpdate = true; m.map.repeat.set(...repeat); } }
  matCache.set(key, m); return m;
}
// 둥근 상자 (모서리 반경 r m). 크기 (w, h, d), 중심 (x, y, z)
const geoCache = new Map();
export function rbox(w, h, d, r = 0.01) {
  const k = `${w.toFixed(3)}-${h.toFixed(3)}-${d.toFixed(3)}-${r}`;
  if (!geoCache.has(k)) { // 작은 모서리·얇은 판은 평범한 상자 (삼각형 수 절약), 둥근 모서리는 눈에 띄는 크기에만
    const rr = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
    geoCache.set(k, rr < 0.012 || Math.min(w, h, d) < 4 * rr ? new T.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, rr < 0.04 ? 1 : 2, rr));
  }
  return geoCache.get(k);
}
export function part(parent, material, w, h, d, x, y, z, r = 0.01, rot = null) {
  const m = new T.Mesh(rbox(w, h, d, r), material); m.position.set(x, y, z); if (rot) m.rotation.set(...rot); parent.add(m); return m;
}
export function cyl(parent, material, rt, rb, h, x, y, z, seg = 16, rot = null) {
  const m = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), material); m.position.set(x, y, z); if (rot) m.rotation.set(...rot); parent.add(m); return m;
}
// 큰 실루엣에만 얇은 짙은 외곽선 (뒷면 확대 껍질). 작은 소품에는 쓰지 않음
const inkMat = new T.MeshBasicMaterial({ color: 0x2a1e18, side: T.BackSide });
export function outline(mesh, t = 0.012) {
  const o = new T.Mesh(mesh.geometry, inkMat);
  mesh.geometry.computeBoundingBox(); const s = mesh.geometry.boundingBox.getSize(new T.Vector3());
  o.scale.set(1 + 2 * t / Math.max(s.x, 1e-3), 1 + 2 * t / Math.max(s.y, 1e-3), 1 + 2 * t / Math.max(s.z, 1e-3));
  mesh.add(o); return o;
}
// 바닥 접지 그림자 (가구 아래 어두운 판, 낮은 대비)
const shadowTex = () => paint('contact', (g, r, S) => { const grd = g.createRadialGradient(S / 2, S / 2, S * 0.1, S / 2, S / 2, S / 2); grd.addColorStop(0, 'rgba(0,0,0,.45)'); grd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = grd; g.fillRect(0, 0, S, S); }, { grain: 0, size: 128 });
export function contact(parent, w, d, x, y, z, a = 0.6) {
  const m = new T.Mesh(new T.PlaneGeometry(w * 1.25, d * 1.25), new T.MeshBasicMaterial({ map: shadowTex(), transparent: true, opacity: a, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.003, z); m.renderOrder = 1; parent.add(m); return m;
}
export const PAL = { cream: 0xf6e5b5, mint: 0x78c7b1, grape: 0x8663a3, coral: 0xde765f, brick: 0x985544, iron: 0x42767b, plaster: 0xd8c8a7, sign: 0xaf4939 };

// 움직이지 않는 장식 메시를 재질별로 합침 (그리기 호출 줄이기). keep(obj)가 true인 물체와 그 아래는 그대로 둠
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export function bakeStatic(group, keep = () => false) {
  group.updateMatrixWorld(true);
  const inv = new T.Matrix4().copy(group.matrixWorld).invert(), byMat = new Map(), victims = [];
  const visit = o => {
    if (o !== group && (keep(o) || o.isSprite || o.isLight)) return;
    if (o.isMesh && !Array.isArray(o.material) && o.visible) {
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (!g.attributes.normal) g.computeVertexNormals();
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      if (!byMat.has(o.material)) byMat.set(o.material, []);
      byMat.get(o.material).push(g); victims.push([o, o.material]);
    }
    for (const c of [...o.children]) visit(c);
  };
  visit(group);
  const ok = new Set();
  for (const [m, list] of byMat) { // 합치지 못한 재질은 원래 메시를 그대로 둠
    let merged = null; try { merged = mergeGeometries(list, false); } catch { merged = null; }
    if (!merged) { console.warn('bakeStatic: 합치기 실패', m.name || m.type, list.map(g => Object.keys(g.attributes).join('/'))); continue; }
    const mesh = new T.Mesh(merged, m); mesh.renderOrder = m.transparent ? 1 : 0; group.add(mesh); list.forEach(g => g.dispose()); ok.add(m);
  }
  for (const [o, m] of victims) if (ok.has(m)) o.parent?.remove(o);
  return ok.size;
}
