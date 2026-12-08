// 문제 팩 정답 판정
// type: "choice"(answer = 보기 번호, 0부터) | "number"(answer = 수 또는 허용하는 수 배열) | "multi"(answer = 칸별 값 배열)
//       | "order"(items = 누를 항목들, answer = 정답 순서대로 나열한 항목 번호 배열)
//       | "word"(answer = 한글 단어 2~4글자, 단어 자물쇠의 글자 바퀴로 맞춤)
// answer가 문자열이면 글자 비교(앞뒤 공백 무시) → 나중에 단어 문제에도 사용
const same = (a, input) => {
  const s = String(input ?? '').trim();
  if (s === '') return false;
  return typeof a === 'number' ? Math.abs(Number(s) - a) < 1e-9 : s === String(a).trim();
};

export function isCorrect(q, input) {
  if (q.type === 'choice') return input === q.answer;
  if (q.type === 'order') return Array.isArray(input) && input.length === q.answer.length && q.answer.every((a, i) => a === input[i]);
  if (q.type === 'multi') return Array.isArray(input) && q.answer.every((a, i) => same(a, input[i]));
  return (Array.isArray(q.answer) ? q.answer : [q.answer]).some(a => same(a, input));
}

// 문제에 맞는 오브젝트 조작 방식
// dial: 숫자 자물쇠 금고(0~9999 정수, 허용 답 1개) / arrows: 방향 자물쇠(보기 4개 이하) / order: 순서 버튼 판
// word: 단어 자물쇠 / board: 화면 키패드
export function modeFor(q) {
  if (q.type === 'number' && Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= 9999) return 'dial';
  if (q.type === 'choice' && q.options.length <= 4) return 'arrows';
  if (q.type === 'order' && q.items.length <= 6) return 'order';
  if (q.type === 'word' && [...String(q.answer)].length >= 2 && [...String(q.answer)].length <= 4) return 'word';
  return 'board';
}
