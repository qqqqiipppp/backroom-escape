// 6-A 그 시절 우리 동네 꾸미기: 1980년대 후반 8월 서울 주택가, 만화풍 40% · 반실사 60%
// 벽돌 #985544 · 철문 #42767B · 회벽 #D8C8A7 · 바랜 간판 #AF4939. 충돌 상자(layout.js)는 그대로, 표시만 바꿈
// 시대가 불분명한 간판·물건은 보편적인 형태로 단순화 (LED·현대 브랜드 없음)
import * as T from 'three';
import { TOWN, ROADS, BUILDINGS, INTERIORS, LAMPS, TRAIN_DOOR } from './layout.js';
import { PAL, mat, part, cyl, outline, contact, woodTex, plankTex, fabricTex, tileTex, brickTex, plasterTex, roofTileTex, paint } from '../art/kit.js';

const lam = c => mat('lam', c), plas = c => mat('plastic', c), metal = c => mat('metal', c);
const wood = c => mat('lam', 0xffffff, woodTex(c));
const box = (g, m, x0, x1, y0, y1, z0, z1, r = 0.01) => part(g, m, x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, r);

// 건물마다 외벽·지붕·창 조합 (외관용 10동도 서로 다르게)
const STYLE = {
  home: { wall: 'plaster', roof: 'giwa', tint: 0xe0d0b0, gate: true }, stationery: { wall: 'plaster', roof: 'flat', tint: 0xe8d8a8, awning: 0x3d6a8a },
  photo: { wall: 'plaster', roof: 'flat', tint: 0xd0d6da, tank: true }, arcade: { wall: 'brick', roof: 'flat', tint: 0x8a5a6a, tank: true },
  chinese: { wall: 'brick', roof: 'flat', tint: PAL.brick, awning: 0xaf4939 }, station: { wall: 'plaster', roof: 'giwa', tint: 0xe4d8c0, clock: true },
  school: { wall: 'brick', roof: 'flat', tint: 0xa86a50, tank: true }, hospital: { wall: 'plaster', roof: 'flat', tint: 0xf0f0ea, cross: true },
  store: { wall: 'plaster', roof: 'flat', tint: 0xd8c090, awning: 0x3a6a4a, crates: true }, bath: { wall: 'brick', roof: 'flat', tint: 0x9a6a5a, chimney: true },
  f1: { wall: 'plaster', roof: 'giwa', tint: 0xcfbf9f, gate: true, pots: true }, f2: { wall: 'plaster', roof: 'flat', tint: 0xd0c0a0, shutter: true },
  f3: { wall: 'brick', roof: 'flat', tint: PAL.brick, tank: true, jars: true }, f4: { wall: 'plaster', roof: 'giwa', tint: 0xe8e0c8, gate: true, pots: true },
  f5: { wall: 'plaster', roof: 'flat', tint: 0xc8d0b8, shutter: true, tank: true }, f6: { wall: 'brick', roof: 'flat', tint: 0x8a5040, shutter: true, jars: true },
  f7: { wall: 'plaster', roof: 'flat', tint: 0xd8e8d8, shutter: true }, f8: { wall: 'brick', roof: 'flat', tint: 0x7a5a4a, shutter: true, tank: true },
  f9: { wall: 'plaster', roof: 'giwa', tint: 0xd8d0b0, gate: true }, f10: { wall: 'brick', roof: 'giwa', tint: 0xb07060, cross2: true },
};
const frontZ = b => (b.front === 'n' ? b.z1 : b.front === 's' ? b.z0 : b.z0 > 30 ? b.z0 : b.z1);

