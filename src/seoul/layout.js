// 그 시절 우리 동네 (1980년대 후반 8월, 서울 주택가): 고정 도로·골목, 건물 20개(입장 10 + 외관 10). 1단위 = 1m
// 순수 데이터 — 렌더링·이동·길찾기·테스트가 함께 씀
import { makeRng } from '../maze.js';

export const TOWN = { w: 90, d: 60 };
// 도로: 큰길(동서) + 골목 셋(남북)
export const ROADS = [
  { x0: 0, x1: 90, z0: 26, z1: 34, name: '큰길' },
  { x0: 18, x1: 22, z0: 0, z1: 60, name: '골목' },
  { x0: 43, x1: 47, z0: 0, z1: 60, name: '언덕 골목' },
  { x0: 68, x1: 72, z0: 0, z1: 60, name: '골목' },
];
// 언덕 골목 북쪽은 완만한 오르막 (자전거 경사 속도 변화)
export function heightAt(x, z) {
  if (x >= 43 && x <= 47 && z > 44) return Math.min(2, (z - 44) / 16 * 2);
  return 0;
}

// 건물: front = 문이 있는 면 ('s' = 남쪽 z0 면이 큰길 쪽, 'n' = 북쪽 z1 면), door = 문 중심 x
// enter: 입장 가능(문·간판 있음). safe: 안전지대
export const BUILDINGS = [
  { id: 'home', name: '우리 집', x0: 2, x1: 10, z0: 36, z1: 44, h: 5, color: 0xd9c9a8, roof: 0x6b4a3a, front: 's', door: 6, enter: true, safe: true },
  { id: 'stationery', name: '문방구', x0: 23, x1: 30, z0: 36, z1: 42, h: 4, color: 0xe8d7a0, roof: 0x3d6a8a, front: 's', door: 26.5, enter: true },
  { id: 'photo', name: '사진관', x0: 32, x1: 38, z0: 36, z1: 42, h: 5, color: 0xcfd6dc, roof: 0x5a5a6a, front: 's', door: 35, enter: true },
  { id: 'arcade', name: '오락실', x0: 48, x1: 55, z0: 36, z1: 43, h: 4, color: 0xb0a4c8, roof: 0x4a3a6a, front: 's', door: 51.5, enter: true },
  { id: 'chinese', name: '중국집', x0: 57, x1: 66, z0: 36, z1: 44, h: 5, color: 0xd88a6a, roof: 0x7a2a2a, front: 's', door: 61.5, enter: true },
  { id: 'station', name: '기차역', x0: 74, x1: 89, z0: 36, z1: 50, h: 7, color: 0xe0d2b8, roof: 0x4a5a4a, front: 's', door: 81.5, enter: true, safe: true },
  { id: 'school', name: '국민학교', x0: 2, x1: 16, z0: 10, z1: 24, h: 8, color: 0xd8c8a0, roof: 0x8a6a4a, front: 'n', door: 9, enter: true },
  { id: 'hospital', name: '병원', x0: 24, x1: 33, z0: 16, z1: 24, h: 6, color: 0xeeeeea, roof: 0x5a7a8a, front: 'n', door: 28.5, enter: true, safe: true },
  { id: 'store', name: '구멍가게', x0: 48, x1: 55, z0: 18, z1: 24, h: 4, color: 0xd8c090, roof: 0x3a6a4a, front: 'n', door: 51.5, enter: true },
  { id: 'bath', name: '목욕탕', x0: 57, x1: 66, z0: 15, z1: 24, h: 6, color: 0xc8d8e0, roof: 0x3a5a7a, front: 'n', door: 61.5, enter: true },
  // 외관용 10개 (문·간판 없음, 완료 조건 없음)
  { id: 'f1', name: '이웃집', x0: 11, x1: 17, z0: 36, z1: 42, h: 5, color: 0xc8b898, roof: 0x5a4a3a },
  { id: 'f2', name: '쌀집', x0: 39, x1: 42.5, z0: 36, z1: 44, h: 4, color: 0xd0c0a0, roof: 0x6a5a3a },
  { id: 'f3', name: '연립 주택', x0: 2, x1: 9, z0: 47, z1: 55, h: 7, color: 0xb8a890, roof: 0x4a3a2a },
  { id: 'f4', name: '양옥집', x0: 23, x1: 33, z0: 46, z1: 54, h: 6, color: 0xe0d8c0, roof: 0x7a3a2a },
  { id: 'f5', name: '세탁소', x0: 48, x1: 57, z0: 47, z1: 56, h: 5, color: 0xc0c8b0, roof: 0x4a5a3a },
  { id: 'f6', name: '이발소', x0: 59, x1: 66, z0: 47, z1: 56, h: 5, color: 0xd8c8c0, roof: 0x5a3a4a },
  { id: 'f7', name: '약국', x0: 34, x1: 42, z0: 17, z1: 24, h: 5, color: 0xd0e0d0, roof: 0x3a6a5a },
  { id: 'f8', name: '철물점', x0: 73, x1: 80, z0: 17, z1: 24, h: 4, color: 0xb8b0a0, roof: 0x4a4a4a },
  { id: 'f9', name: '복덕방', x0: 82, x1: 89, z0: 16, z1: 24, h: 4, color: 0xd8d0b0, roof: 0x6a4a3a },
  { id: 'f10', name: '교회', x0: 24, x1: 32, z0: 4, z1: 13, h: 9, color: 0xe8e4dc, roof: 0x6a3a3a },
];
export const byId = id => BUILDINGS.find(b => b.id === id);
// 문 바깥 서는 자리 (문에서 1.2m)
export const doorOutside = b => ({ x: b.door, z: b.front === 's' ? b.z0 - 1.2 : b.z1 + 1.2, yaw: b.front === 's' ? Math.PI : 0 });
export const doorPoint = b => ({ x: b.door, z: b.front === 's' ? b.z0 : b.z1 });

