import {propDetail} from './interiors.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { roomPoint } from './objects.js';

const wood = '#72523D', edge = '#50392E', brass = '#A68954';
const enamel = '#DFDAC3', iron = '#514F48', dust = '#B4A486';
const halfTurn = Math.PI / 2;

function buildProp(draw) {
  const batches = new Map();
  function add(geometry, color, [x, y, z], turn = 0) {
    geometry.rotateY(turn).translate(x, y, z);
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (flat !== geometry) geometry.dispose();
    if (!batches.has(color)) batches.set(color, []);
    batches.get(color).push(flat);
  }
  function box(color, size, position, radius = 0.014, turn = 0) {
    const geometry = radius ? new RoundedBoxGeometry(...size, 2, radius) : new THREE.BoxGeometry(...size);
    add(geometry, color, position, turn);
  }
  function lathe(color, profile, position, x = 1, z = 1) {
    const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 28);
    geometry.scale(x, 1, z);
    add(geometry, color, position);
  }
  function ring(color, radius, thickness, position, x = 1, z = 1) {
    const geometry = new THREE.TorusGeometry(radius, thickness, 6, 28);
    geometry.rotateX(-halfTurn).scale(x, 1, z);
    add(geometry, color, position);
  }
  function bar(color, points, r) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    add(new THREE.TubeGeometry(curve, Math.max(4, points.length * 3), r, 8), color, [0, 0, 0]);
  }
  function peg(color, r, height, position) {
    add(new THREE.CylinderGeometry(r, r, height, 12), color, position);
  }
  draw({ box, lathe, ring, bar, peg });
  const group = new THREE.Group();
  for (const [color, geometries] of batches) {
    const material = new THREE.MeshLambertMaterial({ color });
    group.add(new THREE.Mesh(mergeGeometries(geometries), material));
    geometries.forEach(geometry => geometry.dispose());
  }
  return group;
}

function sink({ box, peg, bar }) {
  for (const z of [-0.29, 0.25]) for (const x of [-0.53, 0.53]) {
    box('#52685C', [.055, .75, .055], [x, .375, z]);
    peg(iron, .033, .034, [x, .024, z]);
  }
  box('#52685C', [1.09, .055, .10], [0, .34, -.26]);
  box(enamel, [1.24, .06, .1], [0, .80, -.29]);
  box(enamel, [1.24, .07, .10], [0, .80, .28]);
  for (const x of [-.49, .49]) box(enamel, [.26, .06, .50], [x, .80, -.005]);
  for (const x of [-.346, .346]) box('#C4C1AB', [.055, .24, .48], [x, .694, -.004]);
  for (const z of [-.227, .227]) box('#C4C1AB', [.69, .24, .05], [0, .694, z]);
  box('#BBB9A4', [.68, .055, .45], [0, .58, -.005]);
  box(enamel, [1.25, .26, .055], [0, .94, -.325]);
  peg(iron, .053, .009, [0, .613, .035]);
  peg(brass, .039, .012, [0, .619, .035]);
  peg(iron, .015, .006, [0, .627, .035]);
  bar(brass, [[0,.83,-.276],[0,.99,-.276],[0,1.08,-.217],[0,1.08,-.11],[0,1.025,-.075]], .021);
  for (const x of [-.19, .19]) {
    peg(iron, .047, .021, [x,.84,-.274]);
    peg(brass, .024, .05, [x,.866,-.274]);
    box(brass,[.093,.018,.021],[x,.891,-.274]);
  }
  bar(iron, [[0,.57,.015],[0,.43,.015],[0,.38,-.09],[0,.43,-.18],[0,.43,-.34]], .029);
  for (const [x, width] of [[-.34,.09],[.41,.12],[.54,.042]]) box(dust,[width,.006,.002], [x,.804,.331], 0);
}

