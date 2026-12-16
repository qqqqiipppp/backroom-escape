import * as T from 'three';
import {makeRng} from '../maze.js';
import {part,mat,bakeStatic} from '../art/kit.js';
import {byId} from './layout.js';

// Paint directly onto the exported sign UVs. Leave the original night tint intact.
function enamel(w,h,bg,draw){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d'),r=makeRng(1988);
  const rect=(s,x,y,a,b)=>{c.fillStyle=s;c.fillRect(x,y,a,b)};
  const type=(word,x,y,size,color,width,weight=900)=>{
    c.textAlign='center';c.textBaseline='middle';
    c.font=weight+' '+size+'px "Noto Sans CJK KR",sans-serif';
    c.fillStyle=c.strokeStyle=color;c.lineWidth=size*.019;
    if(weight>700)c.strokeText(word,x,y,width);
    c.fillText(word,x,y,width);
  };
  rect(bg,0,0,w,h);draw(type,rect,c);
  for(let i=0;i<65;i++){
    const x=r()*w;
    rect('#6e371516',x,0,1+r()*4,r()*h*.11);
    rect('#79351012',x,h*(.85+.14*r()),1+r()*5,h*.15);
  }
  for(let i=0;i<w*h/42;i++)rect('#79421715',r()*w,r()*h,1+2*r(),2);
  for(const y of [0,h-5])rect('#634831',0,y,w,5);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}
function replace(root,name,map){
  map.flipY=false;
  root.traverse(o=>{
    if(o.material?.name!==name)return;
    o.material=o.material.clone();o.material.map=map;o.material.color.set(0xffffff);
  });
}
function blade(root,n,title,bg,ink){
  replace(root,'blade'+n,enamel(240,780,bg,type=>{
    [...title.replaceAll(' ','')].forEach((v,i)=>type(v,120,96+194*i,154,ink,210));
  }));
}
function box(g,color,x,y,z,w,h,d){
  return part(g,mat('lam',color),w,h,d,x,y,z);
}
function decal(g,map,x,y,z,w,h){
  const m=new T.Mesh(new T.PlaneGeometry(w,h),mat('lam',0xffffff,map));
  m.position.set(x,y,z);g.add(m);
}
export function sambo(outdoor,city){
  const root=city.getObjectByName('Shop_5'),title=byId('arcade').name;
  const cream='#efe8db',black='#292633',red='#d84340';
  replace(root,'title5',enamel(2048,320,cream,(type,rect)=>{
    type('최신 칼라 16비트 전자 컴퓨터·게임',1024,57,47,'#4284a8',1270,700);
    type('삼 보  랜 드',1025,188,185,black,960);
    ['지능개발','두뇌발전'].forEach((word,j)=>{
      [...word].forEach((v,i)=>type(v,j?1600:494,49+i*73,65,red,99));
    });
    for(const x of [22,2020])for(const y of [16,296])rect('#786856',x,y,8,8);
  }));
  blade(root,5,title,cream,black);
  const g=new T.Group();outdoor.add(g);g.position.set(28.64,0,46.298);g.rotation.y=Math.PI;
  // Folded metal hood, brick shopfront, old window lettering.
  box(g,0xb4afa0,0,2.776,.76,7.41,.088,1.31).rotation.x=.295;
  box(g,0xe1d7c3,0,2.477,1.39,7.43,.227,.099);
  box(g,0x655d53,0,2.375,1.446,7.46,.035,.044);
  for(const x of [-3.5,-.51,2.99])box(g,0x7c786d,x,2.477,1.45,.039,.227,.019);
  decal(g,enamel(740,148,'#bfdbce',type=>type('컴 퓨 터    게 임',370,75,88,'#233e42',680)),1.68,2.04,.239,1.32,.27);
  decal(g,enamel(384,510,'#152343',(type,rect,c)=>{
    type('우 주 대 전',192,58,63,'#ffcc65',354);
    for(let i=0;i<47;i++)rect('#ffffcd',i*71%382,102+i*53%380,4,4);
    c.fillStyle='#ef6741';c.beginPath();c.arc(109,261,84,0,7);c.fill();
    c.strokeStyle='#ffc348';c.lineWidth=14;c.beginPath();c.ellipse(109,261,122,22,-.55,0,7);c.stroke();
    type('50원 · 100원',192,444,45,'#c0ffee',340);
  }),-.23,1.49,.246,.78,1.03);
  for(const x of [-2.96,-2.11])decal(g,enamel(256,104,'#ffe4a1',type=>type('뽑 기',128,52,72,red,236)),x,.46,.939,.53,.214);
  bakeStatic(g);
}
export function arcadeSign(room){
  replace(room,'typee29885202020ebb38420eb829820eb9dbc202020ec98a420eb9dbd20ec8ba4202020e29885243957ffce53',
    enamel(1536,166,'#243957',type=>type('★    삼 보  랜 드    ★',768,82,130,'#ffce53',1440)));
}

