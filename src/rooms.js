// 방 컨셉과 가구 (임시: GPT 08-rooms-furniture.md가 오면 크기·색·재료를 교체)
// 가구: w·h·d(m), color, open: door(옆 경첩 문) | drawer(서랍) | lid(뒤 경첩 뚜껑) | oven(아래 경첩 문)
//   counter: 아래에 받침장(높이 m)을 두고 그 위에 놓임 · wall: 바닥에서 띄워 벽에 붙임(높이 m)
// item: 열면 나오는 재료 [이름, 색]
export const THEMES = {
  kitchen: { name: '주방', rug: 0x8fa58a, furniture: [
    { name: '냉장고', w: 0.85, h: 1.85, d: 0.7, color: 0xe8e2d4, open: 'door', item: ['자석', 0xd04a3a] },
    { name: '전자레인지', w: 0.6, h: 0.36, d: 0.42, color: 0x403a35, open: 'door', counter: 0.9, item: ['계량컵', 0xcfe3e8] },
    { name: '가스레인지', w: 0.75, h: 0.9, d: 0.62, color: 0xb9b4aa, open: 'oven', item: ['나무 주걱', 0xc08a52] },
    { name: '싱크대', w: 1.0, h: 0.88, d: 0.6, color: 0xf0ebdd, open: 'door', item: ['고무장갑', 0xe7c33e] },
  ] },
  bedroom: { name: '안방', rug: 0xb7787a, furniture: [
    { name: '옷장', w: 1.0, h: 1.9, d: 0.6, color: 0x8a5a3a, open: 'door', item: ['단추', 0xf0c77f] },
    { name: '서랍장', w: 0.9, h: 0.85, d: 0.5, color: 0xa06c46, open: 'drawer', item: ['털실', 0xc2506a] },
    { name: '화장대', w: 0.8, h: 0.78, d: 0.45, color: 0xd7b48a, open: 'drawer', item: ['머리빗', 0xe9d6b0] },
    { name: '협탁', w: 0.45, h: 0.55, d: 0.4, color: 0x7a4e33, open: 'drawer', item: ['손거울', 0xb8c4cc] },
  ] },
  study: { name: '서재', rug: 0x6f7fa0, furniture: [
    { name: '책상', w: 1.1, h: 0.76, d: 0.6, color: 0x8b5e3c, open: 'drawer', item: ['연필', 0xe8b53a] },
    { name: '책장', w: 0.9, h: 1.8, d: 0.35, color: 0x6e4a30, open: 'door', item: ['자', 0xe9d6b0] },
    { name: '사물함', w: 0.5, h: 1.6, d: 0.5, color: 0x5e7a86, open: 'door', item: ['지우개', 0xefa3a3] },
    { name: '금고형 수납장', w: 0.6, h: 0.7, d: 0.55, color: 0x4a4a4e, open: 'door', item: ['돋보기', 0xb89553] },
  ] },
  playroom: { name: '놀이방', rug: 0xd9a54a, furniture: [
    { name: '장난감 상자', w: 0.9, h: 0.5, d: 0.55, color: 0xd9734a, open: 'lid', item: ['블록', 0x4f8fcb] },
    { name: '인형의 집', w: 0.8, h: 1.0, d: 0.45, color: 0xe8c7a0, open: 'door', item: ['작은 의자', 0x9bd3a2] },
    { name: '뽑기 기계', w: 0.55, h: 1.4, d: 0.5, color: 0xd04a3a, open: 'door', item: ['캡슐', 0xf0c77f] },
    { name: '블록 수납장', w: 0.8, h: 0.7, d: 0.45, color: 0xf0c77f, open: 'drawer', item: ['퍼즐 조각', 0x76b9ad] },
  ] },
  bathroom: { name: '화장실', rug: 0x9cc7c9, furniture: [
    { name: '세면대 하부장', w: 0.8, h: 0.85, d: 0.5, color: 0xe8e2d4, open: 'door', item: ['비누', 0xf2c6d0] },
    { name: '거울 수납장', w: 0.6, h: 0.7, d: 0.18, color: 0xcfe3e8, open: 'door', wall: 1.25, item: ['칫솔', 0x4f8fcb] },
  ] },
};
export const CLUE_THEMES = ['kitchen', 'bedroom', 'study', 'playroom'];
