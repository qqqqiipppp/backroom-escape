import * as T from 'three';
import { mat, part, cyl, bakeStatic, paint } from '../art/kit.js';
import { makeRng } from '../maze.js';

const palette = [0xd73531,0x107e83,0xffb619,0x24539a,0xf37934,0x8bb542,0xc33c66,0x75469c];
const paper=0xffefcd, dark=0x252439, steel=0x979599;
const block=(g,c,x,y,z,w,h,d,r=.005)=>part(g,mat('lam',c),w,h,d,x,y,z,r);
function group(g,x,y,z,angle=0){
  const a=new T.Group();a.position.set(x,y,z);a.rotation.y=angle;g.add(a);return a;
}
function sphere(g,c,x,y,z,r){
  const m=new T.Mesh(new T.SphereGeometry(r,14,10),mat('plastic',c));
  m.position.set(x,y,z);g.add(m);return m;
}
function ring(g,c,x,y,z,r,t=.014){
  const m=new T.Mesh(new T.TorusGeometry(r,t,6,32),mat('plastic',c));
  m.position.set(x,y,z);g.add(m);return m;
}
// Baked models group triangles by material. Retire only geometry fully inside replaced displays.
function clearDisplay(root,inside){
  root.traverse(m=>{
    if(!m.isMesh)return;
    const geo=m.geometry, v=geo.attributes.position, idx=geo.index;
    const hit=new Uint8Array(v.count);
    for(let i=0;i<v.count;i++)hit[i]=inside(v.getX(i),v.getY(i),v.getZ(i));
    if(!hit.includes(1))return;
    const keep=[];
    for(let i=0;i<(idx?.count??v.count);i+=3){
      const a=idx?idx.getX(i):i,b=idx?idx.getX(i+1):i+1,c=idx?idx.getX(i+2):i+2;
      if(!hit[a]||!hit[b]||!hit[c])keep.push(a,b,c);
    }
    geo.setIndex(keep);
  });
}
// One texture atlas per shop for illustrated wrappers and hanging toy packets.
function wrappers(names,food=false){
  const map=paint('labels'+names[0],(c,r)=>{
    for(let i=0;i<16;i++){
      c.save();c.translate(i%4*256,(i>>2)*256);
      const fill=(s,x,y,w,h)=>{c.fillStyle=s;c.fillRect(x,y,w,h)};
      const disk=(s,x,y,a)=>{c.fillStyle=s;c.beginPath();c.arc(x,y,a,0,7);c.fill()};
      const ink='#252439',ivory='#ffefc4',bg='#'+palette[i%8].toString(16).padStart(6,'0');
      fill(bg,0,0,256,256);fill(ivory,9,15,238,57);
      c.textAlign='center';c.font='900 42px sans-serif';c.fillStyle=ink;c.fillText(names[i],128,59,221);
      fill('#ffffff32',11,83,234,154);
      for(let k=0;k<12;k++)disk(ivory,17+r()*222,90+r()*138,1+r()*3);
      c.translate(128,160);c.rotate((i%3-1)*.19);
      if(food){
        if(i%3===0){
          disk(ivory,0,0,67);disk('#c9471c',0,0,58);
          for(let j=-3;j<=3;j++){c.strokeStyle='#ffcb56';c.lineWidth=6;c.beginPath();c.moveTo(-43,j*11);c.bezierCurveTo(-15,j*11-22,15,j*11+23,43,j*11);c.stroke()}
        }else for(let j=0;j<7;j++){c.rotate(.9);disk(ink,36,9,26);disk(i%2?'#ffcf63':'#b06a3f',36,6,25);disk(ivory,44,3,6)}
      }else if(i%4===0){
        for(let k=-3;k<=3;k++){fill('#23406c',k*24-11,-54,23,117);fill('hsl('+(k+3)*48+' 90% 60%)',k*24-9,-52,18,110);disk(ivory,k*24,-52,9)}
      }else if(i%4===1){
        for(let k=-1;k<=1;k+=2)for(let j=-1;j<=1;j+=2){disk(ivory,k*41,j*36,34);disk(k*j>0?ink:'#cf4032',k*41,j*36,27);disk('#ffd344',k*41,j*36,13)}
      }else if(i%4===2){
        fill(ink,-60,-45,120,100);fill('#a9f6fc',-49,-33,98,38);
        for(let k of [-1,1]){fill(ivory,k*74-14,-19,28,65);disk(ink,k*26,-15,10);disk('#fc3',k*22,27,9)}
      }else{
        fill(ink,-90,-12,180,47);fill(ivory,-54,-48,101,44);fill('#67c4de',-43,-39,80,29);
        for(let k of [-1,1]){disk(ink,k*53,39,25);disk(ivory,k*53,39,11)}
      }
      c.restore();
    }
  },{size:1024,grain:9});
  const faces=names.map((_,i)=>{
    const f=new T.PlaneGeometry(),u=f.attributes.uv;
    for(let j=0;j<4;j++)u.setXY(j,(i%4+.02+.96*u.getX(j))/4,(3-(i>>2)+.02+.96*u.getY(j))/4);
    return f;
  });
  return (g,i,x,y,z,w,h,d,angle=0)=>{
    const a=group(g,x,y,z,angle);
    block(a,palette[i%8],0,0,0,w,h,d);
    const m=new T.Mesh(faces[i],mat('lam',0xffffff,map));m.scale.set(w,h,1);m.position.z=d/2+.001;a.add(m);
    return a;
  };
}
function rack(g,w,n,h=2.107,c=0x793e29){
  block(g,c,0,h/2,-.217,w,h,.045);
  for(const s of [-1,1])block(g,c,s*w/2,h/2,0,.045,h,.48);
  for(let j=0;j<=n;j++)block(g,0xba703a,0,.084+j*(h-.104)/n,0,w,.043,.49);
}
function hoops(g,x,y,z){
  for(let i=0;i<5;i++)ring(g,palette[i],x+.038*i,y-.021*i,z+.03*i,.43-.013*i,.021).rotation.y=.21-i*.1;
}
function balls(g,x,y,z,n){
  for(let i=0;i<n;i++){
    const r=.13+(i*7%5)*.029,Y=y-(i*3%7)*.071,X=x+i*.51;
    block(g,paper,X,Y+.38,z,.008,.76,.008);
    sphere(g,palette[(i+2)%8],X,Y,z,r);
    for(let j=0;j<3;j++)ring(g,j===1?paper:palette[(i+4)%8],X,Y,z,r,.009).rotation.y=j*1.047+.2;
  }
}
function monitor(g,x,y,z,mode){
  const canvas=document.createElement('canvas');canvas.width=160;canvas.height=116;
  const c=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.magFilter=T.NearestFilter;map.generateMipmaps=false;map.minFilter=T.LinearFilter;
  const screen=new T.Mesh(new T.PlaneGeometry(.68,.49),new T.MeshBasicMaterial({map}));
  screen.position.set(x,y,z);g.add(screen);
  let frame=-1;
  const update=t=>{
    const k=Math.floor(t*8);if(k===frame)return;frame=k;
    const rect=(s,x,y,w,h)=>{c.fillStyle=s;c.fillRect(x|0,y|0,w,h)};
    rect('#141235',0,0,160,116);
    for(let j=0;j<50;j++)rect('#b5ebff',j*43%160,(j*67+k)%116,1,1);
    for(let i=0;i<21;i++){
      const X=12+i%7*20+6*Math.sin(k*.25),Y=18+14*Math.floor(i/7);
      rect(['#ff4571','#73fff5','#ffcb3a'][i%3],X,Y,13,8);
      rect('#151024',X+3,Y+2,2,3);rect('#151024',X+8,Y+2,2,3);
      for(let s of [0,10])rect('#ffc344',X+s,Y+8,3,1+2*(k%2));
    }
    const x=77+51*Math.sin(k*.2+mode);
    rect('#ff5560',x-10,101,21,4);rect('#fff',x-4,95,9,9);rect('#ff5',x,94-k*8%50,2,7);
    if(mode%3===1){
      rect('#47a5df',0,0,160,45);rect('#33ab68',0,45,160,71);
      for(let j=0;j<72;j++){
        const w=8+j*.86,x=80+Math.sin(k*.09)*15*(1-j/72);
        rect((j+k*3)%16<8?'#fff':'#fc3838',x-w-4,45+j,2*w+8,1);
        rect('#494360',x-w,45+j,2*w,1);
        if((j+k*3)%21<9)rect('#fff',x,45+j,1+j/24,1);
      }
      for(let j=0;j<5;j++)rect('#fff4cc',j*47-k%50,20+j%2*8,24,5);
      const car=70+Math.sin(k*.21)*20;
      rect('#161327',car-3,89,31,19);rect('#ef3432',car,83,25,22);rect('#8ffaff',car+4,85,17,8);
      for(const dx of [2,17])rect('#ffd453',car+dx,98,6,4);
    }
    c.font='bold 9px monospace';c.fillStyle='#ffcc44';c.fillText('1P 00'+(120+mode*10)+'     HI  08600',10,10);
    for(let j=0;j<116;j+=3)rect('#06092344',0,j,160,1);
    map.needsUpdate=true;
  };update(0);return update;
}
export function stationeryFront(outdoor,city){
  clearDisplay(city.getObjectByName("Shop_0"),(x,y,z)=>x> -14.25&&x< -11.9&&z> -4.99&&z< -4.24&&y>.78&&y<1.42);
  const g=group(outdoor,20.513,-.021,35.702);
  hoops(g,-2.96,1.54,.37); balls(g,-.65,2.25,.57,2);balls(g,2.82,2.43,.48,2);
  const tick=[];
  for(let i=0;i<2;i++){
    const a=group(g,.77+i*1.17,0,0);
    block(a,i?0xdf4944:0x396bb7,0,1.35,.62,1.12,.97,.77,.05);
    block(a,dark,0,1.45,1.018,.94,.68,.06,.024);
    tick.push(monitor(a,0,1.45,1.052,i));
    block(a,paper,0,1.074,1.035,1.09,.092,.32);
    cyl(a,mat('metal',steel),.02,.02,.125,-.29,1.17,1.09);
    sphere(a,0xdc2520,-.29,1.25,1.09,.059);
    for(let j=0;j<3;j++)cyl(a,mat('plastic',palette[j]),.047,.047,.035,.09+.127*j,1.13,1.08);
  }
  bakeStatic(g,m=>m.material?.map);
  return t=>tick.forEach(f=>f(t));
}
export function stationery(room){
  const r=makeRng(812), pack=wrappers('색연필 딱지 우주로봇 경주차 크레파스 구슬 조립왕 미니카 사인펜 요요 철인 버스 물감 팽이 합체왕 소방차'.split(' '));
  const g=group(room,0,0,0);
  clearDisplay(room.getObjectByName('Stationery'),(x,y,z)=>y<2.12&&(
    (x<.085&&z< -2.42)||(x< -3.22&&z> -1.64)||(x>3.18&&z<1.71)||
    (x> -2.08&&x<2.29&&z> -1&&z< -.33&&((y>.27&&y<.55)||(y>.594&&y<.87)))));
  for(const [x,z,a,w,n] of [[-1.758,-2.691,0,3.613,5],[-3.493,.287,Math.PI/2,3.776,4],[3.453,-.51,-Math.PI/2,4.354,5]]){
    const b=group(g,x,0,z,a);rack(b,w,n);
    for(let j=0;j<n;j++){
      const y=.108+j*2.003/n;
      for(let u=-w/2+.06;u<w/2-.15;){
        const width=.14+r()*.26;if(u+width>w/2-.03)break;
        const h=(.55+r()*.36)*1.92/n;
        if(r()<.24){
          for(let k=0;k<5;k++)block(b,palette[Math.floor(r()*8)],u+(k+.5)*width/5,y+h/2,.015,width/5-.005,h,.29);
        }else if(r()<.26){
          for(let k=0;k<3;k++)block(b,k===2?paper:palette[j+1],u+width/2,y+.033+k*.067,0,width,.063,.34).rotation.y=r()*.22;
        }else pack(b,Math.floor(16*r()),u+width/2,y+h/2,r()*.05,width,h,.28,r()*.31-.15);
        u+=width+.013+r()*.05;
      }
    }
  }
  for(let j=0;j<2;j++)for(let i=0;i<14;i++){
    if(i===5&&j===0)continue;
    pack(g,Math.floor(r()*16),-1.92+.31*i,.381+j*.323,-.605,.27,.16+r()*.05,.415,.09-r()*.18);
  }
  balls(group(g,-3.13,0,-1.44,-Math.PI/2),0,2.69,0,5);balls(g,2.71,2.64,-1.84,2);
  const side=group(g,3.17,0,.68,-Math.PI/2);hoops(side,0,1.57,.08);
  for(const s of [-1,1]){
    const wall=group(g,s*3.18,0,-.92,-s*Math.PI/2);
    for(let i=0;i<6;i++){
      const x=(i-2.5)*.295,h=.45+r()*.36;
      block(wall,steel,x,2.16,.01,.012,.18,.014);
      pack(wall,Math.floor(r()*16),x,2.09-h/2,.06,.26,h,.055).rotation.z=r()*.16-.08;
    }
  }
  // Capsule dispenser on the existing notebook table.
  const a=group(g,2.74,.85,1.57,Math.PI);
  block(a,0xea4333,0,.4,0,.49,.8,.44,.04);
  for(let i=0;i<25;i++)sphere(a,palette[i%8],r()*.36-.18,.45+r()*.3,.21+r()*.045,.061);
  block(a,0xffb425,0,.846,0,.52,.09,.5);
  block(a,dark,0,.17,.23,.26,.12,.05);
  block(a,steel,0,.32,.24,.18,.04,.06);
  bakeStatic(g);
}
