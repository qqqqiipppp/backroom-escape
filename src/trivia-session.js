// 맞힌 문제는 빼고, 오답 문제는 아직 보지 않은 문제 뒤로 보낸다.
export function makeTriviaQuiz(questions) {
  let correct = 0;
  const queue = [...questions];
  return {
    get correct() { return correct; },
    get passed() { return correct === 2; },
    get question() { return queue[0]; },
    answer(choice) {
      if (this.passed || !queue[0]) return null;
      const question = queue.shift();
      const [, options, answer, explain] = question;
      const right = choice === answer;
      if (right) correct++;
      else queue.push(question);
      return { right, solution: options[answer], explain, correct, passed: this.passed };
    },
  };
}
