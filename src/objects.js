import {furnish,polish,rugFinish,art,medallion} from './interiors.js';
// 방탈출 오브젝트 모형 (docs/design/02-objects.md 치수·색·데칼)
// 모든 모형은 정면이 +z를 보도록 만들고, 뒷면이 z = 0 (벽 또는 등진 쪽)에 닿게 둔다.
import * as THREE from 'three';
import { LETTERS } from './game.js';
import { THEMES } from './rooms.js';
import PROPS from './props-data.js';

const C = { wood: 0x915f3b, woodDark: 0x75472e, iron: 0x403a35, ironDoor: 0x524841, brass: 0xb89553, teal: 0x327d78 };
const loader = new THREE.TextureLoader();
const cache = {};
function decal(name) {
  if (!cache[name]) {
    const t = loader.load(`assets/decals/${name}.png`);
    t.colorSpace = THREE.SRGBColorSpace;
    cache[name] = t;
  }
  return cache[name];
}
// 숫자 아틀라스(4×4, 왼쪽 위부터 0~9)에서 숫자 하나
function digitTex(d) {
  const t = decal('safe-digits').clone();
  t.repeat.set(0.25, 0.25);
  t.offset.set((d % 4) * 0.25, 0.75 - Math.floor(d / 4) * 0.25);
  t.needsUpdate = true;
  return t;
}

// 그림 위에 글자를 얹은 텍스처 (base: 데칼 이름 또는 바탕색, region: 글자 칸 [x, y, w, h] / 512px 기준)
function textTex(text, { base, bg = '#e9d6b0', color = '#211a17', region, size = 0.6, fill, align = 'center' } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d'), t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const draw = img => {
    g.clearRect(0, 0, 512, 512);
    if (img) g.drawImage(img, 0, 0, 512, 512); else { g.fillStyle = bg; g.fillRect(0, 0, 512, 512); }
    const [x, y, w, h] = region || [0, 0, 512, 512];
    if (fill) { g.fillStyle = fill; g.fillRect(x, y, w, h); }
    g.fillStyle = color;
    const lines = Array.isArray(text) ? text : [text];
    const row = h / lines.length;
    g.font = `bold ${Math.round(row * size)}px 'Noto Sans KR', 'Malgun Gothic', sans-serif`;
    g.textAlign = align;
    g.textBaseline = 'middle';
    lines.forEach((line, i) => g.fillText(line, align === 'left' ? x + 3 : x + w / 2, y + row * (i + 0.5), w * 0.9));
    t.needsUpdate = true;
  };
  if (base) { const img = new Image(); img.onload = () => draw(img); img.src = `assets/decals/${base}.png`; } else draw();
  return t;
}

