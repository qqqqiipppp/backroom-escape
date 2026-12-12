import * as THREE from 'three';
import { blink, contactShadow } from './character-detail.js';
import { makeRng } from './maze.js';
import { createStroll, stepStroll } from './corridor-stroll.js';

// Subtle asymmetric dents remain visible in silhouette at every camera angle.
function claySculpt() {
  const geom = new THREE.SphereGeometry(1, 30, 20);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const warp = 1 + 0.011 * Math.sin(6*x+3*y) * Math.cos(4*z-3*y) + 0.006 * Math.sin(13*z+5*x);
    pos.setXYZ(i, x * warp, y * warp, z * warp);
  }
  geom.computeVertexNormals();
  return geom;
}

const sculpt = claySculpt();

function clayTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(256, 256);
  const random = makeRng(82613);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const i = 4 * (y * 256 + x);
    const wide = Math.sin(x * Math.PI / 32 + 2 * Math.sin(y * Math.PI / 128)) * Math.sin(y * Math.PI / 64);
    const ripple = Math.cos((x + y) * Math.PI / 16) * Math.sin(y * Math.PI / 32);
    const tone = 235 + 9 * wide + 3 * ripple + 8 * (random() - 0.5);
    image.data[i] = image.data[i+1] = image.data[i+2] = tone;
    image.data[i+3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  // Partial fingerprints and rubbed edges, as on a handled plasticine puppet.
  for (const [x,y,angle] of [[42,83,-.5],[194,168,.65],[129,226,-.7]]) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.strokeStyle = 'rgba(104, 86, 73, .12)';
    ctx.lineWidth = 1.3;
    for (let i=0;i<9;i++) {
      ctx.beginPath();
      ctx.ellipse(0,0,8+i*2.0,12+i*2.6,0,1.1+i*.04,4.1-i*.04);
      ctx.stroke();
    }
    ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function makePuppet() {
  const root = new THREE.Group();
  root.name = '복도 보거스';
  const body = new THREE.Group();
  root.add(body);
  contactShadow(root,.84,.5);
  const eyes = [];
  const map = clayTexture();
  const clay = (color, roughness = .82) =>
    new THREE.MeshStandardMaterial({color, map, bumpMap:map, bumpScale:.013, roughness});
  const yellow = clay('#F5BF32'), gold = clay('#EBA92D'), pale = clay('#F9C447');
  const dark = clay('#5D3622'), white = clay('#FFF0D7'), ink = clay('#281e1a', .23);
  const red = clay('#C34C32'), rim = clay('#9B3D31'), dot = clay('#F3D49D');
  function oval(parent, mat, center, radii, tilt = 0) {
    const m = new THREE.Mesh(sculpt, mat);
    m.position.set(...center);
    m.scale.set(...radii);
    m.rotation.z = tilt;
    parent.add(m);
  }
  function rope(parent, mat, coords, radius) {
    const curve = new THREE.CatmullRomCurve3(coords.map(p => new THREE.Vector3(...p)));
    parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 22, radius, 7, false), mat));
  }

  oval(body,yellow,[0,.655,.007],[.204,.265,.160]);
  oval(body,red,[0,.470,.001],[.209,.152,.165]);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(.191,.014,8,48),rim);
  belt.rotation.x = Math.PI / 2;
  belt.scale.y = .795;
  belt.position.y = .539;
  body.add(belt);
  // Small dots follow the rounded front and sides of the red shorts.
  for (const [x,y] of [[-.127,.506],[-.047,.495],[.051,.533],[.135,.475],[-.153,.427],
    [-.076,.391],[.026,.412],[.099,.391],[.175,.503],[-.186,.468]]) {
    const z = .165 * Math.sqrt(1 - (x/.213)**2 - ((y-.47)/.154)**2);
    oval(body,dot,[x,y,z],[.017,.014,.010]);
    oval(body,dot,[-.93*x,y,-z*.97],[.016,.014,.010]);
  }
  const head = new THREE.Group();
  head.position.set(0,.987,0);
  body.add(head);
  oval(head,gold,[0,.064,0],[.245,.229,.176]);
  oval(head,yellow,[0,-.036,.080],[.291,.118,.143]);
  for (const s of [-1,1]) {
    oval(head,yellow,[s*.230,.080,-.014],[.072,.082,.045],s*.31);
    oval(head,gold,[s*.250,.078,.019],[.031,.043,.017],s*.37);
    oval(head,yellow,[s*.216,-.025,.099],[.100,.091,.093],s*.13);
    oval(head,yellow,[s*.096,.173,.060],[.105,.149,.113],-s*.13);
    const eye = new THREE.Group();
    eye.position.set(s*.082,.135,.147);
    head.add(eye);
    eyes.push(eye);
    oval(eye,white,[0,0,0],[.069,.084,.04],-s*.13);
    oval(eye,dark,[-s*.011,-.008,.035],[.034,.038,.012]);
    oval(eye,ink,[-s*.011,-.008,.041],[.024,.028,.01]);
    oval(eye,white,[-s*.011-.009,.005,.051],[.008,.009,.004]);
    for (const [x,y] of [[.156,.006],[.181,.013],[.17,-.009]]) {
      oval(head,gold,[s*x,y,.191],[.006,.005,.004]);
    }
    oval(head,yellow,[s*.093,.190,.159],[.074,.031,.038],-s*.10);
  }
  oval(head,pale,[0,.049,.199],[.099,.081,.085],-.08);
  oval(head,gold,[0,-.108,.086],[.112,.052,.089]);
  rope(head,dark,[[-.248,-.016,.150],[-.206,-.067,.182],[-.113,-.088,.213],[.012,-.081,.224],
    [.123,-.081,.215],[.202,-.057,.189],[.246,-.008,.152]],.008);
  rope(head,pale,[[-.211,-.069,.170],[-.121,-.106,.202],[.007,-.110,.208],[.126,-.101,.201],[.214,-.058,.173]],.016);
  oval(body,gold,[.015,.621,.163],[.023,.017,.012]);

  const arms = [], legs = [];
  for (const s of [-1,1]) {
    const arm = new THREE.Group();
    arm.position.set(s*.169,.782,-.003);
    body.add(arm);
    oval(arm,yellow,[s*.067,-.126,.009],[.053,.153,.056],s*.33);
    oval(arm,pale,[s*.112,-.258,.026],[.058,.072,.045],s*.37);
    oval(arm,pale,[s*.071,-.243,.044],[.027,.043,.030],-s*.46);
    for (let j=-1;j<=1;j++) oval(arm,pale,[s*(.117+.024*j),-.299+j*.006,.041],[.018,.036,.022],s*.23);
    arms.push(arm);
    const leg = new THREE.Group();
    leg.position.set(s*.106,.416,0);
    body.add(leg);
    oval(leg,red,[s*.005,-.024,-.007],[.100,.080,.116],s*.03);
    oval(leg,rim,[s*.005,-.066,.004],[.096,.025,.102]);
    oval(leg,yellow,[0,-.184,.001],[.066,.139,.058],s*.06);
    oval(leg,yellow,[s*.017,-.344,.057],[.092,.068,.124],s*.11);
    for (let j=-1;j<=1;j++) oval(leg,pale,[s*(.015+j*.042),-.365,.151-.011*j],[.029,.031,.036]);
    legs.push(leg);
  }
  return {root, body, head, arms, legs, eyes};
}

