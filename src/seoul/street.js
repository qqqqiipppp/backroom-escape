import {blocked} from './move.js';
import {sameSpace} from './layout.js';

export const neighborsOutside = [
  {id:'collector', label:'리어카 아저씨', role:'bike', at:[23.45,44.1], height:1.61},
  {id:'briquette', label:'연탄 배달 아저씨', role:'delivery', at:[33.44,16], height:1.56},
];

// Prefer the face of the furniture the player solved the puzzle from.
// Never move the furniture itself, since its coordinates are used by the quiz.
export function dropPoint(o, player, room, boxes) {
  const angle = Math.atan2(player.z-o.z,player.x-o.x);
  let best=null, score=Infinity;
  for(let j=0;j<24;j++){
    const a=angle+j*Math.PI/12;
    for(let d=.34;d<=1.9;d+=.08){
      const x=o.x+d*Math.cos(a), z=o.z+d*Math.sin(a);
      if(blocked(boxes,x,z,.19)||!sameSpace(room,player,x,z))continue;
      const distance=Math.hypot(x-player.x,z-player.z);
      const cost=.55*d+Math.abs(distance-.8)+.6*(1-Math.cos(a-angle));
      if(cost<score){score=cost;best={x,z};}
    }
  }
  return best || {x:player.x,z:player.z};
}
