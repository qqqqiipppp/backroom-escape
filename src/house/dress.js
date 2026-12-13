import { fitted } from './furniture.js';
// 6-A 작아진 우리 집 꾸미기: 미국 교외 만화풍. 충돌 상자(layout.js)는 그대로 두고 그 자리에 모형을 얹음
// 크림 #F6E5B5 · 민트 #78C7B1 · 포도 #8663A3 · 코랄 #DE765F 를 방마다 두세 색씩. 큰 실루엣만 얇은 외곽선
import * as T from 'three';
import { FURNITURE, ROOMS, LEVELS, STAIRS, stepSpan, RIDES } from './layout.js';
import { bakeStatic, PAL, mat, part, cyl, outline, contact, woodTex, plankTex, fabricTex, tileTex, wallpaperTex, plasterTex } from '../art/kit.js';

const U = LEVELS.U, G = LEVELS.G, B = LEVELS.B;
const WOOD = 0x9c6b42, DARKWOOD = 0x6b4a32, WHITE = 0xf4f0e6, CHROME = 0xc8ccd0;
const lam = c => mat('lam', c), plas = c => mat('plastic', c), metal = c => mat('metal', c);
const wood = (c = WOOD) => mat('lam', 0xffffff, woodTex(c));
const fab = c => mat('lam', 0xffffff, fabricTex(c));

// 방별 색 (벽지·징두리·걸레받이)
const ROOM_STYLE = {
  myroom: { wall: PAL.cream, motif: 'dot', wains: PAL.mint }, parents: { wall: 0xeadcf0, motif: 'stripe', wains: PAL.grape },
  bath: { wall: PAL.cream, wains: PAL.mint, tile: true }, family: { wall: PAL.cream, motif: 'stripe', wains: PAL.coral },
  kitchen: { wall: 0xfdf3d6, wains: PAL.mint, tile: true }, dining: { wall: PAL.cream, motif: 'dot', wains: PAL.coral },
  hall1: { wall: 0xf0e2c0, wains: 0xdcc69c }, hall2: { wall: 0xf0e2c0, wains: 0xdcc69c }, landing: { wall: 0xf0e2c0, wains: 0xdcc69c },
  sibling: { wall: 0xe8dcc0, wains: 0xdcc69c }, boiler: { wall: 0xb8b2a6, wains: 0x8a8478, concrete: true }, hallB: { wall: 0xbab4a8, wains: 0x8a8478, concrete: true },
  laundry: { wall: 0xc8d4d0, wains: PAL.mint, concrete: true },
};

// 상자 렌더 재질 (가구 외 구조물)
export function structureMat(b) {
  if (b.kind === 'slab') {
    if (b.ceiling) return lam(0xf2ead8);
    const L = b.y1 < -1 ? 'B' : b.y1 < 1 ? 'G' : 'U';
    const w = b.x1 - b.x0, d = b.z1 - b.z0;
    return L === 'B' ? mat('lam', 0xffffff, plasterTex(0x8a8680), [w / 3, d / 3]) : mat('lam', 0xffffff, plankTex(L === 'G' ? 0xa47b52 : 0x9d7650), [w / 1.6, d / 1.6]);
  }
  if (b.kind === 'wall') return mat('lam', 0xffffff, plasterTex(b.color ?? 0xe6d7bd), [Math.max(b.x1 - b.x0, b.z1 - b.z0) / 2.5, (b.y1 - b.y0) / 2.5]);
  if (b.kind === 'stair') return wood(0xa87d52);
  return null;
}
// 상자 가운데 실제로 그리지 않고 모형으로 바꾸는 것
export const hiddenBox = b => b.kind === 'rail' || b.kind === 'furn' || b.kind === 'flap' || (b.kind === 'deco' && (b.floor || b.door));

const bboxOf = boxes => ({ x0: Math.min(...boxes.map(b => b.x0)), x1: Math.max(...boxes.map(b => b.x1)), z0: Math.min(...boxes.map(b => b.z0)), z1: Math.max(...boxes.map(b => b.z1)), y0: Math.min(...boxes.map(b => b.y0)), y1: Math.max(...boxes.map(b => b.y1)) });

