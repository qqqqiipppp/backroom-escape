// 작아진 우리 집: 평면도 (월드 1단위 = 1m). 순수 데이터 — 렌더링·물리·길찾기·테스트가 함께 씀
// 미국 교외 2층 주택을 바탕으로 한 독자 평면. 지하(-2.6) · 1층(0) · 2층(2.8), 바닥판 두께 0.2
import { makeRng } from '../maze.js';

export const LEVELS = { B: -2.6, G: 0, U: 2.8 };
export const W = 12, D = 9; // 집 바깥 크기 (x, z)
const SLAB = 0.2, T = 0.1; // 바닥판, 벽 두께
const CEIL = { B: -0.2, G: 2.6, U: 5.4 }; // 각 층 천장(위층 바닥판 아래)

// 상자: { x0,x1, y0,y1, z0,z1, kind, mu?, color?, name? } — kind: slab·wall·stair·rail·furn·flap·deco(충돌 없음)
const box = (x0, x1, y0, y1, z0, z1, kind, extra = {}) => ({ x0, x1, y0, y1, z0, z1, kind, ...extra });

// 구멍 난 바닥판: 구멍 경계로 격자를 나눠 구멍이 아닌 칸만 남김
function slab(y, holes, mu) {
  const xs = [...new Set([0, W, ...holes.flatMap(h => [h.x0, h.x1])])].sort((a, b) => a - b);
  const zs = [...new Set([0, D, ...holes.flatMap(h => [h.z0, h.z1])])].sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    const cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2;
    if (holes.some(h => cx > h.x0 && cx < h.x1 && cz > h.z0 && cz < h.z1)) continue;
    out.push(box(xs[i], xs[i + 1], y - SLAB, y, zs[j], zs[j + 1], 'slab', { mu }));
  }
  return out;
}
// 벽: 축 방향 선분 + 출입구 [{a, b, h}] (a~b 구간, 바닥에서 h 높이까지 뚫림)
function wall(axis, at, from, to, y0, y1, openings = [], extra = {}) {
  const out = [], seg = (a, b, lo, hi) => {
    if (b - a < 1e-6 || hi - lo < 1e-6) return;
    out.push(axis === 'x' ? box(at - T / 2, at + T / 2, lo, hi, a, b, 'wall', extra) : box(a, b, lo, hi, at - T / 2, at + T / 2, 'wall', extra));
  };
  let cur = from;
  for (const o of [...openings].sort((p, q) => p.a - q.a)) {
    seg(cur, o.a, y0, y1);
    seg(o.a, o.b, y0 + o.h, y1); // 문틀 위
    cur = o.b;
  }
  seg(cur, to, y0, y1);
  return out;
}

// 계단: 축 x, 아래 끝 xb에서 dir 방향으로 올라감. 디딤판 n개 (rise·run), 마지막 디딤판 윗면 = 위층 바닥
export const STAIRS = [
  { id: 'up', name: '2층 계단', xb: 1.6, dir: 1, z0: 8.05, z1: 8.95, n: 14, rise: 0.2, run: 0.27, yb: LEVELS.G, open: 'z0' },
  { id: 'down', name: '지하 계단', xb: 4.91, dir: -1, z0: 5.05, z1: 5.95, n: 13, rise: 0.2, run: 0.27, yb: LEVELS.B, open: 'z1' },
];
export const stepSpan = (s, i) => { // i번째 디딤판의 x 구간과 윗면 높이
  const a = s.xb + s.dir * i * s.run, b = s.xb + s.dir * (i + 1) * s.run;
  return { x0: Math.min(a, b), x1: Math.max(a, b), top: s.yb + (i + 1) * s.rise, xc: (a + b) / 2 };
};
function stairBoxes(s) {
  const out = [];
  for (let i = 0; i < s.n; i++) {
    const p = stepSpan(s, i);
    out.push(box(p.x0, p.x1, s.yb - SLAB, p.top, s.z0, s.z1, 'stair', { mu: 1 }));
    // 열린 쪽 난간 (계단 옆으로 떨어지지 않게): 디딤판마다 짧은 칸
    const zr = s.open === 'z0' ? [s.z0 - 0.03, s.z0 + 0.01] : [s.z1 - 0.01, s.z1 + 0.03];
    out.push(box(p.x0, p.x1, p.top, p.top + 0.9, zr[0], zr[1], 'rail'));
  }
  return out;
}

