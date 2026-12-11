import test from 'node:test';
import assert from 'node:assert/strict';
import { createOtterWalk } from '../src/otter-walk.js';

function corridor() {
  const size = 9;
  const rooms = [{door:{x:0,y:4,dx:1,dy:0}}];
  const ok = new Uint8Array(size * size);
  for (let x = 1; x < 8; x++) ok[4 * size + x] = 1;
  const lv = {size, rooms};
  return {lv, ok};
}

function headOn() {
  const {lv, ok} = corridor();
  const otter = createOtterWalk(lv, ok, 7, 39);
  Object.assign(otter.walk, {cell:39,next:40,along:.60,x:11.1,z:13.5,yaw:Math.PI/2});
  return {otter, ok, player:{x:13.2,z:13.5}};
}

test('해달은 서로 정면으로 마주치면 같은 자리에서 방향을 바꾸고 달아난다', () => {
  const {otter, player} = headOn();
  const start = otter.walk.x;
  otter.update(.05, player, {x:-1,z:0});
  assert.equal(otter.fleeing, true);
  assert.ok(Math.abs(otter.walk.x - (start - .05*2.25)) < 1e-7);
  for (let i=0;i<19;i++) otter.update(.05, player, {x:-1,z:0});
  assert.ok(otter.walk.x < start - 1.8);
});

test('플레이어가 옆이나 뒤를 보고 있거나 해달 뒤에 있으면 도망가지 않는다', () => {
  for (const [position, forward] of [
    [{x:13.2,z:13.5}, {x:0,z:1}],
    [{x:13.2,z:13.5}, {x:1,z:0}],
    [{x:8.5,z:13.5}, {x:1,z:0}],
  ]) {
    const {otter} = headOn();
    otter.update(.05, position, forward);
    assert.equal(otter.fleeing, false);
  }
});

test('복도 모서리에 가려 정면에서 바라보더라도 도망가지 않는다', () => {
  const {lv, ok} = corridor();
  ok[4 * lv.size + 3] = 0;
  ok[5 * lv.size + 3] = 1;
  const otter = createOtterWalk(lv,ok,2,48);
  Object.assign(otter.walk, {cell:48,next:-1,along:0,x:11.7,z:15.1,yaw:Math.PI*.67});
  otter.update(.05, {x:12.2,z:14.7}, {x:-.5,z:.4});
  assert.equal(otter.fleeing, false);
});

test('도망길이 막히면 복도 끝에서 멈추고 플레이어 쪽으로 되돌아가지 않는다', () => {
  const {otter, ok, player} = headOn();
  ok[37] = ok[38] = 0;
  for(let i=0;i<50;i++) otter.update(.05, player, {x:-1,z:0});
  assert.equal(otter.fleeing, true);
  assert.equal(otter.walk.x,10.5);
});
