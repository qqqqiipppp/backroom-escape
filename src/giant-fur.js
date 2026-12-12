import * as THREE from 'three';

// Grow overlapping tapered locks directly on the existing rigged surfaces. The base and
// locks share one geometry and material, so each moving body part stays one draw call.
const coats = new Map();
const coatColors = new Set([0x75563f, 0x624633, 0x4a352d, 0xa78563, 0x968064, 0x886248, 0x86624b, 0x825f47, 0x73523d]);
let fibre;

export function furMaterial(color) {
  if (!fibre) {
    fibre = new THREE.TextureLoader().load('assets/textures/bigfoot-fur.png');
    fibre.colorSpace = THREE.SRGBColorSpace;
    fibre.wrapS = fibre.wrapT = THREE.RepeatWrapping;
  }
  if (!coats.has(color)) coats.set(color, new THREE.MeshLambertMaterial({color, map: fibre, vertexColors: true, alphaTest: .38}));
  return coats.get(color);
}

export function growLocks(mesh, length, seed, keepFaceClear) {
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const base = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
  const pos = Array.from(base.attributes.position.array);
  const norm = Array.from(base.attributes.normal.array);
  const uv = Array.from(base.attributes.uv.array);
  for (let i=0;i<uv.length;i+=2) uv[i]=.002+.495*uv[i];
  const colors = Array(pos.length).fill(1);
  const verts = base.attributes.position, normals = base.attributes.normal;
  const a = new THREE.Vector3(), b = a.clone(), c = a.clone(), na = a.clone(), nb = a.clone(), nc = a.clone();
  const down = new THREE.Vector3(0,-1,0.09).applyQuaternion(mesh.quaternion.clone().invert()).normalize();
  for (let i = 0; i < verts.count; i += 3) {
    a.fromBufferAttribute(verts,i); b.fromBufferAttribute(verts,i+1); c.fromBufferAttribute(verts,i+2);
    const area = b.clone().sub(a).cross(c.clone().sub(a)).length() * 0.5;
    const count = Math.floor(area * 905 + random());
    na.fromBufferAttribute(normals,i); nb.fromBufferAttribute(normals,i+1); nc.fromBufferAttribute(normals,i+2);
    for (let j = 0; j < count; j++) {
      const u = Math.sqrt(random()), v = random(), wa = 1-u, wb = u*(1-v), wc = u*v;
      const root = a.clone().multiplyScalar(wa).addScaledVector(b,wb).addScaledVector(c,wc);
      const n = na.clone().multiplyScalar(wa).addScaledVector(nb,wb).addScaledVector(nc,wc).normalize();
      if (keepFaceClear && n.z > .55 && n.y < .64) continue;
      const along = down.clone().addScaledVector(n,-n.dot(down));
      if (along.lengthSq() < .01) along.set(1,0,0).addScaledVector(n,-n.x);
      along.normalize();
      const across = new THREE.Vector3().crossVectors(along,n).normalize();
      const l = length*(0.58+0.65*random()), width = l*(0.095+0.055*random());
      const curl = l*(random()-0.5)*0.48;
      root.addScaledVector(n,-0.006);
      const mid = root.clone().addScaledVector(along,l*.47).addScaledVector(n,l*.27);
      const ends = [root.clone().addScaledVector(across,-width*.62),root.clone().addScaledVector(across,width*.62),
        mid.clone().addScaledVector(across,-width),mid.clone().addScaledVector(n,width*.42),mid.clone().addScaledVector(across,width),
        root.clone().addScaledVector(along,l).addScaledVector(n,l*.29).addScaledVector(across,curl)];
      const tint = .65+random()*.74;
      // The two sides face out on sloped surfaces as well as at the silhouette.
      for (const [i0,i1,i2] of [[0,1,3],[0,3,2],[1,4,3],[2,3,5],[3,4,5]]) {
        const faceNormal=ends[i1].clone().sub(ends[i0]).cross(ends[i2].clone().sub(ends[i0]));
        const order = faceNormal.dot(n)<0 ? [i0,i2,i1] : [i0,i1,i2];
        for (const k of order) {
          const normal=n.clone().addScaledVector(across,k===2?-.24:k===4?.24:0).normalize();
          const tone=tint*[.88,.88,1.01,1.09,.99,1.17][k];
          pos.push(...ends[k].toArray()); norm.push(...normal.toArray()); colors.push(tone,tone,tone*.97);
          uv.push(.505+.49*[0,1,0,.5,1,.5][k],[1,1,.54,.54,.54,0][k]);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [key,arr,size] of [['position',pos,3],['normal',norm,3],['uv',uv,2],['color',colors,3]]) {
    g.setAttribute(key,new THREE.Float32BufferAttribute(arr,size));
  }
  g.computeBoundingSphere();
  mesh.geometry.dispose();
  mesh.geometry = g;
}

const pupil = new THREE.MeshLambertMaterial({color: 0x382527});
const amber = new THREE.MeshStandardMaterial({color: 0xffd367, emissive: 0xffb438, emissiveIntensity: .48});
const oval = new THREE.SphereGeometry(1, 14, 10);
export function groomGiant(mesh, part, index) {
  const [x,y,z] = part.pos;
  if (part.box || (part.color === 0x6b503d && part.cap && y < .1) || (part.color === 0xa78563 && y < .50)) {
    // Sculpt the toes and knuckles into the original foot/hand draw call.
    const sole = !!part.box, hand = y > .1;
    const radii = sole ? [.145,.031,.185] : hand ? [.026,.063,.036] : [.032,.041,.064];
    const count = sole ? 1 : 4, coords=[], ns=[];
    for (let i=0;i<count;i++) {
      const geom = oval.clone().scale(...radii);
      const offset = i-(count-1)/2;
      geom.translate(offset*(hand?.041:.052),hand?-.006*Math.abs(offset):0,sole?.016:.022-.008*Math.abs(offset));
      const flat=geom.toNonIndexed();coords.push(...flat.attributes.position.array);ns.push(...flat.attributes.normal.array);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(ns,3));
    mesh.geometry.dispose();mesh.geometry=g;
    return;
  }
  if (y > 2.13) {
    // Flatten the crown into a swept mane that merges with the back of the skull.
    mesh.position.y -= .043;
    mesh.scale.set(1.26,.73,1.27);
  }
  if (part.color === 0xffd579) {
    mesh.material = amber;
    mesh.scale.set(1.26,1.17,1);
    mesh.position.z += .003;
    const eye = new THREE.Mesh(oval,pupil);
    eye.scale.set(.009,.013,.005);
    eye.position.set(0,0,.018);
    mesh.add(eye);
    return;
  }
  if (part.color === 0x4d382e && part.cap && part.pos[0] === 0) {
    for (const side of [-1,1]) {
      const nostril = new THREE.Mesh(oval,pupil);
      nostril.scale.set(.014,.009,.005);
      nostril.position.set(side*.028,.002,.034);
      nostril.rotation.z=side*.32;
      mesh.add(nostril);
    }
  }
  if (part.sph && part.color === 0x4d382e) mesh.scale.set(1.42,1.15,1);
  if (!coatColors.has(part.color) || part.box) return;
  // Keep the muzzle, brow ridge and finger pads smooth and readable.
  if ((y>1.86 && z>.17) || (y<.5 && z>.14)) return;
  const long = part.g.includes('어깨') || part.g.includes('팔꿈치') || part.g === '허리';
  growLocks(mesh,long ? .113 : .058,index+1907,part.g === '목·머리');
  const mantle = long && y > 1.48 && z < .10;
  mesh.material = furMaterial(mantle ? 0x88715f : part.color);
}
