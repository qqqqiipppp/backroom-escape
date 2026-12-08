// 방탈출 오브젝트 모형 (docs/design/02-objects.md 치수·색·데칼)
// 모든 모형은 정면이 +z를 보도록 만들고, 뒷면이 z = 0 (벽 또는 등진 쪽)에 닿게 둔다.
import * as THREE from 'three';
import { LETTERS } from './game.js';
import { THEMES } from './rooms.js';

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
function textTex(text, { base, bg = '#e9d6b0', color = '#211a17', region, size = 0.6, fill } = {}) {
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
    g.font = `bold ${Math.round(h * size)}px 'Noto Sans KR', 'Malgun Gothic', sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, x + w / 2, y + h / 2, w * 0.9);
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
  order(q) {
    const g = new THREE.Group(), n = Math.min(6, q.items.length);
    box(g, 0.96, 0.63, 0.0675, C.wood, 0, 0, 0.034);
    box(g, 0.84, 0.48, 0.027, C.iron, 0, -0.03, 0.0675 + 0.0135);
    const NAMES = ['one', 'two', 'three', 'four', 'five', 'six'];
    for (let i = 0; i < n; i++) {
      const x = ((i % 3) - 1) * 0.225, y = (i < 3 ? 0.09 : -0.09) - 0.03, z = 0.0945 + 0.0165;
      disc(g, 0.1425, 0.033, C.brass, x, y, z);
      plate(g, 0.108, 0.108, decal(`button-${NAMES[i]}`), x, y, z + 0.017);
    }
    const bar = box(g, 0.36, 0.039, 0.015, C.ironDoor, 0, 0.255, 0.0675 + 0.0075);
    return { group: g, size: [0.96, 0.63, 0.1275], centerY: 1.48, solve() { bar.material.color.setHex(C.teal); return null; } };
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
  key: { wall: 'side', gap: 0.45 }, final: { wall: 'far', gap: 0 }, board: { wall: 'center' },
  word: { wall: 'side', mounted: true }, frame: { wall: 'side', mounted: true },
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
export function makeTable(room, cell) {
  const g = new THREE.Group();
  box(g, 1.65, 0.08, 0.7, C.wood, 0, 0.82, 0.35);
  for (const x of [-0.67, 0.67]) for (const z of [0.155, 0.545]) box(g, 0.11, 0.78, 0.11, 0x5d3927, x, 0.39, z);
  box(g, 1.35, 0.1, 0.06, 0x70482f, 0, 0.65, 0.1);
  const spots = { flashlight: -0.395, doll: 0.395 };
  for (const [item, x] of Object.entries(spots)) {
    const c = plate(g, 0.46, 0.46, decal(`starter-table-${item}`), x, 0.861, 0.35);
    c.rotation.x = -Math.PI / 2;
  }
  const m = { group: g, size: [1.65, 0.86, 0.7], centerY: 0 };
  const { bx, bz, fx, fz } = placeInRoom(m, room, cell, { wall: 'side', gap: 0.45 });
  const rx = fz, rz = -fx; // 탁자 앞에 선 학생의 오른쪽
  const at = x => ({ x: bx + fx * 0.35 + rx * x, z: bz + fz * 0.35 + rz * x, y: 0.86 });
  return { group: g, spots: { flashlight: at(spots.flashlight), doll: at(spots.doll), broom: at(-1.35), mousetrap: at(1.3) }, solid: { x: bx + fx * 0.35, z: bz + fz * 0.35, r: 0.8 } };
}

// 05-D. 복도 스토리 쪽지 (벽에 붙임, 중심 1.52m). x, z: 벽면 위치, fx, fz: 복도 쪽 방향
export function makeNote(n, x, z, fx, fz) {
  const g = new THREE.Group();
  box(g, 0.35, 0.43, 0.025, 0x70482f, 0, 0, 0.0125);
  plate(g, 0.38, 0.38, decal(['story-note-first', 'story-note-second', 'story-note-third'][n]), 0, 0, 0.026);
  disc(g, 0.026, 0.008, C.brass, 0, 0.165, 0.03);
  g.position.set(x, 1.52, z);
  g.rotation.y = Math.atan2(fx, fz);
  return { group: g, front: { x: x + fx * 0.033, z: z + fz * 0.033, y: 1.52 }, dir: { x: fx, z: fz } };
}

// 가구 (임시 모형, rooms.js 치수). 어느 쪽에서 봐도 자연스럽게: 뒤·옆·위·아래판이 다 있고,
// 서랍은 몸통 안 레일에서 45%만 나오며, 재료는 선반·바닥판·서랍 바닥 위에 놓임
function furniture(f) {
  const g = new THREE.Group(), T = 0.025, { w, h, d } = f;
  const base = f.wall ? -h / 2 : f.counter || 0, inner = new THREE.Color(f.color).multiplyScalar(0.7).getHex();
  if (f.counter) { // 받침장 (위에 가전이 놓임)
    box(g, Math.max(w + 0.2, 0.8), f.counter - 0.04, Math.max(d, 0.6), 0x8a6a4a, 0, (f.counter - 0.04) / 2, Math.max(d, 0.6) / 2);
    box(g, Math.max(w + 0.24, 0.84), 0.04, Math.max(d, 0.6) + 0.02, 0xd8cbb2, 0, f.counter - 0.02, (Math.max(d, 0.6) + 0.02) / 2);
  }
  box(g, w, h, T, inner, 0, base + h / 2, T / 2);                                      // 뒤판
  for (const s of [-1, 1]) box(g, T, h, d, f.color, s * (w / 2 - T / 2), base + h / 2, d / 2); // 옆판
  box(g, w - 2 * T, T, d - T, inner, 0, base + T / 2, (d + T) / 2);                    // 바닥판
  if (f.open !== 'lid') box(g, w, T, d, f.color, 0, base + h - T / 2, d / 2);          // 윗판
  let restY = base + T, holder = g, anims = [];
  const lockAt = (parent, x, y, z) => { box(parent, 0.18, 0.18, 0.015, C.brass, x, y, z); disc(parent, 0.035, 0.006, C.iron, x, y, z + 0.009); };
  if (f.open === 'door') {
    if (h > 1.2) { box(g, w - 2 * T, T, d - T, inner, 0, base + h * 0.5, (d + T) / 2); restY = base + h * 0.5 + T / 2; } // 선반
    const door = new THREE.Group(); // 오른쪽 모서리 경첩
    door.position.set(w / 2, base, d);
    g.add(door);
    box(door, w, h, T, f.color, -w / 2, h / 2, T / 2);
    box(door, 0.03, Math.min(0.3, h * 0.5), 0.03, C.iron, -w + 0.06, Math.min(h * 0.5, 1.05), T + 0.015); // 손잡이
    lockAt(door, -w / 2, Math.min(h * 0.5, 1.05), T + 0.0075);
    anims = [{ pivot: door, axis: 'y', to: 100 }];
  } else if (f.open === 'drawer') {
    const dh = Math.min(0.24, h * 0.35), top = base + h - T, dd = d - T;
    box(g, w, h - dh - T, T, f.color, 0, base + (h - dh - T) / 2, d - T / 2);           // 서랍 아래 앞판(고정)
    box(g, w - 2 * T, T, dd, inner, 0, top - dh - T / 2, (d + T) / 2);                // 서랍 받침판
    const dr = new THREE.Group();
    g.add(dr);
    box(dr, w - 0.01, dh - 0.01, T, f.color, 0, top - dh / 2, d - T / 2);              // 서랍 앞
    box(dr, w - 2 * T - 0.01, 0.012, dd - T, inner, 0, top - dh + 0.006, T + (dd - T) / 2);
    for (const s of [-1, 1]) box(dr, 0.012, dh * 0.75, dd - T, inner, s * (w / 2 - T - 0.007), top - dh + dh * 0.375, T + (dd - T) / 2);
    box(dr, w - 2 * T - 0.01, dh * 0.75, 0.012, inner, 0, top - dh + dh * 0.375, T + 0.006);
    box(dr, Math.min(0.2, w * 0.4), 0.025, 0.03, C.iron, 0, top - dh / 2 + 0.05, d + 0.015); // 손잡이
    lockAt(dr, 0, top - dh / 2 - 0.02, d + 0.0075);
    holder = dr; restY = top - dh + 0.012;
    anims = [{ pivot: dr, pos: 'z', to: dd * 0.55 }];
  } else if (f.open === 'lid') {
    box(g, w, h, T, f.color, 0, base + h / 2, d - T / 2);                               // 앞판
    const lid = new THREE.Group(); // 뒤쪽 위 모서리 경첩
    lid.position.set(0, base + h, 0);
    g.add(lid);
    box(lid, w + 0.02, T, d + 0.02, f.color, 0, T / 2, d / 2);
    lockAt(g, 0, base + h - 0.12, d + 0.0075);
    anims = [{ pivot: lid, axis: 'x', to: -85 }]; // 뒤가 벽이라 90° 넘게 젖히지 않음
  } else { // oven: 아래 경첩 문, 위에 화구
    box(g, w, 0.15, T, 0x403a35, 0, base + h - 0.075 - T, d - T / 2);                  // 조작부
    for (const x of [-w / 4, w / 4]) for (const z of [d / 3, (2 * d) / 3]) disc(g, 0.14, 0.012, 0x2c2017, x, base + h + 0.006, z).rotation.x = 0;
    box(g, w, 0.1, T, 0x403a35, 0, base + 0.05, d - T / 2);                           // 아래 굽(문이 바닥에 닿지 않게)
    const door = new THREE.Group();
    door.position.set(0, base + 0.1, d);
    g.add(door);
    const dh = h - 0.25 - T;
    box(door, w, dh, T, f.color, 0, dh / 2, T / 2);
    box(door, w * 0.6, 0.03, 0.03, C.iron, 0, dh - 0.06, T + 0.015);
    lockAt(door, 0, dh * 0.55, T + 0.0075);
    anims = [{ pivot: door, axis: 'x', to: 88 }];
  }
  const item = box(holder, 0.14, 0.1, 0.12, f.item[1], 0, restY + 0.05, d * 0.45); // 재료
  const W = f.counter ? Math.max(w + 0.24, 0.84) : w, D = f.counter ? Math.max(d, 0.6) + 0.02 : d;
  return {
    group: g, size: [W, f.wall ? h : base + h, D], centerY: f.wall ? f.wall + h / 2 : 0, item,
    solve: () => anims,
  };
}

// 메인 오브젝트 옆 봉인 받침: 재료 n개를 끼우는 칸 (임시)
export function makeSeal(n, main) {
  const g = new THREE.Group();
  box(g, 0.5, 0.9, 0.35, C.woodDark, 0, 0.45, 0.175);
  box(g, 0.56, 0.03, 0.4, C.brass, 0, 0.915, 0.2);
  const xs = [...Array(n)].map((_, i) => (i - (n - 1) / 2) * 0.12);
  for (const x of xs) disc(g, 0.08, 0.01, C.iron, x, 0.93, 0.2).rotation.x = 0;
  const back = { x: main.front.x - main.dir.x * main.size[2], z: main.front.z - main.dir.z * main.size[2] };
  const tx = -main.dir.z, tz = main.dir.x, off = main.size[0] / 2 + 0.55;
  const bx = back.x + tx * off, bz = back.z + tz * off;
  g.position.set(bx, 0, bz);
  g.rotation.y = Math.atan2(main.dir.x, main.dir.z);
  return {
    group: g, solid: { x: bx + main.dir.x * 0.18, z: bz + main.dir.z * 0.18, r: 0.3 },
    fill(i, color) { box(g, 0.07, 0.07, 0.07, color, xs[i], 0.97, 0.2); },
  };
}

// room: 방(칸 단위), cell: 칸 크기(m). 반환: 모형 + 월드 배치 정보
export function makeObject(o, room, cell) {
  const type = o.kind === 'clue' ? (o.look || o.mode) : o.kind;
  const m = type === 'furniture' ? furniture(THEMES[o.theme].furniture[o.slot]) : BUILD[type](o.question || {}, o);
  const place = type !== 'furniture' ? PLACE[type] : o.theme === 'bathroom' // 화장실: 열쇠 상자 맞은편 벽
    ? { wall: 'side2', along: o.slot ? 3 : -3 } : { wall: o.slot < 2 ? 'side' : 'side2', along: o.slot % 2 ? 4.2 : -4.2 };
  const { bx, bz, fx, fz } = placeInRoom(m, room, cell, place);

  // 청록 테두리: 모형보다 0.06m 큰 상자를 뒷면만 그려 윤곽처럼 보이게 함
  const [w, h, d] = m.size, t = 0.06;
  const outline = new THREE.Mesh(new THREE.BoxGeometry(w + 2 * t, h + 2 * t, d + 2 * t),
    new THREE.MeshBasicMaterial({ color: C.teal, side: THREE.BackSide, fog: false }));
  outline.position.set(0, m.centerY ? (m.oy || 0) : h / 2, d / 2);
  outline.visible = false;
  m.group.add(outline);

  const frontY = m.centerY || h / 2;
  return {
    ...m, outline, type,
    front: { x: bx + fx * d, z: bz + fz * d, y: frontY }, // 정면 상호작용 지점
    dir: { x: fx, z: fz },
    solid: { x: bx + fx * d / 2, z: bz + fz * d / 2, r: Math.max(w, d) / 2 },
  };
}
