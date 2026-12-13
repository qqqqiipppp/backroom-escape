// Deterministic route bots. Skip UI time, solve with the answer key, no special skills.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {generateLevel,makeRng} from '../src/maze.js';
import {move} from '../src/physics.js';
import {setupGame,setupGameFrom,pick,answer,tryExit,hurt,progress} from '../src/game.js';
import * as H from '../src/house/layout.js';
import {makeWorld,makeBody,step} from '../src/house/physics.js';
import {buildNav,pathTo,nodeAt,flow} from '../src/house/nav.js';
import {makeChasers,stepChasers,sendBack} from '../src/house/chaser.js';
import {talk} from '../src/house/npc.js';
import * as L from '../src/seoul/layout.js';
import * as S from '../src/seoul/town.js';
import {buildGrid,nearestCell,cellPos,nextCell,gridFlow,stepWalk} from '../src/seoul/move.js';
const pack=JSON.parse(readFileSync(new URL('../data/packs/m5-1-1.json',import.meta.url)));
const key=q=>q.type==='multi'?q.answer.map(String):['order','choice'].includes(q.type)?q.answer:String([].concat(q.answer)[0]);
const dt=1/30;
function play(theme,seed,diff){
 const attic=theme==='attic',house=theme==='house',lv=attic&&generateLevel(seed),a=attic?null:(house?H:L).arrange(seed);
 const g=attic?setupGame(lv,pack,seed,diff):setupGameFrom(a.spec,pack,seed,diff,{gameTheme:theme,scope:'unit'});
 const encounters=[];
 let time=0,hits=0,shield=0;
 const town=S.makeTown();
 function solve(o){
  if(house)shield=Math.max(shield,1.5);
  let r=answer(g,o,key(o.question));
  if(r?.next)r=answer(g,o,key(o.question));
  if(r?.review)r=answer(g,o,key(o.review.question));
  assert.ok(r?.ok,o.name);
  if(o.kind==='furniture')assert.ok(pick(g,o));
  if(theme==='seoul')S.onReward(g,o,r);
 }
 function hit(who,where){encounters.push([Math.round(time),who,where]);hits++;shield=2;if(!hurt(g,1))throw Error('하트 소진')}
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
  const p=makeBody(H.START.x,H.START.y,H.START.z),cs=makeChasers(W,a.chasers,makeRng(seed^0x51ed));
  function walk(x,y,z){
   const route=pathTo(nav,flow(nav,nodeAt(nav,x,y,z,.3)),nodeAt(nav,p.x,p.y,p.z,.3));assert.ok(route);
   for(const n of route.slice(1)){
    for(let t=0;;t++){
     const dx=nav.px[n]-p.x,dz=nav.pz[n]-p.z,d=Math.hypot(dx,dz);if(d<.04&&!p.climb)break;
     assert.ok(t<150,'stuck '+[p.x,p.z]);
     step(W,p,{mx:dx/(d||1),mz:dz/(d||1),run:d>.15},dt);
     time+=dt;shield-=dt;
     const c=stepChasers(cs,{...p,hidden:H.roomAt(p.x,p.y,p.z)?.safe},dt);
     if(c&&shield<=0){sendBack(c);hit(c.type,H.roomAt(p.x,p.y,p.z)?.id||'stairs')}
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
  const c=S.makeChaser(grids.out,a.chasers[0].at,true);
  const streets=buildGrid(out,68,54,.25,.45);
  function transit(id){
   const from=town.place;
   Object.assign(p,id==='out'?S.exit(town):S.enter(town,id),{vx:0,vz:0});
   S.onPlayerMoved(c,from,id);shield=Math.max(shield,S.FOLLOW.protect);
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
    if(S.stepChaser(c,{player:p,rnd,grid},dt)&&shield<=0){S.sendBack(c,grids.out);hit('mangtae',town.place)}
   }
  }
  const npc=role=>{const n=L.NPCS.find(n=>n.role===role);walk(...n.at,1.6);S.talk(n,g,town)};
  for(const b of g.bundles){
   const I=L.INTERIORS[town.place];walk(I.door,I.d,1.3);transit('out');
   const id=g.objects[b.main].room,door=L.doorOutside(L.byId(id));walk(door.x,door.z,.3);transit(id);
   if(id==='photo')npc('photo');
   for(const i of [...b.subs,b.main]){const o=g.objects[i];walk(o.x,o.z,1.25+(o.size?Math.max(...o.size)/2:0));solve(o)}
  }
  npc('ticket');walk(L.TRAIN_DOOR.x,L.TRAIN_DOOR.z,1.4);
 }
 assert.equal(tryExit(g,g.code),'escaped');
 }
 let result='탈출';
 try{run()}catch(e){result=e.message.slice(0,90);if(result!=='하트 소진')console.error(e.stack.slice(0,300))}
 if(process.env.HITS)console.log(theme,seed,JSON.stringify(encounters));
 return {theme,seed,diff,seconds:+time.toFixed(1),hits,...progress(g),result};
}
const rows=['attic','house','seoul'].flatMap(theme=>[1,7,13,23,31,42,64,97].slice(0,theme==='attic'?4:8).map((s,i)=>play(theme,s,['easy','mid','hard'][i%3])));
console.table(rows);
if(rows.some(r=>!['탈출','하트 소진'].includes(r.result)))process.exitCode=1;
