// 동네 규칙 (순수): 출입·방문 기록·완료 도장·대화·자전거·발권·추격 따라오기
import { BUILDINGS, byId, INTERIORS, CLUE_ORDER, interiorSpawn, doorOutside, NPCS, CHASER_DEF } from './layout.js';
import { clues, MAX_HEARTS } from '../game.js';
import { canMount, mountSpot, gridFlow, nearestCell, nextCell, cellPos } from './move.js';
import { chaseDiff, PROTECT } from '../chase-tuning.js';
import { motionAction } from '../motion-state.js';

export function makeTown() {
  return { place: 'home', entered: new Set(['home']), transit: false, bike: { owned: false, riding: false }, tiffin: { owned: false, at: null, cooldownT: 0 }, npc: {}, lastOut: null };
}
export const isSafe = place => place !== 'out' && !!byId(place)?.safe;
export const chaseable = place => place === 'out' || (byId(place)?.enter && !byId(place).safe);

// 출입 (로딩 중 중복 입력 막음). 반환: 새 위치 { place, x, z, yaw } 또는 null(이미 전환 중)
export function beginTransit(town) { if (town.transit) return false; town.transit = true; return true; }
export function enter(town, id) {
  const b = byId(id);
  if (!b?.enter) throw new Error(`들어갈 수 없는 건물: ${id}`);
  town.place = id; town.entered.add(id); town.transit = false;
  town.bike.riding = false; // 건물에 들어가면 자전거는 자동으로 보관
  return { place: id, ...interiorSpawn(id) };
}
export function exit(town) {
  const b = byId(town.place);
  town.place = 'out'; town.transit = false;
  return { place: 'out', ...doorOutside(b) };
}
export function cancelTransit(town) { town.transit = false; } // 실패 → 출입 전 자리 그대로

// 지도 표시: facade(외관) | unknown(입장 가능, 아직 안 들어감: 이름 숨김) | entered | done(목표 끝: 도장)
export function status(game, town, id) {
  const b = byId(id);
  if (!b.enter) return 'facade';
  if (!town.entered.has(id)) return 'unknown';
  if (CLUE_ORDER.includes(id)) return mainOf(game, id)?.solved ? 'done' : 'entered';
  if (id === 'station') return game.flags.has('finalPrep') && game.flags.has('npc') ? 'done' : 'entered';
  return 'entered'; // 우리 집: 목표 없음
}
export const mapName = (game, town, id) => (status(game, town, id) === 'unknown' ? '?' : status(game, town, id) === 'facade' ? '' : byId(id).name);
export const mainOf = (game, id) => game.objects.find(o => o.room === id && o.kind !== 'furniture');
export const pieces = game => clues(game).filter(o => o.solved).length; // 서로 다른 조각만 셈 (같은 건물 다시 풀어도 늘지 않음)

// 서울역 최종 준비 보상 → finalPrep 표시
export function onReward(game, o, r) { if (r?.reward?.type === 'item' && o.tool === 'finalPrep') game.flags.add('finalPrep'); }
// (12-14) 사진관은 사진사 없이 재료·문제만으로 단서를 얻음 — 예전 extraSeal(인화 담당 대화) 조건은 없앰