const mat = color => new THREE.MeshLambertMaterial({ color });
function box(parent, w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'number' ? mat(color) : color);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function plate(parent, w, h, map, x, y, z) { // 정면(+z)을 보는 데칼 평면 (map이 없으면 나중에 재질 지정)
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map, transparent: true }));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function disc(parent, dia, len, color, x, y, z) { // 정면을 향한 원기둥(축 = z)
  const m = new THREE.Mesh(new THREE.CylinderGeometry(dia / 2, dia / 2, len, 20), mat(color));
  m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// 각 모형: { group, size: [가로, 높이, 깊이], centerY(벽걸이형 중심 높이, 바닥형은 0), solve() }
const BUILD = {
  // 1. 숫자 자물쇠 금고 (바닥형) 0.94 × 0.83 × 0.66
  dial(q) {
    const g = new THREE.Group(), n = Math.max(2, String(q.answer).length);
    for (const x of [-0.4, 0.4]) for (const z of [0.08, 0.47]) box(g, 0.11, 0.11, 0.11, C.iron, x, 0.055, z);
    box(g, 0.94, 0.72, 0.55, C.iron, 0, 0.47, 0.275);
    const hinge = new THREE.Group(); // 문: 왼쪽 경첩 기준으로 열림
    hinge.position.set(-0.42, 0.47, 0.55);
    g.add(hinge);
    box(hinge, 0.84, 0.61, 0.045, C.ironDoor, 0.42, 0, 0.0225);
    plate(hinge, 0.84, 0.61, decal('safe-door'), 0.42, 0, 0.046);
    const dials = [];
    for (let i = 0; i < n; i++) {
      const x = 0.42 + (i - (n - 1) / 2) * 0.075;
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.058, 20), mat(C.brass));
      c.rotation.z = Math.PI / 2; // 옆으로 눕힘
      c.position.set(x, 0.17, 0.08);
      hinge.add(c);
      dials.push(plate(hinge, 0.055, 0.08, digitTex(0), x, 0.17, 0.146));
    }
    box(hinge, 0.04, 0.16, 0.05, C.brass, 0.76, 0, 0.07); // 손잡이
    return {
      group: g, size: [0.94, 0.83, 0.66], centerY: 0,
      solve() { // 정답 숫자를 다이얼에 표시하고 문을 75° 엶
        String(q.answer).padStart(n, '0').split('').forEach((d, i) => (dials[i].material.map = digitTex(+d)));
        return { pivot: hinge, axis: 'y', to: -75 };
      },
    };
  },
  // 3. 방향 자물쇠 (벽걸이형, 중심 1.52) 0.51 × 0.63 × 0.135
  // 열쇠 꾸러미 (06-keyring.md, 문 맞은편 벽, 철판 중심 1.47m) 0.78 × 0.94 × 0.30
  // 왼쪽: 이름표 달린 열쇠 2×2, 오른쪽: 열쇠 구멍이 있는 수납함(정답 열쇠를 돌리면 문이 오른쪽으로 95° 열리고 단서 쪽지)
  keys(q) {
    const g = new THREE.Group(), B = 0.045;
    box(g, 0.78, 0.94, B, C.iron, 0, 0, B / 2);
    for (const y of [-0.461, 0.461]) box(g, 0.78, 0.018, 0.016, C.brass, 0, y, B + 0.008);
    for (const x of [-0.381, 0.381]) box(g, 0.018, 0.904, 0.016, C.brass, x, 0, B + 0.008);
    const hung = (q.options || LETTERS).map((_, i) => {
      const hx = i % 2 ? -0.137 : -0.296, hy = i < 2 ? 0.26 : -0.04;
      disc(g, 0.028, 0.07, C.brass, hx, hy, B + 0.035); // 걸이
      const k = new THREE.Group();
      k.position.set(hx, hy - 0.03, B + 0.03);
      g.add(k);
      disc(k, 0.058, 0.022, C.brass, 0, -0.03, 0);             // 손잡이
      box(k, 0.018, 0.108, 0.015, C.brass, 0, -0.11, 0);         // 자루
      for (const y of [-0.15, -0.12]) box(k, 0.02, 0.024, 0.015, C.brass, 0.018, y, 0); // 이빨
      plate(k, 0.105 * 1.4, 0.105 * 1.4, textTex(LETTERS[i], { base: 'key-ring-tag', region: [163, 155, 217, 181], size: 0.75 }), -0.06, -0.15, 0.02);
      return k;
    });
    const CX = 0.163, CY = -0.01, D = 0.205, T = 0.025; // 수납함
    for (const x of [-0.2 + T / 2, 0.2 - T / 2]) box(g, T, 0.48, D, C.wood, CX + x, CY, B + D / 2);
    for (const y of [-0.24 + T / 2, 0.24 - T / 2]) box(g, 0.4, T, D, C.wood, CX, CY + y, B + D / 2);
    box(g, 0.34, 0.024, 0.16, 0x70482f, CX, -0.052, B + 0.09);  // 선반 (윗면 1.43m)
    const note = plate(g, 0.145, 0.105, null, CX, -0.035, B + 0.1);
    note.material = new THREE.MeshLambertMaterial({ color: 0xe9d6b0, side: THREE.DoubleSide });
    note.rotation.x = -THREE.MathUtils.degToRad(70);
    const door = new THREE.Group(); // 오른쪽 경첩
    door.position.set(CX + 0.195, CY, B + D + 0.0175);
    g.add(door);
    box(door, 0.39, 0.44, 0.035, C.wood, -0.195, 0, 0);
    for (const y of [-0.12, 0.12]) box(door, 0.355, 0.027, 0.01, 0x70482f, -0.195, y, 0.022);
    for (const y of [-0.15, 0.15]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 0.083, 8), mat(C.iron)); h.position.set(0, y, 0.01); door.add(h); }
    const lockX = 0.061 - (CX + 0.195);
    const lockPlate = box(door, 0.14, 0.18, 0.015, C.brass, lockX, 0, 0.025);
    plate(door, 0.18, 0.18, decal('key-ring-lock-plate'), lockX, 0, 0.034);
    const inKey = new THREE.Group(); // 꽂혀서 돌아가는 열쇠
    inKey.position.set(lockX, 0, 0.05);
    inKey.visible = false;
    door.add(inKey);
    box(inKey, 0.012, 0.012, 0.09, C.brass, 0, 0, 0.03);
    disc(inKey, 0.058, 0.022, C.brass, 0, 0, 0.09);
    return {
      group: g, size: [0.78, 0.94, 0.3], centerY: 1.47,
      solve() {
        hung[q.answer] && (hung[q.answer].visible = false);
        inKey.visible = true;
        lockPlate.material.color.setHex(0xf0c77f);
        return [{ pivot: inKey, axis: 'z', to: -90 }, { pivot: door, axis: 'y', to: 95 }];
      },
    };
  },
  // 4. 순서 버튼 판 (벽걸이형, 중심 1.48) 0.96 × 0.63 × 0.1275
  // 책꽂이 (벽, 중심 1.35) 0.96 × 0.95 × 0.24: 위 칸에 책이 누워 쌓여 있다가, 풀면 정답 순서대로 서고 아래 수납칸 덮개가 내려가 열림
  order(q) {
    const g = new THREE.Group(), n = Math.min(6, q.items.length), D = 0.24, T = 0.03;
    box(g, 0.96, 0.95, T, C.woodDark, 0, 0, T / 2);                              // 뒤판
    for (const x of [-0.465, 0.465]) box(g, T, 0.95, D, C.wood, x, 0, D / 2);  // 옆판
    for (const y of [0.46, -0.05, -0.46]) box(g, 0.9, T, D - T, C.wood, 0, y, (D + T) / 2); // 윗판·책 선반·바닥판
    const COLORS = [0x8b3a3a, 0x2f5d62, 0x6b4f8a, 0xb07a2a, 0x3f6b3a, 0x4a5a8c], base = -0.05 + T / 2;
    const anims = [];
    const books = q.items.slice(0, n).map((t, i) => {
      const h = 0.24 + (i % 3) * 0.025, b = new THREE.Group();
      box(b, 0.07, h, 0.17, COLORS[i], 0, 0, 0);
      plate(b, 0.062, 0.062, textTex(String(t), { bg: '#e9d6b0', size: 0.5 }), 0, 0.02, 0.086); // 책등 이름표
      b.userData.h = h;
      b.rotation.z = Math.PI / 2;                                                 // 처음엔 누워 쌓임
      b.position.set(0.22, base + 0.035 + i * 0.071, 0.1);
      g.add(b);
      return b;
    });
    (q.answer || []).slice(0, n).forEach((i, k) => { // 정답 순서대로 왼쪽부터 세움
      const b = books[i];
      anims.push({ pivot: b, axis: 'z', to: 0 }, { pivot: b, pos: 'x', to: -0.36 + k * 0.085 }, { pivot: b, pos: 'y', to: base + b.userData.h / 2 });
    });
    const note = plate(g, 0.16, 0.11, null, 0, -0.44, 0.12);                    // 수납칸 안 단서 쪽지
    note.material = new THREE.MeshLambertMaterial({ color: 0xe9d6b0, side: THREE.DoubleSide });
    note.rotation.x = -Math.PI / 2;
    const flap = new THREE.Group();                                             // 아래 경첩 덮개
    flap.position.set(0, -0.445, D);
    g.add(flap);
    box(flap, 0.9, 0.37, 0.025, C.wood, 0, 0.185, 0.0125);
    box(flap, 0.18, 0.03, 0.03, C.brass, 0, 0.32, 0.04);
    anims.push({ pivot: flap, axis: 'x', to: 80 });
    return { group: g, size: [0.96, 0.95, D], centerY: 1.35, solve: () => anims };
  },
  // 5. 잠긴 상자 (바닥형) 0.99 × 0.82 × 0.68
  key() {
    const g = new THREE.Group();
    box(g, 0.99, 0.65, 0.65, C.wood, 0, 0.325, 0.325);
    const lid = new THREE.Group(); // 뚜껑: 뒤쪽 경첩 기준
    lid.position.set(0, 0.65, 0);
    g.add(lid);
    box(lid, 0.99, 0.17, 0.65, C.woodDark, 0, 0.085, 0.325);
    box(g, 0.105, 0.145, 0.028, C.brass, 0, 0.62, 0.664);
    plate(g, 0.085, 0.085, decal('chest-keyhole'), 0, 0.62, 0.679);
    return { group: g, size: [0.99, 0.82, 0.68], centerY: 0, solve: () => ({ pivot: lid, axis: 'x', to: -70 }) };
  },
  // 2. 단어 자물쇠 (문 옆 벽, 중심 1.44) 0.69 × 0.255 × 0.15 + 아래에 수납장 서랍
  word(q, o) {
    const g = new THREE.Group(), n = o.wheels.length;
    box(g, 0.69, 0.255, 0.0525, C.brass, 0, 0, 0.026);
    box(g, 0.1125, 0.048, 0.0675, C.iron, 0.3, -0.16, 0.034); // 걸쇠
    const faces = o.wheels.map((w, i) => {
      const x = (i - (n - 1) / 2) * 0.13;
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.108, 20), mat(0xe9d6b0));
      c.rotation.z = Math.PI / 2;
      c.position.set(x, 0, 0.0525 + 0.065);
      g.add(c);
      return plate(g, 0.098, 0.109, textTex(w[0]), x, 0, 0.0525 + 0.131);
    });
    box(g, 0.9, 0.6, 0.04, C.woodDark, 0, -0.6, 0.02); // 수납장 앞판
    const drawer = new THREE.Group();
    g.add(drawer);
    box(drawer, 0.8, 0.3, 0.05, C.wood, 0, -0.6, 0.065);
    box(drawer, 0.16, 0.04, 0.04, C.brass, 0, -0.6, 0.11); // 서랍 손잡이
    return {
      group: g, size: [0.9, 1.0, 0.15], centerY: 1.44, oy: -0.37,
      solve() {
        [...String(q.answer)].forEach((ch, i) => (faces[i].material.map = textTex(ch)));
        return { pivot: drawer, pos: 'z', to: 0.3 };
      },
    };
  },
  // 7. 액자 뒤 단서 (문 옆 벽, 중심 1.56) 0.63 × 0.735 × 0.078. 들면 뒤에 쪽지
  frame() {
    const g = new THREE.Group(), H = 0.735 / 2;
    plate(g, 0.285, 0.285, decal('note-paper'), 0, 0, 0.003); // 벽에 붙은 쪽지
    const hinge = new THREE.Group(); // 위쪽 경첩
    hinge.position.set(0, H, 0);
    g.add(hinge);
    for (const y of [-0.0285, -2 * H + 0.0285]) box(hinge, 0.63, 0.057, 0.078, C.wood, 0, y, 0.039);
    for (const x of [-0.2865, 0.2865]) box(hinge, 0.057, 0.621, 0.078, C.wood, x, -H, 0.039);
    box(hinge, 0.52, 0.62, 0.02, 0x5a3e26, 0, -H, 0.012); // 그림 뒤판
    plate(hinge, 0.62, 0.62, decal('card-leaf'), 0, -H, 0.03);
    return {
      group: g, size: [0.63, 0.735, 0.078], centerY: 1.56,
      lift: () => ({ pivot: hinge, axis: 'x', to: -80 }),
      solve: () => null,
    };
  },
  // 6. 숨은 단서 포스터 (문 맞은편 벽, 중심 1.58) 0.72 × 0.93 × 0.0375. 손전등을 비추면 글씨가 나타남
  poster() {
    const g = new THREE.Group();
    box(g, 0.72, 0.93, 0.033, C.wood, 0, 0, 0.0165);
    const paper = plate(g, 0.87, 0.87, decal('poster-hidden'), 0, 0, 0.034);
    const region = [106, 250, 300, 115]; // 02-objects.md: 숨은 숫자 영역
    return {
      group: g, size: [0.72, 0.93, 0.0375], centerY: 1.58,
      reveal(text) { paper.material.map = textTex(text, { base: 'poster-revealed', region, fill: '#bb98ff', color: '#3b275f' }); },
      solve: () => null,
    };
  },
  // 8. 그림 순서대로 걸기 (문 맞은편 벽, 액자 중심 1.60, 선반 윗면 0.80)
  pictures(q) {
    const g = new THREE.Group(), n = q.items.length, FW = 0.465, GAP = 0.15, W = n * FW + (n - 1) * GAP;
    const xs = q.items.map((_, i) => -W / 2 + FW / 2 + i * (FW + GAP));
    for (const x of xs) {
      for (const y of [0.2625, -0.2625]) box(g, FW, 0.045, 0.06, C.wood, x, y, 0.03);
      for (const dx of [-0.21, 0.21]) box(g, 0.045, 0.48, 0.06, C.wood, x + dx, 0, 0.03);
    }
    box(g, W, 0.06, 0.285, C.wood, 0, -0.83, 0.1425); // 선반
    const cards = q.items.map((t, i) => {
      const c = plate(g, 0.48, 0.48, textTex(t, { base: 'card-blank', region: [100, 65, 312, 365], size: 0.35 }), xs[i], -0.56, 0.2);
      c.rotation.x = -0.15; // 선반에 비스듬히 세움
      return c;
    });
    return {
      group: g, size: [W, 1.145, 0.285], centerY: 1.6, oy: -0.29,
      solve() { // 정답 순서대로 액자에 걸림
        q.answer.forEach((item, slot) => { cards[item].position.set(xs[slot], 0, 0.04); cards[item].rotation.x = 0; });
        return null;
      },
    };
  },
  // 05-B. 단서 받침대 (방 가운데) 0.90 × 1.00 × 0.90. 황동 키패드 판을 학생 쪽으로 14° 기울임
  board() {
    const g = new THREE.Group();
    box(g, 0.9, 0.1, 0.9, 0x5d3927, 0, 0.05, 0.45);      // 받침 바닥
    box(g, 0.76, 0.75, 0.72, C.wood, 0, 0.475, 0.45);    // 몸통
    box(g, 0.86, 0.05, 0.84, 0x70482f, 0, 0.875, 0.45);  // 상판 (윗면 0.90m)
    const pad = new THREE.Group();
    pad.position.set(0, 0.96, 0.6);
    pad.rotation.x = THREE.MathUtils.degToRad(14);       // 뒤쪽을 올림
    g.add(pad);
    const plateM = box(pad, 0.48, 0.024, 0.34, C.brass, 0, 0, 0);
    const top = plate(pad, 0.34, 0.34, decal('pedestal-keypad'), 0, 0.013, 0);
    top.rotation.x = -Math.PI / 2;
    return { group: g, size: [0.9, 1.08, 0.9], centerY: 0, solve: () => { plateM.material.color.setHex(0xf0c77f); return null; } };
  },
  // 05-A. 최종 탈출 문 (문 맞은편 벽) 1.50 × 2.40 × 0.20. 왼쪽 경첩, 방 안쪽으로 105° 열림
  final() {
    const g = new THREE.Group(), frameC = 0x5d3927;
    const light = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 2.24), new THREE.MeshBasicMaterial({ color: 0xffc080, transparent: true, opacity: 0, fog: false }));
    light.position.set(0, 1.14, 0.01);                   // 문 뒤 빛 (열리면 밝아짐)
    g.add(light);
    box(g, 1.26, 2.24, 0.008, 0x1c130c, 0, 1.14, 0.005); // 문 뒤 어둠
    for (const x of [-0.695, 0.695]) box(g, 0.11, 2.28, 0.2, frameC, x, 1.14, 0.1);
    box(g, 1.5, 0.12, 0.2, frameC, 0, 2.34, 0.1);
    const hinge = new THREE.Group();
    hinge.position.set(-0.63, 0.02, 0.12);
    g.add(hinge);
    box(hinge, 1.26, 2.24, 0.075, C.wood, 0.63, 1.12, 0);
    for (const y of [0.52, 1.68]) box(hinge, 1.16, 0.095, 0.028, 0x70482f, 0.63, y, 0.052);
    for (const y of [0.35, 1.12, 1.93]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.0225, 0.0225, 0.12, 10), mat(C.iron)); h.position.set(0, y, 0.04); hinge.add(h); }
    disc(hinge, 0.1, 0.035, C.brass, 1.07, 1.31, 0.055);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.0375, 12, 10), mat(C.brass));
    knob.position.set(1.07, 1.31, 0.1);
    hinge.add(knob);
    for(const x of [.096,1.164])box(hinge,.024,2.107,.015,C.brass,x,1.12,.043);
    for(const y of [.071,2.168])box(hinge,1.07,.024,.015,C.brass,.63,y,.043);
    for(const x of [.245,1.005]) for(const y of [.52,1.68]) disc(hinge,.032,.019,C.brass,x,y,.069);
    const keyPlate = box(hinge, 0.14, 0.2, 0.02, C.brass, 1.07, 1.1, 0.048);
    plate(hinge, 0.1, 0.1, decal('chest-keyhole'), 1.07, 1.1, 0.059);
    box(hinge, 0.3, 0.3, 0.025, C.iron, 0.63, 1.94, 0.05);
    plate(hinge, 0.28, 0.28, decal('exit-door-plaque'), 0.63, 1.94, 0.064);
    return {
      group: g, size: [1.5, 2.4, 0.2], centerY: 0,
      unlock() { keyPlate.material.color.setHex(0xf0c77f); },
      solve: () => [{ pivot: hinge, axis: 'y', to: -105 }, { pivot: light.material, prop: 'opacity', to: 1 }],
    };
  },
};