// 방 (지도·HUD·추격자 금지 구역에 씀)
export const ROOMS = [
  { id: 'myroom', name: '내 방', level: 'U', x0: 0, x1: 5, z0: 0, z1: 4.5, safe: true },
  { id: 'sibling', name: '동생 방', level: 'U', x0: 0, x1: 5, z0: 4.5, z1: 7.9, closed: true },
  { id: 'hall2', name: '2층 복도', level: 'U', x0: 5, x1: 7, z0: 0, z1: 9 },
  { id: 'landing', name: '2층 계단참', level: 'U', x0: 0, x1: 5, z0: 7.9, z1: 9 },
  { id: 'parents', name: '부모님 방', level: 'U', x0: 7, x1: 12, z0: 0, z1: 5 },
  { id: 'bath', name: '욕실', level: 'U', x0: 7, x1: 12, z0: 5, z1: 9 },
  { id: 'family', name: '가족실', level: 'G', x0: 0, x1: 6, z0: 0, z1: 5 },
  { id: 'hall1', name: '1층 복도', level: 'G', x0: 0, x1: 6, z0: 5, z1: 9 },
  { id: 'kitchen', name: '주방', level: 'G', x0: 6, x1: 12, z0: 0, z1: 4.5 },
  { id: 'dining', name: '식당', level: 'G', x0: 6, x1: 12, z0: 4.5, z1: 9 },
  { id: 'boiler', name: '보일러실', level: 'B', x0: 0, x1: 6, z0: 0, z1: 5 },
  { id: 'hallB', name: '지하 복도', level: 'B', x0: 0, x1: 6, z0: 5, z1: 9 },
  { id: 'laundry', name: '세탁실', level: 'B', x0: 6, x1: 12, z0: 0, z1: 9 },
];
export const levelOf = y => (y < -1.3 ? 'B' : y < 1.4 ? 'G' : 'U');
export const roomAt = (x, y, z) => ROOMS.find(r => r.level === levelOf(y) && x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) || null;

// 가구 (충돌 상자). legs: 다리 있는 가구는 아래로 지나갈 수 있음 (clear = 바닥에서 몸통 아래까지 높이)
function furn(name, x0, x1, z0, z1, y, h, { clear = 0, color = 0x8a6a4e, legs = clear > 0 } = {}) {
  const out = [box(x0, x1, y + clear, y + h, z0, z1, 'furn', { name, color })];
  if (legs) for (const [lx, lz] of [[x0, z0], [x1 - 0.05, z0], [x0, z1 - 0.05], [x1 - 0.05, z1 - 0.05]])
    out.push(box(lx, lx + 0.05, y, y + clear, lz, lz + 0.05, 'furn', { name, color: 0x5b4636 }));
  return out;
}

