# 6-D 인수인계: 행동 AI · 시각 상태 · 동네 이브 조력자

브랜치 `claude/npc-behavior` (기준 main `6636a23`). main 병합·공개 배포 안 함. 시각 모션(관절·표정·메시)은 ChatGPT 담당.

## 1. 바뀐 파일
| 파일 | 내용 | 비고 |
|---|---|---|
| `src/motion-state.js` (새) | 공통 시각 상태: `trackMotion` `getMotionState` `updateMotionStates` `motionAction` `forEachMotion` `resetMotionStates`, 캐릭터별 매핑 `RESOLVE` | 게임 판정 값은 읽기만 함 |
| `src/seoul/eve.js` (새) | 이브 AI: 자율·쓰다듬기·60초 동행·위험 감지·시선 분산·이탈 | 조절 값 `EVE` |
| `src/seoul/town.js` | `distract(c, lure)`·`DISTRACT.time`(5초), `stepChaser`의 분산 처리(피해 없음 → 끝나면 수색), `sendBack`에 attack 동작 표시 | 망태할배 AI |
| `src/house/chaser.js` | `afterHit`에 attack 동작 표시 1줄 | 판정 변화 없음 |
| `src/house/sawol.js` | `dog.target`·`dog.following` 내보내기, 짖을 때 bark 동작 표시 | 사월이 행동(층간 순찰·바퀴벌레 퇴치·8초 방지) 그대로 |
| `src/monster.js` | `banish`에 attack 동작 표시 1줄 | 다락방 AI 그대로 |
| `src/sound.js` | `sfx.meow` `purr` `hiss` `catCry` `grumble` (같은 소리 겹침·연타 막는 `limited`) | 새 AudioContext 없음, 효과음 버스·음소거 그대로 |
| `test/eve-motion.test.js` (새) | 9개 테스트 | |

### main 파일 최소 수정 (모두 `[6-D]` 주석)
- `src/seoul/main.js`: import 2줄(`petMotion` import 제거) · 추격자 만든 뒤 이브 생성·`animatePet(neighbors[0], eve, heightAt)`·`trackMotion` 3줄 · `lookTarget` 바깥에 이브 1줄 · `interact`에 1줄 · 버튼 이름 '쓰다듬기' 1줄 · 렌더 직전 `updateMotionStates` 1줄
- `src/house/main.js`: import 1줄 · `trackMotion` 2줄 · `updateMotionStates` 1줄
- `src/main.js`: import 1줄 · `trackMotion` 1줄 · `updateMotionStates` 1줄

## 2. 캐릭터별 상태 (getMotionState(entity).state)
| 캐릭터 | entity (게임 객체) | 화면 모형 root | 상태 |
|---|---|---|---|
| 비키 | `chasers[i]` (type 'large'), house/main.js | `c.g` | idle patrol notice chase attack stunned search retreat |
| 바퀴벌레 | `chasers[i]` (type 'small') | `c.g` | 위 + flee (사월이에게서) |
| 망태할배 | `chasers[0]`, seoul/main.js | `c.mesh` | idle patrol notice chase attack stunned search retreat(실내에서 나감) distracted |
| 선생님 괴물·털북숭이 거인 | `monsters[i].m`, main.js | `monsters[i].rig.g` | patrol notice chase search(오답 문 앞) idle stunned(밀려남) distracted(인형) attack |
| 사월이 | `dog`, house/main.js | `sawol` | idle walk run sniff nap stretch watch bark play chaseRoach |
| 이브 | `eve`, seoul/main.js | `neighbors[0]` | idle walk run sit loaf groom watch pet follow hiss distract escape |

