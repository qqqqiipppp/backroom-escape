// 게임 테마 목록 (표시 순서 그대로). ready가 false면 시작 화면에 "준비 중"으로 보이고 고를 수 없음.
// 테마 모듈 계약 (docs/handoff/stage1-theme-select.md):
//   load() → { create(cfg) → Promise<session> }
//   session = { start(), pause(), resume(), isPlaying(), onPause: fn|null }
//   start·resume은 '확인하고 시작하기'/'계속하기' 클릭 처리 안에서 바로 불러야 함 (PC 포인터 잠금은 클릭 동작이 필요)
export const GAME_THEMES = [
  {
    id: 'attic', name: '숨겨진 다락방', ready: true,
    goal: ['방마다 가구를 조사해 문제를 풀고 재료를 모아요.', '단서 4개와 열쇠를 모아 탈출 문을 열어요.', '복도의 괴물을 조심해요. 방 안은 안전해요.'],
    load: () => import('./attic.js'),
  },
  { id: 'house', name: '작아진 우리 집', ready: false },
  { id: 'seoul', name: '그 시절 우리 동네', ready: false },
];
export const themeById = id => GAME_THEMES.find(t => t.id === id) || null;
