// 서울 소품 모형 (표시 전용 — 충돌·규칙과 무관). ChatGPT가 GLB로 바꿀 때는 이 함수만 바꾸면 됨
import * as T from 'three';
import { part, cyl, mat, contact } from '../art/kit.js';

// 1980년대 중국집 배달 철가방: 낡은 은색 상자, 위 손잡이, 앞쪽 여닫이 문(경첩), 작은 잠금쇠, 금속 테두리, 찍힌 자국·때
// 원점 = 바닥 가운데, 앞문 = +z. 크기 약 42×38×30cm
export function tiffinModel() {
  const g = new T.Group(); g.name = 'tiffin';
  const body = mat('metal', 0xb9bec3), rim = mat('metal', 0x8d9398), dark = mat('lam', 0x5d6266), brass = mat('metal', 0xc9a24a), grime = mat('lam', 0x7d7f7a);
  const W = 0.42, H = 0.36, D = 0.3, y0 = 0.025;
  part(g, body, W, H, D, 0, y0 + H / 2, 0, 0.018);
  for (const y of [y0 + 0.012, y0 + H - 0.006]) part(g, rim, W + 0.016, 0.022, D + 0.016, 0, y, 0, 0.008); // 위·아래 테두리
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) part(g, rim, 0.018, H, 0.018, sx * (W / 2 + 0.002), y0 + H / 2, sz * (D / 2 + 0.002), 0.006); // 모서리 덧댐
  const door = new T.Group(); door.position.set(-W / 2 + 0.03, y0 + H / 2, D / 2 + 0.006); g.add(door); // 앞문 (왼쪽 경첩 기준)
  part(door, body, W - 0.06, H - 0.06, 0.012, (W - 0.06) / 2, 0, 0, 0.006);
  part(door, rim, W - 0.07, 0.012, 0.016, (W - 0.06) / 2, H / 2 - 0.05, 0, 0.004); // 문 위 주름
  part(door, rim, W - 0.07, 0.012, 0.016, (W - 0.06) / 2, -H / 2 + 0.05, 0, 0.004);
  for (const y of [-0.1, 0.1]) cyl(door, dark, 0.009, 0.009, 0.05, -0.006, y, 0.004, 10); // 경첩
  part(door, brass, 0.04, 0.05, 0.016, W - 0.1, 0, 0.012, 0.006); // 잠금쇠
  cyl(door, dark, 0.006, 0.006, 0.02, W - 0.1, -0.012, 0.024, 8, [Math.PI / 2, 0, 0]);
  for (const sx of [-1, 1]) cyl(g, rim, 0.012, 0.014, 0.06, sx * 0.12, y0 + H + 0.03, 0, 10); // 손잡이 기둥
  const handle = new T.Mesh(new T.TorusGeometry(0.12, 0.013, 8, 20, Math.PI), rim); handle.position.set(0, y0 + H + 0.06, 0); g.add(handle);
  const grip = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.12, 10), dark); grip.rotation.z = Math.PI / 2; grip.position.set(0, y0 + H + 0.18, 0); g.add(grip);
  // 생활감: 찍힌 자국(살짝 어두운 납작한 판)·바닥 때
  for (const [x, y, z, w, h, ry] of [[0.09, 0.2, D / 2 + 0.0135, 0.05, 0.03, 0], [-W / 2 - 0.001, 0.14, 0.05, 0.06, 0.04, Math.PI / 2], [0.13, 0.3, -D / 2 - 0.001, 0.04, 0.035, Math.PI]]) {
    const d = part(g, grime, w, h, 0.004, x, y0 + y, z, 0.002); d.rotation.y = ry; d.material = grime;
  }
  part(g, grime, W - 0.02, 0.012, D - 0.02, 0, y0 + 0.006, 0, 0.004);
  contact(g, W + 0.08, D + 0.08, 0, 0.002, 0, 0.5);
  g.traverse(m => { if (m.isMesh) m.castShadow = false; });
  return g;
}