## 3. 상태 전환 조건 (게임 값 → 시각 상태)
- 집 추격자: `stunT>0` stunned → `noticeT>0` notice → `mode retreat` (`fleeFrom` 있으면 flee) → `mode chase` chase → `mode search` search → 움직이면 patrol, 아니면 idle. 붙잡을 때 `afterHit`가 attack 0.6초를 보여 준 뒤 stunned.
- 망태할배: 첫 외출 전·건물 앞 대기 idle → `stunT` stunned → `distractT>0` distracted → `mode chase`가 되면 notice 0.5초 뒤 chase (보이기만, 판정 없음) → `mode leave` retreat → `mode search` search → patrol/idle. 붙잡으면 attack(동작 번호만, 곧바로 멀리 돌아감).
- 다락방 괴물: `repel` stunned, `decoy` distracted, `chase`(notice 0.5초 → chase), `lurk` 움직이면 search 아니면 idle, `wander` patrol/idle. 부딪히면 attack.
- 사월이: 바퀴벌레를 쫓으면 chaseRoach(시작할 때 bark 0.6초), pose 그대로 nap·sniff·watch, 낮잠 뒤 0.9초 stretch, 플레이어를 따라가면 play, 그 밖은 속도로 walk/run/idle.
- 이브: eve.js가 직접 정함 — pet(쓰다듬는 1.2초) > hiss(1초) > distract/escape > 움직이면 run(1.5m/s 넘음)·follow(동행)·walk > 동행 중 멈추면 sit > 쉬는 자세(sit·loaf·groom·watch) > idle.

## 4. 사용 예시
```js
import { getMotionState, forEachMotion } from './motion-state.js';
// 매 프레임 (게임 루프가 updateMotionStates를 이미 부름 → 렌더 직전 값이 최신)
forEachMotion((root, ms, kind, entity) => {
  if (ms.actionId !== root.userData.lastAction) { root.userData.lastAction = ms.actionId; playOnce(root, ms.action); } // notice·attack·bark·meow·hiss·pet·distract
  blendLoop(root, ms.state, ms.normalizedSpeed, ms.stateTime);   // 상태별 반복 동작, 속도 0~1
  leanTurn(root, ms.turnRate);                                     // rad/s, 왼쪽(+)
});
const ms = getMotionState(eve); // { state, stateTime, speed(m/s 실제 이동), normalizedSpeed, moving, turnRate, yaw, dirX, dirZ, actionId, action, actionTime }
```
- 같은 객체를 매 프레임 고쳐 씀(새 객체 없음). 상태가 같으면 stateTime이 계속 쌓임.
- 멈춤(dt=0)이면 시간이 흐르지 않음. 출입·되돌림처럼 2m 넘게 한 번에 바뀌면 속도로 치지 않음.
- 새 게임은 페이지를 다시 열어 시작하므로 비어서 시작함 (`resetMotionStates()`도 있음).

## 5. 이브 동작 (조절 값: `src/seoul/eve.js` `EVE`, `src/seoul/town.js` `DISTRACT`)
- 자율: 기존 petMotion과 같은 정류점·속도(0.91m/s)로 걷고 2~5초 쉼(sit·loaf·groom·watch). 9~15초에 한 번 5m 안의 플레이어에게 다가와 0.9m 앞에서 바라봄.
- 쓰다듬기: 바깥·자전거 안 탐·1.3m 안. 모바일 버튼/PC E (문·NPC와 같은 목표 선택 규칙: 더 가까운 것). 야옹+골골, 60초 동행 시작.
  - 동행 중 다시 쓰다듬기: 골골만, 시간 안 늘어남. 끝난 뒤 45초 동안은 골골만 (동행 다시 안 됨).
