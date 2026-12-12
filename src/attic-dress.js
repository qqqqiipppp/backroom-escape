// 6-A 숨겨진 다락방 복도 다듬기 (구조·폭·색감·조명·미로 규칙은 그대로)
// · 복도 벽 아래쪽 약한 마모 띠 (낮은 대비, 인스턴스 하나)
// · 긴 복도의 일부 빈 벽에만 생활 흔적: 액자를 떼어 낸 자국 + 못, 옷걸이 고리 (상호작용 없음 → 명화 액자 퀴즈와 헷갈리지 않게 액자 자체는 두지 않음)
// · 쪽지·거미줄·퀴즈 액자·화분·갑옷·NPC·추격자 출현 지점 둘레 4m 안이면 생략
import * as THREE from 'three';
import { isWall, makeRng } from './maze.js';
import { paint } from './art/kit.js';

const wearTex = () => paint('attic-wear', (g, r, S) => { const grd = g.createLinearGradient(0, S, 0, 0); grd.addColorStop(0, 'rgba(40,26,14,.38)'); grd.addColorStop(0.5, 'rgba(40,26,14,.12)'); grd.addColorStop(1, 'rgba(40,26,14,0)'); g.fillStyle = grd; g.fillRect(0, 0, S, S); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(30,20,10,${0.04 + r() * 0.05})`; g.fillRect(r() * S, S * 0.55 + r() * S * 0.45, 2 + r() * 10, 1 + r() * 3); } }, { grain: 0, size: 256 });
const ghostTex = () => paint('attic-ghost', (g, r, S) => { g.fillStyle = 'rgba(255,240,215,.16)'; g.fillRect(S * 0.12, S * 0.12, S * 0.76, S * 0.76); g.strokeStyle = 'rgba(40,26,14,.16)'; g.lineWidth = 6; g.strokeRect(S * 0.12, S * 0.12, S * 0.76, S * 0.76); }, { grain: 0, size: 128 });

export function dressCorridor(scene, lv, CELL, WALL_H, roomWall, avoid, seed) {
  const rnd = makeRng((seed ^ 0xa771c) >>> 0);
  const faces = []; // 복도 쪽으로 보이는 콘크리트 벽 면 [x, z, nx, nz]
  for (let y = 0; y < lv.size; y++) for (let x = 0; x < lv.size; x++) {
    if (!isWall(lv, x, y) || roomWall(x, y)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!isWall(lv, x + dx, y + dy)) faces.push([(x + 0.5 + dx * 0.5) * CELL, (y + 0.5 + dy * 0.5) * CELL, dx, dy]);
  }
  const g = new THREE.Group(); g.name = 'atticCorridorDress';
  // 마모 띠
  const wear = new THREE.InstancedMesh(new THREE.PlaneGeometry(CELL, 0.55), new THREE.MeshBasicMaterial({ map: wearTex(), transparent: true, depthWrite: false }), faces.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  faces.forEach(([x, z, nx, nz], i) => { q.setFromAxisAngle(up, Math.atan2(nx, nz)); m.compose(new THREE.Vector3(x + nx * 0.006, 0.275, z + nz * 0.006), q, one); wear.setMatrixAt(i, m); });
  wear.renderOrder = 1; g.add(wear);
  // 생활 흔적 (빈 벽의 약 6%)
  const clear = (x, z) => avoid.every(p => Math.hypot(p.x - x, p.z - z) > 4);
  const used = [];
  const ghostMat = new THREE.MeshBasicMaterial({ map: ghostTex(), transparent: true, depthWrite: false }), nail = new THREE.MeshLambertMaterial({ color: 0x5a5048 }), hookM = new THREE.MeshLambertMaterial({ color: 0x4a3a2a });
  for (const [x, z, nx, nz] of faces) {
    if (rnd() > 0.06 || !clear(x, z) || used.some(u => Math.hypot(u[0] - x, u[1] - z) < 9)) continue;
    used.push([x, z]);
    const a = Math.atan2(nx, nz), o = new THREE.Group(); o.position.set(x + nx * 0.008, 0, z + nz * 0.008); o.rotation.y = a;
    if (rnd() < 0.6) { const w = 0.55 + rnd() * 0.35, h = 0.45 + rnd() * 0.3, gh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), ghostMat); gh.position.set((rnd() - 0.5) * 0.8, 1.55, 0); gh.renderOrder = 1; o.add(gh); const n = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.04, 6), nail); n.rotation.x = Math.PI / 2; n.position.set(gh.position.x, 1.55 + h / 2 + 0.06, 0.02); o.add(n); }
    else for (let k = 0; k < 3; k++) { const hk = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.06), hookM); hk.position.set(-0.4 + k * 0.4, 1.7, 0.03); o.add(hk); const tip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.05), hookM); tip.position.set(-0.4 + k * 0.4, 1.66, 0.07); o.add(tip); }
    g.add(o);
  }
  scene.add(g);
  void WALL_H;
  return { faces: faces.length, marks: used.length };
}