function gupoBoard(inside=false){
  const w=inside?1280:2048,h=inside?238:320;
  return enamel(w,h,'#f2da7d',(type,rect,c)=>{
    for(const y of [12,h-22])rect('#fff5c1',0,y,w,10);
    const positions=inside?[.21,.38,.62,.79]:[.368,.48,.613,.718];
    [...byId('store').name.replaceAll(' ','')].forEach((v,i)=>{
      const x=w*positions[i];
      type(v,x+4,h*.53,h*.595,'#be9e58',w*.15);
      type(v,x,h*.49,h*.595,i<2?'#bd3023':'#29282b',w*.15);
    });
    if(inside)return;
    for(const x of [552,1690]){
      c.save();c.translate(x,160);
      for(const [r,color] of [[98,'#294f57'],[87,'#fff4ca'],[72,'#bf3628']]){
        c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();
      }
      type('米',0,-2,119,'#fff4ca',142);c.restore();
    }
  });
}
export function marketSign(room){
  replace(room,'typeed968920ebb3b520ec838120ed9a8c477563fff6da',gupoBoard(true));
}
export function gupo(outdoor,city){
  const root=city.getObjectByName('Shop_4');
  replace(root,'title4',gupoBoard());
  blade(root,4,byId('store').name,'#ffeca4','#302a24');
  const g=new T.Group();outdoor.add(g);g.position.set(20.513,0,46.298);g.rotation.y=Math.PI;
  // Seam strips and scalloped green canvas valance.
  box(g,0x286849,0,2.778,.76,7.418,.094,1.313).rotation.x=.295;
  box(g,0x225b42,0,2.445,1.38,7.414,.237,.102);
  for(let i=-8;i<=8;i++){
    const x=i*.436;
    box(g,0x3e805c,x-.21,2.837,.755,.021,.016,1.31).rotation.x=.295;
    const hem=new T.Mesh(new T.SphereGeometry(1,14,8),mat('lam',0x286849));
    hem.scale.set(.22,.084,.049);hem.position.set(x,2.33,1.393);g.add(hem);
  }
  box(g,0xeee2b8,0,2.357,1.441,7.417,.022,.014);
  // Low roadside wooden display platform, inside the stand's collision bounds.
  for(const x of [.23,2.32])for(const z of [.32,.972])box(g,0x6e432b,x,.245,z,.122,.36,.11);
  for(const z of [.322,.972])box(g,0x8d5330,1.273,.385,z,2.38,.128,.085);
  for(let i=0;i<7;i++)box(g,i%2?0xba8250:0xcb965d,1.273,.478,.256+i*.133,2.46,.069,.126);
  decal(g,enamel(480,144,'#fff3c4',type=>type('과 일 · 잡 화',240,72,89,'#a52d1a',424)),1.28,.339,1.05,.88,.264);
  bakeStatic(g);
}

// The platform scenery already carries the 부산행 무궁화호 signs.
export function seoulStation(city){
  replace(city,'title9',enamel(1536,316,'#203f62',(type,rect,c)=>{
    c.strokeStyle='#fff6d8';c.lineWidth=13;c.beginPath();c.arc(172,156,85,0,Math.PI*2);c.stroke();
    for(const y of [131,168])rect('#fff6d8',46,y,252,12);
    type('서    울    역',837,116,165,'#fff6d8',916);
    type('SEOUL   STATION',837,250,54,'#fff6d8',700);
  }));
}
export function departureBoard(room){
  replace(room,'typeeb8ba4202020ec98a8202020ec97ad243957fff6da',
    enamel(960,164,'#243957',type=>type('서    울    역',480,82,125,'#fff6da',810)));
  replace(room,'type31303a333020202020ed86b52020ec9dbc20202020ebb680ec82b0273549fff8e8',
    enamel(1024,138,'#fff8e8',type=>type('10:30    무궁화    부산',512,69,89,'#273549',975)));
}
