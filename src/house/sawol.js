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
  const dog = {x:nav.px[node],y:nav.py[node],z:nav.pz[node],yaw:Math.PI,phase:0,
    Wd,def,sightBoxes:Wd.solid.filter(b=>['wall','slab','flap','furn'].includes(b.kind)),pose:'walk',step};
  const gap = p => Math.hypot(p.x-dog.x,p.z-dog.z);
  const visible = p => Math.abs(p.y-dog.y)<.28 && canSee(dog,p);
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
    target=null; cooldown=4; path=path.slice(0,1); wait=.55; dog.pose='watch';
  }
  function step(dt,player) {
    if(dt<=0)return;
    dog.target=target; dog.following=follow>0 && !target; // [6-D] 모션 연결용으로만 내보냄
    scan-=dt; cooldown-=dt; follow-=dt; refresh-=dt;
    if(!target && scan<=0 && cooldown<=0 && !isStairNode(node)){
      scan=.2;
      const bug=chasers.find(c=>c.type==='small' && c.retreatT<=0 && c.stunT<=0 && gap(c)<3.5 && visible(c));
      if(bug && route(bug,50)){
        target=bug; chase=4; refresh=.35; wait=0; signal('bark',dog); motionAction(dog,'bark',.6);
      }
    }
    if(target){
      chase-=dt;
      if(target.retreatT>0 || chase<=0 || !visible(target))release();
      else if(gap(target)<.78){
        fleeDog(target,dog);
        signal('clear',dog);
        release();
      }else if(refresh<=0){
        refresh=.35;
        if(!route(target,50))release();
      }
    }
    if(wait>0){wait-=dt;return;}
    if(!target && follow<=0 && player && gap(player)>.9 && gap(player)<3 && visible(player)){
      follow=12+random()*5;
      if(route(player,40))path.splice(Math.max(1,path.length-7));
    }
    if(!path.length){
      if(target){release();return;}
      const [x,y,z]=stops[index++%stops.length];
      if(!route({x,y,z}) || !path.length)return;
    }
    const next=path[0], dx=nav.px[next]-dog.x, dy=nav.py[next]-dog.y, dz=nav.pz[next]-dog.z;
    const d=Math.hypot(dx,dy,dz), s=Math.min(d,dt*(target?1.65:.83)), k=d?s/d:1;
    const turn=Math.atan2(dx,dz)-dog.yaw;
    dog.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*11);
    dog.pose=target?'play':'walk';dog.phase+=s*10;
    dog.x+=dx*k; dog.y+=dy*k; dog.z+=dz*k;
    if(s===d){
      node=path.shift();
      if(!path.length && !target && !isStairNode(node)){
        dog.pose=index%stops.length?'sniff':'nap';wait=1+random()*2;
      }
    }
  }
  return dog;
}
