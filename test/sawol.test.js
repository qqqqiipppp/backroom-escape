import test from 'node:test';
import assert from 'node:assert/strict';
import {makeWorld} from '../src/house/physics.js';
import {buildBoxes,deviceBoxes,arrange,LEVELS} from '../src/house/layout.js';
import {makeChasers,backOff,stepChasers} from '../src/house/chaser.js';
import {makeRng} from '../src/maze.js';
import {createSawol} from '../src/house/sawol.js';

function setup(seed, list=[]) {
  const wd=makeWorld([...buildBoxes(),...deviceBoxes(arrange(seed).spec)]);
  const enemies=makeChasers(wd,list,makeRng(seed),'mid'), events=[];
  const dog=createSawol(wd,enemies,makeRng(seed^31),e=>events.push(e));
  return {dog,enemies,events};
}
test('사월이는 계단으로 지상과 2층, 지하를 연속 이동한다',()=>{
  for(const seed of [1,7,13,31,97]){
    const {dog}=setup(seed), floors=new Set();
    for(let i=0;i<3600;i++){
      const {x,y,z}=dog;
      dog.step(.05);
      assert.ok(Math.hypot(dog.x-x,dog.y-y,dog.z-z)<=.043);
      floors.add(Math.round(dog.y*10)/10);
    }
    for(const y of Object.values(LEVELS))assert.ok(floors.has(y),seed+' 층 '+y);
  }
});
test('사월이는 짖으며 바퀴벌레에 접근하고, 8초 동안 해당 개체만 물러난다',()=>{
  const {dog,enemies,events}=setup(7,['small','large'].map(type=>({type,level:'G',at:[3.4,7.15]})));
  const [bug,vicky]=enemies;
  dog.step(0);assert.equal(events.length,0);
  dog.step(.05);assert.equal(dog.pose,'play');
  for(let i=0;i<50&&!bug.retreatT;i++)dog.step(.05);
  assert.deepEqual(events,['bark','clear']);
  assert.equal(bug.retreatT,8);assert.equal(vicky.retreatT,0);
  backOff([bug],dog);assert.equal(bug.retreatT,8);
  for(let i=0;i<79;i++)assert.equal(stepChasers([bug],{x:bug.x,y:bug.y,z:bug.z},.1),null);
  assert.ok(bug.retreatT>0);
  assert.ok(Math.hypot(bug.x-dog.x,bug.z-dog.z)>.78);
  stepChasers([bug],dog,.11);
  assert.equal(bug.retreatT,0);
});

test('다른 층의 바퀴벌레와 바로 앞의 비키는 쫓지 않는다',()=>{
  const {dog,enemies,events}=setup(7,[{type:'small',level:'U',at:[6,5]},{type:'large',level:'G',at:[2.5,7]}]);
  Object.assign(enemies[0],{x:dog.x,z:dog.z});
  for(let i=0;i<20;i++)dog.step(.05);
  assert.deepEqual(events,[]);
  assert.ok(enemies.every(c=>c.retreatT===0));
});
