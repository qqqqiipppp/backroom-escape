// Visual-only animation. Never write to the world transform, Nav or gameplay state.
const {sin,cos,abs,PI,max,min}=Math;
const clamp=x=>min(1,max(0,x));
const damp=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt));
const names=['cuddle','belly','sit','loaf','nap','groom','watch','pet','hiss','bark','stretch','sniff','distract','follow','chaseRoach','flee','search','distracted','stunned','retreat','patrol'];
const sides=['R','L'];

// The GLBs use sibling parts. Rotate each attachment about the same hip pivot.
function joints(model){
  const parts={};
  model.traverse(n=>{
    if(!n.name)return;
    const {x,y,z}=n.position;
    parts[n.name]={n,x,y,z,scale:n.scale.clone(),q:n.quaternion.clone()};
  });
  return parts;
}
function tilt(p,angle,hipY,hipZ,dy=0,dz=0){
  const y=p.y-hipY,z=p.z-hipZ;
  p.n.position.y=hipY+y*cos(angle)-z*sin(angle)+dy;
  p.n.position.z=hipZ+y*sin(angle)+z*cos(angle)+dz;
}
function seek(p,x,y=0,z=0){
  p.n.rotation.set(x,y,z);
}
function petPose(j,w,t,a,move,fast,cat,jump){
  const affection=w.cuddle+w.belly;
  const sit=cat?w.sit:0, tuck=w.loaf+w.nap+affection, groom=w.groom;
  const lift=max(w.hiss,jump), stretch=w.stretch, rub=w.pet+.72*affection, play=w.chaseRoach;
  const beat=sin(t*17), blink=max(0,1-abs((t%3.85)-3.5)*12);
  const bark=w.bark*(.5+.5*beat);
  const lean=-1.22*sit-.39*groom + .36*stretch + .13*play + .035*fast*sin(2*a);
  const drop=.21*jump-(cat? .072:.15)*tuck-.022*affection-.10*sit-.073*groom+.012*lift
    +.009*abs(sin(a))*move+.003*sin(t*3)+.021*bark;
  const hipY=cat? .19:.285,hipZ=cat?-.17:-.15;
  for(const p of [j.Body,j.Head,j.Tail,j.FrontR,j.FrontL,j.HindR,j.HindL])tilt(p,lean,hipY,hipZ,drop);
  seek(j.Body,lean);
  j.Body.n.scale.y*=1+.06*lift+.009*sin(t*3);
  const h=j.Head;
  h.n.position.z+=.062*sit+.022*rub*sin(t*6);
  h.n.position.y-=.036*sit+.025*rub+.042*groom;
  seek(h,.04*sin(t*2)+.25*sit+.29*tuck+.55*w.sniff+.6*groom+.13*groom*sin(t*10)
    +.21*rub-.23*stretch-.14*play-.19*bark-.10*lift+.055*fast*cos(a*2),
    .17*sin(t*1.4)*(1-move)+.28*rub*sin(t*5)+.34*groom+.62*w.follow*max(0,sin(t*1.9))**6,
    .27*w.watch*sin(t*2.1)+.23*rub*sin(t*5)+.16*groom);
  const tail=j.Tail;
  seek(tail,.08*sin(t*2)-.36*fast+.17*lift,
    (.24+.55*(cat?rub:play+move*.6))*sin(t*(cat?2:6))+.65*affection*sin(t*12)+.76*(tuck-affection)+.68*sit,.13*sin(t*3));
  tail.n.scale.multiplyScalar(1+.22*lift);
  for(let i=0;i<2;i++){
    const s=i?1:-1,side=sides[i],front=j['Front'+side],hind=j['Hind'+side];
    const twitch=max(0,sin(t*2.65+i*.65))**18;
    seek(j['Ear'+side],-.2*(play+w.bark)+.31*lift+.08*twitch,s*.22*twitch,-s*(.56*lift+.26*rub+.17*twitch));
    const wave=s*sin(a), stride=move*(.33+.24*fast);
    const reach=.29*stretch+.24*play+.63*jump;
    seek(front,-wave*stride-.14*sit-(cat?1.46:1.29)*tuck-reach-(i?1.95+.14*sin(t*10):0)*groom,0,
      s*(.1*sit+.18*tuck-.08*lift));
    seek(hind,wave*stride+.46*jump-1.36*sit-.81*groom+(cat?1.42:1.25)*tuck,0,s*(.22*sit+.18*tuck));
    front.n.position.z+=.06*sit;
    hind.n.position.z+=.045*sit;
    front.n.position.y+=.014*move*max(0,s*cos(a));
    hind.n.position.y+=.014*move*max(0,-s*cos(a));
    // Keep the front paws close, with the hind paws tucked forward under the hips.
    if(!cat && affection>.001){
      const curl=w.belly, lie=w.cuddle;
      front.n.rotation.x+=.22*lie+(1.72+.09*sin(t*7+i))*curl;
      front.n.rotation.z-=s*(.26*lie+.23*curl);
      hind.n.rotation.x-=1.89*lie+(1.77+.05*sin(t*6+i))*curl;
      hind.n.rotation.z-=s*(.03*lie+.16*curl);
      hind.n.position.z-=.024*affection;
      front.n.position.x-=s*.009*lie;
    }
    // Fold rigid legs under the chest; never push the paws through the floor.
    for(const leg of [front,hind]){
      const f=leg===front;
      const length=cat? .187:f? .292:.284;
      const angle=leg.n.rotation.x;
      const extent=length*max(0,cos(angle))+.036*abs(sin(angle));
      const room=leg.n.position.y/max(.001,extent);
      if(!cat && affection>.001){
        // Compact the rigid leg segments as the dog folds them. Free the paws during the roll.
        const folded=1-(f ? .28 : .56)*w.cuddle-(f ? .46 : .48)*w.belly;
        leg.n.scale.y*=min(folded,max(.32,room+.26*w.belly*w.belly));
      }else leg.n.scale.y*=min(1,max(.38,room));
    }
  }
  // Roll the folded body about its long axis. Head, tail and paws share the pivot.
  if(w.belly>.001){
    const roll=w.belly*w.belly*(3-2*w.belly);
    const angle=(1.76+.045*sin(t*5))*roll;
    // Lower the shoulder onto the floor and keep the lower ear clear.
    const pivot=.137, settle=.036*roll*roll;
    j.Head.n.position.x+=.044*roll;
    j.Head.n.rotation.z*=1-.8*roll;
    for(const p of [j.Body,j.Head,j.Tail,j.FrontR,j.FrontL,j.HindR,j.HindL]){
      const pos=p.n.position, x=pos.x, y=pos.y-pivot;
      pos.x=x*cos(angle)-y*sin(angle);
      pos.y=pivot+x*sin(angle)+y*cos(angle)-settle;
      p.n.rotateOnWorldAxis({x:0,y:0,z:1},angle);
    }

  }
  if(j.lids)j.lids(max(blink,rub,tuck*.87));
}

