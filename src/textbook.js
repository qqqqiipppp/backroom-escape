import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { oval } from './character-detail.js';

export function carryTextbook(torso) {
  const cover = new THREE.MeshStandardMaterial({color:0x723924, roughness:.63});
  const gold = new THREE.MeshStandardMaterial({color:0xffce79, roughness:.45});
  const paper = new THREE.MeshLambertMaterial({color:0xffebc4});
  const skin = new THREE.MeshLambertMaterial({color:0xedb488});
  const suit = new THREE.MeshLambertMaterial({color:0x334661});
  const book = new THREE.Group();
  torso.add(book);
  function block(mat, x, y, z, w, h, d) {
    const part = new THREE.Mesh(new RoundedBoxGeometry(w,h,d,2,.004),mat);
    part.position.set(x,y,z);
    book.add(part);
    return part;
  }
  block(paper,0,0,0,.226,.309,.052);
  for (const side of [-1,1]) block(cover,0,0,side*.03,.244,.326,.011);
  block(cover,-.116,0,0,.022,.325,.069);
  for (const y of [-.13,-.108,.108,.13]) block(gold,-.116,y,0,.024,.006,.072);
  for (const y of [-.132,.132]) block(gold,0,y,.036,.18,.004,.002);
  for (const x of [-.09,.09]) block(gold,x,0,.036,.004,.264,.002);
  for (const side of [-1,1]) block(gold,.004+side*.027,.046,.037,.05,.062,.004).rotation.z = side*.14;
  block(gold,.004,-.005,.037,.105,.005,.004);
  const shoulder = new THREE.Vector3(.264,.526,0);
  const elbow = new THREE.Vector3(), hand = new THREE.Vector3();
  const upper = oval(torso,suit,[0,0,0],[.09,.2,.096]);
  const sleeve = oval(torso,suit,[0,0,0],[.084,.18,.081]);
  const cuff = oval(torso,paper,[0,0,0],[.064,.026,.064]);
  const up = new THREE.Vector3(0,1,0), axis = new THREE.Vector3();
  function fit(part,start,end) {
    axis.subVectors(end,start);
    part.position.lerpVectors(start,end,.5);
    part.scale.y = axis.length()*.5+.055;
    part.quaternion.setFromUnitVectors(up,axis.normalize());
  }
  oval(book,skin,[.065,-.117,.065],[.065,.053,.045]);
  for (let i=0;i<4;i++) oval(book,skin,[.018,-.138+i*.018,.061],[.047,.012,.014],-.08);
  oval(book,skin,[.073,-.077,.052],[.021,.041,.019],-.5);
  return (run,swing) => {
    book.position.set(.242-.147*run,.28+.117*run+.012*swing,.138+.082*run);
    book.rotation.set(-.1,.86-.62*run,-.12+.29*run);
    elbow.set(.367-.05*run,.176+.018*swing,.046+.09*run);
    hand.set(.065,-.117,.065).applyQuaternion(book.quaternion).add(book.position);
    fit(upper,shoulder,elbow);
    fit(sleeve,elbow,hand);
    cuff.position.lerpVectors(elbow,hand,.74);
    cuff.quaternion.copy(sleeve.quaternion);
  };
}
