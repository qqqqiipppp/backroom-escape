import * as T from 'three';
import {group} from '../art/miniatures.js';
const tables=[[-3.42,-1.39],[-3.42,1.536],[-.489,-1.39],[-.489,1.536]];
const white=0xfff9e6, red=0xb32116, green=0x55932b, yellow=0xffbb12, carrot=0xff691b;
const tau=Math.PI*2;
const glaze=new T.MeshStandardMaterial({vertexColors:true,roughness:.37});
const sauce=new T.MeshStandardMaterial({vertexColors:true,roughness:.19});
const ceramic=new T.MeshStandardMaterial({vertexColors:true,roughness:.28,side:T.DoubleSide});
const ball=new T.SphereGeometry(1,9,6), cube=new T.BoxGeometry(), disk=new T.CylinderGeometry(1,1,1,36);
const round=new T.SphereGeometry(1,24,14);
const cache=new Map();

// Model in centimetres. Share indexed geometry between identical dishes.
function cook(key,recipe){
  if(cache.has(key))return cache.get(key).clone();
  const batches=new Map(),matrix=new T.Matrix4(),v=new T.Vector3(),color=new T.Color();
  let seed=413;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  function put(geo,c,x,y,z,w=1,h=1,d=1,yaw=0,tilt=0,mat=glaze,noise=0){
    if(!batches.has(mat))batches.set(mat,{xyz:[],rgb:[],idx:[]});
    const {xyz,rgb,idx}=batches.get(mat),start=xyz.length/3,pos=geo.attributes.position;
    matrix.makeRotationFromEuler(new T.Euler(0,yaw,tilt,'YXZ')).scale(v.set(w,h,d)).setPosition(x,y,z);
    color.set(c);
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i);
      const k=noise?1+noise*Math.sin(7*v.x+11*v.z+5*v.y):1;
      v.multiplyScalar(k).applyMatrix4(matrix);xyz.push(v.x,v.y,v.z);
      rgb.push(color.r*k,color.g*k,color.b*k);
    }
    for(const i of geo.index.array)idx.push(i+start);
  }
  const egg=(...a)=>put(ball,...a),block=(...a)=>put(cube,...a);
  function path(c,r,pts,n=9,mat=glaze){
    const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
    put(new T.TubeGeometry(curve,n,r,5,false),c,0,0,0,1,1,1,0,0,mat);
  }
  function lathe(c,pts){
    put(new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),48),c,0,0,0,1,1,1,0,0,ceramic);
  }
  recipe({egg,block,path,lathe,put,rand});
  const model=group();model.scale.setScalar(.01);
  for(const [mat,{xyz,rgb,idx}] of batches){
    const geo=new T.BufferGeometry();
    geo.setIndex(idx);
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geo.computeVertexNormals();model.add(new T.Mesh(geo,mat));
  }
  cache.set(key,model);return model.clone();
}

function crockery(bowl){
  return cook(bowl?'bowl':'plate',({lathe,block})=>{
    const h=bowl?11.6:3.2;
    lathe(white,[[.001,.25],[6.8,.25],[6.9,0],[7.5,0],[7.6,.63],
      ...(bowl?[[10,1.8],[12.6,4.6],[14.6,8.1]]:[[10,.8],[13,1.43]]),
      [16,h-.25],[16,h],[15.76,h+.21],[15.39,h],[12.3,bowl?6:1.7],[.001,.95]]);
    lathe(red,[[15.86,h+.14],[15.65,h+.18]]);
    if(bowl){
      lathe(red,[[15.03,9.04],[15.14,9.32]]);
      lathe(red,[[15.73,10.63],[15.85,10.91]]);
    }
    lathe(red,[[13.35,bowl?7.45:2.27],[13.54,bowl?7.7:2.37]]);
    for(let i=0;i<32;i++){
      const a=i*tau/32;
      for(const outside of bowl?[false,true]:[false]){
        const r=outside?15.52:14.56,y=outside?10:bowl?9.86:2.83;
        const x=r*Math.sin(a),z=r*Math.cos(a);
        if(outside||bowl){
          block(red,x,y,z,1.04,1.04,.26,a,.785);
          block(white,x,y,z,.48,.48,.31,a,.785);
        }else{
          block(red,x,y,z,1.1,.135,1.1,a+.785);
          block(white,x,y+.06,z,.54,.13,.54,a+.785);
        }
      }
    }
  });
}