const G = LEVELS.G, U = LEVELS.U, B = LEVELS.B;
// 가구 목록: id → [이름, 상자들]. 문제 기물이 될 수 있는 가구는 front(서서 조사하는 바닥 지점)와 face(바라볼 방향)를 가짐
export const FURNITURE = [
  // 2층 내 방 (시작·연습): 침대 아래 지나가기, 책 더미 기어오르기, 침대 위 '기어오르기'·'내려가기'
  { id: 'myBed', room: 'myroom', boxes: furn('침대', 0.1, 2.1, 0.1, 1.2, U, 0.5, { clear: 0.3, color: 0x6f8fb0 }) },
  { id: 'books', room: 'myroom', boxes: furn('책 더미', 2.15, 2.45, 0.6, 0.9, U, 0.2, { color: 0xb05a4a }) },
  { id: 'desk', room: 'myroom', boxes: furn('책상', 3.6, 4.9, 0.1, 0.7, U, 0.76, { clear: 0.72, color: 0x9c7a55 }) },
  { id: 'toybox', room: 'myroom', boxes: furn('장난감 상자', 0.2, 0.8, 3.6, 4.3, U, 0.4, { color: 0xd9a441 }) },
  // 부모님 방
  { id: 'pBed', room: 'parents', boxes: furn('큰 침대', 9.5, 11.9, 0.1, 2.1, U, 0.55, { clear: 0.3, color: 0x8c6f9a }) },
  { id: 'dresser', room: 'parents', name: '서랍장', front: [7.9, 0.9], face: [0, -1], boxes: furn('서랍장', 7.2, 8.6, 0.1, 0.6, U, 0.9) },
  { id: 'nightstand', room: 'parents', name: '협탁', front: [11.0, 2.45], face: [1, 0], boxes: furn('협탁', 11.3, 11.9, 2.2, 2.7, U, 0.55) },
  { id: 'wardrobe', room: 'parents', name: '옷장', front: [10.9, 4.1], face: [1, 0], boxes: furn('옷장', 11.3, 11.9, 3.3, 4.9, U, 2.0, { color: 0x6e5440 }) },
  { id: 'vanity', room: 'parents', name: '화장대', front: [9.0, 4.4], face: [0, 1], boxes: furn('화장대', 8.4, 9.6, 4.7, 4.95, U, 0.75) },
  // 욕실 (타일: 미끄러움)
  { id: 'tub', room: 'bath', name: '욕조 선반', front: [10.6, 6.9], face: [0, 1], boxes: furn('욕조', 9.5, 11.9, 7.2, 8.9, U, 0.55, { color: 0xe8e4dc }) },
  { id: 'sink', room: 'bath', name: '세면대 장', front: [7.8, 8.05], face: [0, 1], boxes: furn('세면대 장', 7.2, 8.4, 8.4, 8.9, U, 0.85, { color: 0xd8d2c6 }) },
  { id: 'toilet', room: 'bath', boxes: furn('변기', 11.3, 11.9, 5.2, 5.8, U, 0.4, { color: 0xf0f0f0 }) },
  { id: 'towel', room: 'bath', name: '수건장', front: [8.0, 5.55], face: [-1, 0], boxes: furn('수건장', 7.2, 7.7, 5.2, 5.9, U, 1.2, { color: 0xb8c8c8 }) },
  { id: 'hamper', room: 'bath', name: '빨래 바구니', front: [11.0, 6.25], face: [1, 0], boxes: furn('빨래 바구니', 11.3, 11.8, 6.0, 6.5, U, 0.45, { color: 0xc9b38a }) },
  // 1층 가족실
  { id: 'tv', room: 'family', name: 'TV장', front: [3.0, 0.85], face: [0, -1], boxes: [...furn('TV장', 2.0, 4.0, 0.1, 0.5, G, 0.5), box(2.3, 3.7, 0.5, 1.25, 0.2, 0.28, 'furn', { name: 'TV', color: 0x222428 })] },
  { id: 'sofa', room: 'family', boxes: [...furn('소파', 1.5, 4.5, 3.4, 4.3, G, 0.45, { clear: 0.16, color: 0x7b8c6a }), box(1.5, 4.5, 0.45, 0.85, 4.1, 4.3, 'furn', { name: '소파 등받이', color: 0x6b7c5a })] },
  { id: 'shelf', room: 'family', name: '책장', front: [0.85, 1.4], face: [-1, 0], boxes: furn('책장', 0.1, 0.5, 0.6, 2.2, G, 1.6, { color: 0x7a5a3e }) },
  { id: 'basket', room: 'family', name: '장난감 바구니', front: [5.15, 3.2], face: [0, 1], boxes: furn('장난감 바구니', 4.9, 5.4, 3.6, 4.1, G, 0.35, { color: 0xc89b5a }) },
  { id: 'coffee', room: 'family', boxes: furn('거실 탁자', 2.3, 3.7, 1.9, 2.6, G, 0.45, { clear: 0.4 }) },
  { id: 'lamp', room: 'family', name: '스탠드 서랍', front: [5.2, 0.9], face: [0, -1], boxes: furn('스탠드 서랍', 4.9, 5.6, 0.1, 0.55, G, 0.6) },
  // 1층 주방 (조리대·냉장고·아일랜드) — 식당과 같은 공간이지만 별도 묶음
  { id: 'counter', room: 'kitchen', boxes: furn('조리대', 6.6, 11.0, 0.1, 0.7, G, 0.9, { color: 0xcfc6b5 }) },
  { id: 'sinkK', room: 'kitchen', name: '싱크대 문', front: [7.6, 1.05], face: [0, -1], boxes: [] },
  { id: 'oven', room: 'kitchen', name: '오븐 서랍', front: [10.2, 1.05], face: [0, -1], boxes: [] },
  { id: 'fridge', room: 'kitchen', name: '냉장고 아래 칸', front: [10.8, 1.2], face: [1, 0], boxes: furn('냉장고', 11.2, 11.9, 0.8, 1.6, G, 1.8, { color: 0xe4e6e8 }) },
  { id: 'island', room: 'kitchen', name: '아일랜드 수납장', front: [9.0, 3.8], face: [0, 1], boxes: furn('아일랜드', 7.5, 10.5, 4.2, 4.6, G, 0.9, { color: 0xbfb4a0 }) },
  // 1층 식당
  { id: 'table', room: 'dining', boxes: furn('식탁', 8.0, 10.5, 6.0, 7.5, G, 0.76, { clear: 0.72 }) },
  { id: 'chair', room: 'dining', name: '식탁 의자', front: [7.6, 7.45], face: [0, -1], boxes: furn('식탁 의자', 7.35, 7.85, 6.5, 7.0, G, 0.45, { clear: 0.4 }) },
  { id: 'hutch', room: 'dining', name: '찬장', front: [11.0, 6.5], face: [1, 0], boxes: furn('찬장', 11.4, 11.9, 5.5, 7.5, G, 1.8, { color: 0x6e5440 }) },
  { id: 'cart', room: 'dining', name: '음료 수레', front: [9.2, 8.25], face: [0, 1], boxes: furn('음료 수레', 8.8, 9.6, 8.5, 8.9, G, 0.7) },
  // 지하 세탁실
  { id: 'washer', room: 'laundry', name: '세탁기', front: [10.8, 3.35], face: [1, 0], boxes: furn('세탁기', 11.2, 11.9, 3.0, 3.7, B, 0.85, { color: 0xeeeeee }) },
  { id: 'dryer', room: 'laundry', name: '건조기', front: [10.8, 4.15], face: [1, 0], boxes: furn('건조기', 11.2, 11.9, 3.8, 4.5, B, 0.85, { color: 0xe0e0e0 }) },
  { id: 'lbasket', room: 'laundry', name: '빨래 통', front: [10.85, 7.6], face: [0, 1], boxes: furn('빨래 통', 10.6, 11.1, 8.0, 8.5, B, 0.4, { color: 0x6a8fb0 }) },
  { id: 'detergent', room: 'laundry', name: '세제 선반', front: [7.0, 3.0], face: [-1, 0], boxes: furn('세제 선반', 6.1, 6.6, 2.6, 3.4, B, 1.2, { color: 0x7d8a96 }) },
  // 지하 보일러실 (최종 준비 묶음)
  { id: 'boiler', room: 'boiler', boxes: furn('보일러', 0.2, 1.2, 0.2, 1.2, B, 1.6, { color: 0x8f8f8a }) },
  { id: 'toolshelf', room: 'boiler', name: '공구 선반', front: [2.75, 0.85], face: [0, -1], boxes: furn('공구 선반', 2.0, 3.5, 0.1, 0.5, B, 1.2, { color: 0x5f6e7a }) },
  { id: 'bench', room: 'boiler', name: '작업대 서랍', front: [4.9, 1.15], face: [0, -1], boxes: furn('작업대', 4.0, 5.8, 0.1, 0.7, B, 0.85, { clear: 0.0, color: 0x7a6650 }) },
  { id: 'paint', room: 'boiler', name: '페인트 통 상자', front: [0.75, 3.6], face: [-1, 0], boxes: furn('페인트 통 상자', 0.1, 0.5, 3.2, 4.0, B, 0.5, { color: 0xa0906a }) },
];