// Eyelid motion follows the integrated amber eyes. Clone only the per-instance
// head positions, leaving the cached mesh and all other animals untouched.
function eyeBlink(head){
  const mesh=head.n;
  if(!mesh.geometry)return;
  const geo=mesh.geometry=mesh.geometry.clone();
  const v=geo.attributes.position, points=[];
  for(let i=0;i<v.count;i++){
    const x=abs(v.getX(i)),y=v.getY(i),z=v.getZ(i);
    if(x>.017&&x<.083&&y>.018&&y<.082&&z>.09)
      points.push([i,y,z,clamp((z-.09)/.019)]);
  }
  let last=0;
  return amount=>{
    if(amount===last)return;
    last=amount;
    for(const [i,y,z,k] of points){
      v.setY(i,y+(.048-y)*amount*k*.92);
      v.setZ(i,z-.009*amount*k);
    }
    v.needsUpdate=true;
  };
}

function insect(j,w,t,a,move,notice){
  const scurry=w.flee+w.retreat;
  const yaw=.15*scurry*sin(a*.44)+.09*move*sin(a*.6);
  for(let i=0;i<2;i++){
    const side=sides[i],s=i?1:-1;
    seek(j['Antenna'+side],.21*sin(t*10+s)-.4*notice,s*.33*sin(t*6+s),0);
    seek(j['Wing'+side],.035*scurry*(1+sin(t*42)),s*.055*scurry,0);
    for(const row of ['Front','Middle','Hind']){
      const phase=(row==='Middle'?-s:s), p=j[row+side];
      seek(p,0,.32*move*sin(a)*phase*s,s*.14*move*max(0,cos(a)*phase));
    }
  }
  seek(j.Head,0,.16*sin(t*3)+yaw);
  seek(j.Body,.032*move*sin(2*a),yaw*.42,.06*move*cos(a));
}

