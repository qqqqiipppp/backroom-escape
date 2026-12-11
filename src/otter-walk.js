import { flowField } from './monster.js';
import { CELL } from './physics.js';
import { corridorSight, createStroll, stepStroll } from './corridor-stroll.js';

const SEE_DISTANCE = 4.2;
const FACE_COS = Math.cos(Math.PI / 5);
const RUN_TIME = 2.7;
const WALK = 0.50, RUN = 2.25;

function seesPlayer(walk, lv, ok, position, forward, yaw) {
  const n = lv.size, cx = Math.floor(position.x / CELL), cz = Math.floor(position.z / CELL);
  if (!ok[cz * n + cx]) return false;
  const dx = position.x - walk.x, dz = position.z - walk.z;
  const distance = Math.hypot(dx, dz), facing = Math.hypot(forward.x, forward.z);
  if (distance < 0.15 || distance > SEE_DISTANCE || facing < 0.1) return false;
  if ((dx * Math.sin(yaw) + dz * Math.cos(yaw)) / distance < FACE_COS) return false;
  if (-(dx * forward.x + dz * forward.z) / (distance * facing) < FACE_COS) return false;
  return corridorSight(ok, n, walk.x, walk.z, position.x, position.z);
}

function turnAway(walk, lv, player) {
  if (walk.along > 0 && walk.next >= 0) {
    const toward = (player.x - walk.x) * Math.sin(walk.yaw) + (player.z - walk.z) * Math.cos(walk.yaw);
    if (toward <= 0) return;
    [walk.cell, walk.next] = [walk.next, walk.cell];
    walk.along = CELL - walk.along;
    const n = lv.size;
    walk.yaw = Math.atan2(walk.next % n - walk.cell % n,
      Math.floor(walk.next / n) - Math.floor(walk.cell / n));
  } else {
    walk.next = -1;
  }
}

export function createOtterWalk(lv, corridor, seed) {
  const walk = createStroll(lv, corridor, seed ^ 0x3bc7411a, [5, 8]);
  stepStroll(walk, lv, corridor, 0);
  let time = 0, cooldown = 0, escapeTrail;
  return {
    walk,
    get fleeing() { return time > 0; },
    update(dt, position, forward, yaw = walk.yaw) {
      cooldown = Math.max(0, cooldown - dt);
      if (!time && !cooldown && seesPlayer(walk, lv, corridor, position, forward, yaw)) {
        const x = Math.floor(position.x / CELL), z = Math.floor(position.z / CELL);
        escapeTrail = flowField(lv, corridor, x, z);
        turnAway(walk, lv, position);
        time = RUN_TIME;
      }

      if (time > 0) {
        // At the end of a corridor, pause instead of taking a step back toward the player.
        stepStroll(walk, lv, corridor, dt, RUN,
          neighbors => neighbors.filter(i => escapeTrail[i] > escapeTrail[walk.cell]));
        time = Math.max(0, time - dt);
        if (!time) cooldown = 1.4;
      } else {
        stepStroll(walk, lv, corridor, dt, WALK);
      }
    },
  };
}