// 실내 (local 좌표: 문 = 앞벽 z = 0, x = door). split: 두 공간 사이 칸막이 x 위치, 칸막이 출입구는 gap [z0, z1]
// furn: [x0, x1, z0, z1, 높이, 이름, 색] / subs: 보조 기물 후보 [x, z, 이름, [가로, 세로, 높이]] / mains: 메인 기물 후보 [x, z]
export const INTERIORS = {
  home: { w: 10, d: 7, door: 3, spaces: ['거실', '안방'], split: 6, gap: [2.6, 3.8], color: 0xe8dcc0, floor: 0xb08a5a,
    furn: [[0.6, 2.2, 6.3, 6.9, 0.8, 'TV 받침', 0x6a4a32], [2.0, 3.4, 3.0, 3.8, 0.35, '밥상', 0x8a5a3a], [6.6, 9.6, 6.3, 6.9, 1.8, '자개장', 0x3a2a22], [7.2, 9.2, 1.0, 2.6, 0.3, '이불', 0xd88aa0]],
    subs: [], mains: [], mainName: '' },
  school: { w: 14, d: 9, door: 4, spaces: ['교실', '교무실'], split: 9, gap: [4.0, 5.4], color: 0xe6e0c8, floor: 0x9a7a52,
    furn: [[1, 7, 8.75, 8.95, 2.0, '칠판', 0x2f4a3a], [1.7, 2.3, 2.8, 3.2, 0.7, '책상'], [3.7, 4.3, 2.8, 3.2, 0.7, '책상'], [5.7, 6.3, 2.8, 3.2, 0.7, '책상'], [1.7, 2.3, 4.8, 5.2, 0.7, '책상'], [3.7, 4.3, 4.8, 5.2, 0.7, '책상'], [5.7, 6.3, 4.8, 5.2, 0.7, '책상']],
    subs: [[4, 7.3, '교탁', [1.2, 0.6, 1.0]], [0.4, 5.6, '학급문고', [0.5, 1.6, 1.2]], [8.3, 1.0, '청소함', [0.8, 0.6, 1.8]], [13.6, 7.0, '교무실 캐비닛', [0.6, 1.6, 1.8]], [11.5, 2.4, '출석부 책상', [1.4, 0.8, 0.75]]],
    mains: [[11.5, 5.6], [12.6, 8.2]], mainName: '교무실 금고' },
  stationery: { w: 8, d: 6, door: 4, spaces: ['판매 공간'], color: 0xf0e4c0, floor: 0xa08a6a,
    furn: [[5.8, 7.6, 5.4, 5.9, 1.4, '뒤 선반', 0x8a6a4a]],
    subs: [[2.2, 3.2, '공책 진열대', [2.0, 0.6, 1.2]], [6.8, 4.4, '계산대', [1.6, 0.6, 0.9]], [7.6, 1.8, '불량식품 선반', [0.6, 2.0, 1.4]], [0.4, 4.6, '딱지 상자', [0.6, 1.0, 1.0]]],
    mains: [[4.8, 1.4], [1.2, 1.4]], mainName: '진열장 상자' },
  photo: { w: 9, d: 6, door: 2.5, spaces: ['촬영실', '암실'], split: 5.5, gap: [1.0, 2.2], color: 0xe0e4e8, floor: 0x7a7a80, dark: true,
    furn: [[1, 4, 5.75, 5.95, 2.2, '배경 천', 0x8aa0b8]],
    subs: [[2.5, 3.2, '카메라 삼각대', [0.8, 0.8, 1.5]], [0.4, 2.2, '앨범 진열장', [0.5, 1.6, 1.6]], [8.6, 4.4, '약품 선반', [0.6, 1.4, 1.6]], [4.4, 4.6, '조명 상자', [0.8, 0.8, 1.0]]],
    mains: [[7.0, 1.6], [7.2, 3.2]], mainName: '인화지' },
  hospital: { w: 10, d: 7, door: 3, spaces: ['진료실', '입원실'], split: 6, gap: [1.2, 2.4], color: 0xf2f2ee, floor: 0xc0c8c8,
    furn: [[6.8, 8.8, 5.2, 6.8, 0.6, '병상', 0xffffff], [6.8, 8.8, 2.8, 4.4, 0.6, '병상', 0xffffff]],
    subs: [[2.0, 5.8, '진료 책상', [1.4, 0.7, 0.75]], [0.4, 3.0, '약장', [0.5, 1.6, 1.8]], [4.6, 1.0, '체중계', [0.6, 0.6, 1.4]], [9.5, 4.8, '침대 옆 탁자', [0.6, 0.6, 0.7]]],
    mains: [[3.6, 3.6], [8.4, 1.2]], mainName: '약장 서랍' },
  store: { w: 8, d: 6, door: 2.5, spaces: ['판매 공간', '창고'], split: 5, gap: [3.6, 4.8], color: 0xe8dcb8, floor: 0x9a8a6a,
    furn: [],
    subs: [[2.5, 5.4, '과자 선반', [2.0, 0.6, 1.4]], [1.0, 1.6, '아이스크림 냉동고', [1.2, 0.7, 0.9]], [6.5, 5.0, '라면 상자 더미', [1.2, 1.0, 1.0]], [7.4, 1.0, '음료 상자', [0.8, 0.8, 0.8]]],
    mains: [[3.8, 1.2], [6.4, 2.6]], mainName: '창고 상자' },
  arcade: { w: 9, d: 6, door: 4.5, spaces: ['오락기 공간'], color: 0x504868, floor: 0x3a3440,
    furn: [[1.0, 2.0, 5.2, 5.9, 1.6, '오락기', 0x3a6a9a], [6.6, 7.6, 5.2, 5.9, 1.6, '오락기', 0x9a3a6a]],
    subs: [[3.2, 5.5, '오락기 1번', [1.0, 0.8, 1.6]], [5.0, 5.5, '오락기 2번', [1.0, 0.8, 1.6]], [8.6, 3.0, '동전 교환기', [0.6, 0.8, 1.6]], [8.5, 1.0, '뽑기 기계', [0.8, 0.8, 1.6]], [0.5, 2.6, '의자 더미', [0.8, 0.8, 0.6]]],
    mains: [[3.0, 2.8], [6.0, 3.2]], mainName: '고장 난 오락기' },
  bath: { w: 10, d: 7, door: 2.5, spaces: ['탈의실', '목욕 공간'], split: 5, gap: [2.8, 4.0], color: 0xd8e4e8, floor: 0xb8c4c8,
    furn: [[6.5, 9.0, 4.6, 6.8, 0.6, '탕', 0x6aa0c0]],
    subs: [[0.4, 3.6, '옷 사물함', [0.5, 2.4, 1.8]], [2.8, 5.8, '평상', [2.0, 1.0, 0.4]], [4.2, 1.0, '선풍기 옆 바구니', [0.6, 0.6, 0.6]], [9.5, 3.0, '바가지 선반', [0.5, 1.6, 1.0]], [6.4, 1.4, '목욕 의자', [0.6, 0.6, 0.5]]],
    mains: [[2.4, 3.4], [7.6, 3.2]], mainName: '번호표 사물함' },
  chinese: { w: 10, d: 7, door: 3, spaces: ['식당', '주방'], split: 6.5, gap: [2.4, 3.6], color: 0xe8c8a8, floor: 0x8a5a3a, fan: [3.2, 3.5],
    furn: [[1.4, 2.6, 1.8, 2.8, 0.75, '식탁', 0x7a2a2a], [3.8, 5.0, 1.8, 2.8, 0.75, '식탁', 0x7a2a2a], [1.4, 2.6, 4.4, 5.4, 0.75, '식탁', 0x7a2a2a], [3.8, 5.0, 4.4, 5.4, 0.75, '식탁', 0x7a2a2a]],
    subs: [[5.4, 6.5, '카운터', [1.6, 0.6, 1.0]], [0.4, 3.6, '메뉴판 아래 선반', [0.5, 1.4, 1.2]], [8.4, 6.5, '화덕', [1.6, 0.6, 0.9]], [9.5, 2.0, '철가방 선반', [0.6, 1.6, 1.4]]],
    mains: [[3.2, 3.6], [8.0, 1.2]], mainName: '배달 철가방' },
  station: { w: 16, d: 10, door: 4.5, spaces: ['대합실', '승강장'], split: 9, gap: [4.4, 5.6], color: 0xe8e0d0, floor: 0xa0a090, train: true,
    furn: [[0.8, 3.2, 9.1, 9.7, 1.2, '매표소 창구', 0x6a5a4a], [14.0, 14.2, 0, 1, 1.0, '승강장 끝', 0x8a8a8a], [14.0, 14.2, 9, 10, 1.0, '승강장 끝', 0x8a8a8a], [14.2, 16, 1, 9, 3.2, '기차', 0x3a6a5a]],
    subs: [[4.5, 5.0, '대합실 의자', [3.0, 0.6, 0.5]], [8.6, 8.0, '시간표 게시판', [0.3, 2.0, 2.0]], [11.0, 1.5, '짐 수레', [1.2, 0.8, 0.8]], [6.0, 9.6, '분실물 상자', [1.0, 0.6, 0.8]]],
    mains: [[6.5, 1.2], [11.5, 8.4]], mainName: '승차 준비 서류함' },
};
// 단서 순서 (기차표 조각 1~8) · 마지막 = 기차역 최종 준비
export const CLUE_ORDER = ['school', 'stationery', 'photo', 'hospital', 'store', 'arcade', 'bath', 'chinese'];
export const TRAIN_DOOR = { x: 14.1, z: 5 }; // 기차역 실내, 승강장에서 탈 문
export const interiorSpawn = id => ({ x: INTERIORS[id].door, z: 1.0, yaw: Math.PI }); // 문 안쪽, 안을 바라봄(+z)

