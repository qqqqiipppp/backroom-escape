import * as THREE from 'three';

const sphere = new THREE.SphereGeometry(1, 32, 20);
const skin = new THREE.MeshLambertMaterial({ color: 0xf1bc96 });
const hair = new THREE.MeshLambertMaterial({ color: 0x191820 });
const shine = new THREE.MeshLambertMaterial({ color: 0x393139 });
const frame = new THREE.MeshStandardMaterial({ color: 0xb19377, metalness: 0.27, roughness: 0.4 });
const rim = new THREE.TorusGeometry(0.050, 0.0029, 8, 38);
const lens = new THREE.MeshStandardMaterial({
  color: 0xe9f8ff, emissive: 0x606980, emissiveIntensity: 0.2,
  transparent: true, opacity: 0.11, depthWrite: false, roughness: 0.22,
});
const lensShape = new THREE.CircleGeometry(0.048, 40);
const faceShell = new THREE.SphereGeometry(1, 16, 20, 0, Math.PI);
const points = faceShell.attributes.position;
for (let i = 0; i < points.count; i++) {
  faceShell.attributes.uv.setXY(i, (points.getX(i) + 1) / 2, (points.getY(i) + 1) / 2);
}
const expressions = new Map();
function expression(name) {
  if (!expressions.has(name)) {
    const map = new THREE.TextureLoader().load(`assets/decals/teacher-${name}.png`);
    map.colorSpace = THREE.SRGBColorSpace;
    expressions.set(name, new THREE.MeshLambertMaterial({
      map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
  }
  return expressions.get(name);
}

function oval(parent, material, x, y, z, rx, ry, rz, tilt = 0) {
  const m = new THREE.Mesh(sphere, material);
  m.position.set(x,y,z);
  m.scale.set(rx,ry,rz);
  m.rotation.z = tilt;
  parent.add(m);
  return m;
}
function line(parent, material, coords, radius) {
  const curve = new THREE.CatmullRomCurve3(coords.map(p => new THREE.Vector3(...p)));
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, radius, 6, false), material));
}

// Local origin is the head centre; the parent joint still rotates about the neck.
export function makeTeacherHead(parent, neckY, neckZ) {
  const head = new THREE.Group();
  head.position.set(0, 1.794 - neckY, 0.009 - neckZ);
  head.scale.set(.855,.89,.88);
  parent.add(head);
  oval(head, skin, 0,-0.164,-0.006,0.089,0.096,0.083);
  const shape = oval(head, skin, 0,0,0, 0.155,0.182,0.15);
  const face = new THREE.Mesh(faceShell, expression('cold'));
  face.scale.copy(shape.scale);
  head.add(face);
  for (const side of [-1, 1]) {
    oval(head, skin, side*0.151,-0.002,0,0.029,0.042,0.022,-side*0.16);
    oval(head, shine, side*0.151,0.054,-0.012,0.018,0.040,0.052,-side*0.12);
  }
  oval(head,hair,0,.066,-.051,.173,.14,.14);
  const fringe=new THREE.Group();
  head.add(fringe);
  for(const s of [-1,1]){
    oval(fringe,hair,s*.084,.119,.043,.096,.078,.109,-s*.57);
    for(let j=0;j<10;j++){
      const u=j/9;
      line(fringe,j%4===0?shine:hair,[
        [-.015+s*.014*u,.169+.018*u,.072],
        [s*(.033+.036*u),.139+.045*u,.153-.06*u],
        [s*(.084+.051*u),.088+.046*u,.136-.073*u],
        [s*(.139+.025*u),.06+.022*u,.074-.056*u]
      ],.006);
    }
    line(fringe,hair,[[-.017,.17,.096],[s*.012,.119,.135],[s*.035,.062,.148]],.003);
  }
  oval(head, skin,0,-0.012,0.141,0.020,0.029,0.021);
  for (const side of [-1, 1]) {
    const glasses = new THREE.Group();
    glasses.position.set(side * 0.064, 0.012, 0.152);
    glasses.rotation.y = side * 0.32;
    glasses.scale.set(1.12,.84,1);
    glasses.add(new THREE.Mesh(rim,frame), new THREE.Mesh(lensShape,lens));
    head.add(glasses);
    line(head,frame,[[side*.109,.018,.129],[side*.147,.017,.091],[side*.174,.011,0],[side*.172,-.003,-.023]],.0028);
    line(head,shine,[[side*.087,.055,.142],[side*.082,.060,.144],[side*.074,.063,.146]],.0018);
  }
  line(head,frame,[[-.019,.022,.158],[0,.031,.165],[.019,.022,.158]],.0028);
  const lids = [];
  for (const side of [-1,1]) {
    const lid = oval(head,skin,side*.058,.018,.144,.041,.001,.009);
    lids.push(lid);
  }
  const materials = { walk: face.material, run: expression('angry'), doll: expression('smile') };
  return (state,time,effort) => {
    face.material = materials[state] || materials.walk;
    fringe.rotation.x = -.045 + effort*.061*Math.sin(time*14);
    const blink = Math.max(0,1-Math.abs(time%4.3-3.1)/.09);
    for (const lid of lids) {
      lid.visible = blink > 0;
      lid.scale.y = .026*blink;
    }
  };
}