// 가구 모형: 충돌 상자의 발자국(bbox)에 맞춤
const MODELS = {
  myBed: (g, k) => bed(g, k, 0x6f8fb0, PAL.mint, 0.06, false, -1),
  pBed: (g, k) => bed(g, k, DARKWOOD, PAL.grape, 0.09, true, 1), // 머리판은 벽 쪽(+x), 발치 이불이 바닥에 닿음
  books: (g, k) => { const cs = [PAL.coral, PAL.mint, PAL.grape, 0xe2b04a]; let y = k.y0; [0.06, 0.05, 0.05, 0.04].forEach((h, i) => { const w = (k.x1 - k.x0) - i * 0.02; part(g, plas(cs[i]), w, h, (k.z1 - k.z0) - i * 0.015, cx(k) + (i % 2 ? 0.01 : -0.01), y + h / 2, cz(k), 0.006); part(g, lam(0xf6efe0), w - 0.02, h - 0.012, 0.005, cx(k), y + h / 2, k.z1 - i * 0.0075 + 0.001, 0.002); y += h; }); },
  desk: (g, k) => { table(g, k, wood(0xb48858), 0.035); part(g, wood(0xa07448), (k.x1 - k.x0) * 0.4, 0.12, (k.z1 - k.z0) * 0.9, k.x1 - (k.x1 - k.x0) * 0.25, k.y1 - 0.1, cz(k), 0.008); knob(g, k.x1 - (k.x1 - k.x0) * 0.25, k.y1 - 0.1, k.z1 + 0.005);
    cyl(g, plas(PAL.coral), 0.035, 0.035, 0.08, k.x0 + 0.2, k.y1 + 0.04, cz(k)); for (let i = 0; i < 3; i++) cyl(g, plas([0xe2b04a, PAL.mint, PAL.grape][i]), 0.004, 0.004, 0.14, k.x0 + 0.19 + i * 0.01, k.y1 + 0.1, cz(k), 6);
    cyl(g, metal(0x555a60), 0.06, 0.07, 0.02, k.x1 - 0.2, k.y1 + 0.01, k.z0 + 0.15); cyl(g, metal(0x555a60), 0.008, 0.008, 0.3, k.x1 - 0.2, k.y1 + 0.16, k.z0 + 0.15, 8); cyl(g, plas(PAL.mint), 0.03, 0.08, 0.1, k.x1 - 0.2, k.y1 + 0.33, k.z0 + 0.2); },
  toybox: (g, k) => { const m = part(g, plas(PAL.coral), w(k), h(k) - 0.04, d(k), cx(k), k.y0 + (h(k) - 0.04) / 2, cz(k), 0.04); outline(m); part(g, plas(0xf0b090), w(k) + 0.02, 0.05, d(k) + 0.02, cx(k), k.y1 - 0.02, cz(k), 0.02, [0.12, 0, 0]);
    const ball = new T.Mesh(new T.SphereGeometry(0.09, 16, 12), plas(PAL.mint)); ball.position.set(k.x1 + 0.12, k.y0 + 0.09, k.z0 + 0.1); g.add(ball); part(g, plas(0xe2b04a), 0.08, 0.08, 0.08, k.x1 + 0.1, k.y0 + 0.04, k.z1 - 0.1, 0.012, [0, 0.5, 0]); },
  dresser: (g, k) => chest(g, k, 3, wood(0xa07448), PAL.cream),
  nightstand: (g, k) => { chest(g, k, 1, wood(0xa07448), PAL.cream); cyl(g, plas(PAL.grape), 0.05, 0.06, 0.12, cx(k), k.y1 + 0.06, cz(k)); cyl(g, fab(PAL.cream), 0.07, 0.11, 0.12, cx(k), k.y1 + 0.2, cz(k)); },
  wardrobe: (g, k) => { const m = part(g, wood(0x8a6040), w(k), h(k), d(k), cx(k), k.y0 + h(k) / 2, cz(k), 0.01); outline(m); const fx = k.x0 - 0.004; part(g, lam(0x2e2118), 0.004, h(k) - 0.1, 0.006, fx, k.y0 + h(k) / 2, cz(k), 0.001); for (const s of [-1, 1]) part(g, metal(0xd8b860), 0.015, 0.16, 0.015, fx - 0.01, k.y0 + 1.0, cz(k) + s * 0.06, 0.005); part(g, wood(0x6b4a32), w(k) + 0.04, 0.05, d(k) + 0.04, cx(k), k.y1 - 0.025, cz(k), 0.01); },
  vanity: (g, k) => { table(g, k, wood(0xe8d8c0), 0.03); const mr = part(g, wood(0xe8d8c0), 0.6, 0.7, 0.04, cx(k), k.y1 + 0.38, k.z1 - 0.02, 0.02); part(mr, mat('metal', 0xbcd0d8), 0.5, 0.6, 0.01, 0, 0, -0.022, 0.01);
    [[PAL.grape, 0.05, 0.12], [PAL.coral, 0.035, 0.09], [PAL.mint, 0.04, 0.1]].forEach(([c, r, hh], i) => { cyl(g, mat('glass', c), r * 0.7, r, hh, k.x0 + 0.25 + i * 0.13, k.y1 + hh / 2, cz(k) - 0.02); cyl(g, metal(0xd8b860), 0.012, 0.012, 0.03, k.x0 + 0.25 + i * 0.13, k.y1 + hh + 0.015, cz(k) - 0.02, 8); }); },
  tub: (g, k) => { const m = part(g, plas(WHITE), w(k), h(k), d(k), cx(k), k.y0 + h(k) / 2, cz(k), 0.12); outline(m); part(g, mat('plastic', 0xbfe4ea), w(k) - 0.16, 0.02, d(k) - 0.16, cx(k), k.y1 - 0.06, cz(k), 0.08);
    cyl(g, metal(CHROME), 0.015, 0.015, 0.2, k.x1 - 0.12, k.y1 + 0.1, cz(k), 8); part(g, metal(CHROME), 0.12, 0.02, 0.02, k.x1 - 0.18, k.y1 + 0.2, cz(k), 0.008);
    part(g, plas(PAL.mint), 0.12, 0.025, 0.08, k.x0 + 0.2, k.y1 + 0.012, k.z0 + 0.04, 0.012); part(g, plas(0xfff2c8), 0.08, 0.03, 0.05, k.x0 + 0.2, k.y1 + 0.035, k.z0 + 0.04, 0.015); }, // 비누 받침
  sink: (g, k) => { const m = part(g, plas(PAL.mint), w(k), h(k) - 0.06, d(k), cx(k), k.y0 + (h(k) - 0.06) / 2, cz(k), 0.02); outline(m); part(g, plas(WHITE), w(k) + 0.04, 0.06, d(k) + 0.04, cx(k), k.y1 - 0.03, cz(k), 0.02);
    cyl(g, plas(0xe8f0f0), 0.16, 0.12, 0.05, cx(k), k.y1 + 0.01, cz(k)); cyl(g, metal(CHROME), 0.012, 0.012, 0.18, cx(k), k.y1 + 0.09, k.z1 - 0.06, 8);
    part(g, lam(0x2e2118), 0.004, h(k) - 0.2, 0.004, cx(k), k.y0 + (h(k) - 0.06) / 2, k.z0 - 0.003, 0.001); for (const s of [-1, 1]) knob(g, cx(k) + s * 0.06, k.y0 + 0.55, k.z0 - 0.01);
    cyl(g, metal(0x9aa0a6), 0.018, 0.018, 0.5, cx(k) + 0.3, k.y0 + 0.25, k.z1 - 0.03, 8); }, // 세면대 배관 (옆으로 내려감)
  toilet: (g, k) => { cyl(g, plas(WHITE), 0.2, 0.14, 0.38, cx(k), k.y0 + 0.19, cz(k) + 0.05); part(g, plas(WHITE), 0.5, 0.35, 0.16, cx(k), k.y0 + 0.5, k.z0 + 0.08, 0.03); },
  towel: (g, k) => { const m = part(g, wood(0xd0c8b0), w(k), h(k), d(k), cx(k), k.y0 + h(k) / 2, cz(k), 0.01); outline(m); [PAL.coral, PAL.mint, PAL.cream].forEach((c, i) => part(g, fab(c), w(k) * 0.8, 0.07, 0.3, cx(k), k.y1 + 0.035 + i * 0.07, cz(k), 0.03)); },
  hamper: (g, k) => { cyl(g, mat('lam', 0xffffff, fabricTex(0xc9a870, 'wicker')), 0.24, 0.2, h(k), cx(k), k.y0 + h(k) / 2, cz(k), 18); cyl(g, fab(PAL.mint), 0.2, 0.2, 0.06, cx(k), k.y1 + 0.02, cz(k), 18); },
  tv: (g, k, f) => { const st = f.boxes[0], tv = f.boxes[1]; const s = bboxOf([st]); const m = part(g, wood(0x8a5a38), w(s), h(s), d(s), cx(s), s.y0 + h(s) / 2, cz(s), 0.015); outline(m);
    part(g, lam(0x2e2118), 0.004, h(s) - 0.1, 0.004, cx(s), s.y0 + h(s) / 2, s.z1 + 0.003, 0.001);
    const t = bboxOf([tv]), tw = t.x1 - t.x0; const body = part(g, plas(0x3a3a40), tw * 0.62, 0.48, 0.42, cx(t), s.y1 + 0.24, cz(s), 0.05); outline(body); // 브라운관
    part(body, mat('glass', 0x7aa0a8), tw * 0.5, 0.36, 0.01, 0, 0.02, 0.212, 0.03); part(body, plas(0x2a2a2e), tw * 0.5 + 0.02, 0.38, 0.005, 0, 0.02, 0.207, 0.02); cyl(body, metal(0x888888), 0.01, 0.01, 0.025, tw * 0.27, -0.15, 0.215, 8, [Math.PI / 2, 0, 0]);
    cyl(g, metal(0x777777), 0.004, 0.004, 0.4, cx(t) - 0.08, s.y1 + 0.6, cz(s), 6, [0, 0, 0.5]); cyl(g, metal(0x777777), 0.004, 0.004, 0.4, cx(t) + 0.08, s.y1 + 0.6, cz(s), 6, [0, 0, -0.5]);
    part(g, plas(0x2a2a2e), 0.05, 0.015, 0.14, s.x1 - 0.2, s.y1 + 0.008, s.z1 - 0.12, 0.006, [0, 0.4, 0]); }, // 리모컨
  sofa: (g, k, f) => { const seat = bboxOf([f.boxes[0]]), back = bboxOf([f.boxes[5]]); const P = fab(PAL.grape), P2 = fab(0x9a78b8);
    const base = part(g, P, w(seat), h(seat) - 0.1, d(seat), cx(seat), seat.y0 + (h(seat) - 0.1) / 2, cz(seat), 0.08); outline(base);
    for (let i = 0; i < 3; i++) { const cw = (w(seat) - 0.3) / 3; part(g, P2, cw - 0.02, 0.12, d(seat) - 0.2, seat.x0 + 0.15 + cw * (i + 0.5), seat.y1 - 0.05, cz(seat) - 0.05, 0.05); }
    const bk = part(g, P, w(back), h(back) + 0.1, d(back) + 0.05, cx(back), back.y0 + h(back) / 2, cz(back), 0.08); outline(bk);
    for (const s of [0, 1]) part(g, P, 0.15, 0.32, d(seat), s ? seat.x1 - 0.075 : seat.x0 + 0.075, seat.y1 - 0.02, cz(seat), 0.07); // 팔걸이
    for (const [x, z] of [[seat.x0 + 0.1, seat.z0 + 0.1], [seat.x1 - 0.1, seat.z0 + 0.1], [seat.x0 + 0.1, seat.z1 - 0.1], [seat.x1 - 0.1, seat.z1 - 0.1], [cx(seat), seat.z1 - 0.1]]) cyl(g, wood(0x5b4030), 0.025, 0.018, seat.y0 - G, x, G + (seat.y0 - G) / 2, z, 10); // 소파 밑 지지대
    part(g, fab(PAL.coral), 0.3, 0.28, 0.1, seat.x0 + 0.4, seat.y1 + 0.12, back.z0 - 0.06, 0.05, [-0.2, 0.2, 0]); part(g, fab(PAL.cream), 0.28, 0.26, 0.1, seat.x1 - 0.4, seat.y1 + 0.12, back.z0 - 0.06, 0.05, [-0.2, -0.3, 0]); }, // 쿠션
  shelf: (g, k) => { const m = part(g, wood(0x7a5a3e), w(k), h(k), d(k), cx(k), k.y0 + h(k) / 2, cz(k), 0.01); outline(m); const cs = [PAL.coral, PAL.mint, PAL.grape, 0xe2b04a, 0x5f7f9a];
    for (let r = 0; r < 4; r++) { const y = k.y0 + 0.1 + r * 0.38; for (let i = 0; i < 8; i++) { const hh = 0.22 + ((i * 7 + r) % 5) * 0.02; part(g, plas(cs[(i + r) % 5]), 0.04, hh, 0.16, k.x1 + 0.001 - 0.025, y + hh / 2, k.z0 + 0.12 + i * 0.17, 0.004); } } },
  basket: (g, k) => { cyl(g, mat('lam', 0xffffff, fabricTex(0xc89b5a, 'wicker')), 0.28, 0.24, h(k), cx(k), k.y0 + h(k) / 2, cz(k), 18); for (let i = 0; i < 3; i++) part(g, plas([PAL.coral, PAL.mint, 0xe2b04a][i]), 0.08, 0.08, 0.08, cx(k) - 0.08 + i * 0.08, k.y1 + 0.02, cz(k), 0.012, [0.3 * i, 0.5, 0]); },
  coffee: (g, k) => { table(g, k, wood(0x9c6b42), 0.03); part(g, plas(PAL.coral), 0.06, 0.08, 0.06, cx(k) + 0.3, k.y1 + 0.04, cz(k), 0.02); part(g, plas(0x2a2a2e), 0.05, 0.015, 0.14, cx(k) - 0.2, k.y1 + 0.008, cz(k), 0.006, [0, -0.6, 0]); },
  lamp: (g, k) => { chest(g, k, 2, wood(0xa07448), PAL.cream); cyl(g, metal(0xd8b860), 0.008, 0.008, 1.2, k.x1 - 0.1, k.y1 + 0.6, cz(k), 8); cyl(g, fab(PAL.cream), 0.1, 0.18, 0.2, k.x1 - 0.1, k.y1 + 1.25, cz(k)); },
  counter: (g, k) => { const m = part(g, wood(PAL.cream === 0 ? 0 : 0xe8dcc0), w(k), h(k) - 0.05, d(k), cx(k), k.y0 + (h(k) - 0.05) / 2, cz(k), 0.01); outline(m);
    part(g, plas(0xf2f0ea), w(k) + 0.04, 0.05, d(k) + 0.04, cx(k), k.y1 - 0.025, cz(k), 0.008);
    part(g, lam(0x6a5848), w(k) - 0.02, 0.08, 0.02, cx(k), k.y0 + 0.04, k.z1 - 0.03, 0.005); // 걸레받이(발판)
    for (let x = k.x0 + 0.3; x < k.x1 - 0.1; x += 0.6) { part(g, lam(0x2e2118), 0.004, h(k) - 0.25, 0.004, x - 0.3, k.y0 + 0.47, k.z1 + 0.002, 0.001); knob(g, x, k.y0 + 0.7, k.z1 + 0.01); }
    part(g, metal(0xa8acb0), 0.5, 0.02, 0.36, 7.6, k.y1 + 0.005, cz(k), 0.01); cyl(g, metal(CHROME), 0.012, 0.012, 0.24, 7.6, k.y1 + 0.12, k.z0 + 0.06, 8); // 싱크대
    const ov = part(g, metal(0x3a3a3e), 0.56, 0.4, 0.01, 10.2, k.y0 + 0.4, k.z1 + 0.004, 0.01); part(ov, mat('glass', 0x2a2a2a), 0.4, 0.2, 0.006, 0, 0, 0.005, 0.01); part(g, metal(CHROME), 0.4, 0.02, 0.03, 10.2, k.y0 + 0.64, k.z1 + 0.02, 0.008); // 오븐 문
    for (let i = 0; i < 4; i++) cyl(g, metal(0x2a2a2a), 0.06, 0.06, 0.008, 10.0 + (i % 2) * 0.3, k.y1 + 0.004, k.z0 + 0.18 + Math.floor(i / 2) * 0.26, 14); },
  fridge: (g, k) => { const m = part(g, plas(PAL.mint), w(k), h(k), d(k), cx(k), k.y0 + h(k) / 2, cz(k), 0.07); outline(m, 0.014); part(g, lam(0x3a5a50), 0.006, 0.006, d(k) - 0.04, k.x0 - 0.002, k.y0 + 1.1, cz(k), 0.002);
    for (const y of [0.75, 1.4]) part(g, metal(CHROME), 0.03, 0.3, 0.03, k.x0 - 0.02, k.y0 + y, k.z1 - 0.12, 0.012);
    [[PAL.coral, 1.3, 0.3], [0xe2b04a, 1.55, 0.5], [PAL.grape, 0.6, 0.4]].forEach(([c, y, z]) => part(g, plas(c), 0.01, 0.06, 0.06, k.x0 - 0.006, k.y0 + y, k.z0 + z, 0.01)); }, // 자석
  island: (g, k) => { const m = part(g, wood(0xe8dcc0), w(k), h(k) - 0.05, d(k), cx(k), k.y0 + (h(k) - 0.05) / 2, cz(k), 0.01); outline(m); part(g, wood(0x9c6b42), w(k) + 0.08, 0.05, d(k) + 0.08, cx(k), k.y1 - 0.025, cz(k), 0.008);
    for (let x = k.x0 + 0.5; x < k.x1; x += 1.0) knob(g, x, k.y0 + 0.65, k.z0 - 0.01); part(g, plas(PAL.coral), 0.25, 0.12, 0.25, cx(k) + 0.6, k.y1 + 0.06, cz(k), 0.05); }, // 과일 그릇
  table: (g, k, f) => { const top = bboxOf([f.boxes[0]]); for (const b of f.boxes.slice(1)) part(g, wood(0x7a5030), b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2, 0.008);
    const cloth = mat('lam', 0xffffff, checkTex()); part(g, cloth, w(top) + 0.2, 0.02, d(top) + 0.2, cx(top), top.y1 + 0.01, cz(top), 0.008);
    for (const [ww, dd, x, z] of [[w(top) + 0.2, 0.01, cx(top), top.z0 - 0.1], [w(top) + 0.2, 0.01, cx(top), top.z1 + 0.1], [0.01, d(top) + 0.2, top.x0 - 0.1, cz(top)], [0.01, d(top) + 0.2, top.x1 + 0.1, cz(top)]]) part(g, cloth, ww, 0.22, dd, x, top.y1 - 0.1, z, 0.004); // 늘어진 식탁보
    cyl(g, mat('glass', 0xd8e8f0), 0.04, 0.035, 0.1, cx(top) - 0.3, top.y1 + 0.07, cz(top)); cyl(g, plas(PAL.cream), 0.12, 0.12, 0.012, cx(top) + 0.2, top.y1 + 0.03, cz(top) - 0.2); },
  chair: (g, k, f) => { const seat = bboxOf([f.boxes[0]]); part(g, wood(0x9c6b42), w(seat), 0.04, d(seat), cx(seat), seat.y1 - 0.02, cz(seat), 0.01); for (const b of f.boxes.slice(1)) cyl(g, wood(0x7a5030), 0.02, 0.018, b.y1 - b.y0, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2, 8);
    part(g, wood(0x9c6b42), w(seat), 0.45, 0.04, cx(seat), seat.y1 + 0.24, seat.z0 + 0.02, 0.01); part(g, fab(PAL.coral), w(seat) - 0.08, 0.03, d(seat) - 0.08, cx(seat), seat.y1 + 0.015, cz(seat), 0.015); },
  hutch: (g, k) => { const m = part(g, wood(0x6e5440), w(k), 0.9, d(k), cx(k), k.y0 + 0.45, cz(k), 0.01); outline(m); const up = part(g, wood(0x6e5440), w(k) - 0.1, h(k) - 0.9, d(k) * 0.6, cx(k) + 0.06, k.y0 + 0.9 + (h(k) - 0.9) / 2, cz(k), 0.01); outline(up);
    part(g, mat('glass', 0xc8e0e8), 0.01, h(k) - 1.0, d(k) - 0.2, k.x0 + 0.12, k.y0 + 0.9 + (h(k) - 0.9) / 2, cz(k), 0.004); for (let i = 0; i < 4; i++) cyl(g, plas(PAL.cream), 0.1, 0.1, 0.01, k.x0 + 0.25, k.y0 + 1.25, k.z0 + 0.3 + i * 0.4, 16, [0, 0, Math.PI / 2]);
    for (const z of [cz(k) - 0.4, cz(k) + 0.4]) knob(g, k.x0 - 0.01, k.y0 + 0.6, z); },
  cart: (g, k) => { for (const y of [0.15, 0.68]) part(g, metal(0xd8b860), w(k), 0.02, d(k), cx(k), k.y0 + y, cz(k), 0.008); for (const [x, z] of [[k.x0, k.z0], [k.x1, k.z0], [k.x0, k.z1], [k.x1, k.z1]]) { cyl(g, metal(0xd8b860), 0.008, 0.008, 0.68, x, k.y0 + 0.36, z, 8); cyl(g, plas(0x2a2a2a), 0.03, 0.03, 0.02, x, k.y0 + 0.03, z, 12, [0, 0, Math.PI / 2]); }
    for (let i = 0; i < 3; i++) cyl(g, mat('glass', [PAL.mint, PAL.coral, 0xe2b04a][i]), 0.03, 0.035, 0.22, k.x0 + 0.2 + i * 0.2, k.y0 + 0.8, cz(k)); },
  washer: (g, k) => appliance(g, k, true), dryer: (g, k) => appliance(g, k, false),
  lbasket: (g, k) => { part(g, plas(0x6a8fb0), w(k), h(k), d(k), cx(k), k.y0 + h(k) / 2, cz(k), 0.05); [PAL.coral, PAL.cream, PAL.mint].forEach((c, i) => part(g, fab(c), w(k) * 0.7, 0.08, d(k) * 0.6, cx(k) + (i - 1) * 0.05, k.y1 + 0.02 + i * 0.03, cz(k), 0.035, [0, i, 0.15])); },
  detergent: (g, k) => metalShelf(g, k, [[PAL.mint, 0.1], [PAL.coral, 0.12], [0xe2b04a, 0.09], [0xf4f0e6, 0.14]]),
  boiler: (g, k) => { const c = cyl(g, metal(0x9a9a94), w(k) / 2, w(k) / 2, h(k), cx(k), k.y0 + h(k) / 2, cz(k), 24); outline(c, 0.014); cyl(g, metal(0x7a7a74), w(k) / 2 + 0.02, w(k) / 2 + 0.02, 0.05, cx(k), k.y1 - 0.03, cz(k), 24);
    part(g, plas(0x3a3a3a), 0.2, 0.14, 0.02, cx(k), k.y0 + 1.0, k.z1 + 0.01, 0.01); const gl = new T.Mesh(new T.CircleGeometry(0.04, 16), mat('glow', 0xff7a3a)); gl.position.set(cx(k), k.y0 + 0.4, k.z1 + 0.012); g.add(gl);
    for (const dx of [-0.25, 0.25]) cyl(g, metal(0xb08050), 0.035, 0.035, CEIL_B - k.y1, cx(k) + dx, (CEIL_B + k.y1) / 2, cz(k), 10); },
  toolshelf: (g, k) => metalShelf(g, k, [[0xd04a3a, 0.12], [0x4a6a9a, 0.08], [0xe2b04a, 0.1]]),
  bench: (g, k) => { table(g, k, wood(0x8a6a4a), 0.05); part(g, metal(0x4a5a6a), 0.12, 0.1, 0.12, k.x1 - 0.2, k.y1 + 0.05, k.z1 - 0.1, 0.01); part(g, wood(0x8a6a4a), 0.5, 0.14, d(k) - 0.06, cx(k), k.y1 - 0.12, cz(k), 0.008); knob(g, cx(k), k.y1 - 0.12, k.z1 + 0.01); },
  paint: (g, k) => { part(g, wood(0xa0906a), w(k), h(k), d(k), cx(k), k.y0 + h(k) / 2, cz(k), 0.008); for (let i = 0; i < 2; i++) { cyl(g, metal(0xd0d4d8), 0.09, 0.09, 0.14, cx(k), k.y1 + 0.07, k.z0 + 0.22 + i * 0.36, 16); cyl(g, plas([PAL.mint, PAL.coral][i]), 0.09, 0.09, 0.01, cx(k), k.y1 + 0.145, k.z0 + 0.22 + i * 0.36, 16); } },
  sinkK: () => {}, oven: () => {}, // 조리대 모형에 포함
};
const CEIL_B = -0.2;
const w = k => k.x1 - k.x0, h = k => k.y1 - k.y0, d = k => k.z1 - k.z0, cx = k => (k.x0 + k.x1) / 2, cz = k => (k.z0 + k.z1) / 2;
function knob(g, x, y, z) { const m = new T.Mesh(new T.SphereGeometry(0.018, 10, 8), metal(0xd8b860)); m.position.set(x, y, z); g.add(m); }
function table(g, k, top, t) { part(g, top, w(k), t, d(k), cx(k), k.y1 - t / 2, cz(k), 0.008); const base = k.legY ?? k.y0, legH = k.y1 - t - base; for (const [x, z] of [[k.x0 + 0.04, k.z0 + 0.04], [k.x1 - 0.04, k.z0 + 0.04], [k.x0 + 0.04, k.z1 - 0.04], [k.x1 - 0.04, k.z1 - 0.04]]) part(g, top, 0.05, legH, 0.05, x, base + legH / 2, z, 0.008); }
function chest(g, k, n, m, knobC) { const body = part(g, m, w(k), h(k), d(k), cx(k), k.y0 + h(k) / 2, cz(k), 0.01); outline(body);
  const face = dirFace(k), dh = (h(k) - 0.12) / n; const front = mat('lam', 0xffffff, woodTex(0xb48858, 'drawer'));
  for (let i = 0; i < n; i++) { const y = k.y0 + 0.06 + dh * (i + 0.5); const fw = (face.axis === 'z' ? w(k) : d(k)) - 0.06;
    const p = part(g, front, face.axis === 'z' ? fw : 0.02, dh - 0.03, face.axis === 'z' ? 0.02 : fw, face.x, y, face.z, 0.006, face.axis === 'z' ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0]); void p; void knobC;
    knob(g, face.x + face.nx * 0.015, y, face.z + face.nz * 0.015); } }
