// 서울 NPC 역할 교정 (12-14): 리어카 아저씨 자전거 퀴즈 · 할머니 안내 · 문방구 길 안내 · 간호사 · 중국집 배달원 · 매표원 · 사진사 없음
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setupGameFrom, answer, pick, progress, tryExit, clues } from '../src/game.js';
import { isCorrect } from '../src/questions.js';
import { arrange, NPCS, byId } from '../src/seoul/layout.js';
import { makeTown, talk, nextTrivia, answerTrivia, progressHint, whereIs, pieces, onReward } from '../src/seoul/town.js';
import { neighborsOutside } from '../src/seoul/street.js';
import { makeRng } from '../src/maze.js';

const pack = JSON.parse(readFileSync(new URL('../data/packs/m5-1-1.json', import.meta.url)));
const mk = seed => { const a = arrange(seed); return setupGameFrom(a.spec, pack, seed, 'mid', { gameTheme: 'seoul', scope: 'unit' }); };
const key = q => q.type === 'multi' ? q.answer.map(String) : ['order', 'choice'].includes(q.type) ? q.answer : String([].concat(q.answer)[0]);
const role = r => NPCS.find(n => n.role === r) || neighborsOutside.find(n => n.role === r);

test('배치: 사진사 없음, 고물상=자전거 퀴즈, 할머니=안내, 문방구=길 안내, 간호사=치료, 배달원=철가방, 매표원=발권', () => {
  assert.ok(!NPCS.some(n => n.role === 'photo' || n.place === 'photo'), '사진관 NPC 없음');
  assert.equal(role('bikeQuiz').id, 'collector');
  assert.deepEqual(['grocer', 'guide', 'doctor', 'cook', 'ticket'], ['bikeInfo', 'guide', 'heal', 'tiffin', 'ticket'].map(r => role(r).id));
  assert.deepEqual(['store', 'stationery', 'hospital', 'chinese', 'station'], ['bikeInfo', 'guide', 'heal', 'tiffin', 'ticket'].map(r => role(r).place));
});

for(const id of ['collector','doctor'])test(id+' 정답 누적, 오답 후 교체, 3개 보상 1회',()=>{
  const g=mk(3),t=makeTown(),rnd=makeRng(42),npc=role(id==='doctor'?'heal':'bikeQuiz');
  g.hearts=3;
  const before=progress(g),wrong=g.wrong;
  assert.ok(talk(npc,g,t).offer);
  for(const correct of [true,false,true,true]){
    const q=nextTrivia(t,id,rnd);
    assert.notEqual(q.q,t.npc[id].last);
    assert.equal(nextTrivia(t,id,rnd),q);
    assert.equal(g.hearts,3);assert.equal(t.bike.owned,false);
    const result=answerTrivia(t,g,id,q,correct?q.answer:(q.answer+1)%3);
    assert.equal(answerTrivia(t,g,id,q,q.answer),'done');
    if(!correct){assert.equal(result,'wrong');assert.equal(t.npc[id].solved.length,1)}
  }
  assert.equal(t.bike.owned,id==='collector');
  assert.equal(g.hearts,id==='doctor'?4:3);
  assert.equal(talk(npc,g,t).offer,undefined);
  assert.equal(g.wrong,wrong);assert.deepEqual(progress(g),before);
});
test('두 상식 퀴즈의 누적 정답은 독립적이며 오답으로 문제가 소진되지 않는다',()=>{
 const g=mk(1), t=makeTown(),r=makeRng(5);g.hearts=2;
 for(const id of ['collector','doctor']){
   for(let i=0;i<26;i++){
     const q=nextTrivia(t,id,r);assert.notEqual(q.q,t.npc[id].last);
     answerTrivia(t,g,id,q,i===0?q.answer:-1);
   }
   assert.equal(t.npc[id].solved.length,1);
 }
 assert.equal(g.hearts,2);assert.equal(t.bike.owned,false);
});
test('구멍가게 할머니: 자전거를 주지 않고 리어카 아저씨를 안내, 자전거가 있으면 생활 힌트', () => {
  const g = mk(1), town = makeTown(), gr = role('bikeInfo');
  for (let i = 0; i < 3; i++) assert.match(talk(gr, g, town).text, /리어카 아저씨/);
  assert.equal(town.bike.owned, false, '할머니는 자전거를 주지 않음');
  town.bike.owned = true;
  const a = talk(gr, g, town).text, b = talk(gr, g, town).text;
  assert.doesNotMatch(a, /리어카 아저씨에게/); assert.notEqual(a, b, '힌트가 바뀜');
});