// 묶음 배치 (1단계 기본 번호): 단서 1~6, 마지막 = 최종 준비(도구). 보조 기물은 후보 가구에서 시드로 고름
// main.spots: 단서 장치(바닥에 놓인 작은 상자) 후보 위치 [x, z, 바라볼 방향]
export const BUNDLES = [
  { room: 'parents', kind: 'clue', subs: 3, from: ['dresser', 'nightstand', 'wardrobe', 'vanity'], spots: [[8.4, 2.6], [10.6, 3.0]] },
  { room: 'bath', kind: 'clue', subs: 3, from: ['tub', 'sink', 'towel', 'hamper'], spots: [[9.6, 6.2], [8.6, 7.0]] },
  { room: 'family', kind: 'clue', subs: 3, from: ['tv', 'shelf', 'basket', 'lamp'], spots: [[1.2, 2.9], [4.6, 2.2]] },
  { room: 'kitchen', kind: 'clue', subs: 3, from: ['sinkK', 'oven', 'fridge', 'island'], spots: [[7.0, 2.6], [10.0, 2.6]] },
  { room: 'dining', kind: 'clue', subs: 2, from: ['chair', 'hutch', 'cart'], spots: [[7.2, 5.4], [10.8, 5.2]] },
  { room: 'laundry', kind: 'clue', subs: 2, from: ['washer', 'dryer', 'lbasket', 'detergent'], spots: [[8.0, 5.5], [9.6, 6.8]] },
  { room: 'boiler', kind: 'key', tool: 'tool', subs: 2, from: ['toolshelf', 'bench', 'paint'], spots: [[3.0, 2.6], [4.8, 3.4]] },
];

