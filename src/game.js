// 한 판의 진행: 단서 방 → 비밀번호 숫자, 열쇠 방 → 열쇠, 최종 방 → 열쇠 + 비밀번호로 탈출
import { makeRng } from './maze.js';
import { isCorrect, modeFor } from './questions.js';

export function setupGame(lv, pack, seed) {
  const rnd = makeRng((seed ^ 0x9e3779b9) >>> 0);
  const qs = [...pack.questions];
  for (let i = qs.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [qs[i], qs[j]] = [qs[j], qs[i]]; }
  let qi = 0, no = 0;
  const objects = [];
  lv.rooms.forEach((r, room) => {
    if (r.type === 'start') return;
    const o = { id: objects.length, room, kind: r.type, x: r.x + r.w / 2, y: r.y + r.h / 2, solved: false };
    if (r.type !== 'final') { o.question = qs[qi++ % qs.length]; o.mode = modeFor(o.question); } // 문제가 모자라면 다시 사용
    if (r.type === 'clue') { o.no = ++no; o.digit = Math.floor(rnd() * 10); }
    objects.push(o);
  });
  const code = objects.filter(o => o.kind === 'clue').map(o => o.digit).join('');
  return { objects, code, items: new Set(), escaped: false, wrong: 0 };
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
