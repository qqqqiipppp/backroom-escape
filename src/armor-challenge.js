import { WALL } from './maze.js';
import { doorOutside, flowField } from './monster.js';
import { CELL } from './physics.js';

const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function armorPosition(lv, corridor, creatures) {
  const n = lv.size, entrances = lv.rooms.map(doorOutside), [start, firstClue] = entrances;
  const fromStart = flowField(lv, corridor, start.x, start.y);
  const fromClue = firstClue && flowField(lv, corridor, firstClue.x, firstClue.y);
  const clueDistance = firstClue ? fromStart[firstClue.y * n + firstClue.x] : Infinity;
  const doors = new Set(entrances.map(({ x, y }) => y * n + x));
  const used = new Set([...creatures.webs, ...creatures.dusts, ...creatures.quiz].map(({ cell }) => cell));

  let spot = null, best = Infinity;
  for (const [i, distance] of fromStart.entries()) {
    if (!Number.isFinite(distance) || doors.has(i) || used.has(i)) continue;
    const x = i % n, z = Math.floor(i / n);
    const wall = DIRECTIONS.find(([dx, dz]) => lv.grid[(z + dz) * n + x + dx] === WALL);
    if (!wall) continue;
    // 첫 단서 방으로 가는 길을 우선하되 출발 직후의 복도는 피한다.
    const onRoute = Number.isFinite(clueDistance) && distance + fromClue[i] === clueDistance;
    const score = Math.abs(distance - 11) + (distance < 8 ? 30 : 0) + (onRoute ? 0 : 3);
    if (score >= best) continue;
    const [dx, dz] = wall;
    best = score;
    spot = { cell: i, x: (x + 0.5) * CELL + dx * 0.98, z: (z + 0.5) * CELL + dz * 0.98,
      yaw: Math.atan2(-dx, -dz) };
  }
  return spot;
}

// 과학, 사회·문화, 수학·생활에서 한 문제씩 뽑는다. 보기의 첫 항목은 섞기 전의 정답이다.
const BANKS = [
  [
    ['찬 물이 담긴 컵의 바깥에 물방울이 맺혔어요. 이 물방울은 어디에서 왔을까요?', ['공기 속 수증기', '컵 안의 물', '컵의 재료']],
    ['달이 밤하늘에서 밝게 보이는 까닭은 무엇일까요?', ['햇빛을 반사하기 때문에', '달이 스스로 빛을 내기 때문에', '지구의 가로등이 비치기 때문에']],
    ['소리가 전해질 수 없는 곳은 어디일까요?', ['공기도 물질도 없는 진공', '물로 가득 찬 수조', '공기가 있는 교실']],
    ['자석에 끌리는 물체는 무엇일까요?', ['철 클립', '고무줄', '나무젓가락']],
    ['풀, 메뚜기, 개구리로 이루어진 먹이 사슬에서 생산자는 무엇일까요?', ['풀', '메뚜기', '개구리']],
    ['지구가 태양의 둘레를 한 바퀴 도는 데 걸리는 시간은 약 얼마일까요?', ['1년', '한 달', '하루']],
    ['비가 그친 뒤 물웅덩이의 물이 수증기로 바뀌는 현상은 무엇일까요?', ['증발', '응결', '얼음이 녹는 현상']],
    ['대부분의 식물이 햇빛을 이용해 스스로 양분을 만드는 곳은 어디일까요?', ['잎', '뿌리', '꽃잎']],
  ],
  [
    ['훈민정음을 만든 조선의 임금은 누구일까요?', ['세종', '정조', '태조']],
    ['우리나라에서는 10월 9일을 어떤 날로 기념할까요?', ['한글날', '광복절', '개천절']],
    ['올림픽을 상징하는 오륜기에는 고리가 몇 개 있을까요?', ['5개', '4개', '6개']],
    ['지도에서 방위를 표시할 때, 북쪽의 반대 방향은 어디일까요?', ['남쪽', '동쪽', '서쪽']],
    ['시의 행정을 맡도록 주민이 선거에서 뽑는 사람은 누구일까요?', ['시장', '경찰서장', '교육부 장관']],
    ['옛날에 시간을 알아보기 위해 그림자의 위치를 이용한 도구는 무엇일까요?', ['해시계', '나침반', '온도계']],
    ['지도에서 실제 거리를 일정하게 줄인 비율을 무엇이라고 할까요?', ['축척', '방위', '지도 기호']],
    ['지구를 북반구와 남반구로 나누는 가상의 선은 무엇일까요?', ['적도', '본초 자오선', '날짜 변경선']],
  ],
  [
    ['1L짜리 물병을 가득 채우려면 물이 몇 mL 필요할까요?', ['1,000mL', '100mL', '10,000mL']],
    ['오후 2시 40분부터 35분이 지나면 몇 시 몇 분일까요?', ['오후 3시 15분', '오후 3시 5분', '오후 3시 25분']],
    ['20장의 카드 중 4분의 1은 몇 장일까요?', ['5장', '4장', '8장']],
    ['가로가 7cm, 세로가 4cm인 직사각형의 넓이는 얼마일까요?', ['28㎠', '11㎠', '22㎠']],
    ['학교에서 집까지의 거리가 1.5km예요. 몇 m일까요?', ['1,500m', '150m', '15,000m']],
    ['2kg짜리 쌀에서 500g을 덜어 내면 몇 g이 남을까요?', ['1,500g', '500g', '2,500g']],
    ['윤년에는 2월이 며칠까지 있을까요?', ['29일', '28일', '30일']],
    ['화씨 대신 우리나라에서 흔히 쓰는 온도 단위 기호는 무엇일까요?', ['℃', 'cm', 'kg']],
  ],
];

function shuffled(items, random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function armorQuestions(previous = [], random = Math.random) {
  return shuffled(BANKS.map((bank, category) => {
    const questionId = i => [category, i].join('-');
    const available = bank.map((_, i) => i).filter(i => !previous.includes(questionId(i)));
    const i = available[Math.floor(random() * available.length)];
    const [q, choices] = bank[i], options = shuffled(choices, random);
    return { id: questionId(i), q, options, type: 'choice', answer: options.indexOf(choices[0]) };
  }), random);
}