// 지름길 (모두 선택 사항: 필수 기물은 계단으로 갈 수 있음). path는 [x, y, z] 꺾은선
// tilt: 태블릿 기울기(또는 터치·방향키)로 속도 조절 · oneWay: 거꾸로 못 감
export const RIDES = [
  { id: 'slide', name: '난간 미끄럼길', label: '난간 미끄럼 타기', tilt: true, oneWay: true,
    path: [[5.7, U, 7.75], [5.55, U + 0.95, 8.0], [1.75, G + 1.05, 8.0], [1.1, G, 7.4]] },
  { id: 'rope', name: '늘어진 줄', label: '줄 잡기', tilt: true, oneWay: false,
    path: [[9.0, G, 1.45], [9.0, G + 0.05, 1.0], [9.0, B + 0.05, 1.0], [9.0, B, 1.45]] },
  { id: 'chute', name: '빨래 투입구', label: '빨래 투입구로 내려가기', tilt: false, oneWay: true,
    path: [[7.75, U, 7.55], [7.45, U + 0.3, 7.55], [7.45, B + 0.3, 7.55], [7.8, B, 7.4]] },
];

// 상호작용 캐릭터 (외형·이름은 나중에 정함: 지금은 역할 표지만). 8명까지 이 목록에 늘리면 됨
export const NPCS = [
  { id: 'helper', role: 'tool', required: true, label: '도구 도우미', shape: 'capsule', color: 0x4f9d8f, at: [3.2, B, 7.4] },
  { id: 'guide', role: 'shortcut', label: '길 안내', shape: 'sphere', color: 0x7a8fd0, at: [6.0, U, 5.0] },
  { id: 'finder', role: 'hint', label: '재료 힌트', shape: 'box', color: 0xd09a4f, at: [1.4, G, 6.9] },
  { id: 'nurse', role: 'heal', label: '회복', shape: 'capsule', color: 0xd06a7a, at: [7.0, G, 8.3] },
];

// 추격자 유형 (상호작용 캐릭터와 별개). 통과 가능 크기·계단·가구 위·비행을 데이터로 관리
export const CHASER_TYPES = {
  large: { label: '큰 추격자', r: 0.16, h: 0.34, speed: 0.55, stairs: true, onFurniture: false, fly: false, color: 0x8a3a3a },
  medium: { label: '중간 추격자', r: 0.09, h: 0.18, speed: 0.6, stairs: true, onFurniture: true, fly: false, color: 0x8a6a3a }, // 가구 위 이동은 아직 미구현(데이터만)
  small: { label: '작은 추격자', r: 0.05, h: 0.08, speed: 0.5, stairs: true, onFurniture: false, fly: false, color: 0x5a5a6a },
  flyer: { label: '나는 추격자', r: 0.08, h: 0.1, speed: 0.7, stairs: false, onFurniture: false, fly: true, color: 0x3a5a8a }, // 비행은 아직 미구현(데이터만)
};
// 한 판에 나오는 추격자 (초기 검증용: 크기가 다른 두 더미). 수는 여기서 바꿈
export const CHASERS = [
  { type: 'large', level: 'G', spawns: [[3.0, 6.9], [9.0, 5.4], [2.5, 3.0]] },
  { type: 'small', level: 'G', spawns: [[8.0, 2.4], [10.5, 3.6], [5.4, 2.2]] },
];