function serving(kind,far=false){
  return cook(far?`far-${kind}`:kind,({egg,block,path,put,rand,lathe})=>{
    const pool=(c,y,r)=>put(disk,c,0,y,0,r,.36,r,0,0,sauce);
    function scallion(x,y,z){
      const a=rand()*tau;
      egg(green,x,y,z,.72,.23,.45,a);
      egg(0xb0ce58,x,y+.16,z,.49,.11,.25,a);
    }
    if(kind<2){
      pool(kind?0xc7300c:0x39160b,10.09,14.28);
      // Loops emerge above the sauce at the outside edge of the bowl.
      for(let j=0;j<(far?3:kind?8:16);j++){
        const a=j*2.4,r=12.85-j*.3,pts=[];
        for(let k=0;k<=13;k++){
          const t=a+k*.26,q=r+.5*Math.sin(k*1.7+j);
          pts.push([q*Math.cos(t),10.48+.27*Math.sin(k*1.3+j),q*Math.sin(t)]);
        }
        path(kind?0xffab42:j%2?0xffdf88:0xeab954,.235,pts,far?12:24);
      }
      if(!kind){
        put(round,0x38150a,0,10.38,0,10.7,1.37,10.7,0,0,sauce);
        for(let j=0;j<(far?14:62);j++){
          const r=9.64*Math.sqrt(rand()),a=j*2.4;
          block([0x502112,0x73391e,0x33160f,0x482318][j%4],r*Math.cos(a),11.48-r*r*.008,r*Math.sin(a),
            1+rand(),.86+rand(),1.6,a,rand()*.6,sauce);
        }
        for(let j=0;j<9;j++){
          const x=(j-4)*.47;
          block(j%3===0?0x2f6d24:0x96bd40,x,12.79+rand()*.47,0,.45,.46,7+rand()*3,.45+rand()*.41);
        }
      }else{
        for(let j=0;j<(far?5:24);j++){
          const a=j*2.4,r=12*Math.sqrt(rand());
          egg(0xfe761c,r*Math.cos(a),10.29,r*Math.sin(a),.22+rand()*.45,.05,.27);
          block([carrot,0xfec36b,0x9cba48][j%3],r*.8*Math.cos(a),10.66,r*.8*Math.sin(a),.71,.54,4,a,.2);
        }
        for(const [x,z,a] of [[-7,-5,.4],[6,6,-.9],[8,-4,1.1]]){
          egg(0x161927,x,11.46,z,1.86,1.07,3.48,a);
          egg(0x45515b,x,12.11,z,1.51,.64,3.03,a);
          egg(0xff9c29,x,12.55,z,1,.6,2.16,a);
        }
        for(const [x,z] of [[-6,5],[4,-8]]){
          const pts=Array.from({length:10},(_,i)=>[x+2.18*Math.cos(i*.66),11.22,z+1.77*Math.sin(i*.66)]);
          path(0xffefca,.51,pts,18);
        }
        for(let j=0;j<10;j++){
          const a=j*.43,r=1.4-.074*j;
          egg(j%2?0xffb67b:0xff7342,3*Math.cos(a),12+.31*Math.sin(a),3*Math.sin(a),r,1,r,a);
        }
        for(let j=0;j<9;j++)scallion(rand()*8-4,12.1,rand()*7-4);
      }
    }else if(kind===2){
      pool(0x472011,1.45,11.5);
      put(round,0xe49a45,-1.7,1.55,0,9.8,7.7,9.8);
      for(let j=0;j<(far?24:290);j++){
        const a=j*2.4,r=9.63*Math.sqrt(rand()),y=1.65+7.6*Math.sqrt(1-r*r/96);
        const x=r*Math.cos(a)-1.7,z=r*Math.sin(a);
        if(j%11===0)block(carrot,x,y,z,.83,.85,.81,a);
        else if(j%13===0)egg(green,x,y,z,.54,.54,.54);
        else egg([0xffca73,0xffe6ae,0xe5a34c][j%3],x,y,z,.72,.35,.332,a);
      }
      for(let j=0;j<10;j++)egg(white,-1.8+3.07*Math.cos(j*.628),8.88,2.77*Math.sin(j*.628),2.96,.67,2.63);
      egg(white,-1.8,9,0,4.3,.6,4.3);
      put(round,yellow,-1.8,9.55,0,2.6,1.38,2.6,0,0,sauce);
      egg(0xffeeaa,-2.76,10.75,.42,.65,.12,.35);
    }else if(kind===4){
      for(let i=0;i<6;i++){
        const a=i*tau/6,x=8.47*Math.cos(a),z=8.47*Math.sin(a);
        egg(0xd3a26a,x,1.8,z,2.98,.3,4.51,-a);
        put(round,0xeaaa56,x,3.18,z,2.85,1.96,4.2,-a);
        for(let j=-3;j<=3;j+=far?3:1){
          const r=8.14+.124*j*j,u=r*Math.cos(a)-j*Math.sin(a),v=r*Math.sin(a)+j*Math.cos(a);
          egg(j%2?0xf5c87e:0xffdf96,u,4.54-.114*j*j,v,1.11,1.42,.63,-a,.51);
          egg(0xb86521,u+(1.96-.128*j*j)*Math.cos(a),4.42-.063*j*j,v+(1.96-.128*j*j)*Math.sin(a),.59,.23,.42,-a,-.57);
        }
      }
      lathe(white,[[3.1,1.36],[3.89,3.57],[3.57,3.67],[2.81,1.75]]);
      pool(0x482018,2.91,3.38);
      for(let j=0;j<6;j++)scallion(rand()*4-2,3.13,rand()*4-2);
    }else{
      const pork=kind===3;
      pool(pork?0xe27a20:0x662410,1.52,11.89);
      for(let i=0;i<(pork?17:7);i++){
        const a=pork?2.4*i:i*tau/6,r=pork?2.35*Math.sqrt(i):i===6?0:7.55,
          x=r*Math.cos(a),z=r*Math.sin(a),y=pork?6.72-.038*r*r:i===6?5.33:4.29;
        egg(pork?[0xdb701a,0xe78e21,0xffb033][i%3]:0x843514,x,y,z,pork?3.85:3.52,pork?1.68:3.27,pork?1.84:3.52,-a+1.3+Math.sin(i)*.54,.21,sauce,pork?.14:.055);
        if(pork){
          if(far)continue;
          for(let j=0;j<10;j++){
            const u=rand()*5-2.5,v=rand()*2-1,b=-a+1.3+Math.sin(i)*.54;
            egg(j%3?0xffb848:0xec871c,x+u*Math.cos(b)+v*Math.sin(b),y+1.26+rand()*.4,z-u*Math.sin(b)+v*Math.cos(b),.54+rand()*.53,.42+rand()*.39,.74,b,.4,glaze,.24);
          }
        }else scallion(x-.98,y+3.08,z);
      }
      for(let j=0;j<12;j++){
        const a=j*tau/12+.24,x=Math.cos(a),z=Math.sin(a);
        if(pork){
          egg(j%2?carrot:green,x*10.54,4.85,z*10.54,1.66,.42,1.14,-a,.53);
          if(!(j%2))egg(0xbfd869,x*10.54,5.07,z*10.54,1.24,.36,.82,-a,.53);
        }else{
          egg(0x34782a,x*11.69,3.21,z*11.69,2.87,.86,1.97,-a,.38);
          egg(0xc9de79,x*10.53,3.7,z*10.53,1.82,.48,.74,-a,.2);
        }
      }
    }
  });
}
function sides(){
  return cook('sides',({block,egg})=>{
    block(white,0,1,0,35,1.6,14);
    for(const s of [-1,1]){
      block(white,0,2.5,s*6.77,35,3.4,.65);
      block(red,0,4.21,s*6.77,35,.09,.35);
    }
    for(let i=0;i<4;i++)block(white,-17.17+i*11.45,2.5,0,.68,3.4,13.5);
    for(let i=0;i<5;i++){
      egg(0xffce10,-11.4,3.07+i*.18,(i-2)*1.84,4.08,.8,2.05,.04*i,0,sauce);
      block(i%2?0xfff7da:0xe4e8c3,(i-2)*1.43,2.7+.39*i,(i%2-.5)*2,3,1.25,6.9,i*.82,.1);
    }
    egg(0x30120c,11.4,2.8,0,4.51,1.46,5.08,0,0,sauce);
    egg(0x674032,10.42,4.06,-.7,.86,.14,1.9,.42);
  });
}

