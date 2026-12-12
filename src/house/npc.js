// 집 상호작용 캐릭터의 대화 (행동만, 외형과 분리). 교과 문제는 따로 없음
import { ROOMS } from './layout.js';
import { reward } from '../game.js';

const roomName = id => ROOMS.find(r => r.id === id)?.name || id;

// 대화 내용과 효과. 반환 { title, text }
export function talk(npc, game, st) {
  const title = npc.label;
  if (npc.role === 'tool') { // 필수: 도구 얻기 전 힌트 → 얻은 뒤 한 번 대화로 사용법 등록
    if (!game.items.has('tool')) return { title, text: '보일러실의 잠긴 공구 상자에 펫도어 잠금장치를 풀 도구가 있어요.\n공구 상자 옆 가구들에서 재료를 먼저 모아 봐요.' };
    if (!game.flags.has('npc')) { game.flags.add('npc'); return { title, text: '그 도구로 펫도어 잠금장치를 풀 수 있어요!\n사용법을 알려 줄게요: 잠금장치에 끼워 돌린 다음, 단서 6개의 숫자를 순서대로 넣어요.\n(사용법을 배웠어요)' }; }
    return { title, text: '펫도어는 1층 복도 끝에 있어요. 단서 숫자 6개를 순서대로 넣으면 열려요.' };
  }
  if (npc.role === 'shortcut') return { title, text: '빨리 가는 길이 있어요!\n· 2층 계단 옆 난간을 타고 1층으로 미끄러져 내려가요.\n· 욕실 빨래 투입구로 지하 세탁실에 바로 내려가요.\n· 주방 바닥 구멍의 줄을 잡으면 지하와 오르내릴 수 있어요.\n· 가족실과 주방 사이 벽 아래 쥐구멍은 웅크려서 지나가요.' };
  if (npc.role === 'hint') {
    const left = game.bundles.filter(b => !game.objects[b.main].solved);
    if (!left.length) return { title, text: '단서와 도구를 다 모았네요! 펫도어로 가요.' };
    const lines = left.map(b => { const m = game.objects[b.main], miss = b.subs.filter(id => !game.objects[id].picked).length; return `· ${roomName(m.room)}: ${miss ? `재료 ${miss}개 남음` : `${m.name} 열기`}`; });
    return { title, text: `아직 남은 곳이에요.\n${lines.join('\n')}` };
  }
  if (npc.role === 'heal') {
    if (st.healed) return { title, text: '오늘은 이미 치료해 줬어요. 조심해서 다녀요!' };
    const r = reward(game);
    if (r) st.healed = true; // 가득 차 있으면 아껴 둠
    return { title, text: r === 'heart' ? '하트를 1개 채워 줄게요!' : r === 'shield' ? '하트가 가득하네요. 쉴드를 하나 줄게요!' : '하트도 쉴드도 가득해요. 조심해서 다녀요!' };
  }
  return { title, text: '안녕!' };
}
