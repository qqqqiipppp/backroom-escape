// 방 컨셉과 가구 (docs/design/08-rooms-furniture.md → furniture-data.js)
// 단서 방 4개 = 주방·안방·서재·놀이방(가구 4개씩), 열쇠 방 = 화장실(가구 2개)
import DATA from './furniture-data.js';

const NAMES = { kitchen: '주방', bedroom: '안방', study: '서재', playroom: '놀이방', bathroom: '화장실' };
const SHORT = { '가스레인지·오븐': '오븐', '책상·서랍': '책상', '책장·유리문': '유리문 책장' }; // 창 제목 "주방 · 가스레인지·오븐"처럼 가운뎃점이 겹치지 않게
export const THEMES = Object.fromEntries(Object.entries(DATA).map(([id, room]) => [id, {
  ...room, name: NAMES[id],
  // itemPos: 재료 위치 (u, y, d) · item: [이름, 색, 아이콘] (같은 이름을 쓰면 위치가 덮여 재료가 사라짐)
  furniture: room.furniture.map(f => ({ ...f, name: SHORT[f.name] || f.name, itemPos: f.item, item: [f.itemInfo.name, f.itemInfo.color, f.itemInfo.icon] })),
}]));
export const CLUE_THEMES = ['kitchen', 'bedroom', 'study', 'playroom'];