function toilet({ box, lathe, peg }) {
  box(enamel,[.48,.47,.24],[0,.568,-.22],.052);
  box('#CFC6AD',[.29,.30,.23],[0,.29,-.18],.045);
  box(enamel,[.32,.18,.20],[0,.30,-.063],.049);
  box('#E7DFC9',[.51,.063,.265],[0,.817,-.22],.023);
  box('#AAA08C',[.46,.009,.002],[0,.781,-.098],0);
  box(brass,[.08,.021,.027],[-.157,.739,-.088],.006);
  const bowl = [[0,0],[.134,0],[.155,.034],[.137,.11],[.143,.20],[.209,.29],[.232,.36],
    [.232,.414],[.21,.426],[.18,.413],[.161,.366],[.123,.293],[.072,.224],[0,.215]];
  lathe(enamel,bowl,[0,0,.073],.89,1.10);
  lathe('#7F958F',[[0,.28],[.093,.28],[.094,.285],[0,.285]],[0,0,.073],.9,1.1);
  lathe('#E8DFC7',[[.185,.417],[.227,.418],[.236,.433],[.227,.453],[.195,.453],[.181,.437],[.185,.417]],
    [0,0,.077],.90,1.10);
  for (const x of [-.11,.11]) {
    box(iron,[.056,.036,.05],[x,.426,-.109],.008);
    peg(dust,.016,.008,[x,.04,.148]);
  }
}

function writingDesk({ box, peg }) {
  for (const x of [-.53,.53]) for (const z of [-.24,.24]) {
    box(edge,[.068,.70,.075],[x,.35,z]);
    box('#9E7955',[.072,.012,.078],[x,.052,z]);
  }
  box(wood,[1.19,.18,.52],[0,.647,0],.023);
  box('#55372A',[1.25,.08,.62],[0,.763,0],.030);
  box('#8C6040',[1.22,.034,.60],[0,.812,0],.021);
  for (const x of [-.31,.31]) {
    box('#816043',[.566,.128,.037],[x,.656,.275],.012);
    box(brass,[.124,.029,.028],[x,.652,.304],.010);
  }
  box('#646452',[.46,.013,.30],[.035,.835,.055],.016,.06);
  box('#583F36',[.23,.013,.168],[-.405,.837,-.084],.006,-.14);
  box('#B2A482',[.213,.029,.161],[-.405,.859,-.084],.005,-.14);
  box('#583F36',[.23,.011,.168],[-.405,.877,-.084],.007,-.14);
  peg(iron,.044,.055,[.43,.858,-.18]);
  peg(brass,.034,.014,[.43,.892,-.18]);
  box('#BBA17B',[.10,.002,.007],[-.13,.830,.29],.001,.14);
}

function bricks({ box, peg }) {
  // One assembled model with its bricks fixed to the base.
  box('#665345',[1.07,.082,.68],[0,.041,0],.028);
  function brick(color, x, y, z, columns, rows, height = .093) {
    const pitch = .10;
    box(color,[pitch*columns-.007,height,pitch*rows-.007],[x,y+height/2,z],.010);
    for (let col=0;col<columns;col++) for (let row=0;row<rows;row++) {
      peg(color,.028,.019,[x+pitch*(col-(columns-1)/2),y+height+.009,z+pitch*(row-(rows-1)/2)]);
    }
  }
  const red='#A14E40', blue='#477385', gold='#BC9350', green='#7F8860';
  brick(red,-.32,.082,-.065,2,4);
  brick(blue,-.32,.175,-.065,2,4);
  brick(gold,-.32,.268,-.065,2,3);
  brick(green,-.32,.361,-.065,2,2);
  brick(blue,.05,.082,.085,4,2);
  brick(red,.05,.175,.085,4,2);
  brick(gold,.10,.268,.085,3,2);
  brick(green,.36,.082,-.132,2,2);
  brick(blue,.36,.175,-.132,2,2);
  brick(red,.095,.082,-.193,3,1);
  box('#99816A',[.16,.006,.003],[-.190,.05,.342],0);
}

function bed({ box, peg, bar }) {
  for (const x of [-.52,.52]) for (const z of [-.84,.84]) {
    const h=z<0 ? .89 : .46;
    peg(iron,.036,h,[x,h/2,z]);
    peg(brass,.046,.032,[x,h,z]);
  }
  for (const x of [-.49,.49]) box(edge,[.065,.14,1.85],[x,.26,0]);
  for (const z of [-.84,.84]) {
    const y=z<0?.74:.36;
    bar(iron,[[-.52,y,z],[-.27,y+.08,z],[0,y+.106,z],[.27,y+.08,z],[.52,y,z]],.024);
    for (const x of [-.34,-.17,0,.17,.34]) peg(iron,.012,y-.26,[x,(y+.26)/2,z]);
  }
  box('#AC977E',[1.01,.16,1.71],[0,.42,.002],.053);
  box('#6F747B',[1.04,.10,1.28],[0,.509,.226],.045);
  box('#BAAA91',[.69,.107,.36],[0,.555,-.563],.053);
  for (const x of [-.36,-.12,.12,.36]) box('#8F8B82',[.009,.002,1.15],[x,.560,.222],0);
  box('#93847D',[.25,.003,.135],[.22,.561,.60],.008,-.06);
}