// 건물 위치를 지도 기준으로 (지도: 오른쪽 = 동쪽, 위 = 북쪽)
export function whereIs(id) {
  if (id === 'station') return '지도에서 큰길 오른쪽 끝';
  if (id === 'school') return '지도에서 큰길 왼쪽 끝';
  const b = byId(id), x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2;
  if (z < 20) return '지도 위쪽 언덕 주택가';
  return `지도에서 큰길 ${x < 30 ? '왼쪽' : x > 42 ? '오른쪽' : '가운데'} ${z < 41 ? '위' : '아래'}`;
}
const josa = (w, a, b) => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? a : b);
// 지금 진행에 맞는 힌트 한 줄 (문방구 주인·동네 친구가 씀)
export function progressHint(game, town) {
  const loose = game.objects.find(o => o.kind === 'furniture' && o.solved && !o.picked);
  if (loose) return `${byId(loose.room).name} 바닥에 ${loose.item}${josa(loose.item, '이', '가')} 떨어져 있어요. 주워야 조각 상자의 봉인이 풀려요.`;
  const left = CLUE_ORDER.filter(id => !mainOf(game, id)?.solved);
  if (!left.length) {
    if (game.flags.has('npc')) return '기차표가 있어요! 서울역 승강장의 기차 문으로 가서 타요.';
    if (game.flags.has('finalPrep')) return '조각을 다 모았어요! 서울역 매표원에게 표를 받아요.';
    return `조각을 다 모았어요! 서울역(${whereIs('station')})에서 승차 준비 서류함을 정리해요.`;
  }
  const target = left.find(id => town.entered.has(id)) || left[0];
  return `${byId(target).name}(${whereIs(target)})에 아직 기차표 조각이 남아 있어요.${left.length > 1 ? ` 남은 조각은 ${left.length}개예요.` : ''}`;
}
// Optional town trivia uses separate decks for each neighbour.
const trivia = {
  doctor: [
    ['냄새를 맡는 데 쓰는 곳은?', '코','눈','귀'],
    ['밤하늘에서 스스로 빛을 내는 것은?', '별','달','지구'],
    ['어른의 영구치가 나기 전에 쓰는 이는?', '젖니','사랑니','송곳니'],
    ['올챙이가 자라면 무엇이 될까요?', '개구리','나비','잠자리'],
    ['사람의 몸에서 피를 온몸으로 보내는 곳은?', '심장','위','폐'],
    ['다음 중 알을 낳는 동물은?', '펭귄','고양이','토끼'],
    ['물고기는 주로 무엇으로 숨을 쉴까요?', '아가미','비늘','꼬리'],
    ['체온을 재는 도구는?', '체온계','저울','나침반'],
    ['씨앗이 싹틀 때 필요한 것은?', '물','소금','모래'],
    ['박쥐는 어떤 동물 무리에 속할까요?', '포유류','조류','곤충'],
    ['곤충의 다리는 모두 몇 개일까요?', '6개','4개','8개'],
    ['허파의 다른 이름은?', '폐','간','위'],
    ['햇빛을 받아 식물이 양분을 만드는 과정은?', '광합성','증발','응결'],
    ['입 안에서 음식을 씹을 때 주로 잘게 가는 이는?', '어금니','앞니','송곳니'],
    ['뼈와 뼈가 서로 만나는 부분은?', '관절','피부','근육'],
    ['다음 중 겨울잠을 자는 동물은?', '개구리','참새','까치'],
    ['번데기 단계를 거쳐 자라는 곤충은?', '나비','메뚜기','잠자리'],
    ['소리를 들을 때 귓속에서 떨리는 얇은 막은?', '고막','각막','망막'],
  ],
  collector: [
    ['해가 뜨는 쪽은 어느 방향일까요?', '동쪽','서쪽','북쪽'],
    ['우리나라의 국기 이름은?', '태극기','무궁화','애국가'],
    ['일 년 중 날짜 수가 가장 적은 달은?', '2월','4월','12월'],
    ['자전거를 세울 때 사용하는 장치는?', '브레이크','안장','전조등'],
    ['나침반의 N은 어느 방향일까요?', '북쪽','남쪽','동쪽'],
    ['서울을 가로지르는 강은?', '한강','낙동강','영산강'],
    ['훈민정음을 만든 왕은?', '세종대왕','태조','정조'],
    ['한글날은 몇 월일까요?', '10월','3월','8월'],
    ['옛날에 시간을 재던 도구는?', '해시계','측우기','청동 거울'],
    ['다음 중 우리나라의 섬은?', '제주도','강원도','경기도'],
    ['지도에서 실제 거리를 줄인 비율을 무엇이라고 할까요?', '축척','방위','기호'],
    ['오후 3시를 24시간제로 나타내면?', '15시','13시','17시'],
    ['우리나라 동쪽 바다의 이름은?', '동해','서해','남해'],
    ['우리나라에서 가장 큰 섬은?', '제주도','울릉도','강화도'],
    ['비가 내린 양을 재던 조선 시대 도구는?', '측우기','앙부일구','자격루'],
    ['설날에 한 살 더 먹는다는 뜻으로 먹는 음식은?', '떡국','송편','팥죽'],
    ['1킬로미터는 몇 미터일까요?', '1000미터','100미터','10미터'],
    ['우리나라 국기에 그려진 검은색 괘는 모두 몇 개일까요?', '4개','3개','5개'],
  ],
};
export function nextTrivia(town,id,rnd) {
  const st=town.npc[id] ||= {};
  if(st.pending) return st.pending;
  if(!st.deck?.length) st.deck=trivia[id].filter(row=>!st.solved?.includes(row[0]));
  // A refill still has at least 16 unsolved cards. Keep the last five out of circulation.
  const choices=st.deck.filter(row=>!st.recent?.includes(row[0]));
  const row=choices[Math.floor(rnd()*choices.length)];
  st.deck.splice(st.deck.indexOf(row),1);
  const options=row.slice(1);
  for(let i=2;i>0;i--){
    const j=Math.floor(rnd()*(i+1));[options[i],options[j]]=[options[j],options[i]];
  }
  return st.pending={q:row[0],type:'choice',options,answer:options.indexOf(row[1])};
}
export function answerTrivia(town,game,id,q,input) {
  const st=town.npc[id];
  if(!st || st.pending!==q || st.used || (id==='collector' && town.bike.owned))return 'done';
  st.pending=null;st.last=q.q;
  st.recent=[...(st.recent || []), q.q].slice(-5);
  if(input!==q.answer)return 'wrong';
  (st.solved ||= []).push(q.q);
  if(st.solved.length<3)return 'more';
  st.used=true;
  if(id==='collector'){town.bike.owned=true;return 'bike'}
  game.hearts=Math.min(MAX_HEARTS,game.hearts+1);
  return 'heal';
}
const LIFE = [ // 구멍가게 할머니 생활 힌트 (자전거가 있을 때)
  '연탄 괴물과 부딪혀 검댕이 묻으면 손으로 문질러 닦으렴.',
  '망태할배에게 붙잡혀도 망태를 좌우로 힘껏 흔들면 빠져나올 수 있단다.',
  '중국집 배달원에게 철가방을 빌려 두면, 내려놓을 때 쨍그랑 소리로 망태할배를 부를 수 있지.',
  '해가 지면 도깨비불이 가짜 기차표 조각으로 아이들을 홀린대. 진짜 조각은 건물 안에만 있단다.',
  '병원 간호사는 다쳤을 때 한 번 치료해 준단다.',
];

