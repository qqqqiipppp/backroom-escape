import { buildNav, flow, nodeAt, pathTo, isStairNode } from './nav.js';
import { canSee, fleeDog } from './chaser.js';
import { LEVELS } from './layout.js';
import { motionAction } from '../motion-state.js'; // [6-D] 시각 상태용 (판정에는 쓰지 않음)

// Use the same stair edges as the residents, with clearance for a standing Shiba.
const stops = [[5.45,0,4.3],[6,LEVELS.U,5],[9,LEVELS.U,3],[8,0,3],
  [7.7,0,7.6],[9,LEVELS.B,6],[3,LEVELS.B,3],[2.1,0,7.15]];
export function createSawol(Wd, chasers, random, signal = () => {}) {
  const def = {r:.23,h:.56,stairs:true};
  const nav = buildNav(Wd,def);
  let node = nodeAt(nav,2.1,0,7.15), path = [], index = 0, target = null;
  let wait = 0, scan = 0, refresh = 0, chase = 0, cooldown = 0, follow = 2;
  let regroup = 0;
  const dog = {x:nav.px[node],y:nav.py[node],z:nav.pz[node],yaw:Math.PI,phase:0,
    Wd,def,sightBoxes:Wd.solid.filter(b=>['wall','slab','flap','furn'].includes(b.kind)),pose:'walk',step,canPet,pet,companion:0,petT:0,rest:0};
  const gap = p => Math.hypot(p.x-dog.x,p.z-dog.z);
  const visible = p => Math.abs(p.y-dog.y)<.28 && canSee(dog,p);
  function canPet(p) {
    return !!p && !target && dog.petT<=0 && !isStairNode(node) && gap(p)<1.3 && visible(p);
  }
  function pet(p) {
    if(!canPet(p))return;
    dog.pose=random()<.5?'cuddle':'belly';
    dog.petT=2.4;
    dog.yaw=Math.atan2(p.x-dog.x,p.z-dog.z);
    path=path.slice(0,1);
    wait=regroup=0;
    if(dog.companion>0)return '사월이가 꼬리를 흔들어요!';
    if(dog.rest>0)return '사월이가 잠시 쉬고 있어요.';
    dog.companion=90;
    cooldown=scan=0;
    return '사월이가 90초 동안 함께 다녀요!';
  }
  function route(p,limit=Infinity) {
    const goal = nodeAt(nav,p.x,p.y,p.z,.55);
    if(goal<0)return false;
    // Finish the current edge even when the target moves.
    const from = path[0] ?? node;
    const dist = flow(nav,goal);
    if(dist[from]<0 || dist[from]>limit)return false;
    path = pathTo(nav,dist,from);
    if(from===node)path.shift();
    return true;
  }
  function release() {
    target=null; cooldown=dog.companion>0?2:4; regroup=0; path=path.slice(0,1); wait=.55; dog.pose='watch';
  }
  function step(dt,player) {
    if(dt<=0)return;
    const paired=dog.companion>0;
    if(paired){
      dog.companion=Math.max(0,dog.companion-dt);
      if(!dog.companion){dog.rest=45;path=path.slice(0,1);}
    }else dog.rest=Math.max(0,dog.rest-dt);
    const escort=dog.companion>0;
    regroup-=dt;
    if(dog.petT>0){
      dog.petT=Math.max(0,dog.petT-dt);
      if(!dog.petT)dog.pose='watch';
      else return;
    }
    dog.target=target; dog.following=(escort || follow>0) && !target; // [6-D] 모션 연결용으로만 내보냄
    scan-=dt; cooldown-=dt; follow-=dt; refresh-=dt;
    if(!target && scan<=0 && cooldown<=0 && !isStairNode(node)){
      scan=escort ? .1 : .2;
      const bug=chasers.find(c=>c.type==='small' && c.retreatT<=0 && c.stunT<=0 && gap(c)<(escort?5:3.5) && visible(c));
      if(bug && route(bug,escort?75:50)){
        target=bug; chase=escort?6:4; refresh=.35; wait=0; signal('bark',dog); motionAction(dog,'bark',.6);
      }
    }
    if(target){
      chase-=dt;
      if(target.retreatT>0 || chase<=0 || !visible(target))release();
      else if(gap(target)<.78){
        fleeDog(target,dog);
        if(escort)target.retreatT=12;
        signal('clear',dog);
        release();
      }else if(refresh<=0){
        refresh=.35;
        if(!route(target,escort?75:50))release();
      }
    }
    dog.target=target;
    if(wait>0){wait-=dt;return;}
    if(!target && escort){
      if(player && gap(player)<.85 && visible(player) && !isStairNode(node)){
        path=path.slice(0,1);
        regroup=0;
      }else if(player && regroup<=0){
        regroup=.45;
        if(route(player)){
          if(visible(player))path.splice(Math.max(1,path.length-7));
        }else path=path.slice(0,1);
      }
      if(!path.length){dog.pose='watch';return;}
    }
    if(!escort && !target && follow<=0 && player && gap(player)>.9 && gap(player)<3 && visible(player)){
      follow=12+random()*5;
      if(route(player,40))path.splice(Math.max(1,path.length-7));
    }
    if(!path.length){
      if(target){release();return;}
      const [x,y,z]=stops[index++%stops.length];
      if(!route({x,y,z}) || !path.length)return;
    }
    const next=path[0], dx=nav.px[next]-dog.x, dy=nav.py[next]-dog.y, dz=nav.pz[next]-dog.z;
    const d=Math.hypot(dx,dy,dz), s=Math.min(d,dt*(target?(escort?2.1:1.65):escort?1.45:.83)), k=d?s/d:1;
    const turn=Math.atan2(dx,dz)-dog.yaw;
    dog.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*11);
    dog.pose=target?'play':'walk';dog.phase+=s*10;
    dog.x+=dx*k; dog.y+=dy*k; dog.z+=dz*k;
    if(s===d){
      node=path.shift();
      if(!path.length && !escort && !target && !isStairNode(node)){
        dog.pose=index%stops.length?'sniff':'nap';wait=1+random()*2;
      }
    }
  }
  return dog;
}
