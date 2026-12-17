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
    ["같은 사람이 잠시 뛰고 멈춘 뒤 맥박을 쟀어요. 평소보다 빨라지는 이유는 무엇일까요?", ["운동하는 몸에 피를 더 빨리 보내기 위해서", "근육의 온도를 바로 낮추기 위해서", "피가 심장으로 돌아오지 않아서"], "운동할 때 몸에서 산소와 양분을 더 쓰므로 심장이 피를 더 자주 내보내요."],
    ["눈이 어두운 곳에 익숙해지면 작은 글자가 조금씩 보이기 시작해요. 크게 열린 동공은 무엇을 도울까요?", ["눈에 들어오는 빛을 늘려요.", "빛을 막아 눈을 어둡게 해요.", "글자의 색을 다른 색으로 바꿔요."], "동공이 커지면 눈에 더 많은 빛이 들어올 수 있어요."],
    ["염소와 사슴은 둘 다 풀을 먹지만 사자와 매는 그렇지 않아요. 이들을 묶어서 비교할 때 어떤 기준을 쓴 걸까요?", ["주로 먹는 먹이의 종류", "몸이 가장 빨리 움직이는 정도", "사람이 사는 곳과의 거리"], "풀을 먹는지 다른 동물을 먹는지에 따라 먹이의 종류로 묶을 수 있어요."],
    ["나뭇잎을 손으로 만질 때 잎이 차가운지 알아채는 곳은 어디일까요?", ["손의 피부", "팔의 뼈", "손의 관절"], "피부에 있는 감각 기관으로 차갑고 따뜻한 정도를 느껴요."],
    ["흙과 작은 돌이 섞여 있어요. 작은 입자만 모으려고 할 때 무엇을 골라 쓰면 좋을까요?", ["큰 돌이 지나갈 수 없는 체", "물이 빠져나갈 수 없는 유리병", "흙의 온도를 재는 온도계"], "체는 알갱이의 크기 차이를 이용해 물질을 가르는 도구예요."],
    ["사람이 운동할 때 숨을 더 자주 쉬는 까닭은 무엇일까요?", ["몸이 더 많은 산소를 필요로 해서", "폐가 공기와 닿는 것을 피하려고", "모든 근육의 움직임을 멈추려고"], "움직이는 근육이 더 많은 산소를 사용하기 때문이에요."],
    ["콩나물을 기를 때 같은 조건에서 온도만 다르게 해 봤어요. 이 실험으로 무엇을 비교할 수 있을까요?", ["온도에 따른 자라는 정도", "물의 양에 따른 자라는 정도", "흙 종류에 따른 자라는 정도"], "바꾼 조건은 온도뿐이므로 온도의 영향을 살펴볼 수 있어요."],
    ["박쥐는 날개로 날지만 새와 같은 무리로 분류하지 않아요. 박쥐가 포유류인 특징은 무엇일까요?", ["새끼에게 젖을 먹여요.", "몸에 깃털이 나요.", "알을 품어 새끼가 태어나요."], "포유류인 박쥐는 새끼에게 젖을 먹여 길러요."],
    ["빈 유리병을 불었을 때와 물을 반쯤 채워 불었을 때 소리가 달라요. 두 병에서 무엇이 달라졌을까요?", ["병 안에서 떨리는 공기의 양", "병을 만든 유리의 종류", "책상과 병 사이의 거리"], "물을 넣으면 병 안에서 떨리는 공기가 차지하는 공간이 작아져요."],
    ["샤워 뒤 거울에 생긴 김이 시간이 지나면 사라져요. 무엇이 일어난 걸까요?", ["거울의 작은 물방울이 증발했어요.", "거울 속에 물방울이 녹아들었어요.", "거울의 물이 얼음이 되어 떨어졌어요."], "작은 물방울이 공기 중으로 증발하면 거울이 다시 잘 보여요."],
    ["개구리 수가 줄어든 논에서 메뚜기가 많아졌어요. 가능한 까닭은 무엇일까요?", ["메뚜기를 잡아먹는 동물이 줄었어요.", "메뚜기가 먹는 풀이 모두 사라졌어요.", "물이 줄어 메뚜기 알이 전부 떠내려갔어요."], "개구리 수가 줄면 개구리에게 잡아먹히는 메뚜기의 수도 줄 수 있어요."],
    ["아침에 손전등으로 물체를 비추고 그림자 모양을 기록했어요. 물체의 모양은 같은데 그림자의 방향이 바뀌었어요. 무엇을 바꾼 걸까요?", ["빛을 비추는 방향", "물체의 재질", "바닥의 색"], "그림자는 보통 빛이 오는 쪽의 반대 방향으로 생겨요."],
    ["깊은 바닷속에서는 햇빛이 거의 닿지 않아요. 광합성을 하는 해조류가 살기 더 좋은 쪽은 어디일까요?", ["햇빛이 닿는 바닷속", "햇빛이 닿지 않는 심해", "진흙 아래 공기가 없는 곳"], "광합성을 하는 생물은 양분을 만들기 위해 빛이 필요해요."],
    ["뜨거운 공기를 넣는 기구가 위로 떠오르는 까닭은 무엇일까요?", ["안의 공기가 더운 상태에서 같은 부피의 주변 공기보다 가벼워서", "공기가 따뜻해질수록 더 무거워져서", "기구 표면에 바람이 전혀 닿지 않아서"], "더운 공기의 밀도가 낮으면 주변 공기가 기구를 떠받칠 수 있어요."],
    ["마른 흙 위에 물을 조금 뿌렸더니 흙 색이 짙어 보였어요. 흙에서 무엇이 바뀌었을까요?", ["흙에 들어 있는 물의 양", "흙이 놓여 있는 지역의 높이", "흙 알갱이의 종류"], "물을 뿌렸으므로 흙에 포함된 물의 양이 늘었어요."],
    ["손이 차가워서 양손을 빠르게 비볐어요. 손이 따뜻해지는 현상은 무엇과 관계가 있을까요?", ["마찰", "증발", "침전"], "서로 비빈 손 사이에 마찰이 생겨 열이 나요."],
    ["두꺼운 커튼을 닫고 옆방에서 들리는 소리가 작아졌어요. 커튼은 어떤 역할을 한 걸까요?", ["소리의 일부를 흡수하고 전달을 줄여요.", "소리를 더 크게 진동시켜요.", "옆방에서 난 소리의 높이를 모두 같게 해요."], "커튼 같은 천은 소리 에너지의 일부를 흡수할 수 있어요."],
    ["농장에서 자란 식물 줄기가 만든 그림자의 길이를 자로 재었어요. 하루 동안 변화하는 정도를 제대로 알아보려면 어떻게 할까요?", ["같은 장소에서 시간을 바꿔 여러 번 재요.", "한 번 잰 뒤 줄기 길이만 바꿔 적어요.", "다른 날의 사진에서 가늠한 길이만 적어요."], "장소를 같게 하고 여러 시각의 값을 비교하면 하루 동안의 변화를 알 수 있어요."],
  ],
  collector: [
    ["동네 철길과 건널목을 지나는 가장 짧은 안전한 길을 찾으려 해요. 지도에는 무엇이 표시되어 있어야 할까요?", ["건널목이 실제로 있는 위치", "철길 주변에 있는 모든 가게의 가격", "열차 안에 있는 좌석의 위치"], "안전하게 철길을 건널 수 있는 건널목 위치를 알아야 해요."],
    ["지도에서 도서관이 시장에서 남쪽으로 300m, 시장은 학교에서 동쪽으로 300m에 있어요. 학교에서 도서관을 보면 어느 방향일까요?", ["남동쪽", "북동쪽", "남서쪽"], "학교에서 동쪽으로 간 뒤 남쪽으로 가면 남동쪽에 도착해요."],
    ["가게에서 같은 물건을 사는데 한 묶음은 4개 2800원, 다른 묶음은 6개 3900원이에요. 어느 쪽이 한 개 값이 더 낮을까요?", ["6개 묶음", "4개 묶음", "한 개 값이 같아요"], "4개 묶음은 한 개 700원이고 6개 묶음은 650원이에요."],
    ["버스 시간표에 16시 05분이라고 적혀 있어요. 이 시간은 언제일까요?", ["오후 4시 05분", "오전 6시 05분", "오후 6시 05분"], "16시에서 12를 빼면 오후 4시예요."],
    ["공원의 이용자 수가 월요일 40명, 수요일 62명, 금요일 59명이었어요. 수요일부터 금요일까지 어떻게 바뀌었을까요?", ["3명 줄었어요.", "3명 늘었어요.", "19명 늘었어요."], "수요일 62명에서 금요일 59명으로 줄었어요."],
    ["비 오는 날에 강 옆의 낮은 길과 언덕 위 길이 있어요. 강물이 불어날 때 먼저 잠길 가능성이 큰 곳은 어디일까요?", ["강 옆 낮은 길", "언덕 위 높은 길", "두 길의 높이 차이는 상관없어요"], "강 수면이 높아질 때 주변의 낮은 길이 먼저 잠길 수 있어요."],
    ["정류장에서 다음 버스까지 12분, 탄 뒤 목적지까지 25분이 걸려요. 갈아타지 않는다면 도착까지 몇 분이 필요할까요?", ["37분", "25분", "47분"], "기다리는 12분과 타는 25분을 더해요."],
    ["갑자기 서기 어려운 길에서 자전거를 천천히 몰고 가는 까닭은 무엇일까요?", ["속도가 느리면 멈추는 데 필요한 거리가 대체로 짧아서", "달리는 속도가 빠르면 바퀴를 돌리기 더 어려워서", "속도와 자전거가 멈추는 거리는 무관해서"], "같은 조건에서 자전거의 속도가 느리면 보통 더 짧은 거리에서 멈출 수 있어요."],
    ["철길을 따라 1.2km를 이동한 뒤 시장까지 450m를 걸었어요. 이동한 거리는 모두 몇 m인가요?", ["1650m", "1250m", "570m"], "1.2km는 1200m이고 450m를 더하면 1650m예요."],
    ["동네 안내판에 ‘우회로 600m’라고 쓰여 있어요. 우회로는 어떤 길일까요?", ["막힌 구간을 돌아 지나가는 길", "막힌 구간으로 곧바로 들어가는 길", "원래 길에 붙은 자전거 전용 차선"], "우회로는 통행이 막힌 구간이나 장소를 돌아서 가는 길이에요."],
    ["박물관에서 실제 높이 4m의 옛 건물을 1/20 크기로 만들었어요. 모형의 높이는 얼마일까요?", ["20cm", "2cm", "200cm"], "400cm를 20으로 나누면 20cm예요."],
    ["옛 지도에서 학교 건물 자리에 논이 그려져 있어요. 두 자료로 추측할 수 있는 변화는 무엇일까요?", ["논으로 쓰이던 땅의 이용 방식이 바뀌었어요.", "학교가 그 자리에 항상 존재했어요.", "논의 위치가 지도의 축척 때문에 바뀌었어요."], "같은 장소가 시간에 따라 농지에서 학교 부지로 바뀌었을 수 있어요."],
    ["앞 시장에서는 현금만 받고 뒷 시장에서는 카드도 받아요. 지갑에 현금이 없다면 어디에서 결제할 수 있을까요?", ["카드 결제를 받는 뒷 시장", "현금만 받는 앞 시장", "두 시장 어디서나 항상 가능해요"], "카드를 사용할 계획이라면 카드 결제가 가능한 곳을 찾아야 해요."],
    ["어느 마을이 40가구이고 한 가구에 하나씩 안내지를 나누려 해요. 안내지가 30장뿐이면 몇 장을 더 준비할까요?", ["10장", "20장", "30장"], "필요한 40장에서 이미 있는 30장을 빼면 10장이에요."],
    ["햇빛이 강한 날에도 길 쪽의 그늘이 시각에 따라 움직여요. 그림자의 위치를 이용해 시각을 어림하던 도구는 무엇일까요?", ["해시계", "물시계", "모래시계"], "해시계는 시간에 따라 달라지는 그림자의 위치로 시각을 나타내요."],
    ["모든 길이 연결된 것처럼 보이는 평면 지도에서 실제 오르막길을 피하고 싶어요. 어떤 표시가 있는 지도가 도움이 될까요?", ["땅 높이를 나타낸 등고선", "가게 가격을 표시한 목록", "버스 번호만 색칠한 지도"], "등고선을 통해 높이 차이와 경사가 가파른 곳을 알 수 있어요."],
    ["먼 마을에 같은 날 배달된 우편물도 도착 시각이 달랐어요. 그 까닭을 확인하려면 무엇을 보는 것이 좋을까요?", ["배달 경로와 출발 시각", "봉투 이름을 쓴 펜의 색", "우편물을 받은 사람의 나이"], "출발한 때와 거쳐 온 경로가 도착 시각에 영향을 줄 수 있어요."],
    ["한 교실에서 12명 중 3명이 자전거로 통학하고, 다른 교실에서는 20명 중 5명이 자전거로 통학해요. 어느 쪽의 비율이 높을까요?", ["두 교실의 비율이 같아요.", "12명인 교실이 더 높아요.", "20명인 교실이 더 높아요"], "두 교실 모두 전체의 4분의 1이 자전거로 통학해요."],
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
  const [prompt, choicesBeforeShuffle, explain] = row;
  const options = [...choicesBeforeShuffle];
  for(let i=2;i>0;i--){
    const j=Math.floor(rnd()*(i+1));[options[i],options[j]]=[options[j],options[i]];
  }
  return st.pending = { q: prompt, type: 'choice', options, answer: options.indexOf(choicesBeforeShuffle[0]), explain };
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
