# 1단계 인계: 기존 게임 보존과 테마 선택

## 흐름
`index.html` → `src/launcher.js`(시작 화면) → 게임 시작 → 테마 모듈 `create(cfg)` → 목표 안내 → **확인하고 시작하기** → `session.start()`

- 시작 화면에서 고르는 순서는 학년 → 학기 → 과목 → 단원 → 테마 → 난이도예요. 아무것도 자동으로 고르지 않아요.
- 교사 QR(`?pack=단원ID`)로 들어오면 단원 이름을 고정해서 보여 주고, 학생은 테마와 난이도만 골라요.
- 주소에는 고른 값만 남겨요: `?pack&theme&diff` (+`seed`). 새로고침이나 주소 직접 입력으로 들어와도 고른 값만 채워지고, 게임은 시작하지 않아요.
- 시작 조건은 `src/launch-state.js`의 `validate(sel, ctx)` 한곳에서만 검사해요. 버튼 비활성화와 `start()` 함수가 같은 결과를 써요.
- 단원 팩 요청에는 번호(`packToken`)를 붙여요. 단원을 바꾸면 앞선 요청의 결과는 버려요.
- 뒤로 가기로 bfcache 페이지에 돌아오면 새로 고침해요. 선택부터 다시 해요.
- 목록·팩을 못 읽으면 재시도 경로를 보여 줘요. 샘플 문제로 대신하지 않아요.

## 테마 모듈 계약 (`src/themes/index.js`)
```js
{ id, name, ready, goal: [문장…], load: () => import('./<id>.js') }
// 모듈: export async function create(cfg) → session
cfg = { unitId, unitLabel, pack, gameTheme, diff, seed }   // src/session-config.js
session = { start(), pause(), resume(), isPlaying(), onPause }
```
- `start()`와 `resume()`은 버튼 클릭 처리 안에서 바로 불러요. PC 포인터 잠금은 사용자 동작이 있어야 걸려요.
- `pause()`를 부르면 시간·괴물·입력이 멈추고 `onPause()`가 불려요. `onPause()`가 목표 안내를 띄워요.
  - PC에서는 Esc로 잠금이 풀릴 때, 터치에서는 **목표 보기** 버튼을 누를 때 멈춰요.
- 테마 모듈은 한 페이지에서 한 번만 만들어요. 새 게임은 항상 페이지 이동으로 시작해요(처음부터 다시, 다시 하기). 그래서 이전 리스너·타이머·루프가 겹치지 않아요.
- **게임 테마 ID**는 `cfg.gameTheme`(attic·house·seoul)이에요. 다락방 방 장식용 `room.theme`(kitchen 등)과는 다른 필드예요.

## 다락방(attic)
- `src/themes/attic.js`가 `setConfig(cfg)`를 부른 뒤 기존 `src/main.js`를 불러와요. 그래서 맵은 게임 시작 뒤에만 만들어져요.
- `main.js`는 단원·팩·난이도·시드를 URL이 아니라 `getConfig()`에서 받아요.
- 미로, 방·복도, NPC, 토벌봉, 문제 풀이, 탈출 규칙은 그대로예요.

## 새 테마 추가 (3·4단계)
1. `src/themes/<id>.js`를 만들고 `create(cfg)`가 위 session 계약을 지키게 해요.
2. 목록에서 `ready: true`, `goal`, `load`를 채워요. 검증을 마친 뒤에만 켜요.

## 테스트
- `node --test`: `test/launch-state.test.js`에서 시작 조건, 주소 값 거르기, 하위 선택 무효화를 검사해요.
- 브라우저 확인 항목:
  - 일반 접속, QR, 학기·학년 통합 팩, 잘못된 링크, 잘못된 주소 값
  - 팩·목록 오류 뒤 다시 시도, 새로고침
  - 목표 확인 전 정지(괴물 위치·시간 고정), 확인 뒤 한 번만 시작
  - 목표 보기 중 정지와 복귀, PC Esc 정지와 계속하기

---

# 2단계: 공통 학습 시스템과 탈출 조건 (3·4단계 데이터 계약)

## 설정 한 곳: `src/learning.js`
- `LEARNING[테마] = { clues, bundles, exit }` — 단서 수, 단서 묶음별 보조 기물 수(합 18), 탈출 조건.
  - attic: 단서 4, exit `{ items:['key'], flags:[], code:true }`
  - house: 단서 6, exit `{ items:['tool'], flags:['npc'], code:true }`
  - seoul: 단서 8, exit `{ items:[], flags:['finalPrep','npc'], code:false }`
- `REVIEW = { unit:0, semester:5, grade:10 }`, `scopeOf(unit)` → unit/semester/grade.
- `plan(테마, 범위)` → `{ clues, main=clues+1, sub=18, review, total, bundles, exit }`.
  - 다락방 23·28·33 / 집 25·30·35 / 서울 27·32·37.
- `checkPack(pack, plan)` → 모자라면 `{ok:false, reason}` (선택 화면에서 시작 막음). lv 없는 옛 팩은 legacy로 통과.
- `drawQuestions` : 학기→단원 순으로 고르게, 난이도 비율은 전체 목표량에 적용, 같은 문제(문항+보기+그림+답) 중복 없음.

## game.js 계약 (새 테마도 같은 모양으로 맞추면 됨)
- `setupGame(lv, pack, seed, diff, { gameTheme, scope })`
  - 단서 기물 `kind:'clue', no:1..N`, 마지막 메인은 탈출 도구(다락방은 key).
  - 보조 기물 `kind:'furniture'`, `o.bundle` = 소속 단서 번호. 개수가 plan과 다르면 throw.
  - 복습: `o.review = { question, mode, choices, answered }` (서로 다른 보조 기물에만).
- `answer(game, o, input)` → `{ok, next?}` / `{ok, review:true}`(복습으로 이어짐) / 보상(한 번만). 오답은 `game.wrong++`.
- `tryExit(game, code)` → `need-key | need-item:x | need-clues | need-flag:x | wrong | escaped`. 암호는 문자열 비교(앞자리 0 유지).
- `game.flags`(Set): 새 테마가 NPC 만남·발권 등을 여기에 넣음 (`npc`, `finalPrep`).
- `progress(game)` → `{done, total}` — HUD `#progText` "교과 문제 x/y".

## main.js / ui.js
- 기본 문제·조작을 끝낸 기물을 다시 열면 복습부터 (`o.baseDone`).
- `ui.askQuiz`/`askAction` 결과에 `then:[버튼 글자, 함수]`를 주면 같은 자리에서 다음 창으로.
- 문제·대화 창이 열려 있으면 감지·피해 없음, 닫고 1.5초 보호 (`SAFE_AFTER_UI`).

## 테스트
- `node --test` (59개). `test/learning.test.js`: 테마·범위별 수, 통합 팩 고르게/중복 없음, 부족 시 거절, 복습 흐름, 탈출 조건별 거절, 정상 탈출·재시작 초기화.
- 브라우저: `?pack=m5-1-all` → 예상 28개 표시, HUD 0/28, 복습 재개, 정답판 복습 줄, 통합 팩 일부 실패 시 시작 안 됨 (확인함).
