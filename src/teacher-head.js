import * as THREE from 'three';

const sphere = new THREE.SphereGeometry(1, 32, 20);
const skin = new THREE.MeshLambertMaterial({ color: 0xf1bc96 });
const hair = new THREE.MeshLambertMaterial({ color: 0x4c3942 });
const shine = new THREE.MeshLambertMaterial({ color: 0x80646a });
const frame = new THREE.MeshStandardMaterial({ color: 0x534954, metalness: 0.27, roughness: 0.4 });
const rim = new THREE.TorusGeometry(0.050, 0.0048, 8, 38);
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
  head.position.set(0, 1.848 - neckY, 0.009 - neckZ);
  parent.add(head);
  oval(head, skin, 0,-0.167,-0.006,0.066,0.074,0.065);
  const shape = oval(head, skin, 0,0,0, 0.172,0.171,0.143);
  const face = new THREE.Mesh(faceShell, expression('cold'));
  face.scale.copy(shape.scale);
  head.add(face);
  for (const side of [-1, 1]) {
    oval(head, skin, side*0.164,-0.002,0,0.029,0.042,0.022,-side*0.16);
    oval(head, shine, side*0.151,0.054,-0.012,0.018,0.040,0.052,-side*0.12);
  }
  oval(head, hair, 0,0.066,-0.042,0.172,0.128,0.13);
  oval(head, hair, -0.052,0.131,0.044,0.116,0.05,0.091,0.28);
  oval(head, hair, 0.083,0.135,0.038,0.081,0.042,0.079,-0.27);
  for (let i = 0; i < 3; i++) {
    line(head, shine, [[-0.143+i*.009,0.117+i*.008,0.084],[-.089+i*.009,.145+i*.006,.127-i*.004],
      [-.027+i*.009,.162+i*.005,.117-i*.005],[.023+i*.006,.162+i*.005,.085-i*.004]],.0019);
  }
  oval(head, skin,0,-0.012,0.141,0.020,0.029,0.021);
  for (const side of [-1, 1]) {
    const glasses = new THREE.Group();
    glasses.position.set(side * 0.064, 0.018, 0.144);
    glasses.rotation.y = side * 0.32;
    glasses.add(new THREE.Mesh(rim,frame), new THREE.Mesh(lensShape,lens));
    head.add(glasses);
    line(head,frame,[[side*.109,.018,.129],[side*.147,.017,.091],[side*.174,.011,0],[side*.172,-.003,-.023]],.004);
    line(head,shine,[[side*.087,.055,.142],[side*.082,.060,.144],[side*.074,.063,.146]],.0018);
  }
  line(head,frame,[[-.019,.022,.158],[0,.031,.165],[.019,.022,.158]],.004);
  const materials = { walk: face.material, run: expression('angry'), doll: expression('smile') };
  return state => { face.material = materials[state] || materials.walk; };
}
