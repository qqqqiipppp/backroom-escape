import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {makeRng} from './maze.js';
import {contactShadow} from './character-detail.js';

const cache=new Map();
function paint(id,draw,grain=12) {
  if(cache.has(id)) return cache.get(id);
  const c=document.createElement('canvas');
  c.width=c.height=512;
  const ctx=c.getContext('2d'), rng=makeRng(712);
  draw(ctx,rng);
  const im=ctx.getImageData(0,0,512,512);
  for(let i=0;i<im.data.length;i+=4){
    const v=(rng()-.5)*grain;
    for(let j=0;j<3;j++) im.data[i+j]+=v;
  }
  ctx.putImageData(im,0,0);
  const tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.anisotropy=4;
  cache.set(id,tex);
  return tex;
}
function dot(c,x,y,w,h,color,a=0){
  c.beginPath();c.ellipse(x,y,w,h,a,0,Math.PI*2);c.fillStyle=color;c.fill();
}
function paper(theme){
  return paint(theme,(c,r)=>{
    c.fillStyle={study:'#456456',bedroom:'#e6c0b3',playroom:'#95c5db',final:'#593537'}[theme]||'#918878';
    c.fillRect(0,0,512,512);
    if(theme==='kitchen'||theme==='bathroom'){
      const bath=theme==='bathroom';
      for(let y=0;y<512;y+=128)for(let x=0;x<512;x+=128){
        const grad=c.createLinearGradient(x,y,x+85,y+128);
        grad.addColorStop(0,bath?'#cae8d9':'#fff6d8');
        grad.addColorStop(.45,bath?'#97c8ba':'#e4d9bd');
        grad.addColorStop(1,bath?'#85b6aa':'#d5c7a6');
        c.fillStyle=grad;c.beginPath();c.roundRect(x+2,y+2,124,124,5);c.fill();
        c.strokeStyle='#fffbe59e';c.strokeRect(x+4,y+4,119,119);
        c.fillStyle='rgba(78,57,39,'+r()*.10+')';c.fillRect(x+2,y+2,124,124);
        if(!bath && (x+y)%512===0)for(let j=0;j<8;j++){
          const a=j*Math.PI/4;
          dot(c,x+64+Math.cos(a)*22,y+64+Math.sin(a)*22,17,6,j%2?'#9f643d':'#8b975d',a);
        }
      }
    }else{
      const sparse=theme==='bedroom'||theme==='playroom';
      const step=sparse?256:128;
      c.save();
      if(sparse)c.globalAlpha=.62;
      for(let x=0;x<512;x+=64){
        c.fillStyle='#39162618';c.fillRect(x,0,26,512);
        c.fillStyle='#ffebba55';c.fillRect(x+1,0,2,512);c.fillRect(x+24,0,2,512);
      }
      c.restore();
      for(let j=0;j<512/step;j++)for(let i=0;i<512/step;i++){
        const x=step*(i+(j%2?.75:.25)),y=step*(j+.5);
        c.save();c.translate(x,y);
        if(sparse)c.globalAlpha=.73;
        if(theme==='bedroom'){
          for(let s of [-1,1]){
            dot(c,s*17,13,14,5,'#758352',s*.74);
            dot(c,s*13,23,11,4,'#98a17b',s*1.15);
          }
          for(let a=0;a<6;a++){c.rotate(Math.PI/3);dot(c,0,-9,8,10,'#c16467')}
          dot(c,0,0,7,7,'#f6d296');
        }else if(theme==='playroom'){
          c.fillStyle=j%2?'#ffe4a2':'#fff6db';c.beginPath();
          for(let a=0;a<10;a++){c.lineTo(0,a%2?-10:-24);c.rotate(Math.PI/5)}
          c.fill();dot(c,51,-43,5,5,'#fff6da');
        }else{
          c.fillStyle='#d7b58399';c.rotate(Math.PI/4);c.fillRect(-4,-4,8,8);
          if(theme==='final')for(let a=0;a<4;a++){
            c.rotate(Math.PI/2);dot(c,0,32,8,21,'#b38a6399');dot(c,13,24,4,12,'#e3b47680',-.7);
          }
        }
        c.restore();
      }
    }
    for(let i=0;i<170;i++)dot(c,r()*512,r()*512,2+6*r(),1+20*r(),'#55320c09');
  },21);
}
function finish(type){
  return paint(type,(c,r)=>{
    c.fillStyle='#f3eee6';c.fillRect(0,0,512,512);
    if(type==='wood'){
      for(let i=0;i<680;i++){
        const x=r()*512;
        c.strokeStyle=i%4?'#62301115':'#fff5dd9c';c.lineWidth=r()*3;
        c.beginPath();c.moveTo(x,0);c.bezierCurveTo(x+18,155,x-24,380,x,512);c.stroke();
      }
    }else if(type==='cloth'){
      for(let i=0;i<512;i+=5){c.fillStyle='#37261535';c.fillRect(i,0,2,512);c.fillRect(0,i,512,1)}
    }else{
      const grad=c.createLinearGradient(0,0,490,110);
      ['#b2aea5','#ffffff','#dad7cb','#fdfdfa','#c1bbb3'].forEach((v,i)=>grad.addColorStop(i/4,v));
      c.fillStyle=grad;c.fillRect(0,0,512,512);
    }
    for(let i=0;i<140;i++)dot(c,r()*512,r()*512,r()*8,.8,'#55321b28',r());
  },22);
}
export function polish(group,type){
  group.traverse(m=>{
    if(!m.isMesh||!m.material.isMeshLambertMaterial||m.material.map) return;
    const a=m.material, metal=type==='metal'||a.transparent;
    m.material=new T.MeshStandardMaterial({color:a.color,map:finish(metal?'metal':type),
      roughness:a.transparent?.19:metal?.39:.78,metalness:metal?.17:0,
      transparent:a.transparent,opacity:a.opacity,side:a.side,depthWrite:!a.transparent});
    const p=m.geometry.parameters;
    if(m.geometry.type==='BoxGeometry'&&p&&Math.min(p.width,p.height,p.depth)>.021)
      m.geometry=new RoundedBoxGeometry(p.width,p.height,p.depth,1,.009);
  });
}
// Bake small fixed details into one coloured mesh per moving group.
function kit(parent){
  const parts=[];
  function add(g,color,x,y,z,a=0){
    g.rotateZ(a);g.translate(x,y,z);
    const flat=g.index?g.toNonIndexed():g;
    const tint=new T.Color(color),arr=new Float32Array(flat.attributes.position.count*3);
    for(let i=0;i<arr.length;i+=3)tint.toArray(arr,i);
    flat.setAttribute('color',new T.BufferAttribute(arr,3));parts.push(flat);
  }
  return {
    box:(c,x,y,z,w,h,d,a=0)=>add(new RoundedBoxGeometry(w,h,d,1,.009),c,x,y,z,a),
    ball:(c,x,y,z,w,h=w,d=w,a=0)=>add(new T.SphereGeometry(1,16,12).scale(w,h,d),c,x,y,z,a),
    pot:(c,x,y,z,w,h,b=w)=>add(new T.CylinderGeometry(w,b,h,24),c,x,y,z),
    done(){if(parts.length)parent.add(new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.52})))}
  };
}
const gold=0xd5a45e, ivory=0xffefd0, oak=0x623b2b, navy=0x365460, red=0xbb5043, sage=0x698771;
export function walls(room,cell,theme,H){
  const g=new T.Group(),k=kit(g),w=room.w*cell;
  g.position.set(room.x*cell,0,room.y*cell);
  const map=theme==='start'?null:paper(theme);
  const sheets=[];
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    for(let i=0;i<room.w;i++){
      const col=dx===1?-1:dx===-1?room.w:i,row=dz===1?-1:dz===-1?room.h:i;
      if(room.x+col===room.door.x && room.y+row===room.door.y)continue;
      const x=(col+.5)*cell+dx*cell/2,z=(row+.5)*cell+dz*cell/2;
      if(map){
        const p=new T.PlaneGeometry(cell,H),uv=p.attributes.uv;
        for(let j=0;j<4;j++)uv.setXY(j,uv.getX(j)*2,uv.getY(j)*H*2/cell);
        sheets.push(p.rotateY(Math.atan2(dx,dz)).translate(x+.004*dx,H/2,z+.004*dz));
      }
      const wet=theme==='bathroom'||theme==='kitchen';
      for(const [y,h,d,c] of [[.07,.14,.042,wet?0x587877:oak],[.156,.026,.055,wet?ivory:gold],[2.86,.07,.03,wet?0x6f9485:oak],[2.81,.018,.035,gold]]){
        k.box(c,x+dx*d/2,y,z+dz*d/2,dx?d:cell,h,dz?d:cell);
      }
    }
  }
  if(map)g.add(new T.Mesh(mergeGeometries(sheets),new T.MeshLambertMaterial({map})));
  k.done();return g;
}
function bottle(k,x,y,z,c,h=.19){
  k.pot(c,x,y+h*.4,z,.036,h*.8,.042);
  k.pot(gold,x,y+h*.9,z,.022,h*.2);
  k.pot(ivory,x,y+h*.37,z,.041,h*.27);
}
function books(k,x,y,z){
  for(let i=0;i<3;i++){
    const a=x+i*.011,b=y+.019+i*.043;
    k.box([navy,red,sage][i],a,b,z,.265,.042,.185);
    k.box(ivory,a,b,z+.009,.25,.027,.174);
  }
}
function teddy(k,x,y,z){
  const tan=0xba7950;
  k.ball(tan,x,y+.153,z,.111,.144,.094);
  k.ball(tan,x,y+.322,z,.133,.112,.111);
  k.ball(ivory,x,y+.29,z+.088,.072,.052,.04);
  k.ball(oak,x,y+.308,z+.128,.022,.015,.011);
  for(let s of [-1,1]){
    k.ball(tan,x+s*.105,y+.4,z,.05);
    k.ball(oak,x+s*.055,y+.344,z+.101,.012);
    k.ball(tan,x+s*.108,y+.171,z,.044,.084,.05,s*.49);
    k.ball(tan,x+s*.077,y+.058,z+.072,.065,.058,.07);
    k.ball(red,x+s*.03,y+.221,z+.094,.043,.025,.02,s*.39);
  }
}
function lamp(k,x,y,z){
  k.pot(oak,x,y+.02,z,.086,.04,.116);
  k.pot(gold,x,y+.165,z,.018,.255);
  k.ball(sage,x,y+.14,z,.073,.11,.073);
  k.pot(ivory,x,y+.343,z,.1,.184,.167);
  k.pot(gold,x,y+.256,z,.169,.015);
  k.pot(gold,x,y+.44,z,.104,.014);
}
function frame(k,x,y,z,w,h,c){
  for(let s of [-1,1]){
    k.box(c,x+s*w/2,y,z,.018,h+.01,.014);
    k.box(c,x,y+s*h/2,z,w,.018,.014);
  }
}
function car(k,x,y,z){
  k.box(red,x,y+.073,z,.33,.088,.145);
  k.box(navy,x,y+.142,z,.181,.069,.131);
  for(let s of [-1,1])for(let d of [-1,1]){
    k.ball(0x322524,x+s*.103,y+.048,z+d*.07,.048,.048,.022);
    k.ball(ivory,x+s*.103,y+.048,z+d*.089,.024,.024,.009);
  }
}
export function furnish(g,pv,f,theme,slot){
  const id=theme+slot,D=f.D,k=kit(g);
  polish(g,theme==='bedroom'||id==='study0'||id==='study1'?'wood':'metal');
  const front=new T.Group();
  front.position.set(0,0,D).sub(pv.position);
  pv.add(front);
  const m=kit(front), moving=f.parts.find(p=>p.move&&p.box&&p.box[0]>.25);
  if(moving && !moving.opacity && moving.box[1]>.15 && id!=='kitchen2' && id!=='bathroom1'){
    const [w,h]=moving.box,y=moving.pos[1];
    frame(m,0,y,.006,w-.064,h-.062,theme==='bedroom'?oak:gold);
    if(f.open.type==='door'){
      for(let s of [-1,1])m.pot(gold,f.open.pivot[0],y+h*.33*s,.012,.018,.091);
    }
  }
  const lock=f.parts.find(p=>p.box?.[0]===.18 && p.box[1]===.18 && p.pos[2]>0);
  if(lock){
    const [x,y,z]=lock.pos, b=lock.move?m:k, depth=z+.012+(lock.move?0:D);
    b.ball(0x392b24,x,y+.017,depth,.027,.027,.005);
    b.box(0x392b24,x,y-.017,depth,.026,.054,.006);
    for(let a of [-1,1])for(let t of [-1,1])b.ball(ivory,x+a*.069,y+t*.069,depth,.007);
  }
  if(id!=='bathroom1')contactShadow(g,f.w*1.65,D*2.65);
  const extra=[];
  switch(id){
    case 'kitchen0':
      m.box(navy,0,1.355,.009,.86,.024,.016);
      m.box(ivory,.146,1.08,.015,.216,.274,.01,-.12);
      for(let i=0;i<5;i++)m.box(0x8a7960,.145-i*.005,1.14-.034*i,.022,.139,.006,.003,-.12);
      m.ball(red,.161,1.205,.027,.028,.028,.013);
      m.box(gold,-.23,1.675,.017,.235,.071,.021);
      for(let i=0;i<4;i++)m.box(oak,-.29+i*.04,1.675,.029,.025,.03,.003);
      k.pot(sage,.21,1.98,.32,.167,.14,.092);break;
    case 'kitchen1':
      for(let i=0;i<3;i++)k.pot(ivory,0,1.282+i*.021,.305,.171,.022,.135);
      for(let i=0;i<9;i++)m.box(navy,-.26+i*.05,1.02,-.006,.004,.239,.004);break;
    case 'kitchen2':
      k.pot(red,-.245,1.105,.356,.188,.209,.181);
      k.pot(ivory,-.245,1.22,.356,.147,.034,.195);
      k.ball(oak,-.245,1.263,.356,.042,.034,.042);
      for(let s of [-1,1])k.box(oak,-.245+s*.211,1.158,.356,.09,.04,.067);
      frame(m,0,.395,.01,.84,.34,0x272624);break;
    case 'kitchen3':case 'bathroom0':{
      const bath=theme==='bathroom',h=f.h;
      bottle(k,-f.w*.414,h,.24,bath?sage:navy,.234);
      k.pot(ivory,f.w*.416,h+.059,.32,.054,.118,.043);
      for(let s of [-1,1]){
        k.box(s>0?red:navy,f.w*.416+s*.022,h+.17,.32,.013,.173,.012,-s*.13);
        k.box(ivory,f.w*.416+s*.033,h+.24,.32,.018,.04,.019);
      }
      k.box(bath?0x699e94:0xbb7253,-f.w*.41,h-.162,D+.036,.174,.334,.032);
      k.box(bath?0x699e94:0xbb7253,-f.w*.41,h+.01,D-.045,.174,.022,.188);
      for(let y of [.265,.287])k.box(ivory,-f.w*.41,h-y,D+.054,.17,.01,.004);
      break;
    }
    case 'bedroom0':
      for(let s of [-1,1])for(let y of [.44,1.34])frame(m,s*.239,y,.014,.393,y<1?.6:.997,gold);
      k.box(oak,0,1.995,.35,1.237,.06,.708);
      k.box(gold,0,1.972,.707,1.214,.014,.012);break;
    case 'bedroom1':lamp(k,-.38,1.1,.28);books(k,.28,1.1,.323);break;
    case 'bedroom2':
      k.box(0x93adbb,0,1.22,.059,.68,.49,.005);
      for(let i=0;i<2;i++)k.box(0xc9dedf,-.19+.048*i,1.24,.063,.017,.355,.003,-.46);
      for(let j=0;j<4;j++)bottle(k,.159+.086*j,.91,.38,[red,ivory,navy,sage][j],.124+.033*j);
      k.pot(0xc9817c,-.304,.948,.392,.088,.076);
      k.pot(gold,-.304,.992,.392,.09,.017);break;
    case 'bedroom3':lamp(k,0,.76,.25);break;
    case 'study0':books(k,-.344,.92,.35);bottle(k,.407,.92,.24,navy,.141);break;
    case 'study1':
      for(let y of [.47,1.38])for(let j=0;j<6;j++){
        const x=-.378+j*.069,h=.262+.031*(j%3);
        k.box([oak,red,sage,navy][j%4],x,y+h/2,.249,.063,h,.21);
        k.box(gold,x,y+.067,.357,.061,.016,.008);
      }break;
    case 'study2':for(let i=0;i<6;i++)m.box(0x26302e,0,1.36+.038*i,.013,.337,.016,.017);break;
    case 'study3':
      for(let i=0;i<24;i++){const a=Math.PI*i/12;m.box(gold,.171*Math.sin(a),.57+.171*Math.cos(a),.02,.009,.024,.025,-a)}
      books(k,0,1.13,.38);break;
    case 'playroom0':car(k,0,0,D+.143);break;
    case 'playroom1':
      for(let x of [-.21,.21]){
        m.box(navy,x,.891,.016,.187,.194,.022);frame(m,x,.891,.034,.195,.2,ivory);
        m.box(ivory,x,.891,.035,.016,.2,.011);m.box(ivory,x,.891,.035,.19,.016,.011);
      }break;
    case 'playroom2':{
      const claw=new T.Group();claw.position.set(0,1.35,.32);g.add(claw);
      const grip=kit(claw);
      grip.pot(navy,0,.027,0,.012,.206);
      grip.pot(gold,0,-.083,0,.051,.062);
      for(let s of [-1,1]){
        grip.box(navy,s*.055,-.139,0,.023,.112,.024,s*.56);
        grip.box(gold,s*.067,-.21,0,.022,.073,.025,-s*.59);
      }
      grip.done();extra.push({pivot:claw,pos:'y',to:1.212,pulse:true});
      for(let i=0;i<7;i++)k.ball(i%2?gold:ivory,(i-3)*.099,1.413,D,.021);
      break;
    }
    case 'playroom3':teddy(k,-.207,1.06,.348);car(k,.212,1.06,.347);break;
    case 'bathroom1':
      for(let i=0;i<3;i++)m.box(0xd6edf0,-.16+i*.04,1.68,.01,.012,.26,.004,-.52);
      break;
  }
  k.done();m.done();return extra;
}
export function propDetail(g,theme){
  polish(g,['kitchen','bathroom','final'].includes(theme)?'metal':'wood');
  const k=kit(g);
  contactShadow(g,theme==='bedroom'?2:1.58,theme==='bedroom'?2.65:1.24);
  if(theme==='kitchen'){
    bottle(k,-.51,.83,-.121,sage,.271);
    for(let i=0;i<4;i++)k.pot(ivory,.491,.85+.038*i,.008,.121,.041,.079);
    k.box(red,-.402,.694,.346,.207,.299,.028);
    k.box(red,-.402,.847,.255,.207,.027,.207);
    for(let y of [.588,.61])k.box(ivory,-.402,y,.362,.204,.011,.003);
  }else if(theme==='bedroom'){
    const geo=new T.PlaneGeometry(1.12,1.38,48,48),p=geo.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i);
      const fold=.017*Math.sin(24*x+6*y)+.009*Math.cos(31*y-7*x)+.018*Math.cos(12*x+3*y);
      p.setZ(i,fold-2.1*Math.max(0,Math.abs(x)-.49)-1.5*Math.max(0,-y-.617));
    }
    geo.computeVertexNormals();
    const quilt=paint('quilt',c=>{
      c.fillStyle='#795059';c.fillRect(0,0,512,512);
      for(let j=0;j<512;j+=64)for(let i of [0,7,29]){
        c.fillStyle=i===29?'#d9b39138':'#f3cda694';c.fillRect(0,j+i,512,4);c.fillRect(j+i,0,4,512);
      }
    },36);
    const blanket=new T.Mesh(geo,new T.MeshStandardMaterial({map:quilt,side:T.DoubleSide}));
    blanket.rotation.x=-Math.PI/2;blanket.position.set(0,.606,.209);g.add(blanket);
    k.ball(ivory,0,.615,-.602,.373,.099,.181,-.041);
    teddy(k,.337,.605,-.41);
  }else if(theme==='study'){
    for(let s of [-1,1]){
      k.box(ivory,.035+s*.108,.861,.06,.218,.029,.271,-s*.093);
      for(let i=0;i<8;i++)k.box(oak,.035+s*.108,.877,-.033+i*.025,.165,.002,.004,-s*.093);
    }
    k.box(gold,.363,.839,.117,.022,.015,.233);
    k.pot(oak,-.383,.926,.085,.108,.037);
    k.pot(gold,-.383,1,.085,.014,.132);
    k.ball(0x528481,-.383,1.187,.085,.157);
    for(let j=0;j<6;j++){
      const a=j*1.047;
      k.ball(0xbdb273,-.383+.123*Math.sin(a),1.187+.062*Math.cos(2*a),.085+.123*Math.cos(a),.046,.061,.043);
    }
  }else if(theme==='playroom'){
    teddy(k,.443,0,.282);car(k,-.33,0,.45);
  }else if(theme==='bathroom'){
    k.pot(ivory,.119,.921,-.209,.075,.144);
    k.pot(oak,.119,.995,-.209,.031,.003);
    bottle(k,-.117,.849,-.215,navy);
  }else if(theme==='start'){
    k.box(0xc99258,0,.459,.319,.119,.084,.017,-.083);
    k.ball(gold,0,.48,.336,.012);
    books(k,-.391,0,.13);
  }else{
    const light=new T.Mesh(new T.CylinderGeometry(.095,.096,.165,24),new T.MeshBasicMaterial({color:0xffcb79}));
    light.position.y=1.052;g.add(light);
    for(let j=0;j<6;j++)k.pot(gold,0,.962+j*.032,0,.098,.006);
    k.pot(gold,0,.5,0,.045,.049);
  }
  k.done();
}
export function rugFinish(mesh,inner){
  mesh.material.map=paint(inner?'rug':'border',(c)=>{
    c.fillStyle='#f5eddc';c.fillRect(0,0,512,512);
    for(let i=0;i<512;i+=4){
      c.fillStyle='#301f1829';c.fillRect(i,0,1,512);c.fillRect(0,i,512,1);
    }
    c.strokeStyle='#37251a9c';c.lineWidth=4;
    for(let i of [4,13,29])c.strokeRect(i,i,512-i*2,512-i*2);
    c.translate(256,256);c.scale(.92,1);c.rotate(Math.PI/4);
    for(let i of [56,69,137,146])c.strokeRect(-i,-i,i*2,i*2);
    for(let j=0;j<8;j++){
      c.rotate(Math.PI/4);dot(c,0,57,12,41,'#4e342c78');
    }
  },38);
}
export function art(g,clock,w,h,z){
  const map=paint(clock?'clock':'landscape',(c)=>{
    c.fillStyle='#fff0cb';c.fillRect(0,0,512,512);
    if(clock){
      c.translate(256,256);
      for(let i=0;i<60;i++){c.fillStyle='#3e2721';c.fillRect(-4,-234,8,i%5?12:34);c.rotate(Math.PI/30)}
      c.rotate(-1);c.fillRect(-9,-122,18,122);c.rotate(2.1);c.fillRect(-6,-174,12,174);dot(c,0,0,16,16,'#c98749');
    }else{
      c.fillStyle='#b5bdb0';c.fillRect(0,0,512,512);dot(c,366,122,57,73,'#f8ce8e');
      for(let j=0;j<4;j++){
        c.fillStyle=['#a6a38c','#858e72','#516e62','#304743'][j];c.beginPath();c.moveTo(0,512);
        for(let x=0;x<=512;x++)c.lineTo(x,211+67*j+52*Math.sin(x/91+2*j)+28*Math.cos(x/54+j));
        c.lineTo(512,512);c.fill();
      }
      c.strokeStyle='#efd09a';c.lineWidth=9;c.strokeRect(7,8,498,496);
    }
  });
  const face=new T.Mesh(clock?new T.CircleGeometry(w*.437,48):new T.PlaneGeometry(w*.91,h*.88),new T.MeshLambertMaterial({map}));
  face.position.z=z;g.add(face);
}

export function medallion(group,y,w,h,kind){
  const k=kit(group);
  frame(k,0,y,.045,w-.04,h-.04,oak);
  for(let s of [-1,1]){
    k.box(oak,s*.354,y,.042,.365,.013,.009);
    for(let i=0;i<3;i++)k.box(gold,s*(.21+i*.106),y,.054,.067,.067,.015,.785);
  }
  k.ball(navy,0,y,.056,.105,.105,.014);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    k.ball(kind==='exit'?gold:ivory,.049*Math.sin(a),y+.049*Math.cos(a),.073,.012,.039,.008,-a);
  }
  k.done();
}