let vapour;
function steamMap(){
  if(vapour)return vapour;
  const c=document.createElement('canvas');c.width=96;c.height=192;
  const ctx=c.getContext('2d');
  for(let i=0;i<55;i++){
    const u=i/55,x=48+Math.sin(u*7)*11,y=164-u*124,r=9+u*27;
    const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,'rgba(255,251,241,.17)');gradient.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=gradient;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  vapour=new T.CanvasTexture(c);vapour.colorSpace=T.SRGBColorSpace;return vapour;
}

function hotDish(g,clouds){
  const wisps=group(g,0,.108,0);wisps.visible=false;
  for(let i=0;i<3;i++){
    const sprite=new T.Sprite(new T.SpriteMaterial({map:steamMap(),transparent:true,depthWrite:false}));
    wisps.add(sprite);
  }
  clouds.push(wisps);
}

function animateSteam(clouds){
  let time=0;
  const point=new T.Vector3();
  return (dt,player)=>{
    time+=dt;
    for(const [j,w] of clouds.entries()){
      w.getWorldPosition(point);
      const distance=Math.hypot(point.x-player.x,point.z-player.z);
      w.visible=distance<2.65;
      if(!w.visible)continue;
      const fade=1-T.MathUtils.smoothstep(distance,1.85,2.65);
      w.children.forEach((s,i)=>{
        const phase=(time*.45+i/3+j*.27)%1;
        const drift=Math.sin(time*1.62+i*3+j);
        s.position.set((i-1)*.061+drift*.027*phase,.059+.183*phase,.028*Math.cos(i*4+j));
        s.material.opacity=fade*.38*Math.sin(phase*Math.PI);
        s.material.rotation=drift*.17;
        s.scale.set(.088+phase*.066,.153+phase*.107,1);
      });
    }
  };
}

