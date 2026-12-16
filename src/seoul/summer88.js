import * as T from 'three';
import {mat,part,paint,bakeStatic} from '../art/kit.js';
import {group,line,oval} from '../art/miniatures.js';

const scarlet='#bd2922',blue='#174782',ink='#272d30',cream='#fff2ce';
function graphic(g,key,w,h,x,y,z,rot,draw,side=false){
  const map=paint('summer-88-'+key,(c,r,S)=>{
    c.fillStyle=cream;c.fillRect(0,0,S,S);
    c.scale(S/600,S/600);
    const text=(str,x,y,size,color=ink,width=555)=>{
      c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
      c.font='900 '+size+'px serif';c.fillText(str,x,y,width);
    };
    draw(c,text,r);
  },{size:key==='banner'?1024:512,grain:10});
  const material=mat('lam',0xffffff,map);
  if(side)material.side=T.DoubleSide;
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material);
  mesh.position.set(x,y,z);mesh.rotation.y=rot;g.add(mesh);
  return mesh;
}
function korea(c){
  c.fillStyle='#fffdf7';c.fillRect(0,0,600,600);
  c.translate(300,300);c.scale(1,1.5);
  const theta=Math.atan2(2,3);
  c.save();c.rotate(theta);
  c.fillStyle=scarlet;c.beginPath();c.arc(0,0,100,0,Math.PI*2);c.fill();
  c.fillStyle=blue;c.beginPath();c.arc(0,0,100,0,Math.PI);
  c.arc(-50,0,50,Math.PI,0,true);c.arc(50,0,50,Math.PI,0);c.fill();
  c.restore();c.fillStyle='#171b20';
  for(const [angle,bits] of [[theta+Math.PI,'000'],[-theta,'101'],[Math.PI-theta,'010'],[theta,'111']]){
    c.save();c.rotate(angle);
    for(let j=0;j<3;j++){
      const x=150+j*18.75;
      if(bits[j]==='0')c.fillRect(x,-50,12.5,100);
      else{c.fillRect(x,-50,12.5,46.875);c.fillRect(x,3.125,12.5,46.875)}
    }
    c.restore();
  }
}
export function summerStreet(city){
  const g=group(city);g.name='Summer1988';
  // Opposite faces use upright lettering in both directions.
  const span=group(g,-21.43,3.92,.051);span.rotation.y=Math.PI/2-.1145;
  for(const s of [-1,1]){
    graphic(span,'banner',6.69,.791,0,0,s*.006,s===1?0:Math.PI,(c,t)=>{
      c.fillStyle=blue;c.fillRect(0,0,600,29);
      c.fillStyle=scarlet;c.fillRect(0,570,600,30);
      t('88 서울올림픽',162,294,227,scarlet,259);
      t('성공 개최를 기원합니다',435,294,204,blue,270);
      t('새 봄 동    주 민 일 동',300,494,71,ink,148);
    });
    for(const y of [-.36,.36])line(span,0x766348,.013,[3.33*s,y,0],[3.73*s,y+.08,0]);
  }
  for(const [x,z] of [[-21,-3.657],[-21.853,3.76],[21.799,-3.657]]){
    const flag=group(g,x,2.941,z);flag.rotation.y=z<0?-Math.PI/2:Math.PI/2;
    line(flag,0xc5b590,.02,[0,-.1,0],[1.104,.184,0]);
    const m=graphic(flag,'flag',.897,.598,.655,-.14,0,0,korea,true);
    m.rotation.z=.252;
    oval(flag,0xd49526,1.115,.188,0,.046,.054,.046);
  }
  bakeStatic(g);
}
function calendar(g){
  const cal=group(g,.883,1.841,-1.295);cal.rotation.y=-Math.PI/2;
  part(cal,mat('lam',0x864524),.56,.034,.041,0,.375,0);
  graphic(cal,'calendar',.532,.733,0,0,.012,0,(c,t)=>{
    t('一九八八',300,40,30);t('8',300,114,125,scarlet);t('1988',102,131,35);
    t('八月',500,131,35);
    c.fillStyle=ink;c.fillRect(28,187,544,3);
    [...'일월화수목금토'].forEach((v,i)=>t(v,72+i*76,215,31,i===0?scarlet:ink));
    for(let d=1;d<=31;d++){
      const col=d%7;
      t(String(d),72+col*76,266+Math.floor(d/7)*58,42,col===0||d===15?scarlet:col===6?blue:ink);
    }
    c.fillStyle=blue;c.fillRect(0,543,600,57);t('구 포 상 회',300,572,39,cream);
  });
  const paper=group(g,-1.786,.324,.119);paper.rotation.y=.154;
  part(paper,mat('lam',0xd9caac),.342,.011,.432,0,0,0,.002);
  graphic(paper,'news',.34,.43,0,.007,0,0,(c,t,r)=>{
    t('새 봄 신 문',300,55,69);t('1988년 8월  ·  동네 소식',300,115,23);
    c.fillStyle=ink;c.fillRect(25,139,550,5);
    t('서울올림픽 준비 한창',300,195,54);
    c.fillStyle='#697572';c.fillRect(30,244,252,142);
    for(let j=0;j<11;j++){
      const h=35+r()*70;c.fillStyle='#263938';c.fillRect(34+j*22,382-h,21,h);
    }
    for(let j=0;j<12;j++)for(let i=0;i<23;i++){
      if(j<6&&i<11)continue;
      c.fillStyle='#534c40';c.fillRect(30+i*24,248+j*26,13+r()*6,4+r()*14);
    }
  }).rotation.x=-Math.PI/2;
}
function schoolBoard(g){
  const b=group(g,-3.16,1.89,3.513);b.rotation.y=Math.PI;
  part(b,mat('lam',0x79471f),3.24,1.255,.052,0,0,0);
  part(b,mat('lam',0x2e675c),3.158,1.169,.025,0,0,.031);
  for(let i=0;i<3;i++){
    graphic(b,'sport'+i,.792,1.008,(i-1)*.993,0,.056,0,(c,t,r)=>{
      const colors=[blue,scarlet,'#146947'],color=colors[i];
      t(['힘차게 달려요','서울올림픽','우리도 응원해요'][i],300,76,61,color);
      c.fillStyle=['#8acca7','#f2bd58','#6facdc'][i];c.fillRect(26,135,548,339);
      c.fillStyle='#fff4bd';c.beginPath();c.arc(455,213,47,0,7);c.fill();
      for(let j=0;j<3;j++){
        c.strokeStyle=cream;c.lineWidth=8;c.beginPath();c.moveTo(32,384+j*33);c.lineTo(568,342+j*33);c.stroke();
      }
      c.save();c.translate(275,281);c.rotate([.24,-.14,.11][i]);c.lineCap='round';
      function stroke(cl,w,...pts){
        c.strokeStyle=cl;c.lineWidth=w;c.beginPath();pts.forEach(([x,y],k)=>k?c.lineTo(x,y):c.moveTo(x,y));c.stroke();
      }
      stroke(ink,31,[0,54],[-65,127],[-155,107]);
      stroke(ink,31,[0,54],[83,67],[109,151]);
      stroke(color,31,[-5,-16],[-86,-26],[-112,33]);
      stroke(color,31,[12,-13],[78,13],[114,-56]);
      stroke(color,69,[1,-17],[0,48]);
      c.fillStyle=ink;c.beginPath();c.arc(12,-77,36,0,7);c.fill();
      stroke(cream,10,[-18,-86],[44,-86]);
      if(i===1){c.fillStyle=scarlet;c.beginPath();c.arc(135,-100,28,0,7);c.fill()}
      c.restore();t(['세계는 하나','새봄국민학교','대한민국 파이팅'][i],300,533,43);
      for(let j=0;j<1300;j++){c.fillStyle='#fff5dc36';c.fillRect(r()*600,r()*600,6,2)}
    });
    for(const x of [-.334,.334])oval(b,0xe9b745,(i-1)*.993+x,.45,.065,.015,.015,.009);
  }
}
export function summerRoom(room,id){
  if(id!=='home'&&id!=='school')return;
  const g=group(room);g.name='SummerInterior88';
  if(id==='home')calendar(g);else schoolBoard(g);
  bakeStatic(g);
}

