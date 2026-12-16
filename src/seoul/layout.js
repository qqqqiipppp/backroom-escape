// 서울 동네와 실내는 같은 모델 자료로 지도, 보행, 추격 경로를 계산한다.
import { makeRng } from '../maze.js';
import { INTERIORS, street } from './geometry.js';
export { INTERIORS };
export const LAMPS = street.lanterns.map(([x,y,z]) => [x+35,z+41]);
export const TOWN = { w: 68, d: 54, x: 35, z: 41 };
const X = TOWN.x, Z = TOWN.z;
export const ROADS = [
  { x0: 9, x1: 59, z0: 38, z1: 44, name: '큰길' },
  { x0: 33, x1: 37, z0: 11, z1: 38, name: '언덕 골목' },
  { x0: 16, x1: 54, z0: 10.5, z1: 13.1, name: '주택가' },
];
const clamp = v => Math.max(0, Math.min(1, v));
export function heightAt(x, z) {
  const curb = Math.abs(z - Z);
  return .09 * clamp((curb - 2.977) / .35) * clamp((5.76 - curb) / .45) + 3.4 * clamp((Z - z - 12) / 9);
}
const names = { home:'우리 집', school:'국민학교', stationery:'만물 문구상', photo:'사진관', hospital:'병원', store:'구포 상회', arcade:'삼보 랜드', bath:'목욕탕', chinese:'중화요리 아사원', station:'서울역' };
export const BUILDINGS = street.buildings.map(b => {
  const id = Object.keys(INTERIORS).find(k => INTERIORS[k].model === b.key) || b.key;
  const [w, d] = Math.abs(Math.sin(b.ang)) > .5 ? [b.d, b.w] : [b.w, b.d];
  return { id, name:names[id] || b.label, enter:b.active, safe:['home','hospital','station'].includes(id),
    x0:X+b.x-w/2, x1:X+b.x+w/2, z0:Z+b.z-d/2, z1:Z+b.z+d/2,
    door:b.active ? X+b.door[0] : undefined, gate:b.door, entry:b.entry, angle:b.ang };
});
export const byId = id => BUILDINGS.find(b => b.id === id);
export const doorPoint = b => ({ x: X + b.gate[0], z: Z + b.gate[1] });
export const doorOutside = b => ({ x:X+b.entry[0], z:Z+b.entry[1], yaw:b.angle+Math.PI });
export const CLUE_ORDER = ['school', 'stationery', 'photo', 'hospital', 'store', 'arcade', 'bath', 'chinese'];
export const TRAIN_DOOR = { x:14.1, z:5 };
export const interiorSpawn = id => ({ x:INTERIORS[id].door, z:INTERIORS[id].d-.646, yaw:0 });
export const NPCS = [ // (12-14) 사진사 없음 · 할머니는 자전거 안내 · 중국집 배달원은 철가방 · 필수는 매표원뿐
  { id: 'ticket', role: 'ticket', required: true, label: '매표원', place: 'station', at: [2.46,1.48], shape: 'capsule', color: 0x2a5a8a },
  { id: 'guide', role: 'guide', label: '문방구 주인', place: 'stationery', at: [3.65,3.285], shape: 'sphere', color: 0xd0a040 },
  { id: 'doctor', role: 'heal', label: '간호사 · 치료', place: 'hospital', at: [1.1,2.956], shape: 'capsule', color: 0xd06a7a },
  { id: 'grocer', role: 'bikeInfo', label: '구포 상회 할머니', place: 'store', at: [3.51,1.68], shape: 'box', color: 0x5a8a4a },
  { id: 'cook', role: 'tiffin', label: '중국집 배달원', place: 'chinese', at: [8.41,1.91], shape: 'box', color: 0xe0e0e0 },
  { id: 'mom', role: 'howto', label: '조작 안내', place: 'home', at: [1.29,2.2], shape: 'sphere', color: 0xd88a6a },
];

export const CHASER_DEF = { r: 0.4, h: 1.4, speed: 2.3, sight: 11, color: 0x5a3a3a };
export const CHASERS = [{ spawns: [[35,41],[20,41],[49,41],[55,41]] }];
export const START = { place:'home', ...interiorSpawn('home') };
function bounds(blocks, x, z) {
  return blocks.map(([u,v,w,d]) => ({ x0:x+u-w, x1:x+u+w, z0:z+v-d, z1:z+v+d, kind:'furn' }));
}
function walls(x0,x1,z0,z1) {
  return [[x0-1,x0,z0-1,z1+1],[x1,x1+1,z0-1,z1+1],[x0,x1,z0-1,z0],[x0,x1,z1,z1+1]]
    .map(([x0,x1,z0,z1]) => ({x0,x1,z0,z1,kind:'wall'}));
}
// The 56 trunks are consecutive in the exported collision list. Stagger opposite sidewalks.
const trees = street.blocks.slice(56,112);
export const avenues = trees.filter((_,i)=>i<44 ? i%2===0 : [45,46,48,50,53,55].includes(i));
const blocks = [...street.blocks.slice(0,56),...avenues,...street.blocks.slice(112)];
export function outdoorBoxes() {
  const out = [...walls(X-26.51, X+24.04, Z-39.33, Z+11.33), ...bounds(blocks,X,Z)];
  for (const sign of [-1,1]) {
    out.push(...bounds([[sign*2.4,-16.49,.19,4.56],[sign*25.56,-25,2,14.74],[sign*25.8,9,2,2.39]],X,Z));
  }
  return out;
}
export function interiorBoxes(id) {
  const r = INTERIORS[id];
  return [...walls(0,r.w,0,r.d), ...bounds(r.blocks,r.w/2,r.d/2)];
}
export function sameSpace(room, p, x, z) {
  if (!room?.split || (p.x-room.split)*(x-room.split) >= 0) return true;
  const cross = p.z + (z-p.z)*(room.split-p.x)/(x-p.x);
  return cross > room.gap[0] && cross < room.gap[1];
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
  풍금: '악보', '진료 기구': '진료 카드', '오락실 의자': '스티커', 식탁: '메뉴판',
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
