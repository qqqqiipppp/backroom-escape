import {group,box,oval,drum,line,pack} from '../art/miniatures.js';
const white=0xfff7e1,rim=0x186f75,carrot=0xf47a21,onion=0x57a23c,egg=0xffc119;
const tables=[[-3.42,-1.39],[-3.42,1.536],[-.489,-1.39],[-.489,1.536]];
function dish(p,kind,x,z){
  const bowl=kind<2,y=bowl?.113:.033;
  drum(p,white,x,y/2,z,.158,y,.102,26);
  drum(p,rim,x,y,z,.159,.007,.159,26);
  drum(p,white,x,y+.004,z,.154,.006,.154,26);
  const h=y+.012;
  if(bowl){
    drum(p,kind?0xcc3916:0x3f2016,x,h,z,.142,.009,.142,24);
    for(let j=0;j<3;j++)line(p,0xffd572,.005,[x-.09,h+.006,z+.02+j*.016],[x-.05,h+.012,z+.055+j*.014],[x+.034,h+.007,z+.043+j*.014]);
    for(let i=0;i<13;i++){
      const a=i*2.4,r=.031*Math.sqrt(i),u=x+r*Math.cos(a),v=z+r*Math.sin(a);
      box(p,kind?[onion,white,carrot][i%3]:i%4?0x62301b:0x966642,u,h+.01,v,.025,.017,.023).rotation.y=a;
    }
    if(!kind)for(let i=0;i<4;i++)box(p,0x8ac44a,x-.03+.014*i,h+.026,z,.009,.01,.091).rotation.y=.53;
    else for(const s of [-1,1])oval(p,0x322832,x+s*.076,h+.019,z-.043,.024,.016,.039).rotation.y=s*.53;
  }else if(kind===2){
    oval(p,0xe19745,x,h,z,.128,.066,.122);
    for(let i=0;i<22;i++){
      const r=.024*Math.sqrt(i);
      box(p,[carrot,onion,white][i%3],x+r*Math.cos(i*2.4),h+.065-2.3*r*r,z+r*Math.sin(i*2.4),.013,.011,.013);
    }
    oval(p,white,x,h+.064,z,.067,.012,.06);oval(p,egg,x,h+.076,z,.032,.019,.032);
  }else if(kind===4){
    for(let i=0;i<5;i++){
      const a=i*1.257,u=x+.082*Math.cos(a),v=z+.082*Math.sin(a);
      oval(p,0xe9b463,u,h+.021,v,.049,.028,.024).rotation.y=-a+1.571;
      for(let j=-2;j<=2;j++)oval(p,0xffdf9f,u+j*.014*Math.sin(a),h+.046-j*j*.0018,v-j*.014*Math.cos(a),.009,.009,.009,8);
    }
  }else{
    drum(p,kind===3?0xe69033:0x782f14,x,h,z,.136,.009);
    for(let i=0;i<(kind===3?11:6);i++){
      const a=2.4*i,r=(kind===3?.034:.044)*Math.sqrt(i);
      oval(p,kind===3?0xffbe55:0x91441e,x+r*Math.sin(a),h+.027,z+r*Math.cos(a),kind===3?.042:.036,.031,kind===3?.022:.036).rotation.y=a;
      box(p,i%2?onion:carrot,x+.102*Math.cos(a),h+.045,z+.102*Math.sin(a),.029,.012,.016).rotation.y=a;
    }
  }
}
function setting(g,i){
  for(const s of [-1,1]){
    dish(g,(2*i+(s>0?1:0))%6,0,.383*s);
    for(const j of [0,1])box(g,0xa32a16,s*(.237+.023*j),.01,.35*s,.013,.015,.287);
  }
  // Single porcelain tray with two dividers.
  box(g,white,-.253,.012,0,.346,.021,.143);
  for(const z of [-.069,.069])box(g,white,-.253,.027,z,.346,.037,.009);
  for(let k=0;k<4;k++)box(g,white,-.419+k*.111,.027,0,.008,.037,.137);
  for(let j=-1;j<=1;j++){
    oval(g,egg,-.364,.036,j*.031,.042,.012,.022);
    box(g,0xdce4be,-.253+j*.017,.04+j*.009,0,.039,.022,.077).rotation.y=j*.57;
  }
  oval(g,0x361619,-.142,.029,0,.046,.016,.056);
  if(i===0||i===3)dish(g,i===0?3:4,.239,0);
  else for(let j=0;j<2;j++){
    drum(g,j?0x883018:0x55231b,.24,.074,j*.143-.07,.037,.148,.043);
    drum(g,egg,.24,.158,j*.143-.07,.021,.025);
  }
  pack(g);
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
  tables.forEach(([x,z],i)=>setting(group(room,x,.858,z),i));
}