// 앞면(방 안쪽) 방향: 벽에서 먼 쪽
function dirFace(k) { const room = ROOMS.find(r => cx(k) >= r.x0 && cx(k) < r.x1 && cz(k) >= r.z0 && cz(k) < r.z1 && Math.abs(LEVELS[r.level] - k.y0) < 0.5);
  if (!room) return { axis: 'z', x: cx(k), z: k.z1 + 0.01, nx: 0, nz: 1 };
  const gaps = [[k.z0 - room.z0, 'z', -1], [room.z1 - k.z1, 'z', 1], [k.x0 - room.x0, 'x', -1], [room.x1 - k.x1, 'x', 1]].sort((a, b) => b[0] - a[0]);
  const [, axis, s] = gaps[0];
  return axis === 'z' ? { axis, x: cx(k), z: s > 0 ? k.z1 + 0.01 : k.z0 - 0.01, nx: 0, nz: s } : { axis, x: s > 0 ? k.x1 + 0.01 : k.x0 - 0.01, z: cz(k), nx: s, nz: 0 }; }
function bed(g, k, frameC, quiltC, legR, foot = false, head = -1) { // head: 머리판 쪽 (-1 = x0, 1 = x1)
  const fr = mat('lam', 0xffffff, woodTex(frameC)), top = k.y1;
  for (const [x, z] of [[k.x0 + 0.06, k.z0 + 0.06], [k.x1 - 0.06, k.z0 + 0.06], [k.x0 + 0.06, k.z1 - 0.06], [k.x1 - 0.06, k.z1 - 0.06]]) cyl(g, fr, legR, legR * 0.85, k.y0 - k.legY, x, k.legY + (k.y0 - k.legY) / 2, z, 12); // 굵은 원목 다리
  part(g, fr, w(k), 0.08, d(k), cx(k), k.y0 + 0.04, cz(k), 0.015);
  const mt = part(g, fab(0xf4ecdc), w(k) - 0.04, h(k) - 0.1, d(k) - 0.04, cx(k), k.y0 + 0.08 + (h(k) - 0.1) / 2, cz(k), 0.05); outline(mt);
  const footX = head < 0 ? k.x1 : k.x0, qx = footX + (head < 0 ? -w(k) * 0.36 : w(k) * 0.36);
  const q = fab(quiltC); part(g, q, w(k) * 0.72, 0.04, d(k) + 0.08, qx, top + 0.01, cz(k), 0.02);
  for (const s of [-1, 1]) part(g, q, w(k) * 0.72, top - k.legY - (foot ? 0.02 : 0.12), 0.025, qx, (top + k.legY + (foot ? 0.02 : 0.12)) / 2, s < 0 ? k.z0 - 0.04 : k.z1 + 0.04, 0.012); // 옆으로 늘어진 이불
  if (foot) part(g, q, 0.025, top - k.legY, d(k) + 0.08, footX + (head < 0 ? 0.03 : -0.03), (top + k.legY) / 2, cz(k), 0.012); // 발치 이불 끝이 바닥에 닿음
  const headX = head < 0 ? k.x0 : k.x1;
  part(g, fab(PAL.cream), 0.35, 0.1, d(k) * 0.6, headX - head * 0.25, top + 0.05, cz(k), 0.05);
  const hb = part(g, fr, 0.06, 0.55, d(k), headX, k.y0 + 0.3, cz(k), 0.02); outline(hb);
}
function appliance(g, k, washer) { const m = part(g, plas(0xf2f2ee), w(k), h(k), d(k), cx(k), k.y0 + h(k) / 2, cz(k), 0.04); outline(m);
  const fx = k.x0 - 0.005; const ring = cyl(g, metal(CHROME), 0.21, 0.21, 0.02, fx, k.y0 + 0.4, cz(k), 24, [0, 0, Math.PI / 2]); void ring;
  cyl(g, mat('glass', washer ? 0x6a9ab0 : 0x9aa0a8), 0.17, 0.17, 0.022, fx - 0.004, k.y0 + 0.4, cz(k), 24, [0, 0, Math.PI / 2]); // 투입구
  part(g, plas(0xd8dcd8), 0.01, 0.1, d(k) - 0.1, fx, k.y1 - 0.08, cz(k), 0.01); cyl(g, plas(washer ? PAL.mint : PAL.coral), 0.025, 0.025, 0.02, fx - 0.006, k.y1 - 0.08, cz(k) + 0.15, 12, [0, 0, Math.PI / 2]); }
