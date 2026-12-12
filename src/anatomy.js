import * as T from 'three';
import { growLocks, furMaterial } from './giant-fur.js';
import { oval } from './character-detail.js';

// Cross-sections from hem to shoulder, in the proximal joint's coordinates.
function contour(parent, rows, material, seed=0, length=.1) {
  const p=[],uv=[],indices=[], n=24;
  for (let j=0;j<rows.length;j++) {
    const [y,w,d,x=0,z=0]=rows[j];
    for(let i=0;i<n;i++) {
      const a=i*2*Math.PI/n, k=j*n+i, next=j*n+(i+1)%n;
      p.push(x+w*Math.cos(a),y,z+d*Math.sin(a));
      uv.push(i/n,j/(rows.length-1));
      if(j) indices.push(k-n,k,next,next,next-n,k-n);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  g.computeVertexNormals();
  const mesh=new T.Mesh(g,material);
  if(seed) growLocks(mesh,length,seed,false);
  parent.add(mesh);
  return mesh;
}

// Blend adjacent joints across the bend, including the coat growing on the skin.
function limb(top,hinge,rows,material,seed) {
  const shell=contour(top,rows,material,seed);
  const g=shell.geometry, p=g.attributes.position, indices=[],weights=[];
  const band=seed?.165:.106;
  for(let i=0;i<p.count;i++){
    const w=T.MathUtils.smoothstep(hinge.position.y-p.getY(i),-band,band);
    indices.push(0,1,0,0);
    weights.push(1-w,w,0,0);
  }
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  const skin=new T.SkinnedMesh(g,material);
  top.remove(shell);
  top.add(skin);
  skin.bind(new T.Skeleton([top,hinge]));
  skin.boundingSphere=new T.Sphere(new T.Vector3(),1.65);
}

export function dress(root,groups,giant) {
  const pelvis=groups['골반'], waist=groups['허리'];
  const pants=new T.MeshLambertMaterial({color:0x293951});
  const jacket=new T.MeshLambertMaterial({color:0x314665});
  const coat=giant && furMaterial(0x604332);
  const seat = giant ? new T.MeshLambertMaterial({color:0x493025}) : pants;
  oval(pelvis,seat,[0,-.012,-.035],giant?[.334,.156,.239]:[.214,.113,.162]);
  if(giant){
    contour(waist,[[-.09,.199,.15],[.01,.335,.224],[.26,.316,.223],[.49,.44,.315],
      [.68,.54,.32],[.81,.559,.29],[.94,.406,.258,0,-.026],[1.12,.244,.2,0,-.04],[1.17,.02,.022]],
       furMaterial(0x73523f),952,.138);
    const skull=groups['목·머리'];
    skull.position.z+=.094;
    contour(skull,[[-.11,.23,.174,0,-.07],[.06,.28,.24,0,-.058],[.27,.245,.218,0,-.051],
      [.4,.172,.16,0,-.095],[.498,.075,.092,0,-.128],[.551,.01,.01,0,-.139]],furMaterial(0x785638),539,.073);
    for(const s of [-1,1]) {
      oval(skull,new T.MeshLambertMaterial({color:0x39241f}),[s*.09,.264,.207],[.11,.041,.053],s*.27);
    }
  } else {
    oval(waist,jacket,[0,.043,0],[.234,.11,.147]);
  }
  root.updateMatrixWorld(true);
  for(const s of [-1,1]){
    const key=s<0?'왼 ':'오른 ';
    const hip=groups[key+'고관절'], knee=groups[key+'무릎'];
    limb(hip,knee,giant?[
      [-.71,.066,.08,0,.048],[-.62,.117,.111,0,.055],[-.49,.15,.146,0,.039],
      [-.391,.133,.137,0,.053],[-.334,.143,.158,0,.062],[-.27,.161,.165,0,.049],
      [-.145,.187,.202],[-.024,.199,.222,0,-.033],[.089,.144,.14,0,-.034],[.124,.01,.01]
    ]:[
      [-.873,.075,.081],[-.855,.088,.096],[-.823,.092,.094,0,.009],[-.799,.084,.086],
      [-.772,.09,.094],[-.586,.092,.102],[-.47,.083,.092,0,.009],[-.438,.089,.102,0,.014],
      [-.407,.087,.101,0,.019],[-.378,.093,.108,0,.012],[-.33,.092,.105],
      [-.168,.105,.126],[-.052,.113,.146,0,-.021],[.035,.11,.143,0,-.018],[.084,.045,.069]
    ],coat||pants,giant?342:0);
    if(!giant && s>0) continue;
    const shoulder=groups[key+'어깨'], elbow=groups[key+'팔꿈치'];
    limb(shoulder,elbow,giant?[
      [-1.16,.081,.079,s*.094,.121],[-1.04,.125,.139,s*.095,.08],[-.85,.166,.167,s*.103,.067],
      [-.666,.145,.153,s*.083,.057],[-.572,.132,.136,s*.066,.051],[-.469,.163,.168,s*.06,.034],
      [-.29,.181,.202,s*.039,.023],[-.087,.212,.233],[.047,.192,.203,-s*.032],[.138,.134,.137,-s*.079],[.184,.01,.01,-s*.102]
    ]:[
      [-.51,.07,.073,s*.029,.006],[-.365,.077,.079,s*.026,.012],[-.305,.072,.075,s*.025,.009],
      [-.273,.077,.081,s*.023,.01],[-.24,.074,.079,s*.022,.01],[-.18,.082,.083,s*.02],
      [-.053,.094,.099,-s*.009],[.005,.089,.097,-s*.022],[.048,.071,.078,-s*.047],[.067,.005,.005,-s*.072]
    ],coat||jacket,giant?463:0);
  }
}
