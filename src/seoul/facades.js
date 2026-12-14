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
    type('★  100원  ★',192,444,45,'#c0ffee',340);
  }),-.23,1.49,.246,.78,1.03);
  for(const x of [-2.96,-2.11])decal(g,enamel(256,104,'#ffe4a1',type=>type('뽑 기',128,52,72,red,236)),x,.46,.939,.53,.214);
  bakeStatic(g);
}
export function arcadeSign(room){
  replace(room,'typee29885202020ebb38420eb829820eb9dbc202020ec98a420eb9dbd20ec8ba4202020e29885243957ffce53',
    enamel(1536,166,'#243957',type=>type('★    삼 보  랜 드    ★',768,82,130,'#ffce53',1440)));
}