// 대화 (교과 문제 없음). 반환 { title, text, offer? } — offer: 'bikeQuiz'면 main이 퀴즈 풀기/나중에 고르게 함
export function talk(npc, game, town) {
  const title = npc.label, st = (town.npc[npc.id] ||= {});
  const n = pieces(game);
  switch (npc.role) {
    case 'ticket':
      if (n < CLUE_ORDER.length) return { title, text: `기차표를 만들려면 서로 다른 조각 ${CLUE_ORDER.length}개가 필요해요.\n지금 ${n}개 모았어요.` };
      if (!game.flags.has('finalPrep')) return { title, text: '조각은 다 모았네요! 역 안의 승차 준비 서류함을 먼저 정리해 줄래요?' };
      if (!game.flags.has('npc')) { game.flags.add('npc'); return { title, text: '발권 완료! 기차표를 받았어요.\n승강장으로 가서 기차에 타요.' }; }
      return { title, text: '승강장 기차 문으로 가서 타면 돼요.' };
    case 'guide': return { title, text: `동네 길을 알려 줄게요.\n· 큰길 오른쪽(동쪽) 끝은 서울역, 왼쪽(서쪽) 끝은 국민학교예요.\n· 큰길 가운데 언덕 골목을 오르면 우리 집이 있는 주택가예요.\n· 지도에서 ?는 아직 안 가 본 곳이에요.\n${progressHint(game, town)}` };
    case 'heal': {
      if (st.used) return { title, text: '오늘 치료는 끝났어요. 조심해서 다녀요!' };
      if (game.hearts >= MAX_HEARTS) return { title, text: '어디 다친 데는 없네요! 다치면 그때 다시 와요.\n치료는 한 번만 할 수 있어요.' }; // 가득일 때는 쓰지 않음
      return {title,offer:'healQuiz',text:`상식 퀴즈를 3개 맞히면 하트를 1개 채워 줄게요. 지금까지 ${st.solved?.length||0}개 맞혔어요.`};
    }
    case 'bikeInfo': // 구멍가게 할머니: 자전거는 주지 않고 얻는 방법을 알려 줌
      if (!town.bike.owned) return { title, text: '자전거가 있으면 동네를 금방 돌아다닐 수 있지.\n우리 가게 앞 큰길(지도에서 큰길 왼쪽 아래)에 리어카 아저씨가 있단다. 코가리개 아저씨라고 부르지.\n상식 퀴즈를 3개 맞히면 자전거를 준대.' };
      st.n = (st.n || 0) + 1;
      return { title, text: `자전거가 생겼구나! 하나 더 알려 줄까?\n${LIFE[(st.n - 1) % LIFE.length]}` };
    case 'bikeQuiz': // 리어카 아저씨: 문제를 맞히면 자전거 (한 판 한 번)
      if (town.bike.owned) return { title, text: n === CLUE_ORDER.length ? '서울역은 큰길 오른쪽 끝이란다. 역 앞에서 자전거를 내리렴.' : '자전거는 잘 타고 있니? 넓은 길에서 타렴.\n길을 모르면 만물 문구상 주인에게 물어보렴.' };
      return {title,offer:'bikeQuiz',text:`상식 퀴즈를 3개 맞히면 자전거를 주마. 지금까지 ${st.solved?.length||0}개 맞혔구나.`};
    case 'tiffin': { // 중국집 배달원: 철가방을 빌려줌 (한 판 하나, 중복 지급 없음)
      const t = town.tiffin;
      if (!t.owned) { t.owned = true; t.at = null; return { title, text: '철가방 하나 빌려줄게!\n바닥에 내려놓으면(철가방 버튼, PC는 G) 쨍그랑 소리가 나서 근처 망태할배가 그쪽으로 가 본대.\n다시 가까이 가서 주우면 또 쓸 수 있어.' }; }
      if (t.at) return { title, text: `철가방은 ${t.at.place === 'out' ? '동네 길' : byId(t.at.place).name}에 내려놓았구나. 가서 주우면 다시 쓸 수 있어.` };
      return { title, text: '철가방은 잘 쓰고 있지? 망태할배가 다가오면 내려놓고 다른 쪽으로 피해!' };
    }
    case 'howto': return { title, text: '조작 안내\n· 걷기: 왼쪽 조이스틱(PC는 WASD), 끝까지 밀면 달리기\n· 문·기물·사람: 조사하기(E)\n· 자전거(얻은 뒤): 자전거 버튼(B) · 철가방(빌린 뒤): 철가방 버튼(G)\n· 검댕이 묻으면 손가락으로 문질러 닦아요(PC는 Q를 누르고 마우스로)\n· 지도의 도장은 그 건물 목표를 끝냈다는 뜻이에요.' };
    default: return { title, text: '안녕!' };
  }
}

