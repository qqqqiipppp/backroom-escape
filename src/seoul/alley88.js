import * as T from 'three';
import {mat,paint,bakeStatic} from '../art/kit.js';
import {group,box,drum,line,oval} from '../art/miniatures.js';

// Street coordinates are local to the exported town. Only use existing wall and pole footprints.
function flyer(g,x,y,z,i,angle){
  const texts=[['피아노','원생 모집','새봄 음악학원'],['전파사','라디오 · 전축','수리합니다'],['쌀 배달','연탄도 있습니다','구포 상회']];
  const map=paint('seoul-flyer-'+i,(c,r,S)=>{
    const [title,mid,end]=texts[i],ink=['#842820','#233c62','#225747'][i];
    c.fillStyle=['#eee5bb','#e6e0c9','#f0d28d'][i];c.fillRect(0,0,S,S);
    c.fillStyle=ink;c.fillRect(18,22,476,156);c.textAlign='center';
    c.fillStyle='#fff6e4';c.font='900 103px serif';c.fillText(title,256,145,427);
    c.fillStyle=ink;c.font='bold 71px serif';c.fillText(mid,256,273,450);
    c.fillRect(25,312,462,5);c.font='bold 49px serif';c.fillText(end,256,389,427);
    for(let j=0;j<14;j++)c.fillRect(16+36*j,430,2,80);
  },{size:256*2,grain:27});
  const sheet=new T.Mesh(new T.PlaneGeometry(.269,.409),mat('lam',0xffffff,map));
  sheet.position.set(x,y,z);sheet.rotation.set(0,angle,(i-1)*.063,'YXZ');g.add(sheet);
}
function laundry(g,x,z){
  const a=group(g,x,3.4,z),metal=0x706255;
  for(const s of [-1,1])drum(a,metal,s*1.51,1.96,0,.021,1.08);
  line(a,metal,.009,[-1.51,2.39,0],[0,2.27,.025],[1.51,2.39,0]);
  for(let i=0;i<4;i++){
    const u=(i-1.5)*.71,y=2.27+.054*u*u;
    const cloth=group(a,u,y,.027);
    const h=[.54,.65,.49,.61][i],c=[0xffedcc,0x7ab6bc,0xffb09b,0xe8e2c3][i];
    cloth.rotation.z=.102*u;
    const geo=new T.PlaneGeometry(.46,h,10,4),v=geo.attributes.position;
    for(let j=0;j<v.count;j++)v.setZ(j,.025*Math.cos(v.getX(j)*36)+.035*(.5-v.getY(j)));
    geo.computeVertexNormals();
    const towel=new T.Mesh(geo,new T.MeshLambertMaterial({color:c,side:T.DoubleSide}));
    towel.position.y=-h/2;cloth.add(towel);
    for(const s of [-1,1])box(cloth,0x986139,.172*s,0,.04,.021,.094,.039);
    if(i%2){
      for(const s of [-1,1])box(cloth,c,.265*s,-.13,.02,.127,.178,.042).rotation.z=s*.33;
    }else for(const dy of [.04,.084])box(cloth,0xad6445,0,-h+dy,.061,.46,.017,.009);
  }
}
function ash(g,x,z){
  const a=group(g,x,3.4,z);
  for(let j=0;j<3;j++){
    const dx=j===0?-.16:.083,dz=j===2?.126:-.124;
    drum(a,0xbd9981,dx,.121,dz,.108,.24,.112,16);
    for(let k=0;k<14;k++){
      const r=k<9?.077:.039,t=k<9?k*.698:k*1.257;
      drum(a,0x64473b,dx+Math.sin(t)*r,.242,dz+Math.cos(t)*r,.011,.003,.011,7);
    }
  }
  for(let k=0;k<8;k++)oval(a,0xb8917c,.087*Math.cos(k*2),.02,.19+.013*k,.034,.023,.04,7);
}
export function alley(city){
  const g=group(city);g.name='Alley88';
  const poles=[[-21,-3.657],[-10.376,-3.657],[2.644,-3.657],[12.437,-3.657],[-8.721,3.76],[17.606,3.76],[2.78,-28.476],[-10.911,-28.476],[11.301,-28.476]];
  poles.forEach(([x,z],i)=>{
    const north=z<0&&z>-10;
    flyer(g,x,(z<-20?3.4:.09)+1.42,z+(north?.153:-.153),i%3,north?0:Math.PI);
  });
  laundry(g,-13.27,-32.92);laundry(g,4.32,-32.92);
  ash(g,4.91,-32.53);ash(g,-13.92,-32.53);
  // Patched brickwork and rain streaks above the alley foundations.
  const map=paint('old-masonry',(c,r,S)=>{
    c.fillStyle='#ad9376';c.fillRect(0,0,S,S);
    for(let row=0;row<8;row++)for(let col=-1;col<6;col++){
      c.fillStyle=['#a55239','#93452e','#a04b37','#8e4231'][Math.floor(r()*4)];
      c.fillRect(col*95+(row%2)*47,row*64,91,59);
    }
    for(let i=0;i<60;i++){c.fillStyle='#48372413';c.fillRect(r()*S,0,15+r()*26,r()*167)}
  },{grain:32});
  for(const x of [-12.91,4.31]){
    const m=new T.Mesh(new T.PlaneGeometry(2.39,1.26),mat('lam',0xffffff,map));
    m.position.set(x,4.065,-32.81);g.add(m);
    box(g,0x948372,x,4.72,-32.83,2.43,.085,.102);
  }
  bakeStatic(g);
}