// 바깥 건물 하나: 외벽(재질), 지붕(기와·평지붕+난간), 창틀·유리(밤에 켜짐), 옥상 물탱크·장독, 대문·셔터·화분, 차양
export function building(g, b, windowMats) {
  const st = STYLE[b.id] || { wall: 'plaster', roof: 'flat', tint: b.color };
  const W = b.x1 - b.x0, D = b.z1 - b.z0;
  const wm = st.wall === 'brick' ? mat('lam', 0xffffff, brickTex(st.tint), null) : mat('lam', 0xffffff, plasterTex(st.tint));
  const body = new T.Mesh(new T.BoxGeometry(W, b.h, D), wm);
  const tex = wm.map.clone(); tex.needsUpdate = true; tex.repeat.set(W / (st.wall === 'brick' ? 3 : 5), b.h / (st.wall === 'brick' ? 3 : 5)); body.material = new T.MeshLambertMaterial({ map: tex });
  body.position.set((b.x0 + b.x1) / 2, b.h / 2, (b.z0 + b.z1) / 2); g.add(body); outline(body, 0.03);
  box(g, lam(0x6a6460), b.x0 - 0.05, b.x1 + 0.05, 0, 0.35, b.z0 - 0.05, b.z1 + 0.05, 0.01); // 아래 굽(때 탄 시멘트)
  if (st.roof === 'giwa') { // 박공 기와지붕: 처마가 나옴
    const ridgeH = Math.min(2.4, D * 0.35), geo = new T.BufferGeometry(), x0 = b.x0 - 0.5, x1 = b.x1 + 0.5, z0 = b.z0 - 0.6, z1 = b.z1 + 0.6, y = b.h, zm = (z0 + z1) / 2;
    const v = [x0, y, z0, x1, y, z0, x1, y + ridgeH, zm, x0, y + ridgeH, zm, x0, y, z1, x1, y, z1, x1, y + ridgeH, zm, x0, y + ridgeH, zm];
    geo.setAttribute('position', new T.Float32BufferAttribute(v, 3)); const L = Math.hypot(ridgeH, zm - z0);
    geo.setAttribute('uv', new T.Float32BufferAttribute([0, 0, (x1 - x0) / 2, 0, (x1 - x0) / 2, L / 2, 0, L / 2, 0, 0, (x1 - x0) / 2, 0, (x1 - x0) / 2, L / 2, 0, L / 2], 2));
    geo.setIndex([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7]); geo.computeVertexNormals();
    const rm = new T.Mesh(geo, new T.MeshLambertMaterial({ map: roofTileTex(0x4a4e58), side: T.DoubleSide })); g.add(rm);
    for (const s of [x0, x1]) { const gb = new T.BufferGeometry(); gb.setAttribute('position', new T.Float32BufferAttribute([s, y, z0 + 0.6, s, y, z1 - 0.6, s, y + ridgeH * 0.9, zm], 3)); gb.computeVertexNormals(); g.add(new T.Mesh(gb, new T.MeshLambertMaterial({ color: st.tint, side: T.DoubleSide }))); }
    box(g, lam(0x2e3038), x0, x1, y + ridgeH - 0.05, y + ridgeH + 0.18, zm - 0.15, zm + 0.15, 0.05); // 용마루
  } else { // 평지붕 + 낮은 난간
    box(g, lam(0x8a8478), b.x0 - 0.1, b.x1 + 0.1, b.h, b.h + 0.12, b.z0 - 0.1, b.z1 + 0.1, 0.01);
    for (const [x0, x1, z0, z1] of [[b.x0 - 0.1, b.x1 + 0.1, b.z0 - 0.1, b.z0 + 0.1], [b.x0 - 0.1, b.x1 + 0.1, b.z1 - 0.1, b.z1 + 0.1], [b.x0 - 0.1, b.x0 + 0.1, b.z0, b.z1], [b.x1 - 0.1, b.x1 + 0.1, b.z0, b.z1]]) box(g, wm === null ? lam(0xcccccc) : lam(shadeHex(st.tint, 0.85)), x0, x1, b.h + 0.12, b.h + 0.75, z0, z1, 0.02);
    if (st.tank) { const t = cyl(g, plas(0x4a7aa8), 0.6, 0.6, 1.3, b.x1 - 1.2, b.h + 0.8, b.z1 - 1.2, 18); outline(t, 0.02); cyl(g, plas(0x3a6a98), 0.62, 0.62, 0.08, b.x1 - 1.2, b.h + 1.46, b.z1 - 1.2, 18); for (const d of [-0.4, 0.4]) box(g, metal(0x6a6a6a), b.x1 - 1.2 + d - 0.04, b.x1 - 1.2 + d + 0.04, b.h + 0.12, b.h + 0.18, b.z1 - 1.9, b.z1 - 0.5, 0.01); } // 옥상 물탱크
    if (st.jars) jars(g, b.x0 + 1.2, b.h + 0.12, b.z1 - 1.0, 4);
    if (st.chimney) { const c = box(g, mat('lam', 0xffffff, brickTex(0x8a5040)), b.x1 - 1.3, b.x1 - 0.6, b.h, b.h + 4.5, b.z1 - 1.3, b.z1 - 0.6, 0.02); outline(c, 0.02); }
  }
  // 창: 앞면·옆면, 틀(짙은 회색)·유리(밤에 켜짐)·방범창 일부
  const fz = frontZ(b), out = fz === b.z0 ? -1 : 1;
  const wmat = new T.MeshLambertMaterial({ color: 0x8aa8b8, emissive: 0xffd890, emissiveIntensity: 0 }); windowMats.push(wmat);
  for (let x = b.x0 + 1.2; x < b.x1 - 0.8; x += 2.2) for (let y = 1.4; y < b.h - 0.8; y += 2.4) {
    if (b.enter && Math.abs(x - b.door) < 1.5 && y < 3.2) continue;
    if ((st.shutter || st.gate) && y < 2.5 && Math.abs(x - (b.x0 + b.x1) / 2) < 1.6) continue;
    windowAt(g, x, y, fz + out * 0.01, out, wmat, (Math.floor(x) + b.id.length) % 3 === 0);
  }
  for (let z = b.z0 + 1.2; z < b.z1 - 0.8; z += 2.6) for (let y = 1.4; y < b.h - 0.8; y += 2.4) for (const sx of [-1, 1]) windowSide(g, sx < 0 ? b.x0 - 0.01 : b.x1 + 0.01, y, z, sx, wmat);
  // 외관용 대문·셔터 (안 열림: 손잡이·간판 없음)
  const cxm = (b.x0 + b.x1) / 2;
  if (st.gate) { const gm = metal(PAL.iron); box(g, lam(0xc8bca0), cxm - 1.4, cxm + 1.4, 0, 2.5, fz + out * 0.02, fz + out * 0.25, 0.02); box(g, gm, cxm - 1.1, cxm + 1.1, 0.1, 2.25, fz + out * 0.26, fz + out * 0.3, 0.01);
    for (let x = cxm - 1.0; x <= cxm + 1.0; x += 0.25) box(g, metal(0x356268), x - 0.015, x + 0.015, 0.15, 2.2, fz + out * 0.31, fz + out * 0.33, 0.005); }
  if (st.shutter) { const sm = mat('metal', 0xa0a4a6); box(g, sm, cxm - 1.5, cxm + 1.5, 0.05, 2.4, fz + out * 0.02, fz + out * 0.08, 0.01); for (let y = 0.2; y < 2.4; y += 0.12) box(g, metal(0x8a8e90), cxm - 1.5, cxm + 1.5, y, y + 0.02, fz + out * 0.081, fz + out * 0.09, 0.003); box(g, metal(0x6a6e70), cxm - 1.6, cxm + 1.6, 2.4, 2.75, fz + out * 0.02, fz + out * 0.35, 0.03); }
  if (st.pots) for (let i = 0; i < 3; i++) { const x = b.x0 + 0.6 + i * 0.5; cyl(g, lam(0xa0583a), 0.18, 0.13, 0.3, x, 0.15, fz + out * 0.35, 12); const lf = new T.Mesh(new T.SphereGeometry(0.22, 10, 8), lam(0x4a7a3a)); lf.position.set(x, 0.45, fz + out * 0.35); lf.scale.y = 0.8; g.add(lf); }
  if (st.awning) { const am = mat('lam', 0xffffff, stripeTex(st.awning)); const aw = part(g, am, Math.min(W - 0.6, 5), 0.05, 1.2, b.enter ? b.door : cxm, 3.1, fz + out * 0.55, 0.02, [out * -0.35, 0, 0]); void aw; }
  if (st.crates) for (let i = 0; i < 3; i++) bottleCrate(g, b.x0 + 0.7 + i * 0.75, 0, fz + out * 0.55, i);
  if (st.cross) { const cr = new T.Group(); cr.position.set(b.x1 - 1.2, b.h - 1.2, fz + out * 0.05); box(cr, lam(0x2f8f4a), -0.12, 0.12, -0.4, 0.4, 0, 0.05); box(cr, lam(0x2f8f4a), -0.4, 0.4, -0.12, 0.12, 0, 0.05); g.add(cr); } // 병원 녹십자 (안전지대 표식)
  if (st.cross2) { box(g, lam(0xf0e8d8), (b.x0 + b.x1) / 2 - 0.08, (b.x0 + b.x1) / 2 + 0.08, b.h + 2.0, b.h + 4.2, b.z0 + 2, b.z0 + 2.16); box(g, lam(0xf0e8d8), (b.x0 + b.x1) / 2 - 0.6, (b.x0 + b.x1) / 2 + 0.6, b.h + 3.4, b.h + 3.56, b.z0 + 2, b.z0 + 2.16); }
  if (st.clock) { const c = cyl(g, lam(0xf8f4e8), 0.6, 0.6, 0.08, b.door, b.h - 1.2, fz + out * 0.06, 24, [Math.PI / 2, 0, 0]); outline(c, 0.02); box(g, lam(0x2a2a2a), b.door - 0.02, b.door + 0.02, b.h - 1.2, b.h - 0.8, fz + out * 0.11, fz + out * 0.12); box(g, lam(0x2a2a2a), b.door, b.door + 0.3, b.h - 1.22, b.h - 1.18, fz + out * 0.11, fz + out * 0.12); }
  if (b.enter) { // 입장 가능: 문틀 + 간판 틀 (외관용과 형태로도 구분)
    const fm = lam(0x5a4434); box(g, fm, b.door - 0.75, b.door - 0.6, 0, 2.3, fz + out * 0.0, fz + out * 0.12); box(g, fm, b.door + 0.6, b.door + 0.75, 0, 2.3, fz + out * 0.0, fz + out * 0.12); box(g, fm, b.door - 0.75, b.door + 0.75, 2.15, 2.3, fz, fz + out * 0.12);
    box(g, lam(0xf0e8d0), b.door - 0.7, b.door + 0.7, 0, 0.05, fz + out * 0.0, fz + out * 0.6, 0.005); // 문턱 앞 시멘트
    const sw = Math.min(4, W - 0.4) + 0.3; box(g, metal(0x5a5a5a), b.door - sw / 2, b.door + sw / 2, 2.2, 3.2, fz + out * 0.02, fz + out * 0.04, 0.01); // 간판 뒤 철판 틀
  }
  contact(g, W, D, (b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2, 0.35);
}
function windowAt(g, x, y, z, out, wmat, bars) {
  const fm = lam(0x4a4440); box(g, fm, x - 0.56, x + 0.56, y - 0.5, y + 0.5, z, z + out * 0.06, 0.008);
  const gl = new T.Mesh(new T.PlaneGeometry(1.0, 0.88), wmat); gl.position.set(x, y, z + out * 0.065); gl.rotation.y = out < 0 ? Math.PI : 0; g.add(gl);
  box(g, fm, x - 0.02, x + 0.02, y - 0.44, y + 0.44, z + out * 0.06, z + out * 0.08, 0.004);
  box(g, lam(0xc8c0b0), x - 0.65, x + 0.65, y - 0.56, y - 0.5, z, z + out * 0.18, 0.01); // 창턱
  if (bars) for (let k = -2; k <= 2; k++) box(g, metal(0x3a3a3a), x + k * 0.2 - 0.008, x + k * 0.2 + 0.008, y - 0.46, y + 0.46, z + out * 0.12, z + out * 0.135, 0.003); // 방범창
}
function windowSide(g, x, y, z, sx, wmat) { const fm = lam(0x4a4440); box(g, fm, x, x + sx * 0.06, y - 0.5, y + 0.5, z - 0.5, z + 0.5, 0.008); const gl = new T.Mesh(new T.PlaneGeometry(0.88, 0.88), wmat); gl.position.set(x + sx * 0.065, y, z); gl.rotation.y = sx * Math.PI / 2; g.add(gl); }
const shadeHex = (n, k) => [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.min(255, Math.round(v * k))).reduce((s, v) => s * 256 + v, 0);
const stripeTex = c => paint(`awn-${c}`, (g, r, S) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f2ead8' : `#${c.toString(16).padStart(6, '0')}`; g.fillRect(i * S / 8, 0, S / 8, S); } }, { grain: 8 });
// 장독대: 크고 작은 옹기
export function jars(g, x, y, z, n) { for (let i = 0; i < n; i++) { const r = 0.28 - (i % 3) * 0.06, px = x + (i % 2) * 0.7, pz = z - Math.floor(i / 2) * 0.7; const j = new T.Mesh(new T.SphereGeometry(r, 14, 10), mat('plastic', 0x5a3a2a)); j.scale.y = 1.15; j.position.set(px, y + r * 1.1, pz); g.add(j); cyl(g, mat('plastic', 0x4a2e22), r * 0.6, r * 0.6, 0.06, px, y + r * 2.2, pz, 12); } }
function bottleCrate(g, x, y, z, i) { box(g, plas([0xd8b040, 0x3a7a5a, 0xc04a3a][i % 3]), x - 0.3, x + 0.3, y, y + 0.28, z - 0.2, z + 0.2, 0.02); for (let a = 0; a < 4; a++) for (let c = 0; c < 2; c++) cyl(g, mat('glass', 0x5a9a6a), 0.035, 0.035, 0.24, x - 0.2 + a * 0.13, y + 0.36, z - 0.08 + c * 0.16, 8); }

// 전봇대 (가로등 충돌 자리 그대로): 콘크리트 기둥 + 완목 + 가로등 팔, 기둥 사이로 처진 전선
export function poles(g, lampMats) {
  const conc = mat('lam', 0xffffff, plasterTex(0xb0aca4)), out = [];
  for (const [x, z] of LAMPS) {
    const p = cyl(g, conc, 0.1, 0.14, 7.5, x, 3.75, z, 12); outline(p, 0.02);
    box(g, wood(0x5a4434), x - 0.9, x + 0.9, 6.9, 7.0, z - 0.05, z + 0.05, 0.01); box(g, wood(0x5a4434), x - 0.6, x + 0.6, 6.4, 6.48, z - 0.05, z + 0.05, 0.01); // 완목
    for (const dx of [-0.8, -0.3, 0.3, 0.8]) cyl(g, plas(0xe8e4dc), 0.035, 0.035, 0.1, x + dx, 7.05, z, 8); // 애자
    const toRoad = z > 30 ? -1 : 1; box(g, metal(0x4a4a4a), x - 0.04, x + 0.04, 4.35, 4.42, z, z + toRoad * 1.2, 0.01);
    const m = new T.MeshLambertMaterial({ color: 0xeeeeee, emissive: 0xffd890, emissiveIntensity: 0 }); lampMats.push(m);
    const shade = cyl(g, metal(0x3a4a3a), 0.05, 0.22, 0.14, x, 4.32, z + toRoad * 1.15, 14); void shade;
    const bulb = new T.Mesh(new T.SphereGeometry(0.1, 10, 8), m); bulb.position.set(x, 4.2, z + toRoad * 1.15); g.add(bulb);
    box(g, lam(0xd8d0b8), x - 0.12, x + 0.12, 1.6, 2.2, z - 0.15, z - 0.13, 0.005); // 기둥 전단지 자리(무늬 없음)
    out.push([x, z]);
  }
  // 같은 줄(북쪽 / 남쪽) 이웃 기둥끼리 전선 3가닥, 가운데가 처짐
  const wireM = new T.MeshBasicMaterial({ color: 0x1e1e1e });
  for (const row of [out.filter(p => p[1] > 30).sort((a, b) => a[0] - b[0]), out.filter(p => p[1] < 30).sort((a, b) => a[0] - b[0])])
    for (let i = 1; i < row.length; i++) for (const dx of [-0.8, 0.3, 0.8]) {
      const [x0, z0] = row[i - 1], [x1, z1] = row[i], pts = [];
      for (let t = 0; t <= 1.0001; t += 0.1) pts.push(new T.Vector3(x0 + dx + (x1 - x0) * t, 7.08 - Math.sin(Math.PI * t) * 0.9, z0 + (z1 - z0) * t));
      g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 16, 0.012, 4), wireM));
    }
}
// 동네 둘레 담벼락 (높낮이·재질이 구역마다 다름, 바깥 울타리 충돌선 위) · 고무대야 · 평상
export function walls(g) {
  const seg = (x0, x1, z0, z1, h, brick) => { const m = brick ? mat('lam', 0xffffff, brickTex(PAL.brick)) : mat('lam', 0xffffff, plasterTex(0xc8bca0)); const w = box(g, m, x0, x1, 0, h, z0, z1, 0.02); box(g, lam(0x7a7068), x0 - 0.04, x1 + 0.04, h, h + 0.08, z0 - 0.04, z1 + 0.04, 0.01); void w; };
  for (let x = 0; x < TOWN.w; x += 6) { const h = 1.6 + ((x * 7) % 5) * 0.2; seg(x, Math.min(TOWN.w, x + 6), -0.4, 0, h, (x / 6) % 3 === 0); seg(x, Math.min(TOWN.w, x + 6), TOWN.d, TOWN.d + 0.4, h + 0.2, (x / 6) % 3 === 1); }
  for (let z = 0; z < TOWN.d; z += 6) { if (z > 24 && z < 36) continue; const h = 1.8 + ((z * 3) % 4) * 0.2; seg(-0.4, 0, z, Math.min(TOWN.d, z + 6), h, true); seg(TOWN.w, TOWN.w + 0.4, z, Math.min(TOWN.d, z + 6), h, false); }
  for (const [x, z] of [[17.6, 36.5], [42.8, 25.5], [67.6, 36.4], [0.6, 25.4]]) { cyl(g, plas(0xc8402a), 0.42, 0.34, 0.32, x, 0.16, z, 18); cyl(g, mat('glass', 0x7aa8c0), 0.38, 0.38, 0.02, x, 0.25, z, 18); } // 고무대야 (울타리·벽 가장자리)
  const pb = new T.Group(); pb.position.set(3.2, 0, 35.2); box(pb, wood(0xa07a50), -0.9, 0.9, 0.38, 0.45, -0.45, 0.45, 0.01); for (const [x, z] of [[-0.8, -0.38], [0.8, -0.38], [-0.8, 0.38], [0.8, 0.38]]) box(pb, wood(0x7a5a3a), x - 0.04, x + 0.04, 0, 0.38, z - 0.04, z + 0.04, 0.005); g.add(pb); // 우리 집 앞 평상
  jars(g, 2.6, 0, 45.4, 3); // 우리 집 뒤 장독
}
// 도로: 아스팔트 결 + 바랜 중앙선, 큰길 보도 연석
export function roads(g) {
  const asphalt = mat('lam', 0xffffff, plasterTex(0x55565a));
  // 판끼리 겹치면 깜빡임(z-fighting): 골목은 큰길 구간과 언덕 오르막 구간을 잘라 내고 높이도 서로 다르게
  const main = ROADS.find(r => r.name === '큰길'), pieces = [];
  for (const r of ROADS) {
    if (r === main) { pieces.push([r, r.z0, r.z1, 0.006]); continue; }
    const top = r.name === '언덕 골목' ? 44 : r.z1; // 언덕 오르막은 main의 경사판이 덮음
    pieces.push([r, r.z0, main.z0, 0.003], [r, main.z1, top, 0.003]);
  }
  for (const [r, z0, z1, y] of pieces) { if (z1 - z0 < 0.01) continue; const m = new T.Mesh(new T.PlaneGeometry(r.x1 - r.x0, z1 - z0), r === main ? asphalt : mat('lam', 0xffffff, plasterTex(0x8e887c))); const t = m.material.map.clone(); t.needsUpdate = true; t.repeat.set((r.x1 - r.x0) / 6, (z1 - z0) / 6); m.material = new T.MeshLambertMaterial({ map: t }); m.rotation.x = -Math.PI / 2; m.position.set((r.x0 + r.x1) / 2, y, (z0 + z1) / 2); g.add(m); }
  for (let x = 1; x < TOWN.w; x += 4) { const m = new T.Mesh(new T.PlaneGeometry(2, 0.15), lam(0xd8c870)); m.rotation.x = -Math.PI / 2; m.position.set(x + 1, 0.02, 30); g.add(m); } // 중앙선은 도로보다 확실히 위
  for (const z of [26, 34]) box(g, lam(0xb0aca0), 0, TOWN.w, 0, 0.1, z - 0.08, z + 0.08, 0.02);
}