// 어느 벽에 어떻게 두는지 (02-objects.md 방 안 배치): wall = 'far'(문 맞은편) | 'side'(문 옆, 들어서서 오른쪽) | 'center'
//   gap = 바닥형이 벽에서 떨어진 거리, mounted = 벽걸이형
const PLACE = {
  dial: { wall: 'far', gap: 0.55 }, keys: { wall: 'far', mounted: true }, order: { wall: 'far', mounted: true },
  key: { wall: 'far', gap: 0.45 }, final: { wall: 'far', gap: 0 }, board: { wall: 'far', gap: 0.45 }, // 08: 메인은 맞은편 벽 가운데(양옆 벽은 가구)
  word: { wall: 'far', mounted: true }, frame: { wall: 'far', mounted: true },
  poster: { wall: 'far', mounted: true }, pictures: { wall: 'far', mounted: true },
};

// 방 안 벽에 붙이기. wall: far(문 맞은편) | side(방 안에서 문을 볼 때 왼쪽 = 들어설 때 오른쪽) | center
function placeInRoom(m, room, cell, p) {
  const cx = (room.x + room.w / 2) * cell, cz = (room.y + room.h / 2) * cell, half = room.w * cell / 2;
  const inX = -room.door.dx, inZ = -room.door.dy; // 문에서 방 안쪽으로 향하는 방향
  const out = p.wall === 'side' ? [-inZ, inX] : p.wall === 'side2' ? [inZ, -inX] : [inX, inZ]; // 방 가운데에서 붙일 벽 쪽으로
  const dist = p.wall === 'center' ? m.size[2] / 2 : half - (p.gap || 0); // 방 가운데에서 모형 뒷면까지
  const a = p.along || 0; // 벽을 따라 옮김(m)
  const bx = cx + out[0] * dist - out[1] * a, bz = cz + out[1] * dist + out[0] * a; // 모형 뒷면 위치
  m.group.position.set(bx, m.centerY, bz);
  m.group.rotation.y = Math.atan2(-out[0], -out[1]);
  return { bx, bz, fx: -out[0], fz: -out[1] };
}

