// 게임 테마 목록 (표시 순서 그대로). ready가 false면 시작 화면에 "준비 중"으로 보이고 고를 수 없음.
// 테마 모듈 계약 (docs/handoff/stage1-theme-select.md):
//   load() → { create(cfg) → Promise<session> }
//   session = { start(), pause(), resume(), isPlaying(), onPause: fn|null }
//   start·resume은 '확인하고 시작하기'/'계속하기' 클릭 처리 안에서 바로 불러야 함 (PC 포인터 잠금은 클릭 동작이 필요)
export const GAME_THEMES = [
  {
    id: 'attic', name: '숨겨진 다락방', ready: true,
    goal: ['방을 탐험하며 단서 4개와 열쇠를 모으세요. 암호를 입력하고 잠긴 문으로 탈출하세요!'],
    load: () => import('./attic.js'),
  },
  { id: 'house', name: '작아진 우리 집', ready: true, load: () => import('./house.js'), goal: ['키가 25cm로 작아졌어요! 바닥에서 반짝이는 물건을 조사하고 문제를 푼 뒤 재료를 주워요. 집 안에서 단서 6개를 모으고 지하실에서 잠금장치를 풀 도구를 찾아 펫도어로 탈출하세요!'] },
  { id: 'seoul', name: '그 시절 우리 동네', ready: true, load: () => import('./seoul.js'), goal: ['1980년대 서울의 여름방학이에요. 건물 8곳에서 기차표 조각을 하나씩 모으세요. 기차역에서 표를 받고 기차에 올라타세요!'] },
];
export const themeById = id => GAME_THEMES.find(t => t.id === id) || null;