function metalShelf(g, k, items) { for (const [x, z] of [[k.x0, k.z0], [k.x1, k.z0], [k.x0, k.z1], [k.x1, k.z1]]) part(g, metal(0x7d8a96), 0.025, h(k), 0.025, x, k.y0 + h(k) / 2, z, 0.004);
  for (let s = 0; s < 3; s++) { const y = k.y0 + 0.05 + s * (h(k) - 0.1) / 2; part(g, metal(0x8a96a0), w(k), 0.02, d(k), cx(k), y, cz(k), 0.004);
    items.forEach(([c, hh], i) => { if ((i + s) % 2) return; const t = (i + 0.5) / items.length; part(g, plas(c), Math.min(0.12, w(k) * 0.4), hh, 0.1, cx(k), y + 0.01 + hh / 2, k.z0 + d(k) * t, 0.02); }); } }
const checkTex = () => paintCheck();
let _check;
function paintCheck() { if (_check) return _check; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { x.fillStyle = (i + j) % 2 ? '#f6e5b5' : '#de765f'; x.fillRect(i * 16, j * 16, 16, 16); } _check = new T.CanvasTexture(c); _check.colorSpace = T.SRGBColorSpace; _check.wrapS = _check.wrapT = T.RepeatWrapping; _check.repeat.set(4, 4); return _check; }