// 05-C. 시작 방 아이템 탁자 1.65 × 0.86 × 0.70 (방 안에서 문을 볼 때 왼쪽 벽, 벽에서 0.45m). 반환: 모형 + 손전등·인형 놓을 자리
export function makeTable(room, cell, dollIcon = 'doll') {
  const g = new THREE.Group();
  box(g, 1.65, 0.08, 0.7, C.wood, 0, 0.82, 0.35);
  for (const x of [-0.67, 0.67]) for (const z of [0.155, 0.545]) box(g, 0.11, 0.78, 0.11, 0x5d3927, x, 0.39, z);
  box(g, 1.35, 0.1, 0.06, 0x70482f, 0, 0.65, 0.1);
  for (const x of [-.67,.67]) for (const z of [.155,.545]) {
    box(g,.123,.053,.123,C.brass,x,.047,z);
    box(g,.133,.043,.133,C.brass,x,.738,z);
  }
  box(g,1.59,.089,.035,C.woodDark,0,.732,.626);
  box(g,1.604,.013,.016,C.brass,0,.743,.649);
  polish(g,'wood');
  const spots = { flashlight: -0.395, doll: 0.395 };
  for (const [item, x] of Object.entries(spots)) {
    const c = plate(g, 0.46, 0.46, decal(`starter-table-${item === 'doll' ? dollIcon : item}`), x, 0.861, 0.35);
    c.rotation.x = -Math.PI / 2;
  }
  const m = { group: g, size: [1.65, 0.86, 0.7], centerY: 0 };
  const { bx, bz, fx, fz } = placeInRoom(m, room, cell, { wall: 'side', gap: 0.45 });
  const rx = fz, rz = -fx; // 탁자 앞에 선 학생의 오른쪽
  const at = x => ({ x: bx + fx * 0.35 + rx * x, z: bz + fz * 0.35 + rz * x, y: 0.86 });
  return { group: g, spots: { flashlight: at(spots.flashlight), doll: at(spots.doll), broom: at(-1.35), mousetrap: at(1.3) }, solid: { x: bx + fx * 0.35, z: bz + fz * 0.35, r: 0.8 } };
}

