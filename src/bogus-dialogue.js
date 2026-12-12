import * as THREE from 'three';
import { corridorSight } from './corridor-stroll.js';

const LINES = [
  '난.. 여기에 아주 오래 살았어..',
  '너는 여기서 나갈 수 있을까?',
  '털복숭이를 만나면 피해야 해.',
];

const NEAR = 3.8, RESET_DISTANCE = 5.3, LINE_DURATION = 4200;

export function projectSpeech(anchor, camera, point) {
  camera.updateMatrixWorld();
  anchor.getWorldPosition(point).project(camera);
  return Math.abs(point.x) <= 0.93 && Math.abs(point.y) <= 0.94 && Math.abs(point.z) < 1;
}

export function placeSpeech(element, point) {
  element.hidden = false;
  const x = (point.x + 1) * innerWidth / 2, y = (1 - point.y) * innerHeight / 2;
  const margin = element.offsetWidth / 2 + 8;
  const center = THREE.MathUtils.clamp(x, margin, innerWidth - margin);
  const top = Math.max(y, element.offsetHeight + 19);
  element.style.transform = `translate3d(${center}px, ${top}px, 0) translate(-50%, calc(-100% - 11px))`;
  element.style.setProperty('--tail', `${x - center}px`);
}

export function makeBogusDialogue(element, bogus, corridor, size) {
  const point = new THREE.Vector3();
  let available = true, until = 0;

  return (now, camera, enabled) => {
    if (!enabled) {
      element.hidden = true;
      return;
    }

    const npc = bogus.group.position, player = camera.position;
    const distance = Math.hypot(npc.x - player.x, npc.z - player.z);
    if (distance > RESET_DISTANCE) {
      available = true;
      until = 0;
    }
    if ((available ? distance > NEAR : now >= until)
        || !corridorSight(corridor, size, npc.x, npc.z, player.x, player.z)) {
      element.hidden = true;
      return;
    }

    if (!projectSpeech(bogus.speechAnchor, camera, point)) {
      element.hidden = true;
      return;
    }

    if (available) {
      element.textContent = LINES[Math.floor(Math.random() * LINES.length)];
      available = false;
      until = now + LINE_DURATION;
    }

    placeSpeech(element, point);
  };
}
