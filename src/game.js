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
        o.wheels = [...String(o.question.answer)].map(ch => shuffle([ch, ...shuffle(SYLLABLES.filter(s => s !== ch)).slice(0, 5)]));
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

// 문제 답하기 → 정답이면 보상(단서 숫자 또는 아이템)
export function answer(game, o, input) {
  if (o.solved || !o.question) return null;
  if (!isCorrect(o.question, input)) { game.wrong++; return { ok: false }; }
  o.solved = true;
  if (o.kind === 'clue') return { ok: true, reward: { type: 'digit', no: o.no, digit: o.digit } };
  game.items.add('key');
  return { ok: true, reward: { type: 'item', item: 'key' } };
}

export const clues = game => game.objects.filter(o => o.kind === 'clue');

// 탈출 시도: 'need-key' | 'wrong' | 'escaped'
export function tryExit(game, code) {
  if (!game.items.has('key')) return 'need-key';
  if (String(code) !== game.code) { game.wrong++; return 'wrong'; }
  game.escaped = true;
  return 'escaped';
}

// 괴물에게 닿음 → 남은 ENERGY (0이면 게임 오버)
export function hurt(game, amount = 20) {
  game.energy = Math.max(0, game.energy - amount);
  return game.energy;
}