// One clock face for every room, redrawn only when the displayed minute changes.
let face,minute=-1;
export function syncClocks(root){
  root.traverse(o=>{
    if(o.material?.name!=='clock')return;
    if(!face){
      const c=document.createElement('canvas');c.width=c.height=256;
      face=new T.CanvasTexture(c);face.colorSpace=T.SRGBColorSpace;face.flipY=false;
      updateClocks(17.5);
    }
    o.material=o.material.clone();o.material.map=face;
  });
}
export function updateClocks(hour){
  const value=Math.floor(hour*60);
  if(!face||value===minute)return;
  minute=value;
  const c=face.image.getContext('2d');
  c.fillStyle=cream;c.fillRect(0,0,256,256);c.fillStyle=ink;
  c.font='bold 26px serif';c.textBaseline='middle';c.textAlign='center';
  for(let i=1;i<=12;i++)c.fillText(i,128+94*Math.sin(i*Math.PI/6),128-94*Math.cos(i*Math.PI/6));
  for(const [period,len,w] of [[720,55,10],[60,83,6]]){
    const a=value*2*Math.PI/period;
    c.strokeStyle=ink;c.lineWidth=w;c.beginPath();c.moveTo(128,128);
    c.lineTo(128+len*Math.sin(a),128-len*Math.cos(a));c.stroke();
  }
  c.fillStyle=scarlet;c.beginPath();c.arc(128,128,8,0,7);c.fill();face.needsUpdate=true;
}
