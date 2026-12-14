// A little space explorer's room. Geometry in local metres, baked by material.
import * as T from 'three';
import {paint,part,cyl,mat,woodTex,bakeStatic} from '../art/kit.js';

function star(c,x,y,r,n=5) {
  c.beginPath();
  for(let i=0;i<n*2;i++){
    const t=Math.PI*i/n, a=i%2?r*.42:r;
    c.lineTo(x+Math.sin(t)*a,y-Math.cos(t)*a);
  }
  c.closePath();c.fill();
}
function circle(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
}
function planet(c,x,y,r){
  c.save();c.translate(x,y);c.rotate(-.37);
  circle(c,0,0,r,'#ed8461');
  c.strokeStyle='#ffda83';c.lineWidth=.19*r;c.beginPath();c.ellipse(0,0,r*1.58,r*.32,0,-.46,Math.PI+.46);c.stroke();c.restore();
}
function fabric(c,r,S){
  c.fillStyle='#174963';c.fillRect(0,0,S,S);
  for(let i=0;i<110;i++)circle(c,r()*S,r()*S,1+r()*2,'#85bfcc');
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    let x=64+128*i,y=64+128*j;
    if((i+j)%2){c.fillStyle='#ffda80';star(c,x,y,26);}
    else planet(c,x,y,25);
  }
  c.strokeStyle='#fff2';c.lineWidth=1;
  for(let i=0;i<S;i+=4)c.fillRect(i,0,.12,S);
}
function landscape(c,r,S){
  const sky=c.createLinearGradient(0,0,0,S);
  sky.addColorStop(0,'#51b6ee');sky.addColorStop(1,'#e3fbff');c.fillStyle=sky;c.fillRect(0,0,S,S);
  for(const [x,y] of [[38,110],[329,155],[173,247],[475,74]]){
    for(let i=-2;i<=2;i++)circle(c,x+24*i,y-6*(2-Math.abs(i)),35-8*Math.abs(i),'#fffdf1');
  }
  for(let i=0;i<20;i++)circle(c,30*i,395,45+r()*52,'#75b896');
  for(let i=0;i<3;i++){
    const x=i*201-29,y=372-i%2*30;
    c.fillStyle='#fff2cd';c.fillRect(x,y,156,160);
    c.fillStyle=['#426d90','#e47b58','#456588'][i];c.beginPath();c.moveTo(x-16,y);c.lineTo(x+78,y-77);c.lineTo(x+170,y);c.fill();
    for(let k=0;k<3;k++)c.fillRect(x+14+k*50,y+21,27,52);
  }
  for(let i=0;i<13;i++)circle(c,45*i,511,30+r()*40,i%2?'#569673':'#97ca78');
  c.fillStyle='#ffffff44';for(let x of [62,96,416]){c.beginPath();c.moveTo(x,0);c.lineTo(x+16,0);c.lineTo(x-180,S);c.lineTo(x-196,S);c.fill();}
}
export function bedroom(scene){
  const room=new T.Group();room.name='Star bedroom';room.position.y=2.8;scene.add(room);
  const solid=color=>mat('lam',color), oak=mat('lam',0xffffff,woodTex(0xb96e3e)),
    ivory=solid(0xffedc5), gold=solid(0xffbf51), teal=solid(0x398782), dark=solid(0x255363), red=solid(0xe75a3a);
  function panel(g,m,w,h,x,y,z,ry=0,rx=0){
    const o=new T.Mesh(new T.PlaneGeometry(w,h),m);o.position.set(x,y,z);o.rotation.set(rx,ry,0);g.add(o);return o;
  }
  const paper=paint('orbit-wall',(c,r,S)=>{
    c.fillStyle='#fff0cf';c.fillRect(0,0,S,S);
    for(let i=0;i<8;i++)for(let j=0;j<8;j++){
      c.fillStyle=(i+j)%2?'#eac89d':'#e4d7b7';star(c,32+i*64,32+j*64,(i+j)%2?8:4,4);
    }
  });
  for(const [x,z,len,rot] of [[2.48,.01,4.94,0],[.01,2.23,4.44,Math.PI/2],[2.48,4.438,4.94,Math.PI],[4.938,1.5,3,-Math.PI/2],[4.938,4.17,.54,-Math.PI/2]]){
    const g=new T.Group();room.add(g);g.position.set(x,0,z);g.rotation.y=rot;
    panel(g,mat('lam',0xffffff,paper,[len/1.8,1]),len,1.84,0,1.66,0);
    part(g,teal,len,.75,.018,0,.375,.008,0);
    for(let u=-len/2+.08;u<len/2;u+=.31)part(g,solid(0x549f91),.024,.73,.016,u,.375,.019,0);
    for(const y of [.06,.76,2.54]){
      part(g,ivory,len,.083,.055,0,y,.027,.009);
      part(g,oak,len,.018,.064,0,y-.043,.03,.004);
    }
  }
  panel(room,solid(0xfff4db),4.9,4.4,2.48,2.588,2.2,0,Math.PI/2);
  const sky=new T.MeshBasicMaterial({map:paint('town-view',landscape)});
  for(const [x,z,ry] of [[2.75,.02,0],[.02,2.36,Math.PI/2]]){
    const g=new T.Group();room.add(g);g.position.set(x,1.49,z);g.rotation.y=ry;
    panel(g,sky,1.38,1.24,0,0,.024);
    for(let s of [-1,1]){
      part(g,ivory,.072,1.35,.09,s*.707,0,.06);
      part(g,ivory,1.59,.075,s<0?.19:.09,0,s*.65,.09);
      for(let i=0;i<7;i++){
        const shade=[0x215b5d,0x3f8b84,0x559e94][i%3];
        part(g,solid(shade),.077,1.55+i%3*.022,.093,s*(.615+i*.052),-.028,.143+.025*Math.cos(i*2),.033,[0,0,s*.054]);
        cyl(g,gold,.015,.015,.12,s*(.57+i*.052),.78,.15,8);
      }
      cyl(g,gold,.044,.044,.06,s*1.04,.829,.145,12,[0,0,Math.PI/2]);
    }
    part(g,ivory,.04,1.24,.06,0,0,.067);part(g,ivory,1.38,.039,.06,0,.05,.065);
    cyl(g,oak,.022,.022,2.1,0,.83,.145,12,[0,0,Math.PI/2]);
  }
  const rug=paint('polar-rug',(c,r,S)=>{
    for(const [d,col] of [[0,'#9e4733'],[6,'#ffca65'],[12,'#d95936'],[36,'#ffe0a0'],[42,'#1b6675'],[52,'#f7ce7a'],[55,'#257684']]){
      c.fillStyle=col;c.fillRect(d,d,S-d*2,S-d*2);
    }
    c.fillStyle='#fff0bf';for(let i=0;i<4;i++){
      for(let j=0;j<15;j++)star(c,32+j*32,24,9,4);
      c.translate(S,0);c.rotate(Math.PI/2);
    }
    for(let i=0;i<7;i++)for(let j=0;j<7;j++){
      c.fillStyle=(i+j)%2?'#48a09d':'#ffda87';star(c,88+i*56,88+j*56,(i+j)%2?18:10,4);
    }
    planet(c,256,256,65);
  },{grain:28});
  panel(room,mat('lam',0xffffff,rug),2.5,2,2.25,.007,2.6,0,-Math.PI/2);
  const box=(...a)=>part(room,...a);
  // Keep the clearances under the bed and desk.
  for(const x of [.13,2.07])for(const z of [.13,1.17])cyl(room,oak,.052,.034,.33,x,.165,z);
  box(oak,2,.087,1.10,1.1,.343,.65,.025);
  box(ivory,1.99,.116,1.1,1.1,.418,.65,.05);
  box(oak,.089,.58,1.13,.12,.583,.65,.044);
  for(const z of [.14,1.16])box(ivory,.49,.125,.47,.46,.525,z*.71+.19,.06,[0,0,-.15]);
  const quilt=mat('lam',0xffffff,paint('orbit-quilt',fabric),[1.75,1.4]);
  // Drape the patterned cover over the mattress with continuous UVs.
  const cloth=new T.PlaneGeometry(1.42,1.44,42,54),pos=cloth.attributes.position;
  for(let i=0;i<pos.count;i++){
    const u=pos.getX(i),v=pos.getY(i),d=Math.max(0,Math.abs(v)-.492);
    const arc=Math.min(Math.PI/2,d/.085);
    pos.setXYZ(i,1.39+u,.512-.085*(1-Math.cos(arc))-Math.max(0,d-.134)+.012*Math.cos(u*24+v*3),
      .65-Math.sign(v)*(Math.min(.492,Math.abs(v))+Math.sin(arc)*(.085+.012*Math.cos(24*u))));
  }
  cloth.computeVertexNormals();room.add(new T.Mesh(cloth,quilt));
  box(red,.125,.062,1.15,.75,.518,.65,.03);
  for(const x of [3.64,4.86])for(const z of [.14,.66])box(oak,.074,.73,.074,x,.365,z);
  box(oak,1.34,.06,.65,4.25,.738,.4,.025);
  for(const x of [3.94,4.56]){
    box(dark,.57,.117,.41,x,.664,.48,.015);
    cyl(room,gold,.028,.028,.04,x,.66,.7,14,[Math.PI/2,0,0]);
  }
  for(let i=0;i<4;i++)box([teal,red,gold,dark][i],.29,.045,.21,4.57,.795+.045*i,.42,.009,[0,.11*i,0]);
  cyl(room,teal,.074,.113,.06,3.86,.79,.4);
  cyl(room,oak,.019,.019,.32,3.86,.96,.4);
  cyl(room,mat('glow',0xffce72),.105,.19,.21,3.86,1.18,.4,24);
  const poster=paint('launch',(c,r,S)=>{
    c.fillStyle='#153959';c.fillRect(0,0,S,S);
    for(let i=0;i<58;i++){c.fillStyle='#ffeac6';star(c,r()*512,r()*512,3+r()*9,4);}
    planet(c,106,126,53);c.translate(277,234);c.rotate(.49);
    c.fillStyle='#ff9e2a';c.beginPath();c.moveTo(-35,84);c.lineTo(0,217);c.lineTo(35,84);c.fill();
    c.fillStyle='#fa5836';c.beginPath();c.moveTo(-95,135);c.lineTo(0,-40);c.lineTo(95,135);c.fill();
    c.fillStyle='ivory';c.beginPath();c.ellipse(0,-6,55,122,0,0,7);c.fill();circle(c,0,-36,34,'#e56d37');circle(c,0,-36,23,'#357591');
  });
  const mountains=paint('mars-hills',(c,r,S)=>{
    c.fillStyle='#ffdfaa';c.fillRect(0,0,S,S);circle(c,316,170,101,'#ff843a');
    for(const [y,color] of [[193,'#248e92'],[276,'#17496a']]){
      c.fillStyle=color;c.beginPath();c.moveTo(0,y+154);c.lineTo(126,y);c.lineTo(228,y+90);
      c.lineTo(347,y-32);c.lineTo(S,y+138);c.lineTo(S,S);c.lineTo(0,S);c.fill();
    }
  });
  const orbit=paint('orbit-view',(c,r,S)=>{
    c.fillStyle='#202d51';c.fillRect(0,0,S,S);planet(c,249,262,136);
    for(let i=0;i<36;i++){c.fillStyle='#ffeac6';star(c,r()*S,r()*S,4+r()*10,4);}
  });
  for(const [x,z,rot] of [[1.05,.05,0],[4.939,1.61,-Math.PI/2],[2.45,4.41,Math.PI]]){
    const g=new T.Group();g.position.set(x,1.54,z);g.rotation.y=rot;room.add(g);
    part(g,oak,.81,.99,.055,0,0,.006);part(g,ivory,.76,.94,.03,0,0,.028);
    panel(g,mat('glow',0xffffff,rot===0?poster:rot<0?mountains:orbit),.68,.86,0,0,.046);
  }
  const light=paint('sun-patch',(c,r,S)=>{
    c.clearRect(0,0,S,S);c.filter='blur(12px)';c.fillStyle='#ffe3a2';
    for(let x of [42,268])for(let y of [42,268])c.fillRect(x,y,202,202);
  },{grain:0});
  const shade=paint('shade',(c,r,S)=>{
    const a=c.createRadialGradient(256,256,0,256,256,256);a.addColorStop(0,'#301627cf');a.addColorStop(.66,'#281b2066');a.addColorStop(1,'#26120a00');c.fillStyle=a;c.fillRect(0,0,S,S);
  },{grain:0});
  for(const [x,z,w,d] of [[1,.63,3,2],[4.22,.35,2.1,1.41],[.49,3.97,1.42,1.26],[2.3,.77,.7,.58],[3.45,1.58,1.86,2.69],[1,2.43,2.17,1.54]]){
    const sun=z>1&&z<3;
    panel(room,new T.MeshBasicMaterial({map:sun?light:shade,transparent:true,opacity:sun?.31:.84,depthWrite:false}),w,d,x,.011,z,sun?.29:0,-Math.PI/2);
  }
  bakeStatic(room);
  return room;
}