test('문방구 주인: 길 안내 + 주요 건물 방향 + 진행에 맞는 힌트', () => {
  const g = mk(4), town = makeTown(), gd = role('guide');
  const t0 = talk(gd, g, town).text;
  assert.match(t0, /기차역/); assert.match(t0, /국민학교/); assert.match(t0, /지도에서/);
  const f = g.objects.find(o => o.kind === 'furniture'); f.solved = true;
  assert.match(talk(gd, g, town).text, new RegExp(f.item), '두고 온 재료를 먼저 알려 줌');
  for (const o of g.objects) { o.solved = true; o.picked = true; }
  assert.match(progressHint(g, town), /기차역/);
  assert.match(whereIs('station'), /오른쪽/); assert.match(whereIs('school'), /왼쪽/);
});

test('간호사: 하트가 가득이면 쓰지 않고, 다쳤을 때 한 판에 한 번 1개 회복', () => {
  const g = mk(1), town = makeTown(), d = role('heal');
  assert.match(talk(d, g, town).text, /다친 데는 없/); assert.equal(g.hearts, 5); assert.equal(g.shield, 0, '가득일 때 쉴드도 안 씀');
  g.hearts = 3; assert.equal(talk(d,g,town).offer,'healQuiz');
  for(let i=0;i<3;i++){const q=nextTrivia(town,'doctor',makeRng(i));answerTrivia(town,g,'doctor',q,q.answer)}
  assert.equal(g.hearts,4);
  g.hearts = 2; assert.match(talk(d, g, town).text, /끝났/); assert.equal(g.hearts, 2, '두 번째는 회복 없음');
});

test('사진사 없이 사진관 재료·문제만으로 조각을 얻고 탈출까지 (선택 NPC·선택 아이템 없이)', () => {
  const g = mk(12), town = makeTown();
  for (const b of g.bundles) {
    for (const id of [...b.subs, b.main]) {
      const o = g.objects[id];
      let r = answer(g, o, key(o.question)); if (r?.next) r = answer(g, o, key(o.question)); if (r?.review) r = answer(g, o, key(o.review.question));
      assert.ok(r?.ok, o.name); if (o.kind === 'furniture') pick(g, o); onReward(g, o, r);
    }
  }
  assert.ok(g.objects.find(o => o.room === 'photo' && o.kind === 'clue').solved);
  assert.equal(pieces(g), clues(g).length);
  talk(role('ticket'), g, town); assert.equal(tryExit(g), 'escaped');
  assert.equal(town.bike.owned, false); assert.equal(town.tiffin.owned, false);
});

test('매표원: 서로 다른 조각 8개 + 승차 준비가 있어야 발권', () => {
  const g = mk(2), town = makeTown(), t = role('ticket');
  assert.match(talk(t, g, town).text, /8개/); assert.ok(!g.flags.has('npc'));
  for (const o of clues(g)) o.solved = true;
  assert.match(talk(t, g, town).text, /서류함/); assert.ok(!g.flags.has('npc'));
  g.flags.add('finalPrep'); talk(t, g, town); assert.ok(g.flags.has('npc'));
});

test('상식 퀴즈는 18문항을 먼저 소진하고 정답과 직전 5문항을 건너뛴다',()=>{
  for(const id of ['doctor','collector']){
    const t=makeTown(),g=mk(1),history=[],rnd=makeRng(8);
    for(let i=0;i<80;i++){
      const q=nextTrivia(t,id,rnd);
      assert.ok(!history.slice(-5).includes(q.q));
      if(i>=2)assert.ok(!history.slice(0,2).includes(q.q));
      history.push(q.q);
      answerTrivia(t,g,id,q,i<2?q.answer:-1);
    }
    assert.equal(new Set(history.slice(0,18)).size,18);
    assert.equal(new Set(history).size,18);
  }
});
