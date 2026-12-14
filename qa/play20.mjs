// Deterministic route bots. Skip UI time, solve with the answer key, no special skills.
import {createSawol} from '../src/house/sawol.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {generateLevel,makeRng} from '../src/maze.js';
import {move} from '../src/physics.js';
import {setupGame,setupGameFrom,pick,answer,tryExit,hurt,progress} from '../src/game.js';
import * as H from '../src/house/layout.js';
import {makeWorld,makeBody,step} from '../src/house/physics.js';
import {buildNav,pathTo,nodeAt,flow} from '../src/house/nav.js';
import {makeChasers,stepChasers,afterHit,backOff} from '../src/house/chaser.js';
import {PROTECT} from '../src/chase-tuning.js';
import {talk} from '../src/house/npc.js';
import * as L from '../src/seoul/layout.js';
import * as S from '../src/seoul/town.js';
import {buildGrid,nearestCell,cellPos,nextCell,gridFlow,stepWalk} from '../src/seoul/move.js';
const pack=JSON.parse(readFileSync(new URL('../data/packs/m5-1-1.json',import.meta.url)));
const key=q=>q.type==='multi'?q.answer.map(String):['order','choice'].includes(q.type)?q.answer:String([].concat(q.answer)[0]);
const dt=1/30;
export function play(theme,seed,diff,pk=pack){
 const attic=theme==='attic',house=theme==='house',lv=attic&&generateLevel(seed),a=attic?null:(house?H:L).arrange(seed);
 const g=attic?setupGame(lv,pk,seed,diff):setupGameFrom(a.spec,pk,seed,diff,{gameTheme:theme,scope:'unit'});
 const encounters=[],occupy={};
 let time=0,hits=0,shield=0,cs=[],c=null,P=null,GRID=null,RND=null;
 const town=S.makeTown();
 function solve(o){
  if(house){backOff(cs,P);shield=Math.max(shield,PROTECT.afterUI)} // 문제 창 열림 → 물러남, 닫은 뒤 보호 (main과 같음)
  if(theme==='seoul'&&c){S.backOff(c,{place:town.place,x:P.x,z:P.z},GRID,RND);shield=Math.max(shield,PROTECT.afterUI)}
  let r=answer(g,o,key(o.question));
  if(r?.next)r=answer(g,o,key(o.question));
  if(r?.review)r=answer(g,o,key(o.review.question));
  assert.ok(r?.ok,o.name);
  if(o.kind==='furniture')assert.ok(pick(g,o));
  if(theme==='seoul')S.onReward(g,o,r);
 }
 function hit(who,where){encounters.push([+time.toFixed(1),who,where]);hits++;shield=PROTECT.afterHit;if(!hurt(g,1))throw Error('하트 소진')}
 function run(){
 if(attic){
  // Room-to-room only: no prop meshes or monster AI in the maze harness.
  let x=lv.start.x*3+1.5,z=lv.start.y*3+1.5;
  const walls=[];
  lv.grid.forEach((w,k)=>{const i=k%lv.size,j=Math.floor(k/lv.size);if(w)walls.push({x0:i,x1:i+1,z0:j,z1:j+1})});
  const grid=buildGrid(walls,lv.size,lv.size,1,.1);
  for(const b of [...g.bundles,{main:g.objects.find(o=>o.kind==='final').id,subs:[]}]){
   const o=g.objects[b.main],goal=nearestCell(grid,o.x,o.y),d=gridFlow(grid,goal);
   let c=nearestCell(grid,x/3,z/3);assert.ok(d[c]>=0);
   while(c!==goal){
    c=nextCell(grid,d,c);assert.ok(c>=0);
    const [tx,tz]=cellPos(grid,c);
    [x,z]=move(lv,x,z,tx*3-x,tz*3-z);assert.ok(Math.hypot(tx*3-x,tz*3-z)<.01);time+=3/5.5;
   }
   for(const i of b.subs)solve(g.objects[i]);if(o.kind!=='final')solve(o);
  }
 }else if(house){
  const W=makeWorld([...H.buildBoxes(),...H.deviceBoxes(a.spec)]),nav=buildNav(W,{r:.07,h:.25,stairs:true});
  const p=P=makeBody(H.START.x,H.START.y,H.START.z);cs=makeChasers(W,a.chasers,makeRng(seed^0x51ed),diff);
  const dog=createSawol(W,cs,makeRng(seed^31));
  function tick(mx,mz,run){
   step(W,p,{mx,mz,run},dt);
   time+=dt;shield-=dt;
   dog.step(dt,p);
   const c=stepChasers(cs,{...p,hidden:H.roomAt(p.x,p.y,p.z)?.safe},dt);
   for(const k of cs){const r=k.type+':'+(H.roomAt(k.x,k.y,k.z)?.id||'stairs');occupy[r]=(occupy[r]||0)+dt}
   if(c&&shield<=0&&process.env.DBG)console.log('  hit',time.toFixed(1),c.type,c.mode,'p',p.x.toFixed(2),p.y.toFixed(1),p.z.toFixed(2));
   if(c&&shield<=0){const room=H.roomAt(p.x,p.y,p.z);if(room?.safe)throw Error('안전한 방에서 피격');afterHit(c,p);hit(c.type,room?.id||'stairs')}
  }
  function walk(x,y,z){
   const route=pathTo(nav,flow(nav,nodeAt(nav,x,y,z,.3)),nodeAt(nav,p.x,p.y,p.z,.3));assert.ok(route);
   for(const n of route.slice(1)){
    for(let t=0;;t++){
     const dx=nav.px[n]-p.x,dz=nav.pz[n]-p.z,d=Math.hypot(dx,dz);if(d<.04&&!p.climb)break;
     assert.ok(t<150,'stuck '+[p.x,p.z]);
     tick(dx/(d||1),dz/(d||1),d>.15);
    }
   }
  }
  for(const b of g.bundles){
   for(const i of [...b.subs,b.main]){const o=g.objects[i];walk(o.x+(o.face?0:.2),o.y,o.z);solve(o)}
  }
  const helper=H.NPCS.find(n=>n.required);walk(...helper.at);talk(helper,g,{});walk(.4,0,7);
 }else{
  const out=L.outdoorBoxes(),p={...L.START,vx:0,vz:0},rnd=makeRng(seed^0x5e01);
  const grids={out:buildGrid(out,68,54,.5,.4)},grid=id=>grids[id]??=buildGrid(L.interiorBoxes(id),L.INTERIORS[id].w,L.INTERIORS[id].d,.25,.4);
  c=S.makeChaser(grids.out,a.chasers[0].at,true,diff);P=p;GRID=grid;RND=rnd;
  const streets=buildGrid(out,68,54,.25,.45);
  function transit(id){
   const from=town.place,before={x:p.x,z:p.z};
   Object.assign(p,id==='out'?S.exit(town):S.enter(town,id),{vx:0,vz:0});
   S.onPlayerMoved(c,from,id,{rnd,grid,at:before});shield=Math.max(shield,id==='out'?S.FOLLOW.protectExit:S.FOLLOW.protect);
  }
  function walk(x,z,range){
   const id=town.place,I=L.INTERIORS[id],boxes=I?L.interiorBoxes(id):out;
   const map=I?buildGrid(boxes,I.w,I.d,.1,.325):streets;
   let goal=nearestCell(map,x,z,2);
   if(I){
    const reachable=gridFlow(map,nearestCell(map,p.x,p.z));
    let best=Infinity;
    for(let n=0;n<reachable.length;n++){
     if(reachable[n]<0)continue;
     const [u,v]=cellPos(map,n),r=Math.hypot(x-u,z-v);
     if(r<best&&L.sameSpace(I,{x:u,z:v},x,z)){goal=n;best=r}
    }
    assert.ok(best<=range,'no approach '+[id,x,z,best])
   }
   const d=gridFlow(map,goal);
   for(let i=0;Math.hypot(p.x-x,p.z-z)>range||(I&&!L.sameSpace(I,p,x,z));i++){
    assert.ok(i<1800,'stuck '+[id,x,z,p.x,p.z]);
    const n=nextCell(map,d,nearestCell(map,p.x,p.z));
    const [tx,tz]=n<0?[x,z]:cellPos(map,n),dx=tx-p.x,dz=tz-p.z,l=Math.hypot(dx,dz)||1;
    stepWalk(boxes,p,{mx:dx/l,mz:dz/l,run:true},dt);time+=dt;shield-=dt;
    const r=c.place+(c.place===town.place?'':'(다른곳)');occupy[r]=(occupy[r]||0)+dt;
    if(S.stepChaser(c,{player:p,rnd,grid},dt)&&shield<=0){if(S.isSafe(town.place))throw Error('안전지대에서 피격');S.sendBack(c,grids.out);hit('mangtae',town.place)}
   }
  }
  const npc=role=>{const n=L.NPCS.find(n=>n.role===role);walk(...n.at,1.6);S.talk(n,g,town)};
  for(const b of g.bundles){
   const I=L.INTERIORS[town.place];walk(I.door,I.d,1.3);transit('out');
   const id=g.objects[b.main].room,door=L.doorOutside(L.byId(id));walk(door.x,door.z,.3);transit(id);
   for(const i of [...b.subs,b.main]){const o=g.objects[i];walk(o.x,o.z,1.25+(o.size?Math.max(...o.size)/2:0));solve(o)}
  }
  npc('ticket');walk(L.TRAIN_DOOR.x,L.TRAIN_DOOR.z,1.4);
 }
 assert.equal(tryExit(g,g.code),'escaped');
 }
 let result='탈출';
 try{run()}catch(e){result=e.message.slice(0,90);if(result!=='하트 소진')console.error(e.stack.slice(0,300))}
 if(process.env.HITS)console.log(theme,seed,diff,JSON.stringify(encounters));
 const gaps=encounters.slice(1).map((e,i)=>e[0]-encounters[i][0]);
 const by=k=>encounters.reduce((m,e)=>(m[e[k]]=(m[e[k]]||0)+1,m),{});
 return {theme,seed,diff,seconds:+time.toFixed(1),hits,...progress(g),result,
  repeat8s:gaps.filter(x=>x<8).length,minGap:gaps.length?Math.min(...gaps):null,
  who:JSON.stringify(by(1)),where:JSON.stringify(by(2)),enters:c?.enters??null,skips:c?.skips??null,
  occupy:Object.fromEntries(Object.entries(occupy).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([k,v])=>[k,Math.round(v)]))};
}
if(import.meta.url===`file://${process.argv[1]}`){ // 직접 실행할 때만 (qa/playtest60.mjs는 play만 가져다 씀)
const SEEDS=[1,7,13,23,31,42,64,97];
// RUN="house:501:easy,seoul:502:mid" → 그 판만 자세히 (피격 시각·추격자·장소)
if(process.env.RUN){
 const rs=process.env.RUN.split(',').map(x=>{const [t,s,d]=x.split(':');return play(t,+s,d)});
 for(const r of rs)console.log([r.theme,r.seed,r.diff,r.result,r.seconds+'초','피격 '+r.hits,'8초 안 재피격 '+r.repeat8s,r.where,'진입 '+(r.enters??'-'),'안 따라옴 '+(r.skips??'-')].join(' | '));
 process.exit(rs.some(r=>!['탈출','하트 소진'].includes(r.result))?1:0);
}
const rows=['attic','house','seoul'].flatMap(theme=>SEEDS.slice(0,theme==='attic'?4:8).map((s,i)=>play(theme,s,['easy','mid','hard'][i%3])));
console.table(rows.map(({occupy,...r})=>r));
if(process.env.OCC)for(const r of rows)if(r.theme!=='attic')console.log(r.theme,r.seed,JSON.stringify(r.occupy));
// 추가: 같은 시드를 세 난이도 모두 + 새 시드 (EXTRA=1)
if(process.env.EXTRA){
 const extra=['house','seoul'].flatMap(theme=>[...SEEDS,...Array.from({length:+(process.env.EXTRA)>1?+process.env.EXTRA:4},(_,i)=>101*(i+1))].flatMap(s=>['easy','mid','hard'].map(d=>play(theme,s,d))));
 const sum={};for(const r of extra){const k=r.theme+' '+r.diff,o=(sum[k]??={runs:0,escape:0,hits:0,repeat8s:0,seconds:0,enters:0,skips:0});o.runs++;o.escape+=r.result==='탈출';o.hits+=r.hits;for(const [w,n] of Object.entries(JSON.parse(r.who)))o['by_'+w]=(o['by_'+w]||0)+n;if(process.env.WHERE)for(const [w,n] of Object.entries(JSON.parse(r.where)))o['@'+w]=(o['@'+w]||0)+n;o.repeat8s+=r.repeat8s;o.seconds+=r.seconds;o.enters+=r.enters||0;o.skips+=r.skips||0}
 for(const o of Object.values(sum)){o.hitsAvg=+(o.hits/o.runs).toFixed(2);o.secAvg=Math.round(o.seconds/o.runs);delete o.seconds}
 console.table(sum);
 if(extra.some(r=>!['탈출','하트 소진'].includes(r.result)))process.exitCode=1;
}
if(rows.some(r=>!['탈출','하트 소진'].includes(r.result)))process.exitCode=1;
}
