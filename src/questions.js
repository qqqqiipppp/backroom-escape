// 문제 팩 정답 판정
// type: "choice"(answer = 보기 번호, 0부터) | "number"(answer = 수 또는 허용하는 수 배열) | "multi"(answer = 칸별 값 배열)
// answer가 문자열이면 글자 비교(앞뒤 공백 무시) → 나중에 단어 문제에도 사용
const same = (a, input) => {
  const s = String(input ?? '').trim();
  if (s === '') return false;
  return typeof a === 'number' ? Math.abs(Number(s) - a) < 1e-9 : s === String(a).trim();
};

export function isCorrect(q, input) {
  if (q.type === 'choice') return input === q.answer;
  if (q.type === 'multi') return Array.isArray(input) && q.answer.every((a, i) => same(a, input[i]));
  return (Array.isArray(q.answer) ? q.answer : [q.answer]).some(a => same(a, input));
}