// 05-D. 복도 스토리 쪽지 (벽에 붙임, 중심 1.52m). x, z: 벽면 위치, fx, fz: 복도 쪽 방향
export function makeNote(n, x, z, fx, fz, lines) {
  const g = new THREE.Group();
  const base = ['story-note-first', 'story-note-second', 'story-note-third'][n];
  const paper = lines ? textTex(lines, {
    base, region: [100, 198, 312, 190], size: 0.45, fill: '#e9d6b0', color: '#2c2017', align: 'left',
  }) : decal(base);
  box(g, 0.35, 0.43, 0.025, 0x70482f, 0, 0, 0.0125);
  plate(g, 0.38, 0.38, paper, 0, 0, 0.026);
  disc(g, 0.026, 0.008, C.brass, 0, 0.165, 0.03);
  g.position.set(x, 1.52, z);
  g.rotation.y = Math.atan2(fx, fz);
  return { group: g, front: { x: x + fx * 0.033, z: z + fz * 0.033, y: 1.52 }, dir: { x: fx, z: fz } };
}

// 가구 (08-rooms-furniture.md 제작표 → furniture-data.js). 모형 좌표: x = u, y = 높이, z = d + D (뒤판 뒤끝이 z = 0, 벽)
// 움직이는 부품은 개폐축(경첩·레일)에 매단 그룹에 넣어 물리 축대로 돌거나 미끄러짐
function part(p) {
  const m = new THREE.MeshLambertMaterial({ color: p.color, transparent: !!p.opacity, opacity: p.opacity ?? 1 });
  let mesh;
  if (p.box) mesh = new THREE.Mesh(new THREE.BoxGeometry(...p.box), m);
  else if (p.cyl) {
    mesh = new THREE.Mesh(new THREE.CylinderGeometry(p.cyl[0] / 2, p.cyl[0] / 2, p.cyl[1], 16), m);
    if (p.axis === 'u') mesh.rotation.z = Math.PI / 2; else if (p.axis === 'd') mesh.rotation.x = Math.PI / 2;
  } else mesh = new THREE.Mesh(new THREE.SphereGeometry(p.sph / 2, 14, 10), m);
  if (p.tilt) mesh.rotation.z = THREE.MathUtils.degToRad(p.tilt);
  return mesh;
}
// 부품 묶음 (09 재료·소품): 원점 = 밑면 가운데
function model(parts) {
  const g = new THREE.Group();
  for (const p of parts) { const m = part(p); m.position.set(...p.pos); g.add(m); }
  return g;
}
export const itemModel = (theme, slot) => model(PROPS.items[theme][slot]);
const ITEM_SCALE = 1.5;
function furniture(f, theme, slot) {
  const g = new THREE.Group(), D = f.D, op = f.open;
  const pv = new THREE.Group(); // 개폐축
  if (op.pivot) pv.position.set(op.pivot[0], op.pivot[1], op.pivot[2] + D);
  g.add(pv);
  let minY = Infinity, maxY = 0;
  for (const p of f.parts) {
    const mesh = part(p), parent = p.move ? pv : g;
    mesh.position.set(p.pos[0] - parent.position.x, p.pos[1] - parent.position.y, p.pos[2] + D - parent.position.z);
    parent.add(mesh);
    const hh = p.box ? p.box[1] / 2 : p.cyl ? (p.axis === 'y' ? p.cyl[1] : p.cyl[0]) / 2 : p.sph / 2;
    minY = Math.min(minY, p.pos[1] - hh); maxY = Math.max(maxY, p.pos[1] + hh);
  }
  const extra=furnish(g,pv,f,theme,slot);
  const ii = f.itemInfo, holder = f.itemMoves ? pv : g; // 재료: 선반(고정) 또는 서랍 바닥(가동) 위
  const item = itemModel(theme, slot); // 09: 밑면을 선반·서랍 받침 윗면에
  item.scale.setScalar(ITEM_SCALE); // 멀리서도 무엇인지 보이게 (사용자 요청 12-09)
  const [iu, iy, id] = f.itemPos;
  item.position.set(iu - holder.position.x, iy - ii.size[1] / 2 - holder.position.y, id + D - holder.position.z);
  holder.add(item);
  const anim = op.type === 'slide' ? { pivot: pv, pos: 'z', to: op.dist } : { pivot: pv, axis: op.type === 'door' ? 'y' : 'x', to: op.angle };
  return {
    group: g, size: [f.w, maxY - minY, D], centerY: 0, outlineY: (minY + maxY) / 2, frontY: Math.min((minY + maxY) / 2, 1.3), item,
    solve: () => [anim,...extra].map(a=>({...a,duration:.58})),
  };
}
// 방 좌표 (X: 입구에서 볼 때 왼→오, Z: 입구→맞은편 벽, 0~15m) → 월드
export function roomPoint(room, cell, X, Z) {
  const inX = -room.door.dx, inZ = -room.door.dy, rx = -inZ, rz = inX, half = room.w * cell / 2;
  const cx = (room.x + room.w / 2) * cell, cz = (room.y + room.h / 2) * cell;
  return { x: cx + rx * (X - half) + inX * (Z - half), z: cz + rz * (X - half) + inZ * (Z - half), rx, rz, inX, inZ };
}
function placeOnWall(m, room, cell, f) { // 왼쪽(X=0)·오른쪽(X=15) 벽, 닫힌 정면 중심 Z
  const p = roomPoint(room, cell, f.wall === 'L' ? 0 : room.w * cell, f.z), s = f.wall === 'L' ? 1 : -1;
  const fx = p.rx * s, fz = p.rz * s;
  m.group.position.set(p.x, 0, p.z);
  m.group.rotation.y = Math.atan2(fx, fz);
  return { bx: p.x, bz: p.z, fx, fz };
}