// 벽 아래 징두리·걸레받이: 방 테두리를 따라, 벽이 있는 곳에만 (출입구는 비움)
function wainscot(group, Wd) {
  const wallAt = (x, z, y) => Wd.solid.some(b => b.kind === 'wall' && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && y > b.y0 && y < b.y1);
  for (const r of ROOMS) {
    const st = ROOM_STYLE[r.id]; if (!st || r.closed) continue;
    const y = LEVELS[r.level], inset = 0.052, HW = st.tile ? 1.0 : 0.75;
    const band = st.tile ? mat('lam', 0xffffff, tileTex(st.wains, 0xe8e4d8, 8)) : mat('lam', 0xffffff, wallpaperTex(st.wains, null));
    const sides = [[r.x0, r.x1, r.z0 + inset, 'x', r.z0 - 0.06], [r.x0, r.x1, r.z1 - inset, 'x', r.z1 + 0.06], [r.z0, r.z1, r.x0 + inset, 'z', r.x0 - 0.06], [r.z0, r.z1, r.x1 - inset, 'z', r.x1 + 0.06]];
    for (const [a0, a1, at, axis, probe] of sides) {
      let s = null;
      const flush = (e) => { if (s === null || e - s < 0.15) { s = null; return; }
        const L = e - s, mid = (s + e) / 2;
        const put = (hh, y0, m, t) => { const msh = new T.Mesh(new T.BoxGeometry(axis === 'x' ? L : t, hh, axis === 'x' ? t : L), m); msh.position.set(axis === 'x' ? mid : at, y0 + hh / 2, axis === 'x' ? at : mid); group.add(msh); };
        put(HW, y, band, 0.006); put(0.07, y, lam(0x7a5a40), 0.016); put(0.025, y + HW, lam(0xfaf4e6), 0.02); s = null; };
      for (let p = a0 + 0.06; p <= a1 - 0.06; p += 0.05) { const has = axis === 'x' ? wallAt(p, probe, y + 0.3) && wallAt(p, probe, y + 1.2) : wallAt(probe, p, y + 0.3) && wallAt(probe, p, y + 1.2); if (has && s === null) s = p; if (!has && s !== null) flush(p); }
      if (s !== null) flush(a1 - 0.06);
    }
    // 벽지 무늬 (낮은 대비): 징두리 위 띠 대신 방 전체 벽은 회벽 — 여기선 무늬 판만 한 면에
  }
}
// 계단: 난간동자 + 손잡이(미끄럼길 길과 같은 선), 디딤판 코
function stairsDress(group) {
  const rail = wood(0x6e4a30), post = mat('lam', 0xffffff, woodTex(PAL.cream, 'post'));
  for (const s of STAIRS) {
    const zr = s.open === 'z0' ? s.z0 - 0.01 : s.z1 + 0.01;
    for (let i = 0; i < s.n; i++) { const p = stepSpan(s, i), front = s.dir > 0 ? p.x0 : p.x1; // 디딤판 앞 끝 = 내려가는 쪽
      part(group, wood(0x8a5a38), 0.05, 0.03, s.z1 - s.z0, front - s.dir * 0.012, p.top - 0.01, (s.z0 + s.z1) / 2, 0.01); // 디딤판 코 (살짝 튀어나옴)
      part(group, lam(PAL.cream), 0.008, s.rise - 0.035, s.z1 - s.z0 - 0.02, front - s.dir * 0.005, p.top - s.rise / 2 - 0.018, (s.z0 + s.z1) / 2, 0.002); // 챌판 (계단 앞면 바깥)
      cyl(group, post, 0.018, 0.018, 0.86, p.xc, p.top + 0.43, zr, 8); }
    const a = stepSpan(s, 0), b = stepSpan(s, s.n - 1);
    tube(group, rail, [a.xc, a.top + 0.9, zr], [b.xc, b.top + 0.9, zr], 0.03);
  }
  // 2층 미끄럼길 손잡이: 지름길 경로의 중심선과 같은 선 (실제 이동 = 보이는 손잡이)
  const sl = RIDES.find(r => r.id === 'slide').path;
  tube(group, rail, sl[1], sl[2], 0.035);
  // 1층 지하 계단 구멍 둘레 · 2층 구멍 끝 난간 (충돌 상자 위치 그대로)
  for (let x = 1.45; x < 4.91; x += 0.2) cyl(group, post, 0.016, 0.016, 0.86, x, G + 0.43, 5.975, 8);
  tube(group, rail, [1.4, G + 0.9, 5.975], [4.935, G + 0.9, 5.975], 0.03); tube(group, rail, [4.935, G + 0.9, 5.05], [4.935, G + 0.9, 5.975], 0.03);
  for (let z = 5.1; z < 5.95; z += 0.2) cyl(group, post, 0.016, 0.016, 0.86, 4.935, G + 0.43, z, 8);
  cyl(group, post, 0.03, 0.03, 0.9, 5.355, U + 0.45, 7.95, 10); tube(group, rail, [5.355, U + 0.9, 7.9], [5.355, U + 0.9, 8.05], 0.03);
}
function tube(group, m, a, b, r) { const A = new T.Vector3(...a), Bv = new T.Vector3(...b), L = A.distanceTo(Bv); const c = new T.Mesh(new T.CylinderGeometry(r, r, L, 10), m); c.position.copy(A).add(Bv).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), Bv.clone().sub(A).normalize()); group.add(c); return c; }