// 상호작용 캐릭터 (외형 미정: 역할 표지만). 15명까지 이 목록에 늘림. place = 건물 id
export const NPCS = [
  { id: 'printer', role: 'photo', required: true, label: '인화 담당', place: 'photo', at: [6.6, 5.2], shape: 'capsule', color: 0x6a4a8a },
  { id: 'ticket', role: 'ticket', required: true, label: '발권 담당', place: 'station', at: [2.0, 8.4], shape: 'capsule', color: 0x2a5a8a },
  { id: 'guide', role: 'guide', label: '길 안내', place: 'stationery', at: [6.8, 5.2], shape: 'sphere', color: 0xd0a040 },
  { id: 'doctor', role: 'heal', label: '회복', place: 'hospital', at: [2.0, 4.6], shape: 'capsule', color: 0xd06a7a },
  { id: 'grocer', role: 'bike', label: '자전거', place: 'store', at: [3.0, 3.2], shape: 'box', color: 0x5a8a4a },
  { id: 'cook', role: 'hint', label: '힌트', place: 'chinese', at: [8.0, 4.0], shape: 'box', color: 0xe0e0e0 },
  { id: 'mom', role: 'howto', label: '조작 안내', place: 'home', at: [3.0, 4.8], shape: 'sphere', color: 0xd88a6a },
];

