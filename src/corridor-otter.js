import * as THREE from 'three';
import { blink, contactShadow, fluff } from './character-detail.js';
import { pad } from './doll-shapes.js';
import { plushMaterial } from './doll-plush.js';
import { createOtterWalk } from './otter-walk.js';

const shellOutline = new THREE.Shape();
shellOutline.moveTo(-.023, -.035);
shellOutline.bezierCurveTo(-.069, -.018, -.086, .021, -.059, .032);
shellOutline.bezierCurveTo(-.059, .057, -.027, .064, -.015, .051);
shellOutline.bezierCurveTo(-.001, .074, .029, .067, .036, .047);
shellOutline.bezierCurveTo(.053, .052, .079, .033, .067, .011);
shellOutline.bezierCurveTo(.075, -.010, .040, -.033, .024, -.037);
shellOutline.quadraticCurveTo(0, -.050, -.023, -.035);
const shellGeometry = new THREE.ExtrudeGeometry(shellOutline, {
  depth: .018, bevelSize: .006, bevelThickness: .005, bevelSegments: 2, curveSegments: 7,
});

function tube(parent, material, coordinates, thickness) {
  const curve = new THREE.CatmullRomCurve3(coordinates.map(point => new THREE.Vector3(...point)));
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, thickness, 6, false), material));
}

function makeShell(meshes, blush, peach) {
  const shell = new THREE.Group();
  shell.add(new THREE.Mesh(shellGeometry, blush));
  for (const [x,y] of [[-.044,.034],[-.018,.047],[.015,.050],[.042,.031]]) {
    tube(shell, peach, [[x*.26,-.023,.024],[x*.63,.007,.026],[x,y,.023]], .0028);
  }
  shell.position.set(.002,-.144,.080);
  shell.rotation.set(-.23,-.14,-.24);
  meshes.add(shell);
}

function makePuppet() {
  const otter = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
  otter.name = '복도 조개 해달';
  otter.add(body);
  contactShadow(otter,.59,.4);
  const eyes = [];
  const blue = plushMaterial('#6599af'), sky = plushMaterial('#c7d9d2'), darkBlue = plushMaterial('#44667a');
  const cream = plushMaterial('#F7E8CE'), blush = plushMaterial('#E8879F'), peach = plushMaterial('#FFC5BD');
  const thread = new THREE.MeshLambertMaterial({color:0x344255});
  const black = new THREE.MeshStandardMaterial({color:0x202833, roughness:.22});
  const glint = new THREE.MeshLambertMaterial({color:0xFFF3D2});
  fluff(head,0x88bacb,new THREE.Vector3(0,.032,0),new THREE.Vector3(.226,.208,.183),.01,5500,123);
  fluff(body,0x79adbe,new THREE.Vector3(0,.417,-.009),new THREE.Vector3(.166,.243,.137),.012,4200,18);
  const belly = [0,.417,-.009];
  pad(body,'pear-shaped body',blue,belly,[.166,.243,.137]);
  pad(body,'light belly',sky,[0,.404,.093],[.121,.160,.059]);
  head.position.set(0,.731,.017);
  body.add(head);
  pad(head,'round head',blue,[0,.032,0],[.226,.208,.183]);
  for (const side of [-1,1]) {
    pad(head,'cream muzzle',cream,[side*.043,-.041,.162],[.060,.041,.045],side*.22);
    const eye = new THREE.Group();
    eye.position.set(side*.105,.059,.16);
    head.add(eye);
    eyes.push(eye);
    pad(eye,'eye',black,[0,0,0],[.022,.027,.017]);
    pad(eye,'glint',glint,[-.006,.009,.016],[.006,.007,.003]);
    for (let j=0;j<3;j++) pad(head,'freckle',thread,[side*(.04+j*.011),-.046+(j%2)*.01,.206],[.003,.003,.003]);
    for (const [dy,slope] of [[.012,.024],[-.003,.002],[-.017,-.021]]) {
      tube(head,thread,[[side*.078,-.035+dy,.199],[side*.111,-.040+dy+slope*.40,.175],
        [side*.199,-.041+dy+slope,.148]],.0019);
    }
  }
  pad(head,'dark blunt nose',black,[0,-.014,.201],[.039,.026,.018],-.09);
  tube(head,thread,[[-.033,-.074,.186],[0,-.069,.194],[.028,-.076,.186]],.0026);

  const tail = new THREE.Group();
  tail.position.set(0,.245,-.116);
  body.add(tail);
  pad(tail,'tail root',blue,[0,.002,.019],[.040,.032,.055],-.08);
  pad(tail,'tapered tail',blue,[.018,-.013,-.037],[.037,.026,.073],-.14).rotation.y=-.27;
  pad(tail,'tail tip',blue,[.041,-.023,-.087],[.026,.021,.037],-.11).rotation.y=-.30;

  const arms = [], feet = [];
  for (const side of [-1,1]) {
    const arm = new THREE.Group();
    arm.position.set(side*.122,.529,.022);
    arm.rotation.z = side === 1 ? -.34 : -.28;
    body.add(arm);
    pad(arm,'short arm',blue,[side*.022,-.080,0],[.050,.103,.048],side*.19);
    pad(arm,'rounded paw',blue,[side*.012,-.151,.036],[.046,.050,.046]);
    for (let j=-1;j<=1;j++) pad(arm,'fingers',darkBlue,[side*.012+j*.02,-.18,.058],[.012,.023,.015]);
    if (side === 1) makeShell(arm,blush,peach);
    arms.push(arm);

    const foot = new THREE.Group();
    foot.position.set(side*.079,.124,.020);
    body.add(foot);
    pad(foot,'short leg',blue,[0,.015,-.009],[.061,.103,.057]);
    pad(foot,'broad foot',darkBlue,[side*.013,-.085,.050],[.067,.039,.084],side*.06);
    for (let j=-1;j<=1;j++) pad(foot,'toe',darkBlue,[side*.013+j*.032,-.092,.114],[.02,.022,.027]);
    feet.push(foot);
  }
  return {otter, body, head, tail, arms, feet, eyes};
}