export const START = { x: 1.6, y: U, z: 3.0, yaw: -Math.PI / 2 }; // 내 방, 문(+x) 쪽을 봄
export const PET_DOOR = { x: 0.0, y: G, z: 7.0, front: [0.4, 7.0], face: [-1, 0] };
export const SECRET = { rope: [9.0, 1.0] };

// 집 전체 충돌·표시 상자
export function buildBoxes() {
  const bx = [];
  // 바닥판: 1층 = 지하 계단·줄 구멍, 2층 = 2층 계단 구멍
  bx.push(...slab(B, [], 0.9).map(b => ({ ...b, mu: 0.9, color: 0x77736c })));
  bx.push(...slab(G, [{ x0: 1.4, x1: 4.91, z0: 5.05, z1: 5.95 }, { x0: 8.85, x1: 9.15, z0: 0.85, z1: 1.15 }], 1).map(b => ({ ...b, color: 0xa47b52 })));
  bx.push(...slab(U, [{ x0: 1.6, x1: 5.38, z0: 8.05, z1: 8.95 }], 1).map(b => ({ ...b, color: 0x9d7650 })));
  bx.push(box(0, W, CEIL.U, CEIL.U + SLAB, 0, D, 'slab', { color: 0xe8e0d0, ceiling: true }));
  // 바닥 재질: 욕실 타일, 거실·내 방 러그 (얇은 깔개, 충돌은 바닥과 같음)
  bx.push(box(7.05, 11.95, U, U + 0.004, 5.05, 8.95, 'deco', { mu: 0.55, color: 0xcfd8dc, floor: true }));
  bx.push(box(1.0, 4.5, G, G + 0.004, 1.0, 3.2, 'deco', { mu: 1.3, color: 0x9a5f5a, floor: true }));
  bx.push(box(1.0, 3.5, U, U + 0.004, 1.6, 3.6, 'deco', { mu: 1.3, color: 0x5f7f9a, floor: true }));
  // 바깥벽 (세 층). 1층 서쪽 벽에 펫도어 구멍(닫힌 덮개 상자로 막음)
  for (const [lvl, y0, y1] of [['B', B, CEIL.B], ['G', G, CEIL.G], ['U', U, CEIL.U]]) {
    const pet = lvl === 'G' ? [{ a: 6.85, b: 7.15, h: 0.35 }] : [];
    bx.push(...wall('x', -T / 2, -T, D + T, y0, y1, pet, { color: 0xd8cbb4 }), ...wall('x', W + T / 2, -T, D + T, y0, y1, [], { color: 0xd8cbb4 }));
    bx.push(...wall('z', -T / 2, 0, W, y0, y1, [], { color: 0xd8cbb4 }), ...wall('z', D + T / 2, 0, W, y0, y1, [], { color: 0xd8cbb4 }));
  }
  bx.push(box(-T, 0, G, G + 0.35, 6.85, 7.15, 'flap', { color: 0x6a4a32, name: '펫도어' }));
  // 지하: 보일러실 | 복도, 세탁실
  bx.push(...wall('z', 5, 0, 6, B, CEIL.B, [{ a: 5.1, b: 5.9, h: 2.0 }], { color: 0xb8b2a6 }));
  bx.push(...wall('x', 6, 0, D, B, CEIL.B, [{ a: 1.5, b: 2.4, h: 2.0 }, { a: 6.5, b: 7.4, h: 2.0 }], { color: 0xb8b2a6 }));
  // 1층: 가족실 | 복도, 주방·식당 (가족실↔주방 벽 아래 쥐구멍: 웅크려야 지나감)
  bx.push(...wall('z', 5, 0, 6, G, CEIL.G, [{ a: 5.0, b: 5.9, h: 2.1 }], { color: 0xe6d7bd }));
  bx.push(...wall('x', 6, 0, D, G, CEIL.G, [{ a: 1.5, b: 2.6, h: 2.1 }, { a: 4.0, b: 4.22, h: 0.17 }, { a: 6.4, b: 7.4, h: 2.1 }], { color: 0xe6d7bd }));
  // 지하 계단 구멍 둘레 난간 (1층에서 떨어지지 않게)
  bx.push(box(1.4, 4.91, G, G + 0.9, 5.95, 6.0, 'rail'), box(4.91, 4.96, G, G + 0.9, 5.05, 5.95, 'rail'));
  // 2층: 내 방·동생 방 | 복도 | 부모님 방·욕실
  bx.push(...wall('x', 5, 0, 7.9, U, CEIL.U, [{ a: 3.0, b: 3.9, h: 2.1 }], { color: 0xe9dcc6 }));
  bx.push(...wall('z', 4.5, 0, 5, U, CEIL.U, [], { color: 0xe9dcc6 }), ...wall('z', 7.9, 0, 5, U, CEIL.U, [], { color: 0xe9dcc6 }));
  bx.push(...wall('x', 7, 0, D, U, CEIL.U, [{ a: 1.5, b: 2.4, h: 2.1 }, { a: 6.0, b: 6.9, h: 2.1 }], { color: 0xe9dcc6 }));
  bx.push(...wall('z', 5, 7, W, U, CEIL.U, [], { color: 0xe9dcc6 }));
  // 2층 계단 구멍 옆(복도 끝·벽 사이) 난간
  bx.push(box(5.33, 5.38, U, U + 0.9, 7.9, 8.05, 'rail'));
  // 계단
  for (const s of STAIRS) bx.push(...stairBoxes(s));
  // 닫힌 배경 문 (차고·동생 방·현관): 표시만
  bx.push(box(4.95, 5.0, U, U + 2.05, 5.5, 6.4, 'deco', { color: 0x8a6a4e, door: true, name: '동생 방 문' }));
  bx.push(box(11.95, 12.0, G, G + 2.05, 6.0, 7.0, 'deco', { color: 0x7a5a3e, door: true, name: '차고 문' }));
  bx.push(box(2.5, 3.5, G, G + 2.1, -0.05, 0.0, 'deco', { color: 0x7a5a3e, door: true, name: '현관문' }));
  // 가구
  for (const f of FURNITURE) bx.push(...f.boxes);
  return bx;
}

