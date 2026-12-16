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
      const oval=(col,x,y,w,h,a=0)=>{c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,a,0,7);c.fill()};
      const stripe=(col,w,...points)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();points.forEach(([x,y],n)=>n?c.lineTo(x,y):c.moveTo(x,y));c.stroke()};
      fill(bg,0,0,256,256);
      for(let j=0;j<8;j++)fill('#ffffff55',0,3+j*2,256,1);
      for(let j=0;j<12;j++)fill('#422b2022',0,236+j*2,256,1);
      c.textAlign='center';
      if(food){
        const darkType=i%3===1;
        if(!darkType)fill(ivory,6,20,244,65);
        c.font=(i%2?'italic ':'')+'900 53px serif';
        c.fillStyle=darkType?ink:'#ffbb48';c.fillText(names[i],131,74,215);
        c.fillStyle=darkType?ivory:'#392222';c.fillText(names[i],128,71,215);
        c.translate(128,155);c.rotate((i%3-1)*.15);
        if([0,3,6,9,12,15].includes(i)){
          oval(ivory,0,8,105,65);oval('#22518e',0,8,98,58);
          oval(i===6?'#492619':i===12?'#c8813e':'#c9471c',0,8,92,53);
          for(let j=-3;j<=3;j++){c.strokeStyle='#ffe38d';c.lineWidth=5;c.beginPath();c.moveTo(-61,j*10+8);c.bezierCurveTo(-24,j*9-25,15,j*10+42,65,j*10+4);c.stroke()}
          if(i%2===0){oval('#fff9d8',-19,-2,34,23);disk('#ffad17',-18,-4,14)}
          for(let k=0;k<5;k++)fill('#669e2e',20+k*8,-16+k*6,6,24);
          for(const x of [32,48])stripe('#69321d',6,[x+62,-73],[x-9,4]);
        }else if(i===7||i===4){
          for(let j=0;j<5;j++){
            const x=-68+j*32,y=Math.sin(j*1.2)*15;
            oval('#a7561e',x,y,35,52,.58);oval('#ffca49',x,y-5,34,51,.58);
            oval('#ffed95',x-6,y-9,28,40,.58);
            for(let k=0;k<4;k++)disk('#d48422',x-11+k*6,y-15+(k*19)%29,2);
          }
          if(i===4)for(let j=0;j<9;j++)for(let k=0;k<4;k++)disk('#ffad15',j*14-60,k*14-20,6);
        }else if(i===10||i===11){
          oval('#a34a1a',0,11,94,46);oval('#ffc463',0,1,92,44);
          for(let j=-1;j<=1;j++)oval(i===10?ivory:'#5d2d15',j*43,-5,8,28,.56);
        }else{
          for(let j=0;j<8;j++){c.rotate(.785);const x=j%2?56:33;
            disk('#512111',x,4,23);disk(i===5?'#fff3a9':i===2?'#793822':i===13?ivory:'#f2a632',x,0,22);
            disk('#ffffff88',x-5,-10,6);
            if(i===14||i===8)for(let k=0;k<5;k++)oval('#954727',x-9+k*4,k%2*9,2,5,.32);
          }
        }
      }else{
        fill(ivory,6,14,244,219);fill(bg,12,66,232,6);
        c.font='900 43px sans-serif';c.fillStyle=ink;c.fillText(names[i],128,57,220);
        c.translate(128,153);
        if(i===1||i===13){
          c.rotate(.785);fill('#bc2822',-53,-53,106,106);fill('#174880',-36,-36,72,72);fill('#ffcf29',-20,-20,40,40);
        }else if(i===5||i===9){
          for(let j=0;j<(i===5?7:2);j++){const x=i===5?49*Math.cos(j*.9):j*49-24,y=i===5?45*Math.sin(j*.9):0;
            disk(j%2?'#3b8acd':'#f45324',x,y,i===5?21:39);disk('#ffffffcc',x-6,y-7,6);}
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
  const panel=new T.PlaneGeometry(.68,.49,12,9),pos=panel.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setZ(i,.033*(1-(pos.getX(i)/.34)**2)*(1-(pos.getY(i)/.245)**2));
  const screen=new T.Mesh(panel,new T.MeshBasicMaterial({map}));
  screen.userData.animated=true;screen.position.set(x,y,z);g.add(screen);
  let frame=-1;
  const update=t=>{
    const k=Math.floor(t*8)+mode*11;if(k===frame)return;frame=k;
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
    // Alternate attract screens
    if(mode%3===2){
      rect('#15264c',0,0,160,116);
      for(let j=0;j<5;j++)for(let i=0;i<9;i++){
        if((i+j+mode)%5===0)continue;
        rect(['#ee5456','#ffce45','#9fd45f','#47c7db','#b689fa'][j],8+i*16,17+j*8,14,6);
        rect('#ffffff77',8+i*16,17+j*8,14,1);
      }
      const x=80+Math.sin(k*.19)*53;
      rect('#6dedf6',x-16,105,32,5);
      rect('#fff',x-2,98-Math.abs(Math.sin(k*.39))*44,5,5);
    }
    if(mode>2){
      c.fillStyle=['#5a25a43b','#ff682b38','#008a892d'][mode%3];c.fillRect(0,0,160,116);
    }
    c.font='bold 9px monospace';c.fillStyle='#ffcc44';c.fillText('1P 00'+(120+mode*10)+'     HI  08600',10,10);
    for(let j=0;j<116;j+=3)rect('#06092344',0,j,160,1);
    map.needsUpdate=true;
  };update(0);return update;
}
export function stationeryFront(outdoor,city){
  clearDisplay(city.getObjectByName("Shop_0"),(x,y,z)=>x> -14.25&&x< -11.9&&z> -4.99&&z< -4.24&&y>.78&&y<1.42);
  const g=group(outdoor,20.513,-.021,35.702);
  windowDisplay(g,false);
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
  // Paper penny-candy strips hanging from the counter.
  const sweets=group(g,-1.03,.626,-.321);
  for(let j=0;j<8;j++){
    const x=j*.137;
    block(sweets,j%2?0xffd25c:0xf17843,x,0,0,.11,.22,.013,0);
    for(let k=0;k<5;k++)block(sweets,k%2?0xffe1a3:0xec9336,x-.04+.02*k,-.023,.01,.014,.134,.005,0);
    block(sweets,0xae3327,x,.073,.012,.104,.047,.008,0);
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

function soda(g,x,y,z,i){
  const glass=mat('plastic',[0x12623b,0x77331b,0x227854][i%3]);
  cyl(g,glass,.059,.059,.19,x,y+.095,z,10);
  cyl(g,glass,.023,.059,.055,x,y+.217,z,10);
  cyl(g,glass,.022,.022,.073,x,y+.28,z,10);
  cyl(g,mat('lam',palette[i%8]),.026,.026,.019,x,y+.319,z,10);
  cyl(g,mat('lam',i%3===1?0xb3281b:paper),.061,.061,.081,x,y+.124,z,12);
  cyl(g,glass,.028,.028,.015,x,y+.302,z,10);
  block(g,0x98d5bc,x-.017,y+.263,z+.017,.006,.061,.005,0);
  if(i%3!==1)block(g,0x15694a,x,y+.121,z+.061,.061,.022,.004,0);
}
function sign(g,text,x,y,z,w,h,bg='#b6312c',fg='#fff5cd'){
  const tex=paint(text+bg,c=>{
    c.fillStyle=bg;c.fillRect(0,0,256,256);
    c.strokeStyle=fg;c.lineWidth=4;c.strokeRect(5,8,246,240);
    c.font='900 164px sans-serif';c.fillStyle=fg;c.textAlign='center';c.fillText(text,128,185,231);
  },{size:256,grain:6});
  const f=new T.Mesh(new T.PlaneGeometry(w,h),mat('lam',0xffffff,tex));
  f.position.set(x,y,z);g.add(f);
}
export function market(room){
  const r=makeRng(1987),pack=wrappers('매운라면 꿀과자 초코볼 비빔면 옥수수 별사탕 짜장면 감자칩 땅콩 소고기면 소라빵 초코빵 국수 쌀과자 깨강정 우동'.split(' '),true);
  const g=group(room,0,0,0);
  clearDisplay(room.getObjectByName('Market'),(x,y,z)=>y<2.14&&x<.79&&z< -2.37);
  // Cooler and snack bays occupy the original rack footprint.
  const cooler=group(g,-3.14,0,-2.68);
  block(cooler,0x98ced0,0,1.05,0,1.09,2.1,.49,.05);
  block(cooler,0x143947,0,1,.245,.93,1.61,.025);
  sign(cooler,'칠성 사이다',0,1.94,.259,1,.24,'#197554');
  for(let j=0;j<4;j++){
    const y=.23+j*.39;
    block(cooler,paper,0,y,.208,.92,.025,.18);
    for(let k=0;k<6;k++)if(j!==2||k!==4)soda(cooler,-.37+.146*k,y+.015,.306,j);
  }
  for(const s of [-1,1])block(cooler,steel,.465*s,1,.32,.039,1.63,.155);
  block(cooler,dark,.39,1,.43,.043,.42,.065);
  const b=group(g,-.94,0,-2.68);
  rack(b,3.275,5,2.09,0x555136);
  for(let j=0;j<5;j++){
    const y=.11+j*.397;
    for(let x=-1.58;x<1.48;){
      const i=[0,1,2,3,4,6,7,9,12,13,14,15][Math.floor(r()*12)];
      const width=.173+r()*.119;
      if(x+width>1.6)break;
      if(j===0&&x<-.15){
        for(let k=0;k<2;k++)soda(b,x+.072,y,k*.17-.06,1);
        x+=.148;continue;
      }
      if((j===2||j===4)&&r()<.52){
        const n=2+Math.floor(3*r());
        for(let k=0;k<n;k++)pack(b,i,x+width/2,y+.04+.082*k,.068,width,.08,.26,r()*.19);
      }else{
        const h=.221+r()*.135;
        pack(b,i,x+width/2,y+h/2,.08+r()*.044,width,h,.19,r()*.33-.16).rotation.z=r()*.16-.08;
      }
      x+=width+.014+r()*.028;
    }
  }
  for(const [x,y,t] of [[-1.14,.89,'라면  100원'],[.06,1.28,'과자  50원'],[1.07,.49,'사탕  10원']])
    sign(b,t,x,y,.259,.53,.132,'#ffdf80','#672923');
  const wall=group(g,-3.94,0,.24,Math.PI/2);
  sign(wall,'여름엔  팥빙수',0,1.99,.04,1.66,.448,'#057eb1');
  for(let k=0;k<8;k++){
    const x=(k-3.5)*.25;
    pack(wall,[5,4,7,1,11,13,2,14][k],x,1.51+r()*.046,.09,.222,.34,.084).rotation.z=.12-r()*.24;
  }
  for(const [x,y,i] of [[1.79,1.41,0],[2.53,.94,3],[3.27,.47,6]]){
    for(let j=0;j<3;j++)pack(g,i,x-.21+j*.212,y+.123,-2.51,.201,.248,.13,r()*.3);
  }
  // Hanging strips at the ends keep the centre aisle and ingredient markers open.
  for(const x of [-3.57,.54]){
    block(g,paper,x,2.13,-2.14,.01,1.5,.01);
    for(let i=0;i<5;i++)pack(g,x<0?1+i%2:7+i%2,x,2.49-i*.24,-2.14,.218,.29,.062).rotation.z=r()*.18-.09;
  }
  bakeStatic(g);
}

// Street stand faces north, with the door left unobstructed.
export function marketFront(outdoor,city){
  clearDisplay(city.getObjectByName('Shop_4'),(x,y,z)=>x< -14.51&&x> -17.04&&z>4.20&&z<5.15&&y>-.01&&y<1.39);
  const g=group(outdoor,20.513,0,46.298,Math.PI),r=makeRng(797);
  windowDisplay(g,true);
  const stand=group(g,0,-.338,0);
  for(const [x,y,c,n] of [[.53,.85,0xd34023,3],[1.24,.85,0xf6a722,4]]){
    block(stand,0xae6534,x,y+.104,.63,.685,.214,.72);
    for(let k=0;k<13;k++){
      const X=x+(k%4-1.5)*.146,Y=y+.215+r()*.082,Z=.39+.16*(k>>2);
      sphere(stand,c,X,Y,Z,.079).scale.y=.86;
      block(stand,0x49752f,X,Y+.074,Z,.066,.015,.034).rotation.z=r();
    }
    sign(stand,n===3?'사과':'귤',x,1,.998,.34,.15,'#ffe597','#442a20');
  }
  for(let i=0;i<5;i++)soda(stand,1.75+i*.15,.85,.8,i);
  for(let i=0;i<2;i++){
    const x=1.88+i*.35;
    block(stand,0x925937,x,1.075,.442,.33,.444,.33);
    sign(stand,i?'보리차':'미숫가루',x,1.1,.61,.28,.16);
  }
  bakeStatic(g);
}

function windowDisplay(g,food){
  const ink=0x223537, rand=makeRng(food?1990:1991);
  const pane=group(g,1.28,0,.205);
  block(pane,ink,0,1.38,0,4.38,1.52,.016);
  for(let j=0;j<3;j++){
    const y=.675+j*.49;
    block(pane,0x815337,0,y,.022,4.34,.033,.071);
    for(let x=-2.1;x<2;){
      if(food&&j===0&&x<.22){soda(pane,x,y+.02,.04,x<-.9?1:0);x+=.151;continue}
      const w=.19+rand()*.25,h=.2+rand()*.225;
      if(x+w>2.12)break;
      const col=palette[Math.floor(rand()*8)];
      block(pane,col,x+w/2,y+h/2+.02,.028,w,h,.05);
      block(pane,paper,x+w/2,y+h*.69,.056,w*.8,h*.23,.006);
      x+=w+.022;
    }
  }
  for(const x of [-.732,.732])block(pane,ink,x,1.38,.103,.041,1.56,.04);
  if(food){
    sign(pane,'쌀 · 연탄 배달',-.01,1.81,.11,1.24,.45,'#f9e6ae','#b12a1c');
    sign(g,'우유',-2.91,1.5,.25,.9,.61,'#2670ab');
  }else sign(pane,'준비물',1.39,1.55,.112,.85,.43,'#ecb324','#5a2921');
}

export function arcade(room){
  const shell=room.getObjectByName('Arcade');
  // Keep the original exchange booth, wall lettering and independently moving coin drawer.
  clearDisplay(shell,(x,y,z)=>y<2.1&&(z< -1.05||(x< -2.07&&z>-.65)));
  room.getObjectByName('Interior').traverse(m=>{
    if(!m.isMesh)return;
    m.material=m.material.clone();m.material.color.multiply(new T.Color(.47,.51,.68));
  });
  const g=group(room,0,0,0),ticks=[];
  const titles=['은하편대','폭풍도로','벽돌왕','수 리 중','별빛질주','보석탑','혜성특급','고속도로','무지개성','우주방어'];
  const brass=0xc0a379,white=0xf5eed9;
  for(let i=0;i<10;i++){
    const a=i<7?group(g,(i-3)*1.012,0,-2.472):group(g,-3.48,0,-.08+(i-7)*1.04,Math.PI/2);
    const band=[0x1e6573,0xa93534,0x244c85,0x222333][i%4];
    block(a,dark,0,.073,-.024,.835,.146,.723);
    block(a,white,0,.49,-.05,.912,.822,.77,.034);
    block(a,white,0,1.25,-.159,.9,.98,.494,.033);
    const crt=group(a,0,1.32,.181);crt.rotation.x=-.268;
    block(crt,white,0,0,0,.928,.844,.347,.055);
    block(crt,dark,0,0,.155,.829,.693,.109,.04);
    block(crt,0x090d17,0,0,.209,.733,.555,.019);
    if(i===3)sign(crt,'수 리 중',0,0,.227,.553,.184);
    else ticks.push(monitor(crt,0,0,.222,i));
    block(a,white,0,1.856,.027,.91,.268,.476,.032);
    sign(a,titles[i],0,1.875,.27,.59,.15,['#146776','#b13836','#254886','#323048'][i%4]);
    for(const s of [-1,1])for(let j=0;j<5;j++)block(a,dark,s*.375,1.828+j*.022,.269,.103,.009,.01);
    block(a,white,0,.884,.392,.945,.157,.487,.038);
    block(a,band,0,.97,.421,.889,.022,.354);
    block(a,band,0,.85,.631,.88,.027,.012);
    for(const s of [-1,1]){
      const stick=s*.215-.115;
      cyl(a,mat('lam',dark),.055,.068,.025,stick,.993,.44);
      cyl(a,mat('metal',steel),.017,.017,.134,stick,1.054,.44);
      sphere(a,s>0?0x258362:0xda2525,stick,1.129,.44,.054);
      for(let j=0;j<3;j++)cyl(a,mat('plastic',palette[[0,2,1][j]]),.037,.037,.033,stick+.131+.086*j,.993,.482-.04*(j%2),12);
    }
    if(i===3)continue;
    block(a,0xb7afa3,0,.475,.342,.737,.543,.024);
    block(a,white,0,.478,.361,.705,.51,.024);
    block(a,dark,.18,.563,.38,.149,.191,.038);
    block(a,brass,.18,.585,.401,.028,.096,.011);
    block(a,0x262323,.18,.585,.409,.011,.079,.005);
    block(a,0x932b20,.18,.506,.407,.082,.023,.015);
    block(a,0x49372f,.18,.41,.384,.134,.043,.022);
    for(const x of [.13,.23])block(a,0x978259,x,.637,.402,.012,.012,.005);
    sign(a,i%3===2?'50원':'100원',-.145,.55,.38,.23,.092,'#174570');
    const seat=group(a,.039*Math.sin(i*5),0,1.124+.046*Math.cos(i*3),i*.28);
    for(const s of [-1,1])for(const t of [-1,1])
      cyl(seat,mat('metal',dark),.019,.021,.45,s*.127,.225,t*.127,8);
    ring(seat,steel,0,.165,0,.177,.014).rotation.x=Math.PI/2;
    cyl(seat,mat('metal',dark),.219,.203,.051,0,.449,0,24);
    cyl(seat,mat('plastic',i%4===0?0x2c2630:0xd62726),.21,.221,.069,0,.503,0,24);
    ring(seat,0xf9b689,0,.48,0,.217,.005).rotation.x=Math.PI/2;
  }
  bakeStatic(g,m=>m.userData.animated);
  let time=0;
  return dt=>{time+=dt;for(const tick of ticks)tick(time)};
}
