import * as THREE from 'three';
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
  const blue = plushMaterial('#63B5DC'), sky = plushMaterial('#93D9EA'), darkBlue = plushMaterial('#4E8EB0');
  const cream = plushMaterial('#F7E8CE'), blush = plushMaterial('#E8879F'), peach = plushMaterial('#FFC5BD');
  const thread = new THREE.MeshLambertMaterial({color:0x344255});
  const black = new THREE.MeshStandardMaterial({color:0x202833, roughness:.62});
  const glint = new THREE.MeshLambertMaterial({color:0xFFF3D2});
  const belly = [0,.417,-.009];
  pad(body,'pear-shaped body',blue,belly,[.166,.243,.137]);
  pad(body,'light belly',sky,[0,.404,.093],[.121,.160,.059]);
  head.position.set(0,.731,.017);
  body.add(head);
  pad(head,'round head',blue,[0,.032,0],[.226,.208,.183]);
  for (const side of [-1,1]) {
    pad(head,'small rounded ear',darkBlue,[side*.190,.148,-.024],[.052,.053,.037],-side*.27);
    pad(head,'inner ear',sky,[side*.195,.149,.006],[.028,.027,.015],-side*.27);
    pad(head,'cream muzzle',cream,[side*.043,-.041,.162],[.060,.041,.045],side*.22);
    pad(head,'small eye',black,[side*.109,.072,.155],[.015,.022,.013],-side*.09);
    pad(head,'eye glint',glint,[side*.109-.005,.079,.166],[.005,.006,.004]);
    for (const [dy,slope] of [[.012,.024],[-.003,.002],[-.017,-.021]]) {
      tube(head,thread,[[side*.078,-.035+dy,.199],[side*.111,-.040+dy+slope*.40,.175],
        [side*.151,-.041+dy+slope,.142]],.0019);
    }
  }
  pad(head,'dark blunt nose',black,[0,-.014,.201],[.039,.026,.018],-.09);
  tube(head,thread,[[-.033,-.074,.186],[0,-.069,.194],[.028,-.076,.186]],.0026);

  const tail = new THREE.Group();
  tail.position.set(0,.245,-.116);
  body.add(tail);
  pad(tail,'tail root',blue,[.009,-.018,-.013],[.067,.063,.078],-.10);
  pad(tail,'tapered tail',blue,[.048,-.052,-.072],[.052,.055,.149],-.20).rotation.y=-.46;
  pad(tail,'tail tip',darkBlue,[.088,-.089,-.188],[.037,.031,.048],-.24).rotation.y=-.42;

  const arms = [], feet = [];
  for (const side of [-1,1]) {
    const arm = new THREE.Group();
    arm.position.set(side*.122,.529,.022);
    arm.rotation.z = side === 1 ? -.34 : -.28;
    body.add(arm);
    pad(arm,'short arm',blue,[side*.022,-.080,0],[.050,.103,.048],side*.19);
    pad(arm,'rounded paw',blue,[side*.012,-.151,.036],[.046,.050,.046]);
    if (side === 1) makeShell(arm,blush,peach);
    arms.push(arm);

    const foot = new THREE.Group();
    foot.position.set(side*.079,.124,.020);
    body.add(foot);
    pad(foot,'short leg',blue,[0,.015,-.009],[.061,.103,.057]);
    pad(foot,'broad foot',darkBlue,[side*.013,-.085,.050],[.067,.039,.084],side*.06);
    feet.push(foot);
  }
  return {otter, body, head, tail, arms, feet};
}

export function makeCorridorOtter(lv, corridor, seed) {
  const {otter, body, head, tail, arms, feet} = makePuppet();
  const motion = createOtterWalk(lv, corridor, seed);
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
      const phase = walk.travelled * Math.PI * 2 / .57;
      const swing = moved ? Math.sin(phase) : 0;
      otter.position.set(walk.x,0,walk.z);
      const delta = walk.yaw - otter.rotation.y;
      const speed = running ? 15 : 6;
      otter.rotation.y += THREE.MathUtils.clamp(Math.atan2(Math.sin(delta),Math.cos(delta)), -speed*dt, speed*dt);
      body.position.y = Math.abs(swing) * (running ? .022 : .009);
      body.rotation.set(running && moved ? .19 : 0,0,swing * .037);
      head.rotation.set(running ? -.093 : 0,0,-swing * .039);
      tail.rotation.y = swing * (running ? .33 : .18);
      for (let i=0;i<2;i++) {
        const side = i ? 1 : -1;
        const angle = side * swing * (running ? .48 : .23);
        arms[i].rotation.x = -angle * (i ? .45 : 1.08) - (i ? .63 : .13);
        feet[i].rotation.x = angle;
        const c = Math.cos(angle), s = Math.sin(angle);
        const sole = -.085 * c - .050 * s - Math.hypot(.039 * c,.084 * s);
        const lift = moved ? Math.max(0,side * Math.cos(phase)) * (running ? .055 : .027) : 0;
        feet[i].position.y = -body.position.y - sole + lift;
      }
    },
  };
}