// 한 판 배치: 시드로 묶음별 보조 가구와 단서 장치 위치, 추격자 시작점을 고름 (평면은 고정)
export function arrange(seed) {
  const rnd = makeRng((seed * 2654435761) >>> 0);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fById = Object.fromEntries(FURNITURE.map(f => [f.id, f]));
  const spec = BUNDLES.map(b => {
    const [x, z] = b.spots[Math.floor(rnd() * b.spots.length)];
    const subs = shuffle([...b.from]).slice(0, b.subs).map(id => {
      const f = fById[id];
      return { furnId: id, name: f.name, item: ITEMS[id], x: f.front[0], z: f.front[1], y: LEVELS[ROOMS.find(r => r.id === b.room).level], face: f.face };
    });
    const y = LEVELS[ROOMS.find(r => r.id === b.room).level];
    const main = b.kind === 'key'
      ? { kind: 'key', tool: b.tool, name: '잠긴 공구 상자', x, y, z }
      : { kind: 'clue', name: '단서 상자', x, y, z };
    return { room: b.room, main, subs };
  });
  const chasers = CHASERS.map(c => ({ type: c.type, level: c.level, at: c.spawns[Math.floor(rnd() * c.spawns.length)] }));
  return { spec, chasers };
}

// 단서 상자·공구 상자 충돌 상자 (한 변 0.18m, 바닥에 놓임)
export const DEVICE = 0.18;
export const deviceBoxes = spec => spec.map(b => box(b.main.x - DEVICE / 2, b.main.x + DEVICE / 2, b.main.y, b.main.y + DEVICE, b.main.z - DEVICE / 2, b.main.z + DEVICE / 2, 'furn', { name: b.main.name, device: true, color: b.main.kind === 'key' ? 0xb04a3a : 0x3a7a9a }));

// 보조 기물에서 나오는 재료 이름
const ITEMS = {
  dresser: '단추', nightstand: '안경', wardrobe: '넥타이', vanity: '머리핀',
  tub: '고무 오리', sink: '칫솔', towel: '수건', hamper: '양말',
  tv: '리모컨', shelf: '그림책', basket: '블록', lamp: '건전지',
  sinkK: '수세미', oven: '오븐 장갑', fridge: '우유 뚜껑', island: '숟가락',
  chair: '방석', hutch: '찻잔', cart: '빨대',
  washer: '빨래집게', dryer: '보풀 뭉치', lbasket: '단추 실', detergent: '계량컵',
  toolshelf: '드라이버 날', bench: '작은 렌치', paint: '붓',
};
