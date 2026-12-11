import { makeRng } from './maze.js';
import { doorOutside, flowField } from './monster.js';
import { CELL } from './physics.js';

const PACE = 0.68;

// Choose a starting point a few turns from the entrance so players can meet him early.
export function createStroll(lv, ok, seed, [near, far] = [2, 4]) {
  const door = doorOutside(lv.rooms[0]);
  const distance = flowField(lv, ok, door.x, door.y);
  const start = door.y * lv.size + door.x;
  const nearby = [];
  distance.forEach((steps, i) => { if (steps >= near && steps <= far) nearby.push(i); });
  const random = makeRng((seed ^ 0xa4f143c9) >>> 0);
  const cell = nearby.length ? nearby[Math.floor(random() * nearby.length)] : start;
  return { cell, previous: -1, next: -1, along: 0, travelled: 0, x: 0, z: 0, yaw: 0, random };
}

export function stepStroll(walk, lv, ok, dt, pace = PACE, choose) {
  if (walk.next < 0) {
    const i = walk.cell, n = lv.size;
    const adjacent = [i + 1, i - 1, i + n, i - n].filter(j => ok[j]);
    const forward = adjacent.filter(j => j !== walk.previous);
    const choices = choose ? choose(adjacent) : (forward.length ? forward : adjacent);
    if (choices.length) {
      walk.next = choices[Math.floor(walk.random() * choices.length)];
      walk.yaw = Math.atan2(walk.next % n - i % n, Math.floor(walk.next / n) - Math.floor(i / n));
    }
  }
  const end = walk.next < 0 ? walk.cell : walk.next;
  const stride = walk.next < 0 ? 0 : Math.min(pace * dt, CELL - walk.along);
  walk.along += stride;
  walk.travelled += stride;
  const u = walk.along / CELL, n = lv.size;
  walk.x = (walk.cell % n + 0.5) * CELL + (end % n - walk.cell % n) * CELL * u;
  walk.z = (Math.floor(walk.cell / n) + 0.5) * CELL + (Math.floor(end / n) - Math.floor(walk.cell / n)) * CELL * u;
  if (walk.along >= CELL) {
    walk.previous = walk.cell;
    walk.cell = walk.next;
    walk.next = -1;
    walk.along = 0;
  }
}

export function corridorSight(ok, n, x, z, px, pz) {
  let i = Math.floor(x / CELL), j = Math.floor(z / CELL);
  const targetI = Math.floor(px / CELL), targetJ = Math.floor(pz / CELL);
  if (!ok[j * n + i] || !ok[targetJ * n + targetI]) return false;
  const dx = px - x, dz = pz - z;
  const sx = Math.sign(dx), sz = Math.sign(dz);
  const stepX = sx ? CELL / Math.abs(dx) : Infinity;
  const stepZ = sz ? CELL / Math.abs(dz) : Infinity;
  let edgeX = sx ? ((i + (sx > 0 ? 1 : 0)) * CELL - x) / dx : Infinity;
  let edgeZ = sz ? ((j + (sz > 0 ? 1 : 0)) * CELL - z) / dz : Infinity;
  while (i !== targetI || j !== targetJ) {
    if (i === targetI) edgeX = Infinity;
    if (j === targetJ) edgeZ = Infinity;
    if (edgeX === edgeZ) {
      if (!ok[j * n + i + sx] || !ok[(j + sz) * n + i]) return false;
      i += sx; j += sz; edgeX += stepX; edgeZ += stepZ;
    } else if (edgeX < edgeZ) {
      i += sx; edgeX += stepX;
    } else {
      j += sz; edgeZ += stepZ;
    }
    if (!ok[j * n + i]) return false;
  }
  return true;
}
