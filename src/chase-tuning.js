// 추격 밸런스 한곳 (작아진 우리 집 · 그 시절 우리 동네). 교과 문제 난이도(game.js DIFF)와 따로, 같은 난이도 값으로 고름
// speed·sight: 기본값에 곱함 / giveUp: 놓친 뒤 수색·경계 시간에 곱함 / enterChance: 망태할배가 건물 진입 한 번마다 따라 들어올 확률
// notice: 집 추격자가 순찰 중 처음 발견하면 이만큼(초) 멈춰 바라본 뒤 쫓아옴 (학생이 알아채고 피할 틈)
export const CHASE_DIFF = {
  easy: { speed: 0.75, sight: 0.70, giveUp: 0.6, enterChance: 0.15, notice: 1.2 },
  mid:  { speed: 0.90, sight: 0.85, giveUp: 1.0, enterChance: 0.35, notice: 0.8 },
  hard: { speed: 1.00, sight: 1.00, giveUp: 1.4, enterChance: 0.60, notice: 0.5 },
};
export const chaseDiff = d => CHASE_DIFF[d] || CHASE_DIFF.mid;

// 붙잡힌 뒤 보호: 이 시간 동안 모든 추격자의 피해를 막음. 문제·대화·멈춤 중에는 줄지 않음 (각 main의 루프가 처리)
export const PROTECT = {
  afterHit: 5,      // 초
  afterUI: 3,       // 문제·대화 창을 닫은 직후 (창을 열 때 쫓던 추격자는 물러남)
  retreat: 6,       // 붙잡은 추격자는 이 시간 동안 플레이어를 쫓지 않고 멀어짐
};
