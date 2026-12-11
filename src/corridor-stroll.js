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
