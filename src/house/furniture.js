// 원래 충돌 상자에 맞춰 각 방에서 가져온 소품을 배치한다.
// 조명과 꼭짓점 색상이 이미 구워져 있으므로 bakeStatic을 한 번 더 적용하지 않는다.
import * as T from 'three';
import { loadModel } from '../art/models.js';

export async function installFurniture(scene, petDoor) {
  const src = (await loadModel('house/furniture')).scene;
  const props = new T.Group();
  props.name = 'houseProps';
  scene.add(props);
  function fit(names, yaw, size, at, parent = props) {
    const model = new T.Group();
    for (const name of names) model.add(src.getObjectByName(name).clone());
    model.rotation.y = yaw;
    const bounds = new T.Box3().setFromObject(model, true);
    const center = bounds.getCenter(new T.Vector3());
    model.position.set(-center.x, -bounds.min.y, -center.z);
    const g = new T.Group();
    g.name = names[0];
    g.scale.fromArray(size).divide(bounds.getSize(new T.Vector3()));
    g.position.fromArray(at);
    g.add(model);
    parent.add(g);
  }
  const turn = Math.PI / 2;
  fit(['ToyChest','ChestLid'], Math.PI, [.6,.4,.7], [.5,2.8,3.95]);
  const {pivot,flap} = petDoor;
  const {height,depth} = flap.geometry.parameters;
  fit(['PetFlap'], turn, [.046,height,depth], [.022,-height,0], pivot);
}
export const fitted = new Set(['toybox']);