// 추격자 (수 미정: 설정으로 조절). 바깥 시작 후보 [x, z]
export const CHASER_DEF = { r: 0.4, h: 1.4, speed: 2.3, sight: 11, color: 0x5a3a3a };
export const CHASERS = [{ spawns: [[45, 30], [20, 30], [70, 12], [58, 30]] }];

export const START = { place: 'home', x: 3.0, z: 2.2, yaw: Math.PI }; // 우리 집 거실

// 바깥 충돌 상자 (2D 발자국: x0,x1,z0,z1) + 표시용 정보
export function outdoorBoxes() {
  const out = BUILDINGS.map(b => ({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, kind: 'building', id: b.id }));
  const T = 0.4;
  out.push({ x0: -T, x1: 0, z0: 0, z1: TOWN.d, kind: 'fence' }, { x0: TOWN.w, x1: TOWN.w + T, z0: 0, z1: TOWN.d, kind: 'fence' },
    { x0: 0, x1: TOWN.w, z0: -T, z1: 0, kind: 'fence' }, { x0: 0, x1: TOWN.w, z0: TOWN.d, z1: TOWN.d + T, kind: 'fence' });
  for (const [x, z] of TREES) out.push({ x0: x - 0.3, x1: x + 0.3, z0: z - 0.3, z1: z + 0.3, kind: 'tree' });
  for (const [x, z] of LAMPS) out.push({ x0: x - 0.1, x1: x + 0.1, z0: z - 0.1, z1: z + 0.1, kind: 'lamp' });
  return out;
}
export const TREES = [[14, 35], [41, 35], [66.8, 35], [12, 25], [36, 25], [67, 25], [86, 25], [20.5, 50], [70.5, 44]];
export const LAMPS = [[10.5, 34.6], [31, 34.6], [56, 34.6], [72.5, 34.6], [18, 25.4], [42.5, 25.4], [66.5, 25.4], [88, 25.4]]; // 문 앞을 피해서
export const LAUNDRY = [[18.5, 45, 21.5, 45], [68.5, 40, 71.5, 40]]; // 골목 빨랫줄 (흔들림 연출)