export function makeBogus(lv, corridor, seed, spawn) {
  const {root, body, head, arms, legs, eyes} = makePuppet();
  const speechAnchor = new THREE.Object3D();
  speechAnchor.position.set(0, .355, 0);
  head.add(speechAnchor);
  const walk = createStroll(spawn, seed);

  let elapsed = 0, yaw = 0;
  function pose(dt) {
    root.position.set(walk.x, 0, walk.z);
    const delta = walk.yaw - yaw;
    yaw += THREE.MathUtils.clamp(Math.atan2(Math.sin(delta),Math.cos(delta)), -7*dt, 7*dt);
    root.rotation.y = yaw;
    const phase = walk.travelled * Math.PI * 2 / .68;
    const stride = Math.sin(phase);
    blink(eyes,elapsed);
    body.position.y = .008 + Math.cos(phase)**2 * .021;
    body.position.x = -.015 * Math.cos(phase);
    body.rotation.y = stride*.061;
    body.rotation.z = stride * .047;
    head.rotation.z = -stride * .052;
    head.rotation.y = Math.sin(phase * .5) * .066;
    for (let i=0;i<2;i++) {
      const side = i === 0 ? -1 : 1;
      arms[i].rotation.x = -side * Math.sin(phase-.19) * .39;
      const angle = side * stride * .32;
      const c = Math.cos(angle), s = Math.sin(angle);
      legs[i].rotation.x = angle;
      // Keep the planted foot on the floor when the leg pivots at the hip.
      const sole = -.344 * c - .057 * s - Math.hypot(.068 * c, .124 * s);
      const lift = Math.max(0, -side * Math.cos(phase)) * .043;
      legs[i].position.y = -body.position.y - sole + lift;
    }
  }
  stepStroll(walk, lv, corridor, 0);
  yaw = walk.yaw;
  pose(0);
  return {
    group: root,
    speechAnchor,
    update(dt) {
      elapsed += dt;
      stepStroll(walk, lv, corridor, dt);
      pose(dt);
    },
  };
}
