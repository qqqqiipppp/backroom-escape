import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { INTERIORS, interiorSpawn, interiorBoxes, NPCS, sameSpace, TRAIN_DOOR } from '../src/seoul/layout.js';
import { buildGrid, nearestCell, gridFlow, cellPos, WALK } from '../src/seoul/move.js';

function glb(path) {
  const bin = readFileSync(new URL('../assets/' + path + '.glb', import.meta.url));
  assert.equal(bin.toString('ascii',0,4), 'glTF', path);
  assert.equal(bin.readUInt32LE(8), bin.length, path);
  const data = JSON.parse(bin.toString('utf8',20,20 + bin.readUInt32LE(12)));
  assert.ok(data.meshes?.length, path);
  return data.nodes;
}

test('서울 3D 건물별 조작 대상과 기차 문이 실제로 존재한다', () => {
  glb('seoul/seoul-town');
  for (const room of Object.values(INTERIORS)) {
    const nodes = glb('seoul/' + room.model);
    const target = nodes.find(n => n.name === room.action);
    assert.ok(target?.extras?.axis && Number.isFinite(target.extras.angle), room.model);
    if (room.train) assert.ok(nodes.some(n => n.name === 'TrainDoor'));
  }
});

test('각 실내의 모든 후보 위치를 같은 공간에서 조사할 수 있다', () => {
  for (const [id,r] of Object.entries(INTERIORS)) {
    const g = buildGrid(interiorBoxes(id), r.w, r.d, .08, WALK.r);
    const start = interiorSpawn(id);
    const distances = gridFlow(g, nearestCell(g,start.x,start.z));
    function check(x,z,range,label) {
      assert.ok(distances.some((d,i) => {
        if (d < 0) return false;
        const [a,b] = cellPos(g,i);
        return Math.hypot(a-x,b-z) < range && sameSpace(r,{x:a,z:b},x,z);
      }), id+' '+label);
    }
    for (const [x,z,name,size] of r.subs) check(x,z,1.4+Math.max(size[0],size[1])/2,name);
    for (const [x,z] of r.mains) check(x,z,1.4,r.mainName);
    for (const n of NPCS.filter(n => n.place === id)) check(...n.at,2,n.label);
    if (r.train) check(TRAIN_DOOR.x, TRAIN_DOOR.z,1.6,'기차 문');
  }
});

test('집 7곳에서 가져온 모형과 두 테마의 배역이 들어 있다', () => {
  const nodes = glb('house/furniture');
  for (const name of ['ToyChest','Vanity','MediaStand','Tub','Fridge','Machines','PetFlap']) {
    assert.ok(nodes.some(n => n.name === name),name);
  }
  for (const name of ['woody','lisa','cosmo','wanda','stationer','wisp','granny','vicky','american-roach','sawol','eve','mangtae','briquette','collector','chef','doctor','parent','photo','ticket']) glb('cast/'+name);
});