- 동행: 1.4~2.6m, 4m 넘으면 달림(2.4m/s), 18m 넘으면(자전거) 앉아 기다림. 길찾기는 0.5초마다, 격자 칸 위로만. 시간은 바깥에서 문제·대화·멈춤이 아닐 때만 줄어듦. 플레이어가 실내면 밖에서 그대로 기다림.
- 위험 감지: 같은 바깥 · 8m 안 · 건물에 가리지 않음(clearLine) → 하악질+글자 한 번. 10m 밖으로 멀어져야 다시, 최소 12초 간격. 건물 안·아직 안 나온 망태할배는 감지 안 함.
- 시선 분산: 동행 1회. 망태할배가 `chase`이고 플레이어 7m 안 → 망태할배 앞을 가로지름(울음 + "어흠?"), 망태할배는 5초 동안 이브 쪽으로 천천히 걷고 피해 없음·건물 따라가기 없음. 끝나면 이브가 있던 쪽을 수색(1.5초 동안 재발견 안 함), 플레이어 위치를 바로 알지 못함. 이브는 갈 수 있는 먼 칸으로 달아난 뒤 동행 끝(자율로).

## 6. 기존 애니메이션과 충돌할 수 있는 곳
- 이브 화면 움직임은 아직 `animatePet`(pets.js)의 예전 자세(pose: walk·play·nap·sniff·groom·watch)로 움직임. eve.js가 `eve.pose`를 새 상태에서 바꿔 넣음(`LEGACY` 표) → ChatGPT가 새 모션을 붙이면 `eve.state`/`getMotionState(eve)`를 쓰고 LEGACY는 지워도 됨.
- 비키 머리 위 "!"(house/main.js `spotMark`)는 noticeT 동안 보임 → notice 모션과 겹치면 하나만 남기기.
- 비키·망태할배·괴물의 기존 걷기 애니메이션(`c.g.tick`, `c.mesh.tick`, `poseMonster`)은 그대로 돌고 있음. 새 상태 모션을 붙일 때 둘이 같은 뼈를 돌리지 않게.
- 망태할배 시선 분산 중 `c.yaw`는 이브 쪽 이동 방향.

## 7. 테스트
- `node --test`: 122개 통과 (새 `test/eve-motion.test.js` 9개: 쓰다듬기 연타·대기시간, 60초 종료·문제/실내/멈춤 중 정지, 벽 통과·순간이동 없음·자전거 대기, 하악질 1회·벽 너머/다른 건물 감지 없음, 시선 분산 1회·5초·피해 없음·끝난 뒤 바로 추격 안 함·이브 실제로 달아남, getMotionState 동작, 상태 매핑, 자율 2분·실내 다녀온 뒤 다시 따라옴). 사월이 기존 테스트 그대로 통과.
- `node qa/play20.mjs`: 20판 정상 (QA 봇은 이브를 쓰지 않음 → 기존 추격·피해 판정 그대로임을 확인).
- Chromium(1280×800 터치 모의, swiftshader): 바깥에서 이브 옆 "쓰다듬기" 버튼 → 동행 시작 문구 · 걸으면 따라옴 · 망태할배 추격 가까이 → 시선 분산(하트 그대로 5, 망태할배 distract 5초 → search) · 이브 escape(2.6m/s) · 문구점 들어가 3초: 동행 시간·이브 위치 그대로 → 나오면 다시 줄어듦 · 남은 1초 → 끝, 대기 40초대. 집·다락방 상태 값 갱신, 콘솔 오류 없음.

## 8. 남은 것 · 밸런스 메모
- 소리(야옹·골골·하악·울음·"어흠?")는 귀로 확인하지 못함.
- 실기기(Galaxy Tab S5e) 프레임 미측정. 새 계산은 0.5초마다 길찾기, 하악질 판정은 동행 중 추격자 1명 직선 검사 정도.
- 밸런스: 시선 분산은 동행(60초)당 1번 + 끝난 뒤 45초 대기 → 많아야 약 2분에 한 번 5초 보호. 첫 외출 10초 보호·붙잡힌 뒤 5초 보호와 겹치면 보호 시간이 길어질 수 있음(난이도 조정은 안 함).
- 이브 모형이 작아(0.35m) 쓰다듬기 대상이 화면에서 잘 안 보일 수 있음 → 시각 담당에서 표시 검토.
