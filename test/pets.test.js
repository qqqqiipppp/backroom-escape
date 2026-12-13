import test from 'node:test';
import assert from 'node:assert/strict';
import {petMotion,housePetGrid} from '../src/art/pets.js';
import {makeWorld} from '../src/house/physics.js';
import {buildBoxes,deviceBoxes,arrange} from '../src/house/layout.js';
import {byId,outdoorBoxes,doorOutside,CHASERS} from '../src/seoul/layout.js';
import {buildGrid,gridAt} from '../src/seoul/move.js';
import {stepChaser,onPlayerMoved,makeChaser} from '../src/seoul/town.js';
import {makeRng} from '../src/maze.js';
const outside=buildGrid(outdoorBoxes(),68,54,.5,.4);
test('망태할배는 첫 외출 전 집에 접근하지 않고 외출 후 10초 대기한다',()=>{
 for (const at of CHASERS[0].spawns) {
  const c=makeChaser(outside,at,true),home=doorOutside(byId('home'));
  const ctx={player:{place:'home'},rnd:makeRng(13),grid:()=>outside};
  for(let i=0;i<1800;i++)stepChaser(c,ctx,.1);
  assert.ok(Math.hypot(c.x-home.x,c.z-home.z)>15);
  onPlayerMoved(c,'home','out');
  ctx.player={place:'out',x:c.x,z:c.z};
  for(let i=0;i<100;i++)assert.equal(stepChaser(c,ctx,.1),false);
  for(let i=0;i<3;i++)stepChaser(c,ctx,.1);
  assert.equal(c.mode,'chase');
  onPlayerMoved(c,'out','home');onPlayerMoved(c,'home','out');
  assert.equal(c.grace,0);
 }
});
for(const dog of [true,false]) test((dog?'사월이':'이브')+' 이동, 휴식, 따라오기와 정지',()=>{
 const grid=dog?housePetGrid(makeWorld([...buildBoxes(),...deviceBoxes(arrange(7).spec)])):outside;
 const pet=petMotion(grid,dog,makeRng(7)),states=new Set();
 for(let i=0;i<3000;i++){
  const before=[pet.x,pet.z];pet.step(.05);states.add(pet.pose);
  assert.ok(Math.hypot(pet.x-before[0],pet.z-before[1])<.13);
  assert.ok(grid.pass[gridAt(grid,pet.x,pet.z)]);
 }
 for(const pose of dog?['walk','sniff','nap']:['walk','watch','groom'])assert.ok(states.has(pose));
 const other=petMotion(grid,dog,makeRng(7));
 for(let i=0;i<80;i++){other.step(.05,{x:other.x+1.5,z:other.z});states.add(other.pose)}
 assert.ok(states.has('play'));
 const x=other.x;other.step(0);assert.equal(other.x,x);
});