// 줄(주방 바닥 구멍 ↔ 세탁실): 이동 경로의 수직 구간과 같은 선 + 바닥 통풍구 틀 · 빨래 투입구 덮개
function ridesDress(group) {
  const rope = RIDES.find(r => r.id === 'rope').path;
  tube(group, mat('lam', 0xffffff, fabricTex(0xc8a868, 'rope')), [rope[1][0], rope[1][1] + 0.6, rope[1][2]], rope[2], 0.012);
  for (const [x0, x1, z0, z1] of [[8.82, 9.18, 0.82, 0.85], [8.82, 9.18, 1.15, 1.18], [8.82, 8.85, 0.85, 1.15], [9.15, 9.18, 0.85, 1.15]]) part(group, metal(0x8a8a8a), x1 - x0, 0.012, z1 - z0, (x0 + x1) / 2, G + 0.006, (z0 + z1) / 2, 0.003);
  part(group, metal(0x8a8a8a), 0.012, 0.3, 0.012, 9.0, G + 0.15, 0.84, 0.004); // 줄을 묶은 고리 기둥
  const ch = RIDES.find(r => r.id === 'chute').path[1];
  part(group, metal(0xb8bcc0), 0.42, 0.02, 0.42, ch[0], U + 0.01, ch[2], 0.01); part(group, metal(0x8a8e92), 0.3, 0.012, 0.3, ch[0], U + 0.022, ch[2], 0.01); // 빨래 투입구 덮개
}

