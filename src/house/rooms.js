import { panels } from './panels.js';

// Physical bounds in metres. The kitchen and laundry have an open continuation.
export const bounds = {
  parents: [7.09,11.95,.05,4.91,2.8,2.6],
  bath: [7.09,11.95,5.09,8.95,2.8,2.6],
  family: [.05,5.91,.05,4.91,0,2.6],
  kitchen: [6.09,11.95,.05,5.85,0,2.6],
  laundry: [6.09,11.95,.05,5.25,-2.6,2.4],
  entry: [.015,3.96,6.035,7.965,0,2.24],
};
export function dimensions(id) {
  const [x0,x1,z0,z1,y,h] = bounds[id];
  const {w,d} = panels[id];
  const turn = id === 'entry';
  const sx = (turn ? z1-z0 : x1-x0)/(2*w);
  const sz = (turn ? x1-x0 : z1-z0)/(2*d);
  return {x:(x0+x1)/2,z:(z0+z1)/2,y:y+.012,sx,sy:(h-.032)/2.72,sz,turn};
}
// Move the shoe bench along its wall to free the foot of the stairs.
export const benchShift = 1.15;
export function roomBlocks(id) {
  const {x,z,sx,sz,turn} = dimensions(id);
  return panels[id].blocks.map(([u,v,a,b],i)=>{
    if (id==='entry' && i===0) v+=benchShift/sz;
    if (id==='family' && i===12) return [4.23,4.63,.6,.24];
    if (id==='kitchen' && i===4) { v=v*.78+2.05; b*=.78; }
    if (id==='kitchen' && i>=7) v+=1.7;
    return turn ? [x+v*sz,z-u*sx,b*sz,a*sx] : [x+u*sx,z+v*sz,a*sx,b*sz];
  });
}
