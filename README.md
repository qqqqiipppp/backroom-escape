# 숨겨진 다락방

다락방 미로 + 방탈출 컨셉의 3D 1인칭 학습 게임.

- 실행: GitHub Pages 주소로 접속 (설치 없음). `?seed=숫자`를 붙이면 같은 맵이 나옵니다.
- 조작(PC): WASD 이동, Shift 달리기, 마우스 시점, M 지도, Esc 일시정지
- 조작(태블릿, 가로): 왼쪽 누르고 밀기 = 이동(끝까지 밀면 달리기), 오른쪽 드래그 = 시점, 오른쪽 아래 지도 버튼

## 구조

| 파일 | 역할 |
|---|---|
| `src/maze.js` | 시드 기반 레벨 생성 (방 7개: 시작·단서×4·열쇠·최종, 방마다 문 1개) |
| `src/physics.js` | 벽 충돌 |
| `src/touch.js` | 태블릿 조이스틱·시점 드래그 |
| `src/questions.js` | 정답 판정 |
| `src/game.js` | 한 판 진행 (단서 숫자 → 열쇠 → 비밀번호 탈출) |
| `src/ui.js` | 문제 창·숫자 키패드·비밀번호 창 |
| `data/questions.json` | 문제 팩 (교체용) |
| `assets/textures/` | GPT 텍스처 |
| `docs/` | GPT 프롬프트(`prompts/`)와 디자인 명세(`design/`) |
| `src/main.js` | Three.js 렌더링, 조작, 지도 |
| `test/` | 생성기·충돌 테스트 (`node --test`) |

## 문제 팩 바꾸기

`data/questions.json`을 고치거나, `data/` 폴더에 새 파일(예: `science.json`)을 넣고 주소 뒤에 `?pack=science`를 붙입니다. 한 판에 문제 5개가 쓰입니다(모자라면 다시 사용).

```json
{ "title": "팩 이름", "questions": [
  { "id": "q1", "type": "choice", "q": "문제", "options": ["보기1", "보기2", "보기3", "보기4"], "answer": 1 },
  { "id": "q2", "type": "number", "q": "문제", "answer": 28, "unit": "cm" },
  { "id": "q3", "type": "multi", "q": "문제", "labels": ["분", "초"], "answer": [60, 60] }
] }
```

- `choice`의 `answer`는 보기 번호(**0부터**), `number`는 수(허용 답이 여럿이면 `[10, 20]`)
- 선택 항목: `hint`(틀렸을 때), `explain`(맞혔을 때), `img`(문제 그림 주소), `unit`(단위)
- 줄바꿈은 `\n`

## 진행 단계

1. [x] 시드 미로 생성 + 1인칭 이동
2. [x] 문제 팩 형식 + 조사하기 + 인벤토리(열쇠) + 한 판 흐름
   - [ ] 오브젝트 8종 (GPT ③ 명세 반영)
3. [ ] 괴물 추격 + ENERGY
4. [ ] 테마 데이터 분리
5. [ ] 저장, 모바일 조작
