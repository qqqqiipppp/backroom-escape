// 망태 탈출 미니게임 (순수 규칙): 망태할배에게 붙잡히면 절반은 일반 피격, 절반은 망태 속에서 7초 동안 좌우로 흔들어 탈출
// 입력 v (-1~1): 기울기 값 또는 버튼·키 한 번(±1). 반대쪽으로 넘어갈 때만 한 번 흔든 것으로 셈 → 한쪽만 유지하면 1번뿐, 손떨림(on 미만)은 무시
export const SACK = {
  chance: 0.5, // 유효한 피격 가운데 미니게임으로 가는 비율 (나머지는 일반 피격)
  time: 7,     // 제한 시간(초): 조작 방식을 고르고 센서 값이 들어온 뒤부터 셈
  swings: 7,   // 탈출에 필요한 흔들기 수 (첫 흔들기 + 방향 전환 6번)
  on: 0.45,    // 기울기 값이 이만큼 넘어가야 그쪽으로 흔든 것 (기울기 약 11도)
  show: 1.1,   // 결과 문구를 보여 주는 시간(초)
};

// 유효한 피격일 때만 부름 (main이 보호·쉴드·이브 보호를 먼저 거름). rnd = 시드 난수
export const rollSack = rnd => rnd() < SACK.chance;

export function makeSack() {
  return { t: SACK.time, swings: 0, side: 0, gauge: 0, started: false, paused: false, done: null };
}
// 시작 (조작 방식 고른 뒤). 이전에는 시간이 흐르지 않음
export function startSack(s) { s.started = true; }
// 반환: 이번 입력으로 한 번 흔들었으면 true
export function feedSack(s, v) {
  if (!s.started || s.paused || s.done) return false;
  const side = v >= SACK.on ? 1 : v <= -SACK.on ? -1 : 0;
  if (!side || side === s.side) return false;
  s.side = side; s.swings++;
  s.gauge = Math.min(1, s.swings / SACK.swings);
  if (s.gauge >= 1) s.done = 'win';
  return true;
}
export function tickSack(s, dt) {
  if (!s.started || s.paused || s.done || !(dt > 0)) return;
  s.t = Math.max(0, s.t - dt);
  if (s.t <= 0) s.done = 'lose';
}
// 다음에 흔들 방향 (화면 화살표 강조): 처음엔 0(아무 쪽), 그다음은 반대쪽
export const nextSide = s => -s.side;
