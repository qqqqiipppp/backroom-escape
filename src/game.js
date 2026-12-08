// 한 판의 진행: 단서 방 → 비밀번호 숫자, 열쇠 방 → 열쇠, 최종 방 → 열쇠 + 비밀번호로 탈출
import { makeRng } from './maze.js';
import { isCorrect, modeFor } from './questions.js';

export const MAX_ENERGY = 100;
// 단어 자물쇠 오답 음절 후보 (정답 글자와 겹치지 않는 것을 고름)
const SYLLABLES = [...'가각사형둔삼정원변직수점선면도분초예평행비율약배합차곱몫길넓이높'];

export function setupGame(lv, pack, seed) {
  const rnd = makeRng((seed ^ 0x9e3779b9) >>> 0);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const qs = shuffle([...pack.questions]);
  let qi = 0, no = 0;
  const objects = [];
  lv.rooms.forEach((r, room) => {
    if (r.type === 'start') return;
    const o = { id: objects.length, room, kind: r.type, x: r.x + r.w / 2, y: r.y + r.h / 2, solved: false };
    if (r.type !== 'final') {
      o.question = qs[qi++ % qs.length]; // 문제가 모자라면 다시 사용
      o.mode = modeFor(o.question);
      if (o.mode === 'word') { // 글자 바퀴마다 정답 1 + 오답 5 (02-objects.md)
        const ans = [...String(o.question.answer)];
        o.wheels = ans.map(ch => shuffle([ch, ...shuffle(SYLLABLES.filter(s => s !== ch)).slice(0, 5)]));
        // 1단계 문제 창은 보기에서 고름: 문제 팩에 options가 없으면 바퀴 글자로 오답 3개를 만듦
        o.choices = o.question.options ? [...o.question.options] : shuffle([ans.join(''), ...[1, 2, 3].map(k => {
          const w = [...ans], p = (k - 1) % w.length;
          w[p] = o.wheels[p][(o.wheels[p].indexOf(w[p]) + k) % 6];
          return w.join('');
        })]);
      }
    }
    if (r.type === 'clue') {
      o.no = ++no;
      o.digit = Math.floor(rnd() * 10);
      // 같은 조작 방식이라도 모습을 바꿔 다양하게: 키패드 문제 → 받침대·액자 뒤 쪽지·숨은 포스터, 순서(4개 이하) → 버튼 판·그림 걸기
      if (o.mode === 'board') o.look = ['board', 'frame', 'poster'][Math.floor(rnd() * 3)];
      if (o.mode === 'order' && o.question.items.length <= 4 && rnd() < 0.5) o.look = 'pictures';
    }
    objects.push(o);
  });
  const code = objects.filter(o => o.kind === 'clue').map(o => o.digit).join('');
  return { objects, code, items: new Set(), escaped: false, wrong: 0, energy: MAX_ENERGY };
}

// 2단계 진행: 1단계(문제 창)에서 맞히면 정답판에 기록(answered),
// 2단계(조작 창)에서 그 답을 오브젝트 방식으로 넣으면 풀림(solved). 키패드 받침대(board)는 1단계로 끝.
export const needsAction = o => o.mode !== 'board';

export function answer(game, o, input) {
  if (o.solved || !o.question) return null;
  if (!o.answered) {
    if (!isCorrect(o.question, input)) { game.wrong++; return { ok: false, stage: 1 }; }
    o.answered = true;
    if (needsAction(o)) return { ok: true, stage: 1, next: true };
  } else if (!isCorrect(o.question, input)) return { ok: false, stage: 2 }; // 옮겨 넣다 실수: 틀린 횟수에 넣지 않음
  o.solved = true;
  if (o.kind === 'clue') return { ok: true, reward: { type: 'digit', no: o.no, digit: o.digit } };
  game.items.add('key');
  return { ok: true, reward: { type: 'item', item: 'key' } };
}

// 정답판에 적히는 답 (조작 창에서 그대로 옮겨 넣을 수 있는 모양)
export const ARROWS = ['▲', '▶', '▼', '◀'], LETTERS = ['가', '나', '다', '라'];
export const dots = i => '•'.repeat(i + 1);
export function answerText(o) {
  const q = o.question;
  if (!o.answered) return '풀지 않음';
  if (o.mode === 'arrows') return `${ARROWS[q.answer]} ${LETTERS[q.answer]} (${q.options[q.answer]})`;
  if (o.mode === 'order' && o.look !== 'pictures') return q.answer.map(i => `${dots(i)} ${q.items[i]}`).join(' → ');
  if (q.type === 'order') return q.answer.map(i => q.items[i]).join(' → ');
  if (q.type === 'choice') return `${q.answer + 1}번 (${q.options[q.answer]})`;
  if (q.type === 'multi') return q.answer.map((a, i) => `${a}${q.labels[i]}`).join(', ');
  return `${[].concat(q.answer)[0]}${q.unit ? ' ' + q.unit : ''}`;
}

export const clues = game => game.objects.filter(o => o.kind === 'clue');

// 탈출 시도: 'need-key' | 'need-clues' | 'wrong' | 'escaped'
// 단서 4개를 다 모아야 비밀번호를 넣을 수 있음 (오입력 벌칙이 없어 남은 자리를 찍어 맞히는 것을 막음)
export function tryExit(game, code) {
  if (!game.items.has('key')) return 'need-key';
  if (!clues(game).every(o => o.solved)) return 'need-clues';
  if (String(code) !== game.code) return 'wrong'; // 교과 문제가 아니므로 틀린 횟수에 넣지 않음
  game.escaped = true;
  return 'escaped';
}

// 괴물에게 닿음 → 남은 ENERGY (0이면 게임 오버)
export function hurt(game, amount = 20) {
  game.energy = Math.max(0, game.energy - amount);
  return game.energy;
}