export function makeCorridorOtter(lv, corridor, seed, spawn) {
  const {otter, body, head, tail, arms, feet, eyes} = makePuppet();
  let elapsed = 0, phase = 0, effort = 0;
  const motion = createOtterWalk(lv, corridor, seed, spawn);
  const {walk} = motion;
  const forward = new THREE.Vector3();
  otter.position.set(walk.x,0,walk.z);
  otter.rotation.y = walk.yaw;
  return {
    group: otter,
    update(dt, camera) {
      camera.getWorldDirection(forward);
      const before = walk.travelled;
      motion.update(dt,camera.position,forward,otter.rotation.y);
      const running = motion.fleeing, moved = walk.travelled > before;
      elapsed += dt;
      blink(eyes, elapsed);
      effort = THREE.MathUtils.damp(effort, running && moved ? 1 : 0, 11, dt);
      phase += (walk.travelled-before) * Math.PI * 2 / (.37+.38*effort);
      const swing = moved ? Math.sin(phase) : 0;
      otter.position.set(walk.x,0,walk.z);
      const delta = walk.yaw - otter.rotation.y;
      const speed = running ? 15 : 6;
      otter.rotation.y += THREE.MathUtils.clamp(Math.atan2(Math.sin(delta),Math.cos(delta)), -speed*dt, speed*dt);
      body.position.y = swing**2 * (.009+.018*effort);
      body.rotation.set(effort*.17,swing*.05,swing * .037);
      head.rotation.set(-.09*effort+.024*Math.sin(elapsed*4),.12*Math.sin(elapsed*2),-swing * .039);
      tail.rotation.y = Math.sin(phase-.62)*(.26+.25*effort);
      for (let i=0;i<2;i++) {
        const side = i ? 1 : -1;
        const angle = side * swing * (.36+.27*effort);
        arms[i].rotation.x = -angle * (i ? .45 : 1.08) - (i ? .63 : .13);
        feet[i].position.z = .02 - side*swing*(.022+.052*effort);
        feet[i].rotation.x = angle;
        const c = Math.cos(angle), s = Math.sin(angle);
        const sole = -.085 * c - .050 * s - Math.hypot(.039 * c,.084 * s);
        const lift = moved ? Math.max(0,-side * Math.cos(phase)) * (running ? .055 : .027) : 0;
        feet[i].position.y = -body.position.y - sole + lift;
      }
    },
  };
}