// 놀이방 가운데 흔들 목마 (사용자 요청 12-09, 독자 디자인): 길이 약 1.3m, 높이 약 0.95m. 반환 { group, rock(그룹: 앞뒤로 흔들림) }
export function makeRockingHorse() {
  const g = new THREE.Group(), rock = new THREE.Group(), RED = 0xd8483f, YEL = 0xf2c230, GRN = 0x4bb35a;
  g.add(rock);
  const add = (geo, color, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat(color)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); rock.add(m); return m; };
  for (const x of [-0.24, 0.24]) add(new THREE.TorusGeometry(1.05, 0.05, 8, 28, 1.3), YEL, x, 1.17, 0, 0, Math.PI / 2, -Math.PI / 2 - 0.65); // 둥근 받침 다리(호)
  add(new THREE.BoxGeometry(0.5, 0.06, 0.9), YEL, 0, 0.22, 0);                  // 발판
  for (const z of [-0.3, 0.3]) add(new THREE.CylinderGeometry(0.06, 0.08, 0.2, 10), YEL, 0, 0.33, z);
  add(new THREE.CapsuleGeometry(0.2, 0.55, 6, 14), RED, 0, 0.55, 0, Math.PI / 2);  // 몸통
  add(new THREE.BoxGeometry(0.34, 0.06, 0.36), GRN, 0, 0.76, -0.04);             // 안장
  add(new THREE.BoxGeometry(0.34, 0.22, 0.06), GRN, 0, 0.86, -0.2);              // 등받이
  add(new THREE.CapsuleGeometry(0.11, 0.3, 6, 12), RED, 0, 0.8, 0.38, -0.55);     // 목
  add(new THREE.CapsuleGeometry(0.13, 0.22, 6, 12), RED, 0, 0.98, 0.52, -1.25);   // 머리(주둥이가 앞으로)
  for (const x of [-0.07, 0.07]) {
    add(new THREE.ConeGeometry(0.04, 0.12, 8), RED, x, 1.12, 0.44);               // 귀
    add(new THREE.SphereGeometry(0.035, 10, 8), 0xffffff, x * 1.55, 1.03, 0.6);    // 눈
    add(new THREE.SphereGeometry(0.018, 8, 6), 0x1c1c1c, x * 1.6, 1.035, 0.63);
  }
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8), GRN, 0, 0.95, 0.42, 0, 0, Math.PI / 2); // 손잡이
  add(new THREE.BoxGeometry(0.06, 0.24, 0.12), YEL, 0, 1.05, 0.32);                // 갈기
  add(new THREE.CapsuleGeometry(0.05, 0.22, 4, 8), YEL, 0, 0.62, -0.46, 0.7);      // 꼬리
  polish(rock,"wood");
  return { group: g, rock };
}