// 펫도어: 바닥 가까이, 위쪽 경첩으로 열림 + 잠금 표시 (빨강 → 초록)
export function petDoor(group, flapBox) {
  const b = flapBox, pivot = new T.Group(); pivot.position.set(b.x1 - 0.02, b.y1, (b.z0 + b.z1) / 2); group.add(pivot);
  const flap = part(pivot, plas(0x6a4a32), 0.02, b.y1 - b.y0, b.z1 - b.z0 - 0.01, 0, -(b.y1 - b.y0) / 2, 0, 0.01); // 바닥까지 덮음 (닫힌 동안 바깥이 보이지 않게)
  part(pivot, metal(0xc8b060), 0.03, 0.02, b.z1 - b.z0, 0, -0.01, 0, 0.005); // 경첩
  for (const [y0, y1, z0, z1] of [[b.y0, b.y1 + 0.04, b.z0 - 0.04, b.z0], [b.y0, b.y1 + 0.04, b.z1, b.z1 + 0.04], [b.y1, b.y1 + 0.04, b.z0, b.z1]]) part(group, plas(PAL.cream), 0.04, y1 - y0, z1 - z0, b.x1 + 0.005, (y0 + y1) / 2, (z0 + z1) / 2, 0.008);
  const lock = new T.Mesh(new T.CircleGeometry(0.025, 16), new T.MeshBasicMaterial({ color: 0xe0503a })); lock.position.set(b.x1 + 0.03, b.y1 + 0.09, (b.z0 + b.z1) / 2); lock.rotation.y = Math.PI / 2; group.add(lock);
  part(group, metal(0x8a8a8a), 0.02, 0.08, 0.06, b.x1 + 0.02, b.y1 + 0.09, (b.z0 + b.z1) / 2, 0.01);
  return { pivot, flap, lock };
}
// 닫힌 배경 문: 판넬·손잡이 있는 문짝(어둡게) → 문틀만 있는 열린 통로와 구별
function closedDoor(group, b) {
  const thin = Math.min(b.x1 - b.x0, b.z1 - b.z0), alongX = (b.x1 - b.x0) > (b.z1 - b.z0);
  const m = part(group, wood(0x7a5a3e), b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2, 0.006); outline(m);
  for (const y of [0.55, 1.45]) part(group, wood(0x6a4a32), alongX ? (b.x1 - b.x0) * 0.7 : thin + 0.01, 0.6, alongX ? thin + 0.01 : (b.z1 - b.z0) * 0.7, (b.x0 + b.x1) / 2, b.y0 + y, (b.z0 + b.z1) / 2, 0.01);
  knob(group, alongX ? b.x0 + 0.1 : (b.x0 + b.x1) / 2 + (b.x0 > 6 ? -0.03 : 0.03), b.y0 + 1.0, alongX ? (b.z0 + b.z1) / 2 + 0.03 : b.z1 - 0.12);
}
// 출입구 문틀 (통과 가능한 문): 벽 사이 틈을 찾아 크림색 틀
function doorFrames(group, Wd) {
  const walls = Wd.solid.filter(b => b.kind === 'wall');
  for (const top of walls) { // 문틀 위 상자(바닥에서 떠 있는 벽 조각) = 출입구
    if (top.y0 < -2.7 || [ -2.6, 0, 2.8].every(y => Math.abs(top.y0 - y) < 0.01)) continue;
    const yb = [-2.6, 0, 2.8].find(y => top.y0 > y && top.y0 - y < 2.3); if (yb === undefined || top.y0 - yb < 0.5) continue;
    const alongX = top.x1 - top.x0 > top.z1 - top.z0, fm = lam(0xfaf4e6);
    if (alongX) { for (const x of [top.x0, top.x1]) part(group, fm, 0.06, top.y0 - yb, 0.14, x, yb + (top.y0 - yb) / 2, (top.z0 + top.z1) / 2, 0.01); part(group, fm, top.x1 - top.x0 + 0.12, 0.06, 0.14, (top.x0 + top.x1) / 2, top.y0, (top.z0 + top.z1) / 2, 0.01); }
    else { for (const z of [top.z0, top.z1]) part(group, fm, 0.14, top.y0 - yb, 0.06, (top.x0 + top.x1) / 2, yb + (top.y0 - yb) / 2, z, 0.01); part(group, fm, 0.14, 0.06, top.z1 - top.z0 + 0.12, (top.x0 + top.x1) / 2, top.y0, (top.z0 + top.z1) / 2, 0.01); }
  }
}
// 생활 흔적·벽 장식 (상호작용 없음, 통행 영역 밖·벽에 붙임)
function lifeDress(group) {
  const pic = (x, y, z, ry, c, ww = 0.5, hh = 0.4) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; part(g, wood(0x8a6040), ww, hh, 0.03, 0, 0, 0, 0.008); part(g, lam(c), ww - 0.08, hh - 0.08, 0.005, 0, 0, 0.017, 0.002); group.add(g); };
  pic(3.0, U + 1.6, 0.06, 0, PAL.mint); pic(7.9, U + 1.6, 0.06, 0, PAL.grape, 0.7, 0.5); pic(0.06, G + 1.5, 3.8, Math.PI / 2, PAL.coral); pic(11.94, G + 1.5, 8.2, -Math.PI / 2, PAL.mint, 0.6, 0.45);
  // 창문 틀과 커튼 (main의 밝은 창 판 위치와 같음)
  for (const [x, y, z, ry, c] of [[3, 1.2, 0.01, 0, PAL.coral], [9, 1.3, 0.01, 0, PAL.mint], [3, 4.0, 0.01, 0, PAL.mint], [9.5, 4.0, 0.01, 0, PAL.grape], [11.99, 4.0, 7, -Math.PI / 2, PAL.mint], [0.01, 4.0, 2.2, Math.PI / 2, PAL.coral], [9, 1.3, 8.99, Math.PI, PAL.coral]]) {
    const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; const fm = lam(0xfaf4e6);
    part(g, fm, 1.32, 0.06, 0.06, 0, 0.53, 0.03, 0.01); part(g, fm, 1.4, 0.06, 0.12, 0, -0.53, 0.06, 0.01); for (const s of [-1, 1]) part(g, fm, 0.06, 1.1, 0.06, s * 0.63, 0, 0.03, 0.01); part(g, fm, 0.03, 1.0, 0.03, 0, 0, 0.02, 0.005);
    for (const s of [-1, 1]) part(g, fab(c), 0.28, 1.25, 0.04, s * 0.78, -0.02, 0.08, 0.02); cyl(g, metal(0xc8b060), 0.012, 0.012, 1.9, 0, 0.66, 0.08, 8, [0, 0, Math.PI / 2]); group.add(g);
  }
  // 1층 러그(가족실)·2층 러그 테두리 · 신발 · 지하 배관
  cyl(group, metal(0xb08050), 0.03, 0.03, 5.6, 3.0, -0.35, 4.6, 10, [0, 0, Math.PI / 2]); cyl(group, metal(0x8a9aa0), 0.03, 0.03, 5.6, 9.0, -0.4, 6.0, 10, [0, 0, Math.PI / 2]); cyl(group, metal(0x8a9aa0), 0.025, 0.025, 8.6, 11.6, -0.45, 4.5, 10, [Math.PI / 2, 0, 0]);
  for (const [x, z, c] of [[0.35, 6.2, PAL.coral], [0.35, 7.7, PAL.grape]]) { part(group, plas(c), 0.26, 0.1, 0.11, x, G + 0.05, z, 0.04); part(group, plas(c), 0.26, 0.1, 0.11, x + 0.02, G + 0.05, z + 0.14, 0.04); } // 현관 신발
}

