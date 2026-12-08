// 방탈출 오브젝트 모형 (docs/design/02-objects.md 치수·색·데칼)
// 모든 모형은 정면이 +z를 보도록 만들고, 뒷면이 z = 0 (벽 또는 등진 쪽)에 닿게 둔다.
import * as THREE from 'three';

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
function plate(parent, w, h, map, x, y, z) { // 정면(+z)을 보는 데칼 평면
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
  arrows() {
    const g = new THREE.Group();
    box(g, 0.51, 0.63, 0.0675, C.iron, 0, 0, 0.034);
    const z = 0.0675 + 0.015;
    [['up', 0, 0.2], ['down', 0, -0.08], ['left', -0.14, 0.06], ['right', 0.14, 0.06]].forEach(([d, x, y]) => {
      box(g, 0.105, 0.105, 0.03, C.brass, x, y, z);
      plate(g, 0.085, 0.085, decal(`arrow-${d}`), x, y, z + 0.016);
    });
    const knob = disc(g, 0.105, 0.0375, C.brass, 0, 0.06, 0.0675 + 0.019);
    box(knob, 0.02, 0.04, 0.07, C.iron, 0, 0.02, 0); // 걸쇠 표지의 홈 (돌아가는 게 보이도록)
    const lights = [-0.09, -0.03, 0.03, 0.09].map(x => disc(g, 0.0285, 0.0075, C.ironDoor, x, -0.24, 0.0675 + 0.004));
    return {
      group: g, size: [0.51, 0.63, 0.135], centerY: 1.52,
      solve() { lights.forEach(l => l.material.color.setHex(C.teal)); return { pivot: knob, axis: 'y', to: 45 }; },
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
  // 키패드 받침대 (명세 없음: 그 밖의 문제용)
  board() {
    const g = new THREE.Group();
    box(g, 0.9, 1.0, 0.9, 0x6b4a2e, 0, 0.5, 0.45);
    box(g, 0.7, 0.08, 0.7, C.brass, 0, 1.04, 0.45);
    return { group: g, size: [0.9, 1.08, 0.9], centerY: 0, solve: () => null };
  },
  // 탈출 문 (명세 없음: 문 맞은편 벽에 붙은 문)
  final() {
    const g = new THREE.Group();
    box(g, 1.5, 2.4, 0.12, 0x3a2a1c, 0, 1.2, 0.06);
    box(g, 1.1, 2.1, 0.06, 0x5a3e26, 0, 1.05, 0.15);
    box(g, 0.105, 0.145, 0.028, C.brass, 0.4, 1.05, 0.194);
    plate(g, 0.085, 0.085, decal('chest-keyhole'), 0.4, 1.05, 0.209);
    return { group: g, size: [1.5, 2.4, 0.18], centerY: 0, solve: () => null };
  },
};

// 어느 벽에 어떻게 두는지 (02-objects.md 방 안 배치): wall = 'far'(문 맞은편) | 'side'(문 옆, 들어서서 오른쪽) | 'center'
//   gap = 바닥형이 벽에서 떨어진 거리, mounted = 벽걸이형
const PLACE = {
  dial: { wall: 'far', gap: 0.55 }, arrows: { wall: 'far', mounted: true }, order: { wall: 'far', mounted: true },
  key: { wall: 'side', gap: 0.45 }, final: { wall: 'far', gap: 0 }, board: { wall: 'center' },
  word: { wall: 'side', mounted: true }, frame: { wall: 'side', mounted: true },
  poster: { wall: 'far', mounted: true }, pictures: { wall: 'far', mounted: true },
};

// room: 방(칸 단위), cell: 칸 크기(m). 반환: 모형 + 월드 배치 정보
export function makeObject(o, room, cell) {
  const type = o.kind === 'clue' ? (o.look || o.mode) : o.kind;
  const m = BUILD[type](o.question || {}, o);
  const p = PLACE[type];
  const cx = (room.x + room.w / 2) * cell, cz = (room.y + room.h / 2) * cell, half = room.w * cell / 2;
  const inX = -room.door.dx, inZ = -room.door.dy; // 문에서 방 안쪽으로 향하는 방향
  const out = p.wall === 'side' ? [-inZ, inX] : [inX, inZ]; // 방 가운데에서 붙일 벽 쪽으로
  const dist = p.wall === 'center' ? m.size[2] / 2 : half - (p.gap || 0); // 방 가운데에서 모형 뒷면까지
  const bx = cx + out[0] * dist, bz = cz + out[1] * dist; // 모형 뒷면 위치
  const fx = -out[0], fz = -out[1]; // 정면 방향 (방 가운데 쪽)
  m.group.position.set(bx, m.centerY, bz);
  m.group.rotation.y = Math.atan2(fx, fz);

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
