import * as T from 'three';
import {part,mat,paint,bakeStatic} from '../art/kit.js';
import {group,oval,box,drum,line} from '../art/miniatures.js';

const paper=0xfff1cc,steel=0x827b68,ink=0x29251e,red=0xaf3320,jade=0x449589;
function panel(g,x,y,z,w,h,id,draw,flat=false){
  const map=paint('seoul88-'+id,(c,r,S)=>{
    c.fillStyle='#fff3cf';c.fillRect(0,0,S,S);
    c.textAlign='center';c.textBaseline='middle';
    const type=(str,x,y,size,color='#30261e',width=476)=>{
      c.fillStyle=color;c.font='bold '+size+'px serif';c.fillText(str,x,y,width);
    };
    draw(c,type);
  },{size:512,grain:13});
  const m=new T.Mesh(new T.PlaneGeometry(w,h),mat('lam',0xffffff,map));
  m.position.set(x,y,z);if(flat)m.rotation.x=-Math.PI/2;
  g.add(m);return m;
}
function ring(g,x,y,z,r,t,c,flat=false){
  const m=new T.Mesh(new T.TorusGeometry(r,t,5,32),mat('lam',c));
  m.position.set(x,y,z);if(flat)m.rotation.x=Math.PI/2;g.add(m);return m;
}
function soft(g,c,x,y,z,w,h,d){
  return part(g,mat('lam',c),w,h,d,x,y,z,Math.min(w,h,d)*.17);
}
function home(g){
  const fan=group(g,-1.42,.438,-2.35);fan.rotation.y=.25;
  soft(fan,0xcce4ce,0,.033,0,.343,.064,.246);
  for(let i=0;i<4;i++)box(fan,i?jade:red,-.071+i*.046,.069,.085,.038,.022,.052);
  drum(fan,steel,0,.233,-.037,.023,.36);
  oval(fan,jade,0,.448,-.046,.096,.093,.115);
  const hub=group(fan,0,.448,.048);
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3;
    oval(hub,0x67beb0,Math.cos(a)*.115,Math.sin(a)*.115,0,.095,.061,.016).rotation.z=a+.42;
  }
  for(const r of [.049,.132,.219])ring(fan,0,.448,.086,r,.004,0xcad3c4);
  for(let i=0;i<12;i++)box(fan,0xa5b9ad,0,.448,.086,.004,.436,.004).rotation.z=i*Math.PI/12;
  oval(fan,paper,0,.448,.09,.049,.049,.018);
  const radio=group(g,-.61,.438,-2.33);radio.rotation.y=-.18;
  soft(radio,0x633521,0,.125,0,.432,.25,.156);
  box(radio,ink,0,.125,.08,.404,.214,.011);
  for(let i=0;i<11;i++)box(radio,0xa68557,-.083,.04+i*.016,.088,.196,.006,.008);
  for(const x of [.065,.147])oval(radio,paper,x,.066,.1,.029,.029,.019);
  panel(radio,.111,.151,.09,.139,.077,'radio',(c,t)=>{
    t('AM   FM',256,117,104);
    for(let i=0;i<20;i++)c.fillRect(25+i*24,221,6,i%4?68:125);
    c.fillStyle='#be2918';c.fillRect(208,193,12,245);
  });
  line(radio,steel,.004,[.152,.24,-.055],[.323,.615,-.055]);
  return hub;
}
function school(g){
  const d=group(g,-2.39,1.069,-2.43);
  soft(d,0x26645e,0,.022,0,.21,.044,.094);
  box(d,0x544335,0,.049,0,.21,.021,.094);
  for(let j=0;j<4;j++)drum(d,[paper,0xffdd77,0xf79b98,paper][j],-.042*j,.011,.087+.023*j,.009,.094).rotation.z=1.57;
  for(const [x,z] of [[-4.62,-.926],[-5.42,-.926]]){
    const b=group(g,x,.716,z);b.rotation.y=.08;
    box(b,paper,.12,.012,0,.24,.022,.301);
    panel(b,.12,.024,0,.24,.3,'schoolbook',(c,t)=>{
      c.fillStyle='#a7d3c0';c.fillRect(0,0,512,512);t('바 른 생 활',256,93,66);
      c.fillStyle='#f2a442';c.beginPath();c.arc(358,227,58,0,7);c.fill();
      c.fillStyle='#368465';c.beginPath();c.moveTo(0,400);c.lineTo(189,195);c.lineTo(512,400);c.fill();
      t('국민학교',256,459,39);
    },true);
    soft(b,0x99452d,-.17,.019,0,.088,.035,.245);
    box(b,0xf3bf37,-.17,.039,0,.066,.007,.158);
  }
}
function clinic(g){
  const folder=group(g,-2.237,.771,-.379);folder.rotation.y=-.21;
  box(folder,0x80513a,0,.008,0,.25,.015,.329);
  panel(folder,0,.018,0,.226,.305,'chart',(c,t)=>{
    t('진 료 기 록 부',256,64,50);t('성 명                생년월일',245,135,24);
    for(let i=0;i<10;i++)c.fillRect(28,165+i*34,456,2);
    for(const x of [28,121,389,482])c.fillRect(x,165,2,308);
  },true);
  box(folder,steel,0,.023,-.146,.1,.012,.033);
  const base=group(g,-3.68,0,-.39);
  soft(base,0xe3decb,0,.063,0,.398,.126,.52);
  soft(base,0x375351,.043,.133,0,.275,.029,.455);
  const dial=group(base,-.114,.155,0);
  dial.rotation.y=1.57;
  box(dial,steel,0,.229,0,.035,.48,.035);
  ring(dial,0,.501,.029,.143,.014,steel);
  const dialFace=new T.Mesh(new T.CircleGeometry(.143,36),mat('lam',paper));
  dialFace.position.set(0,.501,.03);dial.add(dialFace);
  for(let i=-12;i<=12;i++){
    const a=i*.21;
    box(dial,ink,.118*Math.sin(a),.501+.118*Math.cos(a),.033,.004,i%4?.012:.022,.004).rotation.z=-a;
  }
  box(dial,red,0,.545,.04,.008,.118,.005);
  for(let i=0;i<4;i++){
    const x=-.44+i*.123;
    drum(g,0x754027,x,1.564,-2.59,.047,.157);
    drum(g,paper,x,1.561,-2.59,.048,.074);
    drum(g,i%2?red:jade,x,1.655,-2.59,.04,.032);
  }
}
function studio(g){
  for(let i=0;i<3;i++){
    const x=1.77+i*.77;
    box(g,i%2?0xe4c799:0xded5b8,x,.949,-2.354,.39,.009,.249);
    for(let j=0;j<3;j++){
      box(g,ink,x-.11+.11*j,.959,-2.354,.089,.005,.11);
      oval(g,0xd09b67,x-.11+.11*j,.963,-2.353,.024,.005,.031);
    }
  }
  panel(g,1.58,1.54,-2.872,.43,.61,'film',(c,t)=>{
    c.fillStyle='#183e39';c.fillRect(0,0,512,512);t('천연색',256,71,84,'#ffdf98');
    c.fillStyle='#e6a52d';c.fillRect(115,162,282,216);c.fillStyle='#29221d';c.fillRect(115,131,282,45);c.fillRect(115,359,282,43);
    t('필 름',256,269,76);t('현 상 · 인 화',256,455,43,'#fff9cf');
  });
}
function bath(g){
  const bench=group(g,-2.36,.419,-.616);
  for(let i=0;i<2;i++){
    const a=group(bench,.23*i,0,.031*i);
    ring(a,0,.014,0,.075,.012,i?red:jade,true);
    drum(a,paper,0,.024,.073,.048,.024);
    panel(a,0,.037,.073,.069,.053,'key'+i,(_,t)=>t(i?'12':'7',256,265,344),true);
    box(a,steel,0,.01,-.125,.024,.012,.093);
    box(a,steel,.012,.01,-.159,.036,.012,.013);
  }
  soft(bench,0xe78f7b,.438,.031,-.06,.166,.06,.119);
  soft(bench,paper,.438,.073,-.06,.124,.051,.083);
}
function restaurant(g){
  const pad=group(g,-2.19,.947,-2.71);
  box(pad,paper,0,.014,0,.234,.028,.298);
  panel(pad,0,.03,0,.224,.286,'orders',(c,t)=>{
    t('아 사 원',256,61,66,'#bf3724');t('주문 전표',256,131,39);
    for(let j=0;j<7;j++)c.fillRect(20,179+j*49,468,3);
    t('짜장면        二',256,209,30);
  },true);
  drum(pad,red,.142,.008,0,.008,.21).rotation.x=1.57;
  panel(g,-4.444,1.59,0,.74,.99,'noodles',(c,t)=>{
    c.fillStyle='#a5291d';c.fillRect(0,0,512,512);t('여름 별미',256,66,56,'#fff5d9');
    c.fillStyle='#fff3c9';c.beginPath();c.ellipse(256,255,196,119,0,0,7);c.fill();
    c.fillStyle='#cae6ce';c.beginPath();c.ellipse(256,237,171,86,0,0,7);c.fill();
    for(let j=0;j<10;j++){c.strokeStyle='#edb953';c.lineWidth=6;c.beginPath();c.ellipse(244,234,93-j*5,34+j,Math.sin(j)*.4,0,7);c.stroke()}
    t('중 화 냉 면',256,444,71,'#fff7d9');
  }).rotation.y=1.571;
}
function station(g){
  const counter=group(g,-6.65,1.058,-4.07);
  box(counter,0xb76740,0,.016,0,.31,.032,.142);
  panel(counter,0,.034,0,.299,.137,'rail',(c,t)=>{
    t('서울 → 부산',256,124,72);t('무궁화호   어린이',256,260,55,'#a32323');t('1988. 8.     3호차',256,393,42);
  },true);
  for(const s of [-1,1])soft(counter,steel,.323,.027,s*.043,.224,.034,.031).rotation.y=s*.32;
  oval(counter,ink,.399,.043,0,.028,.018,.028);
  box(counter,steel,.44,.018,0,.077,.032,.041);
}
export function furnish(room,id){
  const decorate={home,school,hospital:clinic,photo:studio,bath,chinese:restaurant,station}[id];
  if(!decorate)return;
  const g=group(room);g.name='SeoulInteriors88';
  const moving=decorate(g);
  bakeStatic(g,o=>o===moving);
  return moving;
}