// 방 장식: 두 색 깔개, 벽 양각, 주등 (빛은 내지 않는 발광 갓 — 태블릿 성능)
export function makeDecor(theme, room, cell) {
  const g = new THREE.Group(), { rug, decor, lamp } = theme;
  const at = (X, Z) => roomPoint(room, cell, X, Z);
  const c = at(rug.x, rug.z), rot = Math.atan2(c.rx, c.rz);
  for (const [w, d, y, col] of [[rug.w, rug.d, 0.004, rug.colors[1]], [rug.w - 0.5, rug.d - 0.5, 0.008, rug.colors[0]]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ color: col }));
    rugFinish(m,y>.005);
    m.rotation.set(-Math.PI / 2, 0, rot);
    m.position.set(c.x, y, c.z);
    g.add(m);
  }
  const L = decor.wall === 'L', dp = at(L ? 0.0125 : room.w * cell - 0.0125, decor.z), s = L ? 1 : -1;
  const dm = decor.round ? new THREE.Mesh(new THREE.CylinderGeometry(decor.size[0] / 2, decor.size[0] / 2, decor.size[2], 24), mat(decor.color))
    : new THREE.Mesh(new THREE.BoxGeometry(decor.size[0], decor.size[1], decor.size[2]), mat(decor.color));
  if (decor.round) dm.rotation.x = Math.PI / 2;
  const dg = new THREE.Group();
  dg.add(dm);
  art(dg,decor.round,...decor.size.slice(0,2),decor.size[2]/2+.002);
  dg.position.set(dp.x, decor.y, dp.z);
  dg.rotation.y = Math.atan2(dp.rx * s, dp.rz * s);
  g.add(dg);
  const lp = at(lamp.x, lamp.z);
  const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.15, 20), new THREE.MeshBasicMaterial({ color: lamp.colors[0] }));
  bulb.position.set(lp.x, lamp.y, lp.z);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.26, 0.14, 20, 1, true), new THREE.MeshLambertMaterial({ color: lamp.colors[1], side: THREE.DoubleSide }));
  shade.position.set(lp.x, lamp.y + 0.12, lp.z);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.6, 6), mat(lamp.colors[1]));
  rod.position.set(lp.x, lamp.y + 0.49, lp.z);
  const trim=new THREE.Mesh(new THREE.TorusGeometry(shade.geometry.parameters.radiusBottom,.012,6,32),mat(C.brass));
  trim.position.copy(shade.position);trim.position.y-=.07;trim.rotation.x=Math.PI/2;
  g.add(bulb, shade, rod,trim);
  return g;
}

// 시작 방·탈출 방 (09): 두 색 깔개, 맞은편 벽 장식, 주등, 벽 쪽 소품 4개. 반환: 그룹 + 바닥 소품 충돌 원
export function makeSetRoom(kind, room, cell) {
  const g = new THREE.Group(), R = PROPS[kind], solids = [], W = room.w * cell;
  const at = (X, Z) => roomPoint(room, cell, X, Z);
  const c = at(R.rug.x, R.rug.z), rot = Math.atan2(c.rx, c.rz);
  for (const [w, d, y, col] of [[R.rug.w, R.rug.d, 0.004, R.rug.colors[0]], [R.rug.w - 2 * R.rug.band, R.rug.d - 2 * R.rug.band, 0.008, R.rug.colors[1]]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ color: col }));
    rugFinish(m,y>.005);
    m.rotation.set(-Math.PI / 2, 0, rot);
    m.position.set(c.x, y, c.z);
    g.add(m);
  }
  const face = (X, Z, wall) => { // 벽에서 방 안쪽을 보는 그룹
    const p = at(X, Z), dir = wall === 'L' ? [p.rx, p.rz] : wall === 'R' ? [-p.rx, -p.rz] : [-p.inX, -p.inZ], s = new THREE.Group();
    s.position.set(p.x, 0, p.z);
    s.rotation.y = Math.atan2(dir[0], dir[1]);
    g.add(s);
    return s;
  };
  const [dx, dy, dz] = R.decor.pos, deco = face(dx, W, 'F'), pl = R.decor.parts[0];
  deco.add(model([{ ...pl, color: R.decor.colors[0], pos: [0, dy, pl.box[2] / 2] }, { ...R.decor.parts[1], color: R.decor.colors[1], pos: [0, dy, pl.box[2] + 0.005] }]));
  medallion(deco,dy,pl.box[0],pl.box[1],kind);
  const lp = at(R.lamp.x, R.lamp.z);
  const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.018, 20), new THREE.MeshBasicMaterial({ color: R.lamp.colors[0] }));
  bulb.position.set(lp.x, R.lamp.y - 0.066, lp.z);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.215, 0.14, 20, 1, true), new THREE.MeshLambertMaterial({ color: R.lamp.colors[1], side: THREE.DoubleSide }));
  shade.position.set(lp.x, R.lamp.y, lp.z);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.6, 6), mat(R.lamp.colors[1]));
  rod.position.set(lp.x, R.lamp.y + 0.37, lp.z);
  const trim=new THREE.Mesh(new THREE.TorusGeometry(shade.geometry.parameters.radiusBottom,.012,6,32),mat(C.brass));
  trim.position.copy(shade.position);trim.position.y-=.07;trim.rotation.x=Math.PI/2;
  g.add(bulb, shade, rod,trim);
  for (const p of R.props) {
    const depth = p.wall === 'L' ? p.x : p.wall === 'R' ? W - p.x : W - p.z, along = p.wall === 'F' ? p.x : p.z;
    const s = p.wall === 'F' ? face(along, W, 'F') : face(p.wall === 'L' ? 0 : W, along, p.wall);
    const m = model(p.parts);
    polish(m,p.name.includes('벽천')?'cloth':'wood');
    m.position.z = depth;
    s.add(m);
    if (p.wall !== 'F') { // 바닥 소품: 가로 폭까지 덮는 충돌 원
      const half = Math.max(...p.parts.map(q => Math.abs(q.pos[0]) + (q.box ? q.box[0] : q.cyl ? q.cyl[0] : q.sph) / 2));
      const q = at(p.x, p.z);
      solids.push({ x: q.x, z: q.z, r: Math.max(depth, half) });
    }
  }
  return { group: g, solids };
}