function dish(g,kind,x,z,clouds){
  const place=group(g,x,0,z);place.add(crockery(kind<2));
  const food=new T.LOD();
  food.addLevel(serving(kind),0);
  food.addLevel(serving(kind,true),2.45,.09);
  place.add(food);
  if(kind<2)hotDish(place,clouds);
}
function setting(g,i,clouds){
  for(const s of [-1,1]){
    dish(g,(2*i+(s>0?1:0))%6,0,.383*s,clouds);
    const sticks=cook('chopsticks',({block})=>{
      for(const x of [-1,1]){
        block(0x952514,x,.75,0,1.17,1.24,28);
        block(0xf7be51,x,.75,10,1.25,1.28,1.3);
      }
    });
    sticks.position.set(s*.248,0,.35*s);sticks.rotation.y=s>0?0:Math.PI;g.add(sticks);
  }
  const tray=sides();tray.position.x=-.253;g.add(tray);
  if(i===0||i===3)dish(g,i===0?3:4,.239,0,clouds);
  else{
    const bottles=cook('bottles',({put})=>{
      for(const s of [-1,1]){
        put(disk,s>0?0x9b2318:0x4e2113,0,7,s*7,4,14,4);
        put(disk,0xeeba51,0,15,s*7,2.1,2,2.1);
      }
    });
    bottles.position.x=.24;g.add(bottles);
  }
}
export function setTables(room){
  // The four original settings share Diner's indexed paint mesh.
  const diner=room.getObjectByName('Diner');
  diner.traverse(m=>{
    if(!m.isMesh||m.material.name!=='paint')return;
    const geo=m.geometry.clone(),v=geo.attributes.position,idx=geo.index,keep=[];
    const remove=new Uint8Array(v.count);
    for(let i=0;i<v.count;i++){
      const y=v.getY(i);
      if(y>.859&&y<1.2&&tables.some(([x,z])=>Math.hypot(v.getX(i)-x,v.getZ(i)-z)<.69))remove[i]=1;
    }
    for(let i=0;i<(idx?.count??v.count);i+=3){
      const a=idx?idx.getX(i):i,b=idx?idx.getX(i+1):i+1,c=idx?idx.getX(i+2):i+2;
      if(!(remove[a]&&remove[b]&&remove[c]))keep.push(a,b,c);
    }
    geo.setIndex(keep);m.geometry=geo;
  });
  const clouds=[];
  tables.forEach(([x,z],i)=>setting(group(room,x,.858,z),i,clouds));
  return animateSteam(clouds);
}