// 자전거 타기: 밖에서만, 둘레가 비어 있어야 (좁으면 탈 수 있는 곳 안내)
export function tryMount(town, boxes, x, z) {
  if (!town.bike.owned) return { ok: false, reason: 'none' };
  if (town.place !== 'out') return { ok: false, reason: 'inside' };
  if (!canMount(boxes, x, z)) return { ok: false, reason: 'narrow', spot: mountSpot(boxes, x, z) };
  town.bike.riding = true;
  return { ok: true };
}
export function dismount(town) { town.bike.riding = false; } // 내리면 바로 보관 (끌기·주차 없음)

// 추격자: 같은 장소에서만 쫓음. 보여야(거리·건물에 가리지 않음) 쫓고, 놓치면 잠시 수색 뒤 순찰
// 건물 진입: 플레이어가 들어간 순간 한 번만 판단 — 추격 중 · 가까움 · 보임 · 진입 쿨타임 · 난이도 확률. 따라오면 들어오기 전 발소리 예고
// 실내: 문 바로 옆(플레이어 곁)에 나타나지 않음, 못 찾으면 문으로 걸어 나감. 안전지대(우리 집·병원·서울역)는 그대로
export const FOLLOW = { delay: 4, warnAt: 2.5, gap: 3, waitMax: 6, protect: 1.5, protectExit: 3, leaveSafe: 15, hitPad: 0.15, enterRange: 12, cooldown: 45, indoorGiveUp: 8, search: 5 };
export function makeChaser(grid, at, opening=false, diff='mid') {
  const c = nearestCell(grid, at[0], at[1], 3); const [x, z] = cellPos(grid, c), t = chaseDiff(diff);
  return { opening, grace:0, place: 'out', x, z, cell: c, next: -1, mode: 'patrol', alertT: 0, follow: null, stunT: 0, goal: -1, dist: null, retargetT: 0, spawn: [x, z],
    speed: CHASER_DEF.speed * t.speed, sight: CHASER_DEF.sight * t.sight, giveUp: t.giveUp, enterChance: t.enterChance,
    clock: 0, lastEnter: -1e9, searchT: 0, lostT: 0, enters: 0, skips: 0, distractT: 0, lure: null, calmT: 0 };
}
// 격자 위 두 점 사이가 건물·벽에 막히지 않는지 (끝 0.6m는 벽에 붙어 서 있을 수 있어 봐줌)
export function clearLine(g, ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.25);
  for (let i = 1; i < n; i++) {
    const t = i / n, s = t * d; if (s < 0.6 || d - s < 0.6) continue;
    const x = ax + (bx - ax) * t, z = az + (bz - az) * t, ci = Math.floor(x / g.cell), cj = Math.floor(z / g.cell);
    if (ci < 0 || cj < 0 || ci >= g.nx || cj >= g.nz || !g.pass[cj * g.nx + ci]) return false;
  }
  return true;
}
// 플레이어가 장소를 옮긴 순간 (main·QA에서 한 번 부름). ctx = { rnd, grid(place), at: 옮기기 전 플레이어 자리 }. 반환: 따라 들어오기로 했으면 true
export function onPlayerMoved(c, from, to, ctx = {}) {
  if (c.opening && from==='home' && to==='out') {
    c.opening=false;
    c.grace=10;
  }
  if (isSafe(to)) { c.mode = 'patrol'; c.follow = null; c.leaveDoor = to; c.alertT = 0; c.dist = null; c.retargetT = 0; return false; } // 안전지대: 추격 해제, 문 앞에서 기다리지 않음
  if (c.place !== from || c.mode !== 'chase' || !chaseable(to)) return false;
  if (to === 'out') { c.follow = { to, from, t: FOLLOW.delay, wait: 0 }; return true; } // 실내에서 쫓다가 나가면 문으로 따라 나옴 (나간 직후 보호는 main)
  const at = ctx.at || { x: c.x, z: c.z }, d = Math.hypot(at.x - c.x, at.z - c.z);
  const seen = d < c.sight && (!ctx.grid || clearLine(ctx.grid(from), c.x, c.z, at.x, at.z));
  const roll = (ctx.rnd || Math.random)(); // 진입 이벤트당 한 번만
  if (seen && d < FOLLOW.enterRange && c.clock - c.lastEnter > FOLLOW.cooldown && roll < c.enterChance) {
    c.follow = { to, from, t: FOLLOW.delay, wait: 0, told: false }; c.lastEnter = c.clock; return true;
  }
  c.skips++; c.mode = 'search'; c.searchT = FOLLOW.search * c.giveUp; c.dist = null; c.retargetT = 0; // 안 따라옴: 문 앞을 잠깐 둘러보다 순찰
  if (ctx.grid) { const g = ctx.grid('out'), door = doorOutside(byId(to)); c.dist = gridFlow(g, nearestCell(g, door.x + (c.x - door.x) * 0.3, door.z + (c.z - door.z) * 0.3, 3)); }
  return false;
}
// 한 프레임. ctx = { player: {place, x, z}, grid(place) → 격자, rnd, sheltered }. 반환: 닿았으면 true (보호 시간은 부르는 쪽이 처리)
export function stepChaser(c, ctx, dt) {
  if (c.opening) return false;
  c.clock += dt;
  if (c.grace>0) {
    if (ctx.player.place==='out') c.grace=Math.max(0,c.grace-dt);
    return false;
  }
  if (c.stunT > 0) { c.stunT -= dt; return false; }
  const p = ctx.player;
  if (c.distractT > 0) { // 이브에게 시선 분산: 이브 쪽으로 천천히 걸어감, 이 동안 플레이어에게 피해 없음
    const g = ctx.grid(c.place);
    if ((c.retargetT -= dt) <= 0 && c.lure) { c.retargetT = 0.5; c.lureAt = { x: c.lure.x, z: c.lure.z }; c.dist = gridFlow(g, nearestCell(g, c.lure.x, c.lure.z, 3)); }
    if (c.dist) walkFlow(c, g, dt, c.speed * (c.lureK || 0.5)); // 이브 0.5, 철가방·도깨비불 소리 0.9
    if ((c.distractT -= dt) <= 0) { // 끝: 플레이어 위치를 알아내지 않고, 이브가 있던 쪽을 잠깐 수색한 뒤 순찰
      c.distractT = 0; c.lure = null; c.mode = 'search'; c.searchT = FOLLOW.search * c.giveUp; c.calmT = 1.5; c.alertT = 0; c.retargetT = 0.5;
      const at = c.lureAt || { x: c.x, z: c.z }; c.dist = gridFlow(g, nearestCell(g, at.x, at.z, 3));
    }
    return false;
  }
  if (c.follow) {
    if ((c.follow.t -= dt) > 0) return false;
    const spot = c.follow.to === 'out' ? doorOutside(byId(c.follow.from)) : interiorSpawn(c.follow.to);
    if (p.place !== c.follow.to) { c.follow = null; return false; }
    if (Math.hypot(p.x - spot.x, p.z - spot.z) < FOLLOW.gap) { // 플레이어 곁에 나타나지 않게 기다림 — 오래 문가에 있으면 포기
      if ((c.follow.wait += dt) > FOLLOW.waitMax) { c.follow = null; c.mode = 'patrol'; c.dist = null; }
      return false;
    }
    const g = ctx.grid(c.follow.to), cell = nearestCell(g, spot.x, spot.z, 2);
    [c.x, c.z] = cellPos(g, cell); c.cell = cell; c.next = -1; c.place = c.follow.to; c.follow = null; c.retargetT = 0; c.lostT = 0;
    if (c.place !== 'out') { c.enters++; c.mode = 'search'; c.searchT = FOLLOW.indoorGiveUp * c.giveUp; }
  }
  const g = ctx.grid(c.place);
  const same = c.place === p.place && !ctx.sheltered && !isSafe(p.place);
  const sees = same && Math.hypot(p.x - c.x, p.z - c.z) < c.sight && clearLine(g, c.x, c.z, p.x, p.z);
  c.alertT = Math.max(0, c.alertT - dt); c.calmT = Math.max(0, (c.calmT || 0) - dt);
  if ((c.retargetT -= dt) <= 0) {
    c.retargetT = 0.5;
    if (same && (sees || c.alertT > 0) && c.calmT <= 0) { c.mode = 'chase'; c.dist = gridFlow(g, nearestCell(g, p.x, p.z)); c.searchT = (c.place === 'out' ? FOLLOW.search : FOLLOW.indoorGiveUp) * c.giveUp; }
    else {
      if (c.mode === 'chase') c.mode = 'search'; // 마지막으로 본 쪽으로 가서 둘러봄
      if (c.place !== 'out' && c.place !== p.place) { // 실내에 남은 추격자는 바깥 제자리로 돌아감 (문 앞에 겹쳐 나타나지 않게)
        const og = ctx.grid('out'), oc = nearestCell(og, c.spawn[0], c.spawn[1], 3);
        [c.x, c.z] = cellPos(og, oc); c.cell = oc; c.place = 'out'; c.next = -1; c.dist = null; c.mode = 'patrol';
      }
      if (c.mode === 'search' && (c.searchT -= 0.5) <= 0) {
        if (c.place === 'out') { c.mode = 'patrol'; c.dist = null; }
        else { c.mode = 'leave'; const door = interiorSpawn(c.place); c.dist = gridFlow(g, nearestCell(g, door.x, door.z, 2)); } // 실내에서 못 찾음 → 문으로 걸어 나감
      }
      if (c.mode === 'leave' && c.dist && c.dist[c.cell] === 0) {
        const og = ctx.grid('out'), door = doorOutside(byId(c.place)), oc = nearestCell(og, door.x, door.z, 3);
        [c.x, c.z] = cellPos(og, oc); c.cell = oc; c.place = 'out'; c.next = -1; c.dist = null; c.mode = 'patrol'; c.leaveDoor = null;
      }
      if (c.mode === 'patrol' && (!c.dist || c.dist[c.cell] <= 0)) patrol(c, ctx.grid(c.place), ctx.rnd);
    }
  }
  if (c.dist) walkFlow(c, ctx.grid(c.place), dt, c.mode === 'chase' ? c.speed : c.speed * 0.5);
  return same && Math.hypot(p.x - c.x, p.z - c.z) < CHASER_DEF.r + 0.3 + FOLLOW.hitPad;
}
function patrol(c, g, rnd) { // 갈 수 있는 아무 칸 (안전지대 문에서 먼 곳)
  const away = c.leaveDoor ? doorOutside(byId(c.leaveDoor)) : null;
  for (let k = 0; k < 40; k++) {
    const cell = Math.floor(rnd() * g.nx * g.nz);
    if (!g.pass[cell]) continue;
    const [x, z] = cellPos(g, cell);
    if (away && Math.hypot(x - away.x, z - away.z) < FOLLOW.leaveSafe) continue;
    const d = gridFlow(g, cell);
    if (d[c.cell] > 0) { c.dist = d; c.goal = cell; c.leaveDoor = null; return; }
  }
}
function walkFlow(c, g, dt, speed) {
  if (c.next < 0 || Math.hypot(cellPos(g, c.next)[0] - c.x, cellPos(g, c.next)[1] - c.z) < 0.05) {
    if (c.next >= 0) c.cell = c.next;
    c.next = nextCell(g, c.dist, c.cell);
    if (c.next < 0) return;
  }
  const [tx, tz] = cellPos(g, c.next), dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz), s = Math.min(d, speed * dt);
  if (d > 1e-6) { c.x += dx / d * s; c.z += dz / d * s; c.yaw = Math.atan2(dx, dz); }
}
// 문제·대화 창을 열 때: 같은 곳에서 쫓던 망태할배는 물러남 — 실내면 문으로 걸어 나가고, 밖이면 플레이어에게서 먼 곳으로 순찰
export function backOff(c, p, grid, rnd) {
  if (c.place !== p.place || c.follow || (c.mode !== 'chase' && c.mode !== 'search' && Math.hypot(p.x - c.x, p.z - c.z) > c.sight)) return;
  const g = grid(c.place); c.alertT = 0; c.retargetT = 0.5; c.next = -1; c.calmT = PROTECT.retreat; // 이 동안은 다시 쫓지 않음
  if (c.place !== 'out') { c.mode = 'leave'; const door = interiorSpawn(c.place); c.dist = gridFlow(g, nearestCell(g, door.x, door.z, 2)); return; }
  c.mode = 'patrol'; c.dist = null;
  for (let k = 0; k < 40 && !c.dist; k++) { // 플레이어에게서 15m 넘게 떨어진 칸
    const cell = Math.floor(rnd() * g.nx * g.nz); if (!g.pass[cell]) continue;
    const [x, z] = cellPos(g, cell); if (Math.hypot(x - p.x, z - p.z) < FOLLOW.leaveSafe) continue;
    const d = gridFlow(g, cell); if (d[c.cell] > 0) { c.dist = d; c.goal = cell; }
  }
}
// 이브가 앞을 가로지름: 추격 중이거나 접촉한 상태로 밖에 있을 때만, 5초. lure = 이브(x,z가 계속 바뀜)
export const DISTRACT = { time: 5 };
export function distract(c, lure, contact = false) {
  if (c.place !== 'out' || (!contact && c.mode !== 'chase') || c.follow || c.stunT > 0 || c.opening || c.distractT > 0) return false;
  Object.assign(c, { mode: 'distract', distractT: DISTRACT.time, lure, lureK: 0.5, retargetT: 0, next: -1, alertT: 0 }); // mode가 chase가 아니므로 건물 따라 들어가기·추격 음악도 멈춤
  return true;
}
// 소리로 부름 (철가방·도깨비불): 같은 장소 · 따라오는 중/등장 전/기절/이미 유인 중(이브 포함)이 아닐 때. spot = {place, x, z}
// 이브의 시선 분산과 같은 distract 상태를 씀 → 이 동안 피해 없음, 끝나면 그 자리를 잠깐 수색한 뒤 순찰
export function lureTo(c, spot, time, k = 0.5) {
  if (c.place !== spot.place || c.follow || c.opening || c.grace > 0 || c.stunT > 0 || c.distractT > 0) return false;
  Object.assign(c, { mode: 'distract', distractT: time, lure: { x: spot.x, z: spot.z }, lureK: k, retargetT: 0, next: -1, alertT: 0 });
  return true;
}
export function sendBack(c, grid) { motionAction(c, 'attack'); const cell = nearestCell(grid, c.spawn[0], c.spawn[1], 3); [c.x, c.z] = cellPos(grid, cell); Object.assign(c, { place: 'out', cell, next: -1, stunT: 3, mode: 'patrol', dist: null, follow: null, alertT: 0, distractT: 0, lure: null }); c.hits = (c.hits || 0) + 1; } // 붙잡은 뒤 바깥 제자리(멀리)로
export const npcsIn = place => NPCS.filter(n => n.place === place);
export { INTERIORS, BUILDINGS };
