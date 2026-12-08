// 방 컨셉과 가구 (docs/design/08-rooms-furniture.md → furniture-data.js)
// 단서 방 4개 = 주방·안방·서재·놀이방(가구 4개씩), 열쇠 방 = 화장실(가구 2개)
import DATA from './furniture-data.js';

const NAMES = { kitchen: '주방', bedroom: '안방', study: '서재', playroom: '놀이방', bathroom: '화장실' };
export const THEMES = Object.fromEntries(Object.entries(DATA).map(([id, room]) => [id, {
  ...room, name: NAMES[id],
  furniture: room.furniture.map(f => ({ ...f, item: [f.itemInfo.name, f.itemInfo.color, f.itemInfo.icon] })),
}]));
export const CLUE_THEMES = ['kitchen', 'bedroom', 'study', 'playroom'];
