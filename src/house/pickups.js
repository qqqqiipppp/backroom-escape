import * as T from 'three';

// Miniatures on a thin enamel base. All dimensions below are centimetres.
const cube = new T.BoxGeometry(), ball = new T.SphereGeometry(.5,12,8);
const disc = new T.CylinderGeometry(.5,.5,1,20), ring = new T.TorusGeometry(.42,.08,6,20);
ring.rotateX(Math.PI/2);
const materials = new Map();
const cream=0xffefbe, ink=0x202840, red=0xff543c, mint=0x32dac1, blue=0x447aec, gold=0xffbe31, steel=0xb9cfe1;
export function floorItem(id) {
  const g=new T.Group();
  g.scale.setScalar(.01);
  function part(geo,color,w,h,d,x=0,y=h/2,z=0) {
    if(!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({color,roughness:.65,emissive:color,emissiveIntensity:.22}));
    const m=new T.Mesh(geo,materials.get(color));
    m.scale.set(w,h,d); m.position.set(x,y,z); g.add(m); return m;
  }
  const box=(...a)=>part(cube,...a), oval=(...a)=>part(ball,...a);
  const round=(c,w,h,x=0,y=h/2,z=0)=>part(disc,c,w,h,w,x,y,z);
  const loop=(c,w,x=0,y=1,z=0)=>part(ring,c,w,w,w,x,y,z);
  round(gold,18,.55,0,-.38); round(ink,16.8,.4,0,-.18);
  switch(id) {
    case 'dresser':
      round(red,11,2); loop(cream,10,0,1.8);
      for(const x of [-1,1]) for(const z of [-1,1]) round(ink,1.3,.2,x,2,z);
      break;
    case 'nightstand':
      for(const x of [-3.2,3.2]) { loop(gold,6,x); box(gold,.6,.6,7,x*1.8,1,-3); }
      box(gold,2,.7,.7,0,1); break;
    case 'wardrobe':
      box(red,4,1.6,9); box(gold,4.2,1.8,1,0,1,1); box(red,3,1.6,3,0,.8,4.3).rotation.y=.785;
      box(blue,4,2.5,3,0,1.25,-5); break;
    case 'vanity':
      for(const x of [-1,1]) box(steel,.8,1,11,x,.6);
      for(const x of [-2,2]) oval(red,5,3,5,x,2,-3); round(gold,3,2,0,3,-3); break;
    case 'tub':
      oval(gold,10,6,12,0,3); oval(gold,7,7,7,0,7,2); oval(red,5,1.6,4,0,6.5,5);
      for(const x of [-2,2]) oval(ink,1,1,1,x,7.8,4.6); break;
    case 'sink':
      box(mint,2,1.5,14); box(cream,2.2,2.5,4,0,2.6,-4.8); break;
    case 'towel':
      for(let i=0;i<3;i++) box([mint,cream,red][i],11,1.8,8,0,.9+1.8*i); break;
    case 'hamper':
      for(const x of [-3,3]) {box(cream,3,2,9,x,1,-1); oval(red,5,2.4,4,x+1,1.2,4);box(red,3.2,2.2,1.5,x,1.1,-5);}
      break;
    case 'tv':
      box(0x49516b,6,2,13); round(red,1.6,.6,-1.4,2,-4.5);
      for(const x of [-1.4,1.4]) for(const z of [-2,1,4]) round(cream,1.4,.5,x,2,z); break;
    case 'shelf':
      box(cream,9,2,11); box(red,9.5,.6,11.5,0,2.2); box(gold,4,.4,4,0,2.6).rotation.y=.78; break;
    case 'basket':
      box(blue,8,6,8);for(const x of [-2,2]) for(const z of [-2,2]) round(gold,2.6,1,x,6.5,z); break;
    case 'lamp':
      round(blue,5,8); round(gold,5.1,2,0,8); round(steel,2,1,0,9.5); break;
    case 'sinkK':
      box(gold,11,3,7);box(0x239870,11,1,7,0,3.5); break;
    case 'oven':
      oval(red,7,4,11);oval(red,4,3,6,3.5,1.6,0);box(cream,7,3,3,0,1.5,4.5);break;
    case 'fridge':
      round(blue,10,2); round(cream,7,.5,0,2); break;
    case 'island':
      oval(steel,5,2,7,0,1,-4);box(steel,1.5,1,9,0,.6,2);break;
    case 'chair':
      oval(red,14,6,12,0,3);round(gold,2,.5,0,6);break;
    case 'hutch': case 'detergent':
      round(id==='hutch'?cream:mint,8,7);round(ink,6,.2,0,7);loop(gold,5,4.5,4).rotation.z=1.57;break;
    case 'cart':
      box(red,1.5,1.5,12,0,.8,1);box(cream,5,1.5,1.5,1.8,.8,-5);break;
    case 'washer':
      for(const i of [-1,1]) box(gold,3,1.2,12,0,1.5+i*.7).rotation.x=i*.1;
      box(steel,3.3,3.5,2,0,1.8);break;
    case 'dryer':
      for(let i=0;i<6;i++) oval(0xd6c6fa,6,6,6,3*Math.cos(i),3+i*.45,3*Math.sin(i));break;
    case 'lbasket':
      round(red,6,8);for(const y of [1,8]) round(cream,8,1,0,y);break;
    case 'toolshelf':
      box(steel,2,2,11);box(gold,3,3,5,0,1.5,4);box(steel,3,.6,2,0,1,-6);break;
    case 'bench':
      loop(steel,5,0,1,4.5);box(steel,2,2,8);for(const x of [-2,2])box(steel,1.6,2,4,x,1,-5);
      box(steel,5,2,2,0,1,-3);break;
    case 'paint':
      box(red,2,2,9,0,1,2.5);box(steel,5,2.4,2,0,1.2,-2);box(gold,5,2,4,0,1,-5);break;
    default: throw new Error('Missing pickup '+id);
  }
  return g;
}