// 메인 오브젝트 봉인 받침 (08 봉인 받침): 0.98(4칸) 또는 0.54(2칸) × 0.16 × 0.24m. 모형 원점 = 등판 뒤 아래 가운데
const SLOT_X = { 4: [-0.33, -0.11, 0.11, 0.33], 2: [-0.11, 0.11] };
export function makeSeal(n, main, type) {
  const g = new THREE.Group(), W = n === 4 ? 0.98 : 0.54, xs = SLOT_X[n];
  box(g, W, 0.16, 0.028, 0x543c31, 0, 0.08, 0.014);                          // 등판
  box(g, W, 0.035, 0.212, 0x76563f, 0, 0.0175, 0.028 + 0.106);               // 바닥 선반
  const nums = [];
  const lips = xs.map((x, i) => {
    box(g, 0.18, 0.008, 0.18, 0x362821, x, 0.039, 0.132);                    // 슬롯 바닥
    const nb = plate(g, 0.07, 0.07, textTex(String(i + 1), { bg: '#362821', color: '#b2977c', size: 0.8 }), x, 0.0445, 0.132); // 빈 칸 번호
    nb.rotation.x = -Math.PI / 2;
    nums.push(nb);
    return box(g, 0.18, 0.018, 0.012, 0x362821, x, 0.044, 0.228);            // 앞턱 (채우면 초록 테두리)
  });
  for (const s of [-1, 1]) box(g, 0.04, 0.12, 0.17, C.iron, s * (n === 4 ? 0.36 : 0.17), -0.036, 0.097); // 브래킷 (등판·선반에 물림, review-08)
  box(g, 0.24, 0.055, 0.016, C.iron, 0, 0.125, 0.036);                       // 걸쇠 가이드
  const latch = box(g, 0.13, 0.036, 0.028, C.brass, 0, 0.125, 0.05);
  // 설치 (08 메인 설치 형태별): 기준점 = 메인 뒤(벽) 또는 정면, 높이 = 받침 아랫변
  polish(g,"wood");
  const d = main.dir, back = { x: main.front.x - d.x * main.size[2], z: main.front.z - d.z * main.size[2] };
  const left = { x: -d.z, z: d.x }; // 메인을 바라보는 학생의 왼쪽
  let base = back, y = 0.72, posts = 0;
  if (type === 'pictures') y = 0.52;
  if (main.centerY) y = Math.min(y, main.centerY + (main.oy || 0) - main.size[1] / 2 - 0.1 - 0.16); // 벽걸이 메인 아래로 0.10m 이상 띄움
  if (type === 'dial' || type === 'key') { // 바닥형: 선반 앞끝이 정면에서 0.06m 앞, 지주 두 개로 받침
    const k = type === 'key' ? 0.91 : 0;
    base = { x: main.front.x + d.x * (0.06 - 0.24) + left.x * k, z: main.front.z + d.z * (0.06 - 0.24) + left.z * k };
    y = type === 'key' ? 0.72 : 1.01; posts = type === 'key' ? 0.19 : 0.55;
  }
  if (type === 'board') { base = main.front; y = 0.58; }
  g.position.set(base.x, y, base.z);
  g.rotation.y = Math.atan2(d.x, d.z);
  if (posts) {
    for (const s of [-1, 1]) box(g, 0.045, y + 0.16, 0.045, C.iron, s * posts, (0.16 - y) / 2, -0.0225);
    box(g, posts * 2, 0.06, 0.045, C.iron, 0, 0.1, -0.0225);
  }
  return {
    group: g,
    solid: posts ? { x: base.x + d.x * 0.12, z: base.z + d.z * 0.12, r: posts + 0.05 } : null,
    // 재료 한 칸 채우기: 슬롯 위 0.045m에서 내려옴 (0~0.24초)
    fill(i, theme, slot) {
      const it = itemModel(theme, slot);
      it.position.set(xs[i], 0.043 + 0.045, 0.132);
      g.add(it);
      nums[i].visible = false;
      lips[i].material = mat(0x79b69a);
      return { pivot: it, pos: 'y', to: 0.043 };
    },
    unlock: () => ({ pivot: latch, pos: 'x', to: 0.06 }), // 걸쇠가 오른쪽으로 0.06m
  };
}

// room: 방(칸 단위), cell: 칸 크기(m). 반환: 모형 + 월드 배치 정보
export function makeObject(o, room, cell) {
  const type = o.kind === 'clue' ? (o.look || o.mode) : o.kind;
  const spec = type === 'furniture' && THEMES[o.theme].furniture[o.slot];
  const m = spec ? furniture(spec, o.theme, o.slot) : BUILD[type](o.question || {}, o);
  if(!spec) polish(m.group,'wood');
  const { bx, bz, fx, fz } = spec ? placeOnWall(m, room, cell, spec) : placeInRoom(m, room, cell, PLACE[type]);

  // 청록 윤곽 (review-08): 닫힌 정면 가장자리에만 두께 0.035m 테두리
  const [w, h, d] = m.size, t = 0.035, om = new THREE.MeshBasicMaterial({ color: C.teal, fog: false });
  const outline = new THREE.Group();
  for (const [bw, bh, x, y] of [[w + 2 * t, t, 0, (h + t) / 2], [w + 2 * t, t, 0, -(h + t) / 2], [t, h, (w + t) / 2, 0], [t, h, -(w + t) / 2, 0]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.012), om);
    bar.position.set(x, y, 0);
    outline.add(bar);
  }
  outline.position.set(0, m.outlineY ?? (m.centerY ? (m.oy || 0) : h / 2), d + 0.008);
  outline.visible = false;
  m.group.add(outline);

  const frontY = m.frontY || m.centerY || h / 2;
  return {
    ...m, outline, type,
    front: { x: bx + fx * d, z: bz + fz * d, y: frontY }, // 정면 상호작용 지점
    dir: { x: fx, z: fz },
    solid: { x: bx + fx * d / 2, z: bz + fz * d / 2, r: Math.max(w, d) / 2 },
  };
}