function hamper({ lathe, ring, bar }) {
  lathe('#886746',[[0,0],[.243,0],[.255,.03],[.285,.14],[.305,.52],[.297,.60],[0,.60]],[0,0,0]);
  for (let i=0;i<14;i++) {
    const y=.055+.038*i;
    const radius=y<.14 ? .255+(y-.03)*.273 : .285+(Math.min(y,.52)-.14)*.053;
    ring(i%3===0 ? '#B7996E' : '#9E7D58',radius,.010,[0,y,0]);
  }
  for(let i=0;i<16;i++) {
    const a=i*2*Math.PI/16, x=Math.cos(a), z=Math.sin(a);
    bar('#A58359',[[x*.254,.035,z*.254],[x*.285,.22,z*.285],[x*.306,.49,z*.306],[x*.308,.59,z*.308]],.009);
  }
  lathe('#9B7F5B',[[0,.59],[.303,.59],[.321,.619],[.282,.65],[.12,.66],[0,.66]],[0,0,0]);
  ring(edge,.305,.012,[0,.608,0]);
  bar(edge,[[-.084,.649,0],[-.062,.697,0],[0,.717,0],[.064,.7,0],[.087,.651,0]],.013);
}

function lamp({ box, lathe, peg, bar, ring }) {
  lathe(edge,[[0,0],[.21,0],[.205,.05],[.15,.085],[.076,.106],[0,.106]],[0,0,0]);
  peg('#77715E',.031,.82,[0,.50,0]);
  lathe(iron,[[0,.88],[.111,.88],[.118,.912],[.103,.942],[0,.942]],[0,0,0]);
  lathe('#BA915D',[[0,.94],[.081,.94],[.096,.981],[.094,1.15],[.071,1.183],[0,1.183]],[0,0,0]);
  for(let i=0;i<4;i++) {
    const a=i*halfTurn, x=Math.cos(a), z=Math.sin(a);
    bar(iron,[[x*.106,.927,z*.106],[x*.113,1.04,z*.113],[x*.103,1.178,z*.103]],.009);
  }
  lathe('#74634C',[[0,1.15],[.115,1.15],[.124,1.18],[.084,1.215],[.05,1.26],[0,1.26]],[0,0,0]);
  ring(edge,.072,.008,[0,1.219,0]);
  box('#A18D68',[.055,.016,.04],[.052,.073,.065],.009);
}

const props = {
  // Room coordinates relative to the entrance. Footprints leave the middle and the existing puzzle fronts clear.
  kitchen:  { name:'낡은 법랑 싱크대', draw:sink, x:3.55, z:14.62, angle:Math.PI, footprint:[[0,0,.71]] },
  bathroom: { name:'낡은 도기 양변기', draw:toilet, x:3.65, z:14.62, angle:Math.PI, footprint:[[0,.04,.36]] },
  study:    { name:'낡은 필기 책상', draw:writingDesk, x:3.55, z:14.64, angle:Math.PI, footprint:[[0,0,.70]] },
  playroom: { name:'조립 블록 모형', draw:bricks, x:3.55, z:14.6, angle:Math.PI, footprint:[[0,0,.64]] },
  bedroom:  { name:'철제 침대', draw:bed, x:3.65, z:14.01, angle:Math.PI, footprint:[[0,-.47,.55],[0,.47,.55]] },
  start:    { name:'낡은 등나무 바구니', draw:hamper, x:11.55, z:14.64, angle:Math.PI, footprint:[[0,0,.33]] },
  final:    { name:'오래된 기름 램프', draw:lamp, x:14.73, z:5.40, angle:halfTurn, footprint:[[0,0,.23]] },
};

export function makeRoomProp(theme, room, cell) {
  const { name, draw, x, z, angle, footprint } = props[theme];
  const group = buildProp(draw);
  propDetail(group,theme);
  group.name = name;
  const p = roomPoint(room, cell, x, z);
  group.position.set(p.x, 0, p.z);
  group.rotation.y = Math.atan2(p.inX, p.inZ) + angle;
  group.updateMatrix();
  const solids = footprint.map(([x, z, r]) => {
    const point = new THREE.Vector3(x, 0, z).applyMatrix4(group.matrix);
    return { x:point.x, z:point.z, r };
  });
  return { group, solids };
}
