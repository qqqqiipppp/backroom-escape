import test from 'node:test';
import assert from 'node:assert/strict';
import {Group} from '../vendor/three/three.module.js';
import {makeMotion, poseChaser} from '../src/art/motion.js';
import {animatePet} from '../src/art/pets.js';

function rig(name, parts) {
  const root=new Group(), model=new Group();
  root.name=name;
  root.add(model);
  for(const name of parts.split(' ')){
    const part=new Group();
    part.name=name;
    part.position.y=.25;
    model.add(part);
  }
  return root;
}
const petParts='Head Body Tail EarL EarR FrontL FrontR HindL HindR';
function snapshot(root){
  root.updateMatrixWorld();
  return root.children[0].children.flatMap(p=>p.matrixWorld.toArray());
}

test('Eve reacts to visual state, freezes on pause and relaxes without scale drift',()=>{
  const root=rig('eve',petParts);
  const update=animatePet(root,{x:2,z:3,yaw:1},()=>.5);
  for(let i=0;i<60;i++)update(1/60,{state:'hiss'});
  const tail=root.getObjectByName('Tail');
  assert.ok(tail.scale.y>1.2);
  const frozen=snapshot(root);
  update(0,{state:'sit'});
  assert.deepEqual(snapshot(root),frozen);
  for(const pose of ['sit','loaf','groom','pet','follow','distract','watch']){
    for(let i=0;i<40;i++)update(1/30,{state:pose});
    assert.ok(snapshot(root).every(Number.isFinite));
  }
  assert.ok(Math.abs(tail.scale.y-1)<1e-6);
  assert.deepEqual(root.position.toArray(),[2,.5,3]);
});

test('distance-driven gait preserves world transform and ignores teleports',()=>{
  const root=rig('sawol',petParts), tick=makeMotion(root);
  tick(.02,'walk');
  root.position.x=8;
  tick(.02,'walk');
  const leg=root.getObjectByName('HindL');
  assert.equal(Math.abs(leg.rotation.x),0);
  root.position.x+=.04;
  tick(.02,'walk');
  assert.ok(Math.abs(leg.rotation.x)>.01);
  assert.equal(root.position.x,8.04);
});

test('pursuit poses leave frozen navigation data intact on both maps',()=>{
  for(const [key,type,extra] of [['g','vicky','Ponytail'],['mesh','mangtae','Basket']]){
    const root=rig(type,'Head Torso ArmL ArmR LegL LegR '+extra);
    const c=Object.freeze({[key]:root,x:2,z:2,mode:'chase'});
    for(let i=0;i<40;i++)poseChaser(c,.025,{x:2,z:2.3});
    assert.ok(root.getObjectByName('ArmL').rotation.x<-.7);
    assert.ok(snapshot(root).every(Number.isFinite));
  }
});

test('Eve springs once when intercepting and lands without moving the world root',()=>{
  const root=rig('eve',petParts), update=animatePet(root,{x:2,z:3,yaw:0},()=>0);
  const body=root.getObjectByName('Body'),y=body.position.y;
  for(let i=0;i<13;i++)update(1/60,{state:'distract'});
  assert.ok(body.position.y>y+.19);
  for(let i=0;i<30;i++)update(1/60,{state:'distract'});
  assert.ok(Math.abs(body.position.y-y)<.01);
  assert.equal(root.position.y,0);
});