// ---------- 실내 ----------
const FLOOR = { home: 'ondol', school: 'plank', stationery: 'lino', photo: 'lino', hospital: 'tile', store: 'lino', arcade: 'lino', bath: 'tile', chinese: 'tile', station: 'terrazzo' };
export function floorMat(id, I) {
  const k = FLOOR[id];
  if (k === 'ondol') return mat('lam', 0xffffff, paint('ondol', (g, r, S) => { g.fillStyle = '#c8943e'; g.fillRect(0, 0, S, S); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(120,70,20,${0.06 + r() * 0.06})`; g.fillRect(i * S / 4 + 2, j * S / 4 + 2, S / 4 - 4, S / 4 - 4); } }), [I.w / 2, I.d / 2]); // 장판
  if (k === 'plank') return mat('lam', 0xffffff, plankTex(0x9a7a52, 10), [I.w / 2, I.d / 2]);
  if (k === 'tile') return mat('lam', 0xffffff, tileTex(id === 'chinese' ? 0xc8a890 : 0xdce4e6, 0xb8b8b0, 8), [I.w / 2, I.d / 2]);
  if (k === 'terrazzo') return mat('lam', 0xffffff, plasterTex(0xb8b4a8), [I.w / 3, I.d / 3]);
  return mat('lam', 0xffffff, tileTex(id === 'arcade' ? 0x4a4458 : 0xc8bca0, id === 'arcade' ? 0x3a3448 : 0xb0a488, 4), [I.w / 2, I.d / 2]);
}
export const wallMat = (I, L, H) => mat('lam', 0xffffff, plasterTex(I.color), [Math.max(1, L / 3), H / 3]);
// 이름별 실내 모형 (충돌 상자 크기 그대로). b = { x0,x1,z0,z1,h }
const IN = {
  '칠판': (g, b) => { box(g, wood(0x6a4a32), b.x0 - 0.05, b.x1 + 0.05, 0.85, 2.05, b.z0, b.z1); box(g, lam(0x2f4a3a), b.x0, b.x1, 0.9, 2.0, b.z0 - 0.01, b.z0); box(g, wood(0x6a4a32), b.x0, b.x1, 0.84, 0.88, b.z0 - 0.1, b.z0); for (const [x, c] of [[b.x0 + 0.5, 0xffffff], [b.x0 + 0.65, 0xf0d040]]) box(g, lam(c), x, x + 0.08, 0.885, 0.9, b.z0 - 0.06, b.z0 - 0.04); },
  '책상': (g, b) => { box(g, wood(0xb08a5a), b.x0 - 0.05, b.x1 + 0.05, 0.66, 0.7, b.z0 - 0.05, b.z1 + 0.05); for (const [x, z] of [[b.x0, b.z0], [b.x1, b.z0], [b.x0, b.z1], [b.x1, b.z1]]) box(g, metal(0x4a5a6a), x - 0.02, x + 0.02, 0, 0.66, z - 0.02, z + 0.02); box(g, wood(0xb08a5a), b.x0, b.x1, 0.42, 0.45, b.z0 - 0.45, b.z0 - 0.15); box(g, wood(0xb08a5a), b.x0, b.x1, 0.45, 0.8, b.z0 - 0.47, b.z0 - 0.44); for (const x of [b.x0 + 0.04, b.x1 - 0.04]) box(g, metal(0x4a5a6a), x - 0.015, x + 0.015, 0, 0.42, b.z0 - 0.3, b.z0 - 0.27); }, // 책상 + 걸상(뒤쪽, 통행 틈 유지)
  '교탁': (g, b) => { const m = box(g, wood(0x8a6040), b.x0, b.x1, 0, b.h, b.z0, b.z1); outline(m, 0.01); box(g, wood(0x9a7050), b.x0 - 0.04, b.x1 + 0.04, b.h - 0.04, b.h, b.z0 - 0.04, b.z1 + 0.04); box(g, lam(0xf2ead8), b.x0 + 0.2, b.x0 + 0.5, b.h, b.h + 0.02, b.z0 + 0.15, b.z0 + 0.4); },
  '학급문고': (g, b) => bookcase(g, b), '교무실 캐비닛': (g, b) => cabinet(g, b, 0x8a9a8a, 4), '앨범 진열장': (g, b) => glassCase(g, b, 0x6a4a32), '약장': (g, b) => glassCase(g, b, 0xf0f0e8),
  '청소함': (g, b) => cabinet(g, b, 0x7a8a9a, 1), '출석부 책상': (g, b) => desk(g, b, 0x8a6a4a), '진료 책상': (g, b) => desk(g, b, 0xa08a6a),
  '뒤 선반': (g, b) => shelf(g, b, 0x8a6a4a, 3), '불량식품 선반': (g, b) => shelf(g, b, 0x9a7a5a, 4, true), '과자 선반': (g, b) => shelf(g, b, 0x9a7a5a, 4, true), '약품 선반': (g, b) => shelf(g, b, 0x6a6a6a, 4),
  '바가지 선반': (g, b) => shelf(g, b, 0xa08060, 2), '메뉴판 아래 선반': (g, b) => shelf(g, b, 0x7a3a2a, 3), '철가방 선반': (g, b) => { shelf(g, b, 0x7a7a7a, 3); for (let i = 0; i < 2; i++) box(g, metal(0xc8ccd0), b.x0 + 0.05, b.x1 - 0.05, 0.62 + i * 0.4, 0.95 + i * 0.4, b.z0 + 0.2 + i * 0.7, b.z0 + 0.6 + i * 0.7, 0.02); },
  '공책 진열대': (g, b) => { table(g, b, 0x9a7a5a); const cs = [0xd8c070, 0x8ab0d0, 0xd88a7a, 0x9ac08a]; for (let i = 0; i < 6; i++) box(g, lam(cs[i % 4]), b.x0 + 0.1 + i * 0.3, b.x0 + 0.34 + i * 0.3, b.h, b.h + 0.04 + (i % 3) * 0.03, b.z0 + 0.15, b.z1 - 0.15, 0.004); },
  '계산대': (g, b) => { const m = box(g, wood(0x7a5a3a), b.x0, b.x1, 0, b.h, b.z0, b.z1); outline(m, 0.01); box(g, mat('glass', 0xd8e8f0), b.x0 + 0.05, b.x1 - 0.05, b.h, b.h + 0.3, b.z0 + 0.05, b.z1 - 0.05, 0.005); for (let i = 0; i < 5; i++) box(g, lam([0xd04a3a, 0x4a7ad0, 0xe0c040][i % 3]), b.x0 + 0.2 + i * 0.25, b.x0 + 0.38 + i * 0.25, b.h + 0.02, b.h + 0.05, cz(b) - 0.08, cz(b) + 0.08, 0.004); box(g, metal(0x8a8a8a), b.x1 - 0.4, b.x1 - 0.1, b.h, b.h + 0.18, b.z0 + 0.1, b.z0 + 0.4, 0.02); }, // 유리 진열장 + 딱지 + 금전 출납기
  '딱지 상자': (g, b) => { box(g, wood(0xb89a6a), b.x0, b.x1, 0, b.h, b.z0, b.z1); for (let i = 0; i < 6; i++) { const m = cyl(g, lam([0xd04a3a, 0x4a7ad0, 0xe0c040, 0x3a9a5a][i % 4]), 0.07, 0.07, 0.01, cx(b) + ((i % 2) - 0.5) * 0.18, b.h + 0.006 + Math.floor(i / 2) * 0.012, b.z0 + 0.25 + Math.floor(i / 2) * 0.22, 4); m.rotation.y = i; } },
  '배경 천': (g, b) => { box(g, fabricMat(0x8aa0b8), b.x0, b.x1, 0.05, b.h, b.z0, b.z1, 0.02); cyl(g, metal(0x3a3a3a), 0.02, 0.02, b.x1 - b.x0 + 0.3, cx(b), b.h + 0.03, cz(b), 8, [0, 0, Math.PI / 2]); },
  '카메라 삼각대': (g, b) => { for (let i = 0; i < 3; i++) { const a = i * 2.094; cyl(g, metal(0x2a2a2a), 0.012, 0.016, 1.3, cx(b) + Math.cos(a) * 0.2, 0.65, cz(b) + Math.sin(a) * 0.2, 6, [Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2]); } const c = box(g, plas(0x2a2a2a), cx(b) - 0.15, cx(b) + 0.15, 1.3, 1.5, cz(b) - 0.1, cz(b) + 0.12, 0.02); outline(c, 0.008); cyl(g, mat('glass', 0x2a3a4a), 0.06, 0.06, 0.12, cx(b), 1.4, cz(b) - 0.16, 16, [Math.PI / 2, 0, 0]); },
  '조명 상자': (g, b) => { box(g, metal(0x3a3a3a), b.x0, b.x1, 0, 0.6, b.z0, b.z1, 0.02); cyl(g, metal(0x2a2a2a), 0.015, 0.015, 0.8, cx(b), 1.0, cz(b), 8); const s = cyl(g, mat('lam', 0xf8f4e8), 0.3, 0.15, 0.35, cx(b), 1.5, cz(b), 16); void s; },
  '병상': (g, b) => { for (const [x, z] of [[b.x0, b.z0], [b.x1, b.z0], [b.x0, b.z1], [b.x1, b.z1]]) box(g, metal(0xc8ccd0), x - 0.025, x + 0.025, 0, 0.9, z - 0.025, z + 0.025); box(g, metal(0xd0d4d8), b.x0, b.x1, 0.4, 0.45, b.z0, b.z1, 0.01); box(g, fabricMat(0xf8f8f4), b.x0 + 0.03, b.x1 - 0.03, 0.45, 0.6, b.z0 + 0.03, b.z1 - 0.03, 0.04); box(g, fabricMat(0x9ac0c8), b.x0 + 0.5, b.x1 - 0.02, 0.6, 0.64, b.z0, b.z1, 0.02); box(g, fabricMat(0xffffff), b.x0 + 0.06, b.x0 + 0.42, 0.6, 0.68, b.z0 + 0.2, b.z1 - 0.2, 0.04); }, // 철제 침대
  '체중계': (g, b) => { box(g, metal(0xd8dcd8), b.x0, b.x1, 0, 0.08, b.z0, b.z1, 0.02); cyl(g, metal(0xc8ccd0), 0.03, 0.03, 1.2, cx(b), 0.68, b.z1 - 0.06, 8); const d = cyl(g, lam(0xf8f4e8), 0.12, 0.12, 0.04, cx(b), 1.3, b.z1 - 0.06, 20, [Math.PI / 2, 0, 0]); outline(d, 0.006); },
  '침대 옆 탁자': (g, b) => cabinet(g, b, 0xd8dcd8, 1), '음료 상자': (g, b) => bottleCrateIn(g, b), '라면 상자 더미': (g, b) => { for (let i = 0; i < 3; i++) box(g, lam(0xc8a868), b.x0 + 0.02 * i, b.x1 - 0.02 * i, i * 0.33, i * 0.33 + 0.32, b.z0 + 0.02 * i, b.z1 - 0.02 * i, 0.01); },
  '아이스크림 냉동고': (g, b) => { const m = box(g, plas(0xf0f0ec), b.x0, b.x1, 0, b.h, b.z0, b.z1, 0.05); outline(m, 0.01); box(g, mat('glass', 0xc8e0f0), b.x0 + 0.05, b.x1 - 0.05, b.h, b.h + 0.02, b.z0 + 0.05, b.z1 - 0.05); box(g, lam(0x3a7ad0), b.x0, b.x1, b.h - 0.25, b.h - 0.12, b.z0 - 0.005, b.z0); },
  '오락기': (g, b) => arcadeCab(g, b, 0), '오락기 1번': (g, b) => arcadeCab(g, b, 1), '오락기 2번': (g, b) => arcadeCab(g, b, 2),
  '동전 교환기': (g, b) => { const m = box(g, metal(0x8a8a90), b.x0, b.x1, 0, b.h, b.z0, b.z1, 0.03); outline(m, 0.01); box(g, lam(0x2a2a2a), b.x0 - 0.01, b.x0, 1.1, 1.25, cz(b) - 0.1, cz(b) + 0.1); box(g, metal(0xd8b860), b.x0 - 0.04, b.x0, 0.5, 0.6, cz(b) - 0.12, cz(b) + 0.12, 0.01); },
  '뽑기 기계': (g, b) => { const m = box(g, plas(0xd04a6a), b.x0, b.x1, 0, 0.9, b.z0, b.z1, 0.04); outline(m, 0.01); box(g, mat('glass', 0xe0f0ff), b.x0 + 0.04, b.x1 - 0.04, 0.9, 1.5, b.z0 + 0.04, b.z1 - 0.04, 0.02); for (let i = 0; i < 9; i++) { const s = new T.Mesh(new T.SphereGeometry(0.06, 10, 8), plas([0xe0c040, 0x4a9ad0, 0x9ad04a][i % 3])); s.position.set(b.x0 + 0.15 + (i % 3) * 0.25, 0.97 + Math.floor(i / 3) * 0.08, cz(b) - 0.2 + (i % 2) * 0.2); g.add(s); } },
  '의자 더미': (g, b) => { for (let i = 0; i < 3; i++) { box(g, plas(0xd04a3a), b.x0 + 0.1, b.x1 - 0.1, 0.35 + i * 0.06, 0.39 + i * 0.06, b.z0 + 0.1, b.z1 - 0.1, 0.03); } for (const [x, z] of [[b.x0 + 0.15, b.z0 + 0.15], [b.x1 - 0.15, b.z0 + 0.15], [b.x0 + 0.15, b.z1 - 0.15], [b.x1 - 0.15, b.z1 - 0.15]]) box(g, metal(0x8a8a8a), x - 0.015, x + 0.015, 0, 0.35, z - 0.015, z + 0.015); },
  '탕': (g, b) => { const m = box(g, tileM(0x6aa0c0), b.x0, b.x1, 0, b.h, b.z0, b.z1, 0.04); outline(m, 0.01); const wtr = new T.Mesh(new T.PlaneGeometry(b.x1 - b.x0 - 0.2, b.z1 - b.z0 - 0.2), mat('glass', 0x7ab8d0)); wtr.material.opacity = 0.55; wtr.rotation.x = -Math.PI / 2; wtr.position.set(cx(b), b.h - 0.08, cz(b)); g.add(wtr); },
  '옷 사물함': (g, b) => shoeLocker(g, b, 0xa07a50), '평상': (g, b) => { box(g, wood(0xb08a5a), b.x0, b.x1, b.h - 0.08, b.h, b.z0, b.z1, 0.01); for (const [x, z] of [[b.x0 + 0.06, b.z0 + 0.06], [b.x1 - 0.06, b.z0 + 0.06], [b.x0 + 0.06, b.z1 - 0.06], [b.x1 - 0.06, b.z1 - 0.06]]) box(g, wood(0x8a6a4a), x - 0.04, x + 0.04, 0, b.h - 0.08, z - 0.04, z + 0.04); },
  '선풍기 옆 바구니': (g, b) => { cyl(g, plas(0x4a8ad0), (b.x1 - b.x0) / 2, (b.x1 - b.x0) / 2.4, b.h, cx(b), b.h / 2, cz(b), 16); fanStand(g, b.x1 + 0.3, b.z0 + 0.1); },
  '목욕 의자': (g, b) => { box(g, plas(0xd06a5a), b.x0, b.x1, b.h - 0.06, b.h, b.z0, b.z1, 0.04); box(g, plas(0xd06a5a), b.x0 + 0.08, b.x1 - 0.08, 0, b.h - 0.06, b.z0 + 0.08, b.z1 - 0.08, 0.03); cyl(g, plas(0xe8b040), 0.22, 0.18, 0.12, b.x1 + 0.35, 0.06, cz(b), 18); }, // 목욕 의자 + 대야
  '식탁': (g, b) => { cyl(g, wood(0x6a2a22), Math.min(b.x1 - b.x0, b.z1 - b.z0) / 2 + 0.1, Math.min(b.x1 - b.x0, b.z1 - b.z0) / 2 + 0.1, 0.04, cx(b), b.h - 0.02, cz(b), 24); cyl(g, metal(0x3a3a3a), 0.05, 0.05, b.h - 0.04, cx(b), (b.h - 0.04) / 2, cz(b), 10); cyl(g, metal(0x3a3a3a), 0.3, 0.3, 0.03, cx(b), 0.015, cz(b), 16); cyl(g, plas(0xd04a3a), 0.15, 0.15, 0.015, cx(b), b.h + 0.01, cz(b), 16); }, // 원형 식탁 + 돌림판
  '카운터': (g, b) => { const m = box(g, wood(0x7a3a2a), b.x0, b.x1, 0, b.h, b.z0, b.z1); outline(m, 0.01); box(g, metal(0xd8b860), b.x0, b.x1, b.h, b.h + 0.03, b.z0, b.z1, 0.005); cyl(g, plas(0xd8b040), 0.12, 0.12, 0.25, b.x0 + 0.3, b.h + 0.14, cz(b), 12); },
  '화덕': (g, b) => { const m = box(g, metal(0x6a6a6a), b.x0, b.x1, 0, b.h, b.z0, b.z1, 0.02); outline(m, 0.01); for (const x of [b.x0 + 0.4, b.x1 - 0.4]) { cyl(g, metal(0x2a2a2a), 0.25, 0.25, 0.03, x, b.h + 0.015, cz(b), 18); const wok = new T.Mesh(new T.SphereGeometry(0.28, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), metal(0x3a3a3a)); wok.position.set(x, b.h + 0.3, cz(b)); g.add(wok); } },
  '매표소 창구': (g, b) => { const m = box(g, wood(0x6a5a4a), b.x0, b.x1, 0, b.h, b.z0, b.z1); outline(m, 0.01); box(g, mat('glass', 0xc8e0e8), b.x0, b.x1, b.h, 2.4, cz(b) - 0.02, cz(b) + 0.02); box(g, wood(0x5a4a3a), b.x0, b.x1, 2.4, 2.9, b.z0, b.z1); box(g, lam(0x2a2a2a), b.x0 + 0.6, b.x1 - 0.6, b.h + 0.02, b.h + 0.18, b.z0 - 0.01, b.z0 + 0.02); for (let i = 0; i < 4; i++) box(g, lam(0xe8dca8), b.x0 + 0.3 + i * 0.12, b.x0 + 0.38 + i * 0.12, b.h, b.h + 0.004, b.z0 + 0.1, b.z0 + 0.22); }, // 창구 + 종이 승차권
  '대합실 의자': (g, b) => { box(g, wood(0xa07a50), b.x0, b.x1, 0.42, 0.47, b.z0, b.z1, 0.01); box(g, wood(0xa07a50), b.x0, b.x1, 0.47, 0.9, b.z1 - 0.05, b.z1, 0.01); for (const x of [b.x0 + 0.1, cx(b), b.x1 - 0.1]) box(g, metal(0x3a3a3a), x - 0.03, x + 0.03, 0, 0.42, b.z0 + 0.05, b.z1 - 0.05); },
  '시간표 게시판': (g, b) => { box(g, wood(0x5a4434), b.x0, b.x1, 0.3, b.h, b.z0, b.z1); box(g, lam(0xf2ead8), b.x0 - 0.01, b.x0, 0.6, b.h - 0.2, b.z0 + 0.1, b.z1 - 0.1); for (let i = 0; i < 6; i++) box(g, lam(0x3a3a3a), b.x0 - 0.012, b.x0 - 0.01, 0.75 + i * 0.18, 0.78 + i * 0.18, b.z0 + 0.2, b.z1 - 0.3); },
  '짐 수레': (g, b) => { box(g, metal(0x6a7a6a), b.x0, b.x1, 0.25, 0.3, b.z0, b.z1, 0.01); for (const [x, z] of [[b.x0 + 0.1, b.z0 + 0.1], [b.x1 - 0.1, b.z0 + 0.1], [b.x0 + 0.1, b.z1 - 0.1], [b.x1 - 0.1, b.z1 - 0.1]]) cyl(g, plas(0x2a2a2a), 0.1, 0.1, 0.05, x, 0.1, z, 12, [Math.PI / 2, 0, 0]); box(g, lam(0x8a6a4a), b.x0 + 0.1, b.x1 - 0.3, 0.3, 0.6, b.z0 + 0.1, b.z1 - 0.1, 0.03); },
  '분실물 상자': (g, b) => { box(g, wood(0x9a7a5a), b.x0, b.x1, 0, b.h, b.z0, b.z1); box(g, lam(0xc8a868), b.x0 + 0.1, b.x0 + 0.4, b.h, b.h + 0.15, b.z0 + 0.1, b.z1 - 0.1, 0.03); },
  '승강장 끝': (g, b) => box(g, metal(0x8a8a8a), b.x0, b.x1, 0, b.h, b.z0, b.z1),
  '기차': (g, b) => { const m = box(g, plas(0x3a6a5a), b.x0, b.x1 + 2, 0.3, b.h, b.z0 - 3, b.z1 + 3, 0.15); outline(m, 0.02); box(g, plas(0xe8d8a0), b.x0 - 0.01, b.x0, 1.2, 1.5, b.z0 - 3, b.z1 + 3); for (let z = b.z0 - 2.5; z < b.z1 + 2.5; z += 1.6) if (Math.abs(z - TRAIN_DOOR.z) > 1) box(g, mat('glass', 0x8ab0c0), b.x0 - 0.012, b.x0 - 0.002, 1.6, 2.4, z, z + 1.1, 0.02); for (let z = b.z0 - 3; z < b.z1 + 3; z += 1) box(g, lam(0x2a2a2a), b.x0 + 0.2, b.x0 + 1.6, 0.0, 0.3, z, z + 0.6, 0.05); },
  'TV 받침': (g, b) => { box(g, wood(0x6a4a32), b.x0, b.x1, 0, b.h, b.z0, b.z1); const tv = box(g, plas(0x5a4a3a), cx(b) - 0.35, cx(b) + 0.35, b.h, b.h + 0.55, b.z0 + 0.05, b.z1, 0.04); outline(tv, 0.01); box(g, mat('glass', 0x5a7078), cx(b) - 0.25, cx(b) + 0.15, b.h + 0.1, b.h + 0.45, b.z0 + 0.03, b.z0 + 0.05, 0.03); box(g, plas(0xe0d8c8), b.x1 - 0.35, b.x1 - 0.1, b.h, b.h + 0.08, b.z0 + 0.1, b.z0 + 0.3, 0.02); cyl(g, plas(0x2a2a2a), 0.03, 0.03, 0.01, b.x1 - 0.22, b.h + 0.085, b.z0 + 0.2, 10); }, // 브라운관 TV + 다이얼 전화기
  '밥상': (g, b) => { box(g, wood(0x8a3a22), b.x0, b.x1, b.h - 0.04, b.h, b.z0, b.z1, 0.03); for (const [x, z] of [[b.x0 + 0.08, b.z0 + 0.08], [b.x1 - 0.08, b.z0 + 0.08], [b.x0 + 0.08, b.z1 - 0.08], [b.x1 - 0.08, b.z1 - 0.08]]) box(g, wood(0x6a2a18), x - 0.03, x + 0.03, 0, b.h - 0.04, z - 0.03, z + 0.03); for (let i = 0; i < 3; i++) cyl(g, plas(0xf0ece0), 0.07, 0.05, 0.06, b.x0 + 0.3 + i * 0.4, b.h + 0.03, cz(b), 14); },
  '자개장': (g, b) => { const m = box(g, lam(0x2a1a14), b.x0, b.x1, 0, b.h, b.z0, b.z1, 0.01); outline(m, 0.01); for (let i = 0; i < 4; i++) { const p = new T.Mesh(new T.CircleGeometry(0.18, 6), mat('metal', 0xd8e0e8)); p.position.set(b.x0 + 0.4 + i * 0.75, 1.1, b.z0 - 0.005); p.rotation.y = Math.PI; g.add(p); } for (let i = 1; i < 4; i++) box(g, lam(0x1a100c), b.x0 + i * 0.75 - 0.005, b.x0 + i * 0.75 + 0.005, 0.05, b.h - 0.05, b.z0 - 0.006, b.z0); }, // 자개 무늬(단순화)
  '이불': (g, b) => { box(g, fabricMat(0xd88aa0), b.x0, b.x1, 0, b.h, b.z0, b.z1, 0.05); box(g, fabricMat(0xf0e8d8), b.x0 + 0.1, b.x0 + 0.6, b.h, b.h + 0.1, b.z0 + 0.3, b.z1 - 0.3, 0.04); },
};
const cx = b => (b.x0 + b.x1) / 2, cz = b => (b.z0 + b.z1) / 2;
const fabricMat = c => mat('lam', 0xffffff, fabricTex(c));
const tileM = c => mat('lam', 0xffffff, tileTex(c, 0xd8dcd8, 6));
function table(g, b, c) { box(g, wood(c), b.x0, b.x1, b.h - 0.04, b.h, b.z0, b.z1); for (const [x, z] of [[b.x0 + 0.05, b.z0 + 0.05], [b.x1 - 0.05, b.z0 + 0.05], [b.x0 + 0.05, b.z1 - 0.05], [b.x1 - 0.05, b.z1 - 0.05]]) box(g, wood(c), x - 0.03, x + 0.03, 0, b.h - 0.04, z - 0.03, z + 0.03); }
function desk(g, b, c) { table(g, b, c); box(g, wood(c), b.x0 + 0.05, b.x0 + 0.5, 0.2, b.h - 0.04, b.z0 + 0.03, b.z1 - 0.03); box(g, lam(0xf2ead8), b.x1 - 0.5, b.x1 - 0.2, b.h, b.h + 0.03, b.z0 + 0.15, b.z0 + 0.4); cyl(g, metal(0x2a6a4a), 0.07, 0.09, 0.02, b.x1 - 0.15, b.h + 0.01, b.z1 - 0.15, 12); }
function shelf(g, b, c, n, snacks = false) { for (const [x, z] of [[b.x0, b.z0], [b.x1, b.z0], [b.x0, b.z1], [b.x1, b.z1]]) box(g, wood(c), x - 0.02, x + 0.02, 0, b.h, z - 0.02, z + 0.02); const cs = snacks ? [0xe04a3a, 0xf0c040, 0x4a8ad0, 0x6ac04a, 0xe08ad0] : [0xd8d0c0, 0x8a9aa8, 0xb8a888];
  for (let s = 0; s < n; s++) { const y = 0.1 + s * (b.h - 0.1) / n; box(g, wood(c), b.x0, b.x1, y, y + 0.025, b.z0, b.z1, 0.005); const along = (b.x1 - b.x0) > (b.z1 - b.z0), L = along ? b.x1 - b.x0 : b.z1 - b.z0; for (let i = 0; i < Math.floor(L / 0.22); i++) { const hh = 0.1 + ((i * 5 + s) % 3) * 0.04, p = (along ? b.x0 : b.z0) + 0.12 + i * 0.22; box(g, plas(cs[(i + s) % cs.length]), along ? p - 0.07 : b.x0 + 0.08, along ? p + 0.07 : b.x1 - 0.08, y + 0.025, y + 0.025 + hh, along ? b.z0 + 0.08 : p - 0.07, along ? b.z1 - 0.08 : p + 0.07, 0.01); } } }
function bookcase(g, b) { const m = box(g, wood(0x7a5a3e), b.x0, b.x1, 0, b.h, b.z0, b.z1); outline(m, 0.01); for (let s = 0; s < 3; s++) for (let i = 0; i < 7; i++) box(g, plas([0xd04a3a, 0x4a7ad0, 0xe0c040, 0x3a9a5a, 0xd8d0c0][(i + s) % 5]), b.x1 - 0.02, b.x1 + 0.005, 0.12 + s * 0.38, 0.4 + s * 0.38 - (i % 3) * 0.03, b.z0 + 0.1 + i * 0.2, b.z0 + 0.26 + i * 0.2, 0.004); }
function cabinet(g, b, c, n) { const m = box(g, metal(c), b.x0, b.x1, 0, b.h, b.z0, b.z1, 0.015); outline(m, 0.01); const front = b.x0 < 1 ? b.x1 : b.x1 > 13 ? b.x0 : null; for (let i = 0; i < n; i++) { const y = (i + 0.5) * b.h / n; if (front !== null) box(g, metal(0xd8b860), front - 0.015, front + 0.015, y - 0.02, y + 0.02, cz(b) - 0.08, cz(b) + 0.08, 0.005); else box(g, metal(0xd8b860), cx(b) - 0.08, cx(b) + 0.08, y - 0.02, y + 0.02, b.z1 - 0.01, b.z1 + 0.015, 0.005); } }
function glassCase(g, b, c) { const m = box(g, c === 0xf0f0e8 ? plas(c) : wood(c), b.x0, b.x1, 0, b.h, b.z0, b.z1, 0.01); outline(m, 0.01); const fx = b.x0 < 1 ? b.x1 + 0.005 : b.x0 - 0.005; box(g, mat('glass', 0xd0e4ec), fx - 0.004, fx + 0.004, 0.8, b.h - 0.1, b.z0 + 0.05, b.z1 - 0.05); for (let i = 0; i < 4; i++) cyl(g, plas([0xd04a3a, 0xf0f0f0, 0x4a7ad0, 0xe8c040][i]), 0.04, 0.04, 0.12, cx(b), 1.0 + (i % 2) * 0.35, b.z0 + 0.25 + i * 0.3, 10); }
function shoeLocker(g, b, c) { const m = box(g, wood(c), b.x0, b.x1, 0, b.h, b.z0, b.z1); outline(m, 0.01); const fx = b.x1 + 0.004; let n = 1;
  for (let r = 0; r < 4; r++) for (let k = 0; k < Math.floor((b.z1 - b.z0) / 0.4); k++) { const y = 0.15 + r * 0.42, z = b.z0 + 0.2 + k * 0.4; box(g, wood(0x8a6040), fx - 0.004, fx + 0.004, y, y + 0.36, z - 0.17, z + 0.17, 0.004); box(g, lam(0xf2ead8), fx + 0.004, fx + 0.008, y + 0.24, y + 0.32, z - 0.06, z + 0.06, 0.002); n++; } } // 나무 신발장 + 번호표
function arcadeCab(g, b, k) { const c = [0x3a6a9a, 0x9a3a6a, 0x4a8a4a][k], m = box(g, plas(c), b.x0, b.x1, 0, b.h, b.z0, b.z1, 0.03); outline(m, 0.012); const fz = b.z0 - 0.005;
  box(g, plas(0x1a1a1a), b.x0 + 0.08, b.x1 - 0.08, 1.0, 1.5, fz - 0.03, fz, 0.04); const scr = new T.Mesh(new T.PlaneGeometry(b.x1 - b.x0 - 0.3, 0.36), new T.MeshBasicMaterial({ map: screenTex(k) })); scr.position.set(cx(b), 1.25, fz - 0.035); scr.rotation.y = Math.PI; g.add(scr); // 두꺼운 화면 테두리 + 오리지널 화면 무늬(정지)
  box(g, plas(0x2a2a2a), b.x0, b.x1, 0.8, 0.9, fz - 0.25, fz, 0.02); cyl(g, metal(0x2a2a2a), 0.012, 0.012, 0.1, cx(b) - 0.15, 0.95, fz - 0.15, 8); const ball = new T.Mesh(new T.SphereGeometry(0.03, 10, 8), plas(0xe04a3a)); ball.position.set(cx(b) - 0.15, 1.01, fz - 0.15); g.add(ball);
  for (let i = 0; i < 2; i++) { const bt = cyl(g, plas([0xf0c040, 0x4ad0f0][i]), 0.02, 0.02, 0.02, cx(b) + 0.05 + i * 0.1, 0.91, fz - 0.15, 10); void bt; } box(g, metal(0xd8b860), cx(b) - 0.04, cx(b) + 0.04, 0.5, 0.6, fz - 0.01, fz, 0.004); } // 조이스틱 · 버튼 · 동전 투입구
const screenTex = k => paint(`scr${k}`, (g, r, S) => { g.fillStyle = '#0a0a20'; g.fillRect(0, 0, S, S); for (let i = 0; i < 40; i++) { g.fillStyle = ['#4af', '#f4a', '#af4', '#ff4'][i % 4]; g.fillRect(r() * S, r() * S, 6, 6); } g.fillStyle = ['#f84', '#4f8', '#88f'][k]; for (let y = 0; y < 5; y++) for (let x = 0; x < 9; x++) if ((x + y + k) % 3) g.fillRect(40 + x * 48, 60 + y * 40, 30, 22); g.fillStyle = '#fff'; g.fillRect(S / 2 - 20, S - 80, 40, 20); }, { grain: 0 });
function bottleCrateIn(g, b) { box(g, plas(0xd8b040), b.x0, b.x1, 0, b.h * 0.5, b.z0, b.z1, 0.02); box(g, plas(0x3a7a5a), b.x0 + 0.02, b.x1 - 0.02, b.h * 0.5, b.h, b.z0 + 0.02, b.z1 - 0.02, 0.02); for (let a = 0; a < 4; a++) for (let c = 0; c < 4; c++) cyl(g, mat('glass', 0x7a5a3a), 0.03, 0.03, 0.2, b.x0 + 0.12 + a * 0.18, b.h + 0.08, b.z0 + 0.12 + c * 0.18, 8); }
function fanStand(g, x, z) { cyl(g, plas(0x4a8ad0), 0.15, 0.18, 0.04, x, 0.02, z, 16); cyl(g, metal(0xc8ccd0), 0.015, 0.015, 0.9, x, 0.47, z, 8); const h = cyl(g, mat('glass', 0xd0d8e0), 0.22, 0.22, 0.1, x, 0.95, z, 18, [Math.PI / 2, 0, 0]); h.material.opacity = 0.5; }

export function interiorProp(g, b, name) { (IN[name] || ((gg, bb) => { const m = box(gg, lam(bb.color ?? 0x8a6a4e), bb.x0, bb.x1, 0, bb.h || 1, bb.z0, bb.z1); outline(m, 0.01); }))(g, { ...b, h: b.h || 1 }); contact(g, b.x1 - b.x0, b.z1 - b.z0, cx(b), 0, cz(b), 0.4); }

// 실내 벽 장식·생활 소품 (상호작용 없음, 벽에 붙이거나 가구 위). 통행 영역을 막지 않음
export function interiorDecor(g, id, I) {
  const wallSign = (text, x, y, z, ry, bg = '#7a2a2a', w = 1.6) => { const m = new T.Mesh(new T.PlaneGeometry(w, w / 4), new T.MeshBasicMaterial({ map: signTexture(text, bg) })); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); };
  const pic = (x, y, z, ry, c) => { const p = new T.Group(); p.position.set(x, y, z); p.rotation.y = ry; box(p, wood(0x6a4a32), -0.3, 0.3, -0.22, 0.22, 0, 0.03); box(p, lam(c), -0.25, 0.25, -0.17, 0.17, 0.03, 0.035); g.add(p); };
  const back = I.d - 0.02, ry0 = Math.PI; // 안쪽 벽(+z)은 문 쪽을 바라봄
  if (id === 'home') { pic(2.0, 1.7, back, ry0, 0x8ab0a0); pic(8.0, 1.8, back, ry0, 0xd0a080); wallSign('가훈', 4.5, 2.2, back, ry0, '#f2ead8', 1.0); }
  if (id === 'school') { wallSign('바른 어린이', 4, 2.4, back - 0.25, ry0, '#2f5a3a', 2.2); for (let i = 0; i < 3; i++) pic(0.02, 1.8, 2.5 + i * 1.6, Math.PI / 2, [0xd8c070, 0x8ab0d0, 0xd88a7a][i]);
    const og = new T.Group(); og.position.set(7.9, 0, back - 0.3); box(og, wood(0x5a3a28), -0.6, 0.6, 0, 1.0, -0.25, 0.25, 0.02); box(og, lam(0xf8f4e8), -0.55, 0.55, 0.78, 0.82, -0.3, -0.1); for (let i = 0; i < 12; i++) box(og, lam(0x1a1a1a), -0.5 + i * 0.09, -0.47 + i * 0.09, 0.82, 0.835, -0.28, -0.18); g.add(og); // 풍금 (칠판 옆 벽)
    for (let i = 0; i < 2; i++) box(g, metal(0x7a8a7a), 9.4 + i * 0.6, 9.9 + i * 0.6, 0, 1.3, back - 0.4, back, 0.01); } // 교무실 서류함
  if (id === 'stationery') { wallSign('만물 문구상', 4, 2.4, back, ry0, '#3d6a8a'); const pb = new T.Group(); pb.position.set(0.03, 1.6, 2.2); pb.rotation.y = Math.PI / 2; box(pb, lam(0xf0d040), -0.4, 0.4, -0.5, 0.5, 0, 0.02); for (let i = 0; i < 20; i++) box(pb, lam([0xd04a3a, 0x4a7ad0, 0xf2ead8][i % 3]), -0.35 + (i % 5) * 0.17, -0.25 + (i % 5) * 0.17, -0.42 + Math.floor(i / 5) * 0.2, -0.28 + Math.floor(i / 5) * 0.2, 0.02, 0.03); g.add(pb); } // 뽑기판
  if (id === 'photo') { const lampM = new T.Mesh(new T.SphereGeometry(0.12, 12, 10), mat('glow', 0xff3a2a)); lampM.position.set(7.2, 2.7, 3); g.add(lampM); box(g, plas(0xd8d8d0), 7.8, 8.9, 1.0, 1.04, 4.0, 4.9, 0.01); for (let i = 0; i < 2; i++) box(g, plas([0x3a3a3a, 0xd0d0c8][i]), 7.9 + i * 0.5, 8.3 + i * 0.5, 1.04, 1.1, 4.1, 4.8, 0.01); // 붉은 안전등 · 인화액 트레이
    wallSign('사진', 2.8, 2.4, back, ry0, '#5a5a6a', 1.2); pic(0.02, 1.7, 4.2, Math.PI / 2, 0xe8d8c8); pic(0.02, 1.7, 1.0, Math.PI / 2, 0xc8d8e8); }
  if (id === 'hospital') { const cr = new T.Group(); cr.position.set(3.0, 2.3, back); box(cr, lam(0x2f8f4a), -0.1, 0.1, -0.3, 0.3, -0.02, 0); box(cr, lam(0x2f8f4a), -0.3, 0.3, -0.1, 0.1, -0.02, 0); g.add(cr); wallSign('안전한 곳', 3.0, 1.75, back, ry0, '#2f8f4a', 1.4); // 안전지대 표식
    for (let z = 4.5; z < 6.9; z += 0.3) box(g, fabricMat(0xe8f0f0), 6.7, 6.72, 0.3, 2.0, z, z + 0.25, 0.01); cyl(g, metal(0xc8ccd0), 0.01, 0.01, 2.4, 6.71, 2.05, 5.7, 8, [Math.PI / 2, 0, 0]); } // 천 가림막
  if (id === 'store') { wallSign('식료품', 2.5, 2.4, back, ry0, '#3a6a4a'); }
  if (id === 'arcade') { wallSign('전자오락', 4.5, 2.4, back, ry0, '#4a3a6a'); }
  if (id === 'bath') { wallSign('남탕', 2.5, 2.4, back, ry0, '#3a5a7a', 1.0); for (let x = 5.6; x < 9.6; x += 0.9) { box(g, metal(0xc8ccd0), x - 0.03, x + 0.03, 0.5, 0.56, 0.02, 0.12, 0.01); cyl(g, metal(0xc8ccd0), 0.012, 0.012, 0.12, x, 0.48, 0.12, 8); cyl(g, plas(0xe8b040), 0.2, 0.16, 0.12, x, 0.06, 0.4, 16); } } // 낮은 수도꼭지와 대야 (앞벽)
  if (id === 'chinese') { const mb = new T.Group(); mb.position.set(0.02, 2.0, 3.6); mb.rotation.y = Math.PI / 2; box(mb, wood(0x5a2a1a), -1.0, 1.0, -0.5, 0.5, 0, 0.03); for (let i = 0; i < 6; i++) box(mb, lam(0xf2ead8), -0.85 + (i % 2) * 0.9, -0.1 + (i % 2) * 0.9, 0.3 - Math.floor(i / 2) * 0.3, 0.38 - Math.floor(i / 2) * 0.3, 0.03, 0.035); g.add(mb); // 메뉴판
    const fan = new T.Group(); fan.position.set(6.3, 2.3, back - 0.15); cyl(fan, plas(0xe8e4dc), 0.3, 0.3, 0.12, 0, 0, 0, 20, [Math.PI / 2, 0, 0]); g.add(fan); // 벽걸이 선풍기
    box(g, tileM(0xe8e0d0), 6.6, I.w - 0.02, 0.9, 1.6, back - 0.02, back, 0.002); } // 주방 타일 벽
  if (id === 'station') { wallSign('매표소', 2.0, 3.0, back - 0.4, ry0, '#2a4a6a', 1.4); wallSign('타는 곳', 13.0, 2.6, 5.0 - 2.0, -Math.PI / 2, '#2a6a4a', 1.4);
    const ln = new T.Mesh(new T.PlaneGeometry(0.15, 10), lam(0xf0d040)); ln.rotation.x = -Math.PI / 2; ln.position.set(13.7, 0.006, 5); g.add(ln); // 승강장 노란 선
    const clk = cyl(g, lam(0xf8f4e8), 0.35, 0.35, 0.05, 4.5, 2.6, back, 24, [Math.PI / 2, 0, 0]); outline(clk, 0.01); }
}
const signCache = new Map();
function signTexture(text, bg) { const k = text + bg; if (signCache.has(k)) return signCache.get(k); const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 512, 128); x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(0, 0, 512, 40); x.fillStyle = bg === '#f2ead8' ? '#3a2a1a' : '#f6efdc'; x.font = 'bold 64px "Noto Sans KR", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 68); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; signCache.set(k, t); return t; }

// 기차표 조각 8개 = 한 장의 기차표 (정답판·인화지에서 같은 그림을 나눠 씀)
export const TICKET = ['다온', '→', '부산', '행', '무궁화호', '1988', '8월', '어린이'];
export function ticketPieceTex(n) { return paint(`ticket${n}`, (g, r, S) => { g.fillStyle = '#efe2b8'; g.fillRect(0, 0, S, S / 2); g.strokeStyle = '#8a6a3a'; g.lineWidth = 6; g.setLineDash([14, 10]); g.strokeRect(6, 6, S - 12, S / 2 - 12); g.fillStyle = '#af4939'; g.font = 'bold 92px "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(TICKET[n - 1], S / 2, S / 4); g.font = '28px "Noto Sans KR", sans-serif'; g.fillStyle = '#6a5a3a'; g.fillText(`승차권 ${n}/8`, S / 2, S / 2 - 30); }, { grain: 6 }); }