// 단서 상자(민트)·공구 상자(코랄): 충돌 상자 크기 그대로, 뚜껑·걸쇠
function deviceBox(group, b) {
  const key = b.color === 0xb04a3a, ww = b.x1 - b.x0, hh = b.y1 - b.y0, dd = b.z1 - b.z0, x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2;
  const m = part(group, plas(key ? PAL.coral : 0x4f9d8f), ww, hh * 0.72, dd, x, b.y0 + hh * 0.36, z, 0.012); outline(m, 0.006);
  part(group, plas(key ? 0xb85a48 : PAL.mint), ww + 0.01, hh * 0.28, dd + 0.01, x, b.y0 + hh * 0.86, z, 0.02);
  for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) part(group, metal(0xd8b860), nx ? 0.006 : 0.04, 0.05, nz ? 0.006 : 0.04, x + nx * (ww / 2 + 0.003), b.y0 + hh * 0.7, z + nz * (dd / 2 + 0.003), 0.003);
  if (key) part(group, metal(0x8a8a8a), 0.1, 0.012, 0.03, x, b.y1 + 0.006, z, 0.004);
  contact(group, ww, dd, x, b.y0, z, 0.5);
}
// 모든 꾸미기를 만들어 group에 넣음. 반환: 펫도어 부품
export function dressHouse(scene, Wd) {
  const group = new T.Group(); group.name = 'houseDress'; scene.add(group);
  for (const f of FURNITURE) {
    const fn = MODELS[f.id]; if (!f.boxes.length) continue;
    const k = bboxOf(f.boxes);
    const body = f.boxes[0]; const kk = { ...k, y0: body.y0, y1: body.y1, legY: Math.min(...f.boxes.map(b => b.y0)) };
    if (fitted.has(f.id)) continue;
    if (fn) fn(group, kk, f); else part(group, lam(body.color ?? 0x8a6a4e), w(kk), h(kk), d(kk), cx(kk), kk.y0 + h(kk) / 2, cz(kk), 0.01);
    contact(group, w(kk), d(kk), cx(kk), kk.legY, cz(kk), body.y0 - kk.legY > 0.2 ? 0.35 : 0.55);
  }
  for (const b of Wd.boxes) {
    if (b.kind === 'deco' && b.floor) { const m = new T.Mesh(new T.BoxGeometry(b.x1 - b.x0, 0.006, b.z1 - b.z0), b.mu < 1 ? mat('plastic', 0xffffff, tileTex(0xe8f0ee, 0xc8d0cc, 10), [(b.x1 - b.x0) / 1.2, (b.z1 - b.z0) / 1.2]) : mat('lam', 0xffffff, fabricTex(b.color, 'rug'))); m.position.set((b.x0 + b.x1) / 2, b.y0 + 0.003, (b.z0 + b.z1) / 2); group.add(m);
      if (b.mu >= 1) for (const [ww, dd, x, z] of [[b.x1 - b.x0, 0.06, (b.x0 + b.x1) / 2, b.z0 + 0.03], [b.x1 - b.x0, 0.06, (b.x0 + b.x1) / 2, b.z1 - 0.03], [0.06, b.z1 - b.z0, b.x0 + 0.03, (b.z0 + b.z1) / 2], [0.06, b.z1 - b.z0, b.x1 - 0.03, (b.z0 + b.z1) / 2]]) part(group, lam(PAL.cream), ww, 0.008, dd, x, b.y0 + 0.006, z, 0.002); }
    if (b.kind === 'deco' && b.door) closedDoor(group, b);
    if (b.device) deviceBox(group, b);
  }
  wainscot(group, Wd); doorFrames(group, Wd); stairsDress(group); ridesDress(group); lifeDress(group);
  const pd = petDoor(group, Wd.boxes.find(b => b.kind === 'flap'));
  bakeStatic(group, o => o === pd.pivot || o === pd.lock); // 움직이지 않는 장식 합침 (펫도어 문짝·잠금 표시는 그대로)
  return { group, petDoor: pd };
}
