// The pets use their own walkable map and random stream so they cannot affect puzzles.
import {buildGrid, gridFlow, nearestCell, cellPos, nextCell} from '../seoul/move.js';

export function housePetGrid(world) {
  const boxes=world.solid.filter(b=>b.y1>.025 && b.y0<.54);
  return buildGrid([...boxes,{x0:1.4,x1:4.91,z0:5,z1:6},{x0:1.4,x1:5.4,z0:8,z1:9},
    {x0:8.85,x1:9.15,z0:2,z1:2.3}],12,9,.1,.27);
}

export function petMotion(grid, dog, random) {
  const home=dog?[2.1,7.15]:[28.6,10.9];
  const stops=dog?[[5.48,6.75],[7.7,7.6],[8,3],[5.45,4.3],[3.9,3.55],home]:
    [[32,12],[34,18],[27,14],[23,11],home];
  let cell=nearestCell(grid,...home), next=-1, dist=null, index=0, rest=0, cooldown=2, follow=0;
  const [x,z]=cellPos(grid,cell);
  const pet={x,z,yaw:Math.PI,pose:'walk',phase:0,step};
  function target(a,b) {
    const goal=nearestCell(grid,a,b);
    dist=gridFlow(grid,goal);
    return dist[cell]>0;
  }
  function step(dt,p) {
    if(dt<=0)return;
    cooldown-=dt;
    const range=p?Math.hypot(p.x-pet.x,p.z-pet.z):Infinity;
    if(next<0 && cooldown<=0 && range>.85 && range<(dog?3:5)){
      cooldown=9+random()*6;
      if(target(p.x,p.z) && dist[cell]*grid.cell<range*1.6){
        follow=2+random();rest=0;
      }else dist=null;
    }
    if(follow>0){
      follow-=dt;
      if(!p||follow<=0||range<.76){
        follow=0;rest=1.4;pet.pose='watch';dist=null;
      }else if(next<0)target(p.x,p.z);
    }
    if(rest>0){
      rest-=dt;
      if(p && pet.pose==='watch')pet.yaw=Math.atan2(p.x-pet.x,p.z-pet.z);
      return;
    }
    if(!dist){
      const point=stops[index++%stops.length];
      target(...point);
    }
    if(next<0)next=nextCell(grid,dist,cell);
    if(next<0){
      pet.pose=dog?(index%3?'sniff':'nap'):(index%2?'groom':'watch');
      rest=2+random()*2;dist=null;follow=0;return;
    }
    pet.pose=follow?'play':'walk';
    const [tx,tz]=cellPos(grid,next),dx=tx-pet.x,dz=tz-pet.z,d=Math.hypot(dx,dz);
    const angle=Math.atan2(dx,dz)-pet.yaw;
    pet.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.min(1,dt*11);
    const s=Math.min(d,dt*(follow?(dog?1.25:2.35):(dog ? .64 : .91)));
    pet.phase+=s*(dog?10:13);
    if(d<=s){pet.x=tx;pet.z=tz;cell=next;next=-1;}
    else {pet.x+=dx*s/d;pet.z+=dz*s/d;}
  }
  return pet;
}

export function animatePet(root,motion,floor) {
  const model=root.children[0], head=model.getObjectByName('Head');
  const ears = ['EarR','EarL'].map(name=>model.getObjectByName(name)).filter(Boolean);
  const legs=['FrontR','HindL','FrontL','HindR'].map(n=>model.getObjectByName(n));
  const base=legs.map(o=>o.rotation.x),offset=model.position.y;
  let time=0,down=0,gait=0;
  return (dt,p)=>{
    motion.step(dt,p);time+=dt;
    const {x,z,yaw,pose,phase}=motion, k=Math.min(1,dt*8);
    root.position.set(x,floor(x,z),z);root.rotation.y=yaw;
    root.tick(dt);
    down+=((pose==='nap'?1:0)-down)*k;
    gait+=((pose==='play' ? .53 : pose==='walk' ? .34 : 0)-gait)*k;
    legs.forEach((leg,i)=>{
      leg.rotation.x=base[i]+(i<2?1:-1)*gait*Math.sin(phase)+(i%2?-1:1)*down*1.26;
    });
    model.position.y=offset+.025*gait*Math.abs(Math.sin(phase))-.18*down;
    if(pose==='play' && ears.length) {
      head.rotateX(-.17);
      for(const ear of ears) ear.rotateX(-.24);
    }
    if(pose==='sniff')head.rotateX(.79+.14*Math.sin(time*6));
    if(pose==='groom'){head.rotateY(.68);head.rotateX(.8+.22*Math.sin(time*5));}
    if(pose==='watch')head.rotateZ(.2*Math.sin(time*3));
    head.rotateX(.5*down);
  };
}
