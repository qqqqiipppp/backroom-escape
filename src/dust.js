import * as THREE from 'three';
import { makeRng } from './maze.js';
import { blink, contactShadow, fluff, oval } from './character-detail.js';

const wool = new THREE.MeshLambertMaterial({color: 0xdedbd1});
const ink = new THREE.MeshLambertMaterial({color: 0x302839});
const brow = new THREE.MeshLambertMaterial({color: 0x514856});
const ivory = new THREE.MeshLambertMaterial({color: 0xfff8df});
const tongue = new THREE.MeshLambertMaterial({color: 0xcb6871});
const root = new THREE.Vector3();
function stroke(group, mat, points, radius) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, radius, 8), mat));
}

export function makeDust(small) {
  const mesh = new THREE.Group(), body = new THREE.Group();
  const size = small ? .78 : 1;
  mesh.scale.setScalar(size);
  mesh.add(body);
  contactShadow(mesh, .87, .56);
  const random = makeRng(small ? 548 : 128);
  const legs = [], arms = [], eyes = [], clumps = [];
  const shape = new THREE.Vector3(.286, .264, .226);
  oval(body, wool, [0,0,0], shape.toArray());
  fluff(body, 0xf3eee2, root, shape, .096, 15400, 77);
  for (let i = 0; i < 11; i++) {
    const angle = 2 * Math.PI * i / 11;
    const clump = new THREE.Group();
    const r = .066 + random() * .035;
    oval(clump, wool, [0,0,0], [r,r,r]);
    fluff(clump, 0xe4e1db, root, new THREE.Vector3(r,r,r), .043, 620, i+1);
    mesh.add(clump);
    clumps.push({clump, angle, r});
  }
  for (const s of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(s*.083,.025,.211);
    eye.rotation.y = s*.24;
    body.add(eye);
    eyes.push(eye);
    oval(eye, ivory, [0,0,0], [.058,.046,.024]);
    oval(eye, ink, [-s*.019,0,.022], [.021,.026,.011]);
    oval(eye, ivory, [-s*.019-.007,.011,.032], [.006,.007,.004]);
    for (let j=0;j<3;j++) {
      stroke(body,brow,[[s*.008,.022,.247],[s*.098,.104,.207],
        [s*.157,.13+j*.014,.158],[s*(.216-j*.017),.129+j*.022,.114]],.016-j*.003);
    }
    const arm = new THREE.Group();
    arm.position.set(s*.27,0,.042);
    body.add(arm);
    stroke(arm,wool,[[0,0,0],[s*.085,.035,.009],[s*.126,.118,.045]],.024);
    oval(arm,wool,[s*.13,.126,.049],[.041,.04,.038]);
    for (let j=-1;j<=1;j++) oval(arm,wool,[s*.13+j*.025,.158,.058],[.014,.032,.015],-j*.34);
    arms.push(arm);
    const leg = new THREE.Group();
    mesh.add(leg);
    stroke(leg,wool,[[0,0,0],[s*.028,-.075,.025],[s*.012,-.142,0]],.017);
    oval(leg,wool,[s*.013,-.15,.02],[.043,.025,.066]);
    legs.push(leg);
  }
  oval(body,brow,[0,-.006,.235],[.032,.021,.019]);
  if (small) {
    stroke(body,ink,[[-.129,-.111,.175],[-.064,-.075,.207],[0,-.087,.21],[.071,-.074,.207],[.129,-.111,.175]],.016);
    stroke(body,ivory,[[-.114,-.103,.192],[-.064,-.078,.22],[0,-.09,.222],[.065,-.077,.22],[.114,-.103,.192]],.008);
  } else {
    oval(body,ink,[0,-.094,.185],[.146,.071,.04]);
    oval(body,tongue,[0,-.136,.211],[.063,.019,.013]);
    for (let i=-3;i<=3;i++) {
      oval(body,ivory,[i*.035,-.069+i*i*.002,.226-i*i*.002],[.019,.022,.011],i*.13);
    }
    for (const s of [-1,1]) stroke(body,ink,[[s*.086,-.087,.209],[s*.129,-.065,.2],[s*.164,-.03,.178]],.009);
  }
  let phase = 0, rise = 0, scatter = 0, time = 0;
  function update(dt, state, distance, heading) {
    time += dt;
    const walking = state === 'roll' || state === 'back';
    rise = THREE.MathUtils.damp(rise, walking ? 1 : 0, 10, dt);
    scatter = THREE.MathUtils.damp(scatter, state === 'scatter' ? 1 : 0, 15, dt);
    if (walking) phase += distance * Math.PI * 2 / (.44 * size);
    const delta = heading - mesh.rotation.y;
    mesh.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-13 * dt));
    const swing = Math.sin(phase), bounce = swing ** 2 * .04 * rise;
    body.position.y = .193 + rise*.246 + bounce;
    body.scale.set(1.07-.07*rise,.58+.42*rise+.011*Math.sin(time*4),1).multiplyScalar(1-scatter);
    body.rotation.z = .065 * swing * rise;
    body.visible = scatter < .97;
    blink(eyes,time);
    for (let i=0;i<2;i++) {
      const s = i ? 1 : -1;
      arms[i].rotation.z = s * (rise * (1.14 + .24*swing) - 1.18);
      arms[i].rotation.x = .45 + s * .52 * swing * rise;
      const lift = Math.max(0,-s*Math.cos(phase))*.072;
      legs[i].position.set(s*.129,(.175+lift)*rise,s*swing*.061);
      legs[i].scale.setScalar(rise*(1-scatter));
    }
    for (const {clump,angle,r} of clumps) {
      const x = Math.cos(angle), y = Math.sin(angle);
      clump.position.set(x*(.22+.37*scatter),
        THREE.MathUtils.lerp(body.position.y + y*(.103+.096*rise),r,scatter), -.035+y*.43*scatter);
    }
  }
  update(0,'pile',0,0);
  return { mesh, update };
}