// 실내 충돌 상자 (local): 벽 4면 + 칸막이(출입구 빼고) + 가구 + 보조 기물 받침
export function interiorBoxes(id, chosen = []) {
  const I = INTERIORS[id], T = 0.2, out = [];
  out.push({ x0: -T, x1: 0, z0: -T, z1: I.d + T, kind: 'wall' }, { x0: I.w, x1: I.w + T, z0: -T, z1: I.d + T, kind: 'wall' },
    { x0: 0, x1: I.door - 0.6, z0: -T, z1: 0, kind: 'wall' }, { x0: I.door + 0.6, x1: I.w, z0: -T, z1: 0, kind: 'wall' },
    { x0: 0, x1: I.w, z0: I.d, z1: I.d + T, kind: 'wall' });
  out.push({ x0: I.door - 0.6, x1: I.door + 0.6, z0: -T, z1: 0, kind: 'door' }); // 출입문 (닫혀 있음)
  if (I.split) out.push({ x0: I.split - 0.1, x1: I.split + 0.1, z0: 0, z1: I.gap[0], kind: 'wall' }, { x0: I.split - 0.1, x1: I.split + 0.1, z0: I.gap[1], z1: I.d, kind: 'wall' });
  for (const [x0, x1, z0, z1, h, name, color] of I.furn) out.push({ x0, x1, z0, z1, h, name, color, kind: 'furn' });
  for (const s of chosen) out.push({ ...propBox(s), kind: 'prop', name: s.name });
  return out;
}
export const propBox = s => ({ x0: s.x - s.size[0] / 2, x1: s.x + s.size[0] / 2, z0: s.z - s.size[1] / 2, z1: s.z + s.size[1] / 2, h: s.size[2] });
export const MAIN_SIZE = 0.5;