function pursuit(j,w,t,a,move,fast,notice,reach,vicky){
  const sway=cos(a)*move, step=sin(a)*move, scan=w.search+w.distracted;
  const stride=vicky? .18:.24, stop=w.stunned;
  const lean=(vicky? .04:.1)+fast*(vicky? .26:.13)-notice*.14+reach*.2+stop*.23;
  const hip=vicky? .74:.63;
  const dy=.012*sin(t*3)+.024*move*abs(cos(a))-.055*stop+.027*notice;
  const swing=step*(stride+.25*fast);
  for(const p of [j.Head,j.Torso||j.Body,j.ArmL,j.ArmR,j.Basket]){
    if(p)tilt(p,lean,hip,0,dy);
  }
  seek(j.Torso||j.Body,lean,.11*sway,.04*step);
  seek(j.Head,-.22*notice+.16*stop+.033*sin(t*3)+.05*step,
    scan*.69*sin(t*3)+.12*sin(t*1.75)*(1-move)+.16*notice,.075*scan+.045*step-.12*stop);
  if(vicky)seek(j.Ponytail,.31*fast*cos(a*2)+.18*notice,.28*sway,.15*sin(t*4));
  else seek(j.Basket,lean+.09*sin(2*a)*move,.10*step,.12*sway);
  for(let i=0;i<2;i++){
    const s=i?1:-1,side=sides[i],arm=j['Arm'+side],leg=j['Leg'+side];
    const pump=-s*step*(.33+.55*fast);
    const lift=max(0,s*sway);
    seek(leg,s*swing,0,-s*.016*stop);
    leg.n.position.y+=dy*.27+.054*lift-.04*abs(swing);
    if(vicky){
      const point=i?notice:0, folded=w.patrol*(1-move);
      seek(arm,pump-1.28*point-.99*reach-.82*folded,-s*.47*folded,
        s*(.07+.13*fast+.28*notice-.44*folded));
    }else{
      seek(arm,pump*.56-.41*fast-.92*reach-.66*notice+.18*stop,
        -s*.22*reach,s*(.13+.29*notice+.08*fast));
    }
  }
}

export function makeMotion(root){
  const model=root.children[0],j=joints(model),type=root.name;
  const pet=type==='eve'||type==='sawol',roach=type==='american-roach';
  if(type==='eve')j.lids=eyeBlink(j.Head);
  const base=Object.values(j).filter(p=>p?.n);
  const w=Object.fromEntries(names.map(name=>[name,0]));
  let x,z,a=0,t=0,move=0,fast=0,prev='',alert=0,hit=0,leap=0;
  return (dt,state,range=Infinity)=>{
    const d=x===undefined?0:Math.hypot(root.position.x-x,root.position.z-z);
    x=root.position.x;z=root.position.z;
    if(dt<=0)return;
    t+=dt;
    const dist=d>max(.35,dt*5)?0:d;
    const speed=dist/dt;
    const running=['chase','chaseRoach','distract','flee','run','play','escape'].includes(state);
    if(state!==prev && (state==='notice'||(state==='chase'&&prev!=='notice')))alert=.48;
    if(state==='notice')alert=max(alert,.19);
    if(type==='eve' && state==='distract' && prev!==state) leap=.44;
    leap=max(0,leap-dt);
    const u=leap/.44;
    prev=state;
    alert=max(0,alert-dt);
    const notice=sin(PI*alert/.48);
    hit=damp(hit,state==='attack'||(state==='chase'&&range<(type==='mangtae'?1.55:.86))?1:0,11,dt);
    move=damp(move,clamp(speed/(pet? .46:roach? .24:.32)),15,dt);
    fast=damp(fast,running?1:0,10,dt);
    const stride=pet?(type==='eve'? .24:.33):roach? .084:type==='vicky'? .57:.69;
    a=(a+2*PI*dist/(stride*(1+.56*fast)))%(2*PI);
    for(const name of names)w[name]=damp(w[name],state===name?1:0,pet?7:11,dt);
    for(const p of base){
      p.n.position.set(p.x,p.y,p.z);p.n.quaternion.copy(p.q);p.n.scale.copy(p.scale);
    }
    if(pet)petPose(j,w,t,a,move,fast,type==='eve',4*u*(1-u));
    else if(roach)insect(j,w,t,a,move,notice);
    else pursuit(j,w,t,a,move,fast,notice,hit,type==='vicky');
  };
}

const tracks = new WeakMap();
export function poseChaser(c,dt,player,visual=c.motionState) {
  const root=c.g ?? c.mesh;
  if(!tracks.has(root)) tracks.set(root,makeMotion(root));
  const override=typeof visual==='string'?visual:visual?.state;
  const state=override || (c.stunT>0?'stunned':c.fleeFrom?'flee':
    c.noticeT>0?'notice':c.mode==='leave'?'retreat':c.mode);
  tracks.get(root)(dt,state,Math.hypot(c.x-player.x,c.z-player.z));
}