// 한 판 배치: 건물별 보조 2개·메인 위치를 검증된 후보 안에서 고름, 추격자 시작점
export function arrange(seed) {
  const rnd = makeRng((seed * 2246822519) >>> 0);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const spec = [...CLUE_ORDER, 'station'].map(id => {
    const I = INTERIORS[id];
    const [mx, mz] = I.mains[Math.floor(rnd() * I.mains.length)];
    const subs = shuffle([...I.subs]).slice(0, 2).map(([x, z, name, size]) => ({ x, z, name, size, item: ITEMS[name] || '쪽지' }));
    const main = id === 'station' ? { kind: 'key', tool: 'finalPrep', name: I.mainName, x: mx, z: mz } : { kind: 'clue', name: I.mainName, x: mx, z: mz };
    return { room: id, main, subs };
  });
  const chasers = CHASERS.map(c => ({ at: c.spawns[Math.floor(rnd() * c.spawns.length)] }));
  return { spec, chasers };
}
const ITEMS = {
  교탁: '분필', 학급문고: '독후감 공책', 청소함: '걸레', '교무실 캐비닛': '출석부', '출석부 책상': '도장',
  '공책 진열대': '공책', 계산대: '동전', '불량식품 선반': '쫀드기', '딱지 상자': '딱지',
  '카메라 삼각대': '필름', '앨범 진열장': '사진첩', '약품 선반': '현상액', '조명 상자': '전구',
  '진료 책상': '청진기', 약장: '반창고', 체중계: '진료 카드', '침대 옆 탁자': '체온계',
  '과자 선반': '과자 봉지', '아이스크림 냉동고': '하드', '라면 상자 더미': '라면', '음료 상자': '병뚜껑',
  '오락기 1번': '오락실 동전', '오락기 2번': '조이스틱 볼', '동전 교환기': '백 원짜리', '뽑기 기계': '뽑기 캡슐', '의자 더미': '스티커',
  '옷 사물함': '번호표', 평상: '수건', '선풍기 옆 바구니': '바나나우유 뚜껑', '바가지 선반': '바가지', '목욕 의자': '이태리타월',
  카운터: '나무젓가락', '메뉴판 아래 선반': '메뉴판', 화덕: '국자', '철가방 선반': '철가방 고리',
  '대합실 의자': '잃어버린 모자', '시간표 게시판': '시간표 쪽지', '짐 수레': '짐표', '분실물 상자': '열차 안내서',
};
