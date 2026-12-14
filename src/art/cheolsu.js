// 동네 친구 철수 (1980년대 후반 서울 골목 초등학생, 독창 캐릭터) — Three.js 모듈 모형. 나중에 GLB(assets/cast/cheolsu.glb)로 바꿀 때는
// 같은 이름의 관절(Body·Head·ArmL·ArmR·LegL·LegR)과 makeCheolsu() → { root, pose(dt, state) }만 맞추면 됨 (src/seoul/friend.js는 모형을 모름)
// 다른 서울 NPC처럼 큰 둥근 머리·매끈한 면·그린 얼굴. 키 약 1.3m: 검은 짧은 머리, 둥근 얼굴, 겨자색 반팔 셔츠(갈색 깃·명찰), 남색 반바지, 흰 양말, 흰 운동화
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as T from 'three';

const std = (color, rough = 0.75) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
function faceTex() { // 구 UV: u=0.25가 앞(+z). 눈·눈썹·웃는 입·볼 터치를 앞쪽에 그림
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = '#f2c49a'; g.fillRect(0, 0, 512, 256);
  const cx = 128;
  g.fillStyle = '#2a1c14'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 24, 132, 6.5, 9, 0, 0, Math.PI * 2); g.fill(); } // 눈
  g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * 24 + 2, 128, 2.2, 0, Math.PI * 2); g.fill(); } // 눈빛
  g.strokeStyle = '#2a1c14'; g.lineWidth = 4.5; g.lineCap = 'round';
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 14, 112); g.quadraticCurveTo(cx + s * 24, 106, cx + s * 34, 111); g.stroke(); } // 눈썹 (장난기: 살짝 올라감)
  g.lineWidth = 4; g.strokeStyle = '#8a3a2a'; g.beginPath(); g.moveTo(cx - 14, 160); g.quadraticCurveTo(cx, 174, cx + 15, 158); g.stroke(); // 웃는 입
  g.fillStyle = 'rgba(235,120,110,.35)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 38, 152, 10, 6, 0, 0, Math.PI * 2); g.fill(); } // 볼
  g.fillStyle = 'rgba(160,90,60,.5)'; g.beginPath(); g.ellipse(cx, 146, 3.5, 2.5, 0, 0, Math.PI * 2); g.fill(); // 코
  g.fillStyle='#ab6148';
  for(const side of [-1,1])for(const [x,y] of [[33,147],[40,150],[44,145]]){
    g.beginPath();g.arc(cx+side*x,y,1.35,0,7);g.fill();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
function tagTex() { // 명찰
  const c = document.createElement('canvas'); c.width = 128; c.height = 48;
  const g = c.getContext('2d'); g.fillStyle = '#fbfaf2'; g.fillRect(0, 0, 128, 48); g.strokeStyle = '#3a6ab0'; g.lineWidth = 4; g.strokeRect(2, 2, 124, 44);
  g.fillStyle = '#222'; g.font = 'bold 28px "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('철수', 64, 26);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

export function makeCheolsu() {
  const root = new T.Group(); root.name = 'cheolsu';
  const skin = std(0xf2c49a, 0.8), hair = std(0x15110f, 0.55), shirt = std(0xe3b23c), collar = std(0x7a4a26), shorts = std(0x24365e), sock = std(0xf4f2ea), sockLine = std(0xc8453a), shoe = std(0xf0eee6, 0.6), sole = std(0x5a5550), stripe = std(0x2f5fa8);
  const mesh = (geo, m, x = 0, y = 0, z = 0, parent = root) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const cap = (r, len, m, x, y, z, parent) => mesh(new T.CapsuleGeometry(r, len, 6, 12), m, x, y, z, parent);
  // 다리 (엉덩이 관절): 맨다리 → 흰 양말(빨간 줄) → 운동화(파란 줄)
  const legs = [-1, 1].map(s => {
    const leg = new T.Group(); leg.name = s < 0 ? 'LegL' : 'LegR'; leg.position.set(s * 0.075, 0.47, 0); root.add(leg);
    cap(0.048, 0.2, skin, 0, -0.17, 0, leg);
    mesh(new T.CylinderGeometry(0.052, 0.05, 0.13, 12), sock, 0, -0.36, 0, leg);
    mesh(new T.CylinderGeometry(0.053, 0.053, 0.018, 12), sockLine, 0, -0.31, 0, leg);
    const sh = mesh(new T.CapsuleGeometry(0.058, 0.09, 4, 10), shoe, 0, -0.43, 0.03, leg); sh.rotation.x = Math.PI / 2; sh.scale.set(1, 1, 0.75);
    mesh(new T.BoxGeometry(0.115, 0.022, 0.2), sole, 0, -0.465, 0.03, leg);
    mesh(new T.BoxGeometry(0.004, 0.025, 0.08), stripe, s * 0.058, -0.43, 0.03, leg);
    for(const z of [.036,.058,.08])
      mesh(new T.BoxGeometry(.066,.006,.009),stripe,0,-.389,z,leg);
    return leg;
  });
  // 반바지 · 셔츠(몸통)
  const body = new T.Group(); body.name = 'Body'; root.add(body);
  const pants = mesh(new T.CylinderGeometry(0.15, 0.16, 0.17, 16), shorts, 0, 0.5, 0, body); pants.scale.z = 0.72;
  for (const s of [-1, 1]) { const p = mesh(new T.CylinderGeometry(0.07, 0.072, 0.1, 12), shorts, s * 0.075, 0.43, 0, body); p.scale.z = 0.9; }
  const torso = mesh(new T.CapsuleGeometry(0.15, 0.17, 6, 16), shirt, 0, 0.71, 0, body); torso.scale.set(1, 1, 0.72);
  mesh(new T.CylinderGeometry(0.152, 0.152, 0.03, 16), shorts, 0, 0.585, 0, body).scale.z = 0.73; // 허리
  for (const s of [-1, 1]) { const k = mesh(new T.BoxGeometry(0.11, 0.012, 0.07), collar, s * 0.05, 0.86, 0.075, body); k.rotation.set(0.5, 0, s * 0.45); } // 깃
  for (let i = 0; i < 3; i++) mesh(new T.SphereGeometry(0.009, 8, 6), collar, 0, 0.8 - i * 0.07, 0.111, body); // 단추
  const tag = mesh(new T.PlaneGeometry(0.085, 0.032), new T.MeshBasicMaterial({ map: tagTex() }), 0.07, 0.77, 0.111, body); tag.rotation.y = 0.08; // 명찰
  mesh(new T.CylinderGeometry(0.045, 0.05, 0.05, 12), skin, 0, 0.89, 0, body); // 목
  // 팔 (어깨 관절): 반팔 소매 → 팔 → 손
  const arms = [-1, 1].map(s => {
    const arm = new T.Group(); arm.name = s < 0 ? 'ArmL' : 'ArmR'; arm.position.set(s * 0.175, 0.82, 0); root.add(arm);
    const sl = mesh(new T.CylinderGeometry(0.058, 0.064, 0.11, 12), shirt, 0, -0.045, 0, arm); sl.rotation.z = s * 0.08;
    mesh(new T.CylinderGeometry(.065,.065,.016,12),shorts,s*.004,-.093,0,arm).rotation.z=s*.08;
    cap(0.038, 0.17, skin, s * 0.008, -0.2, 0, arm);
    mesh(new T.SphereGeometry(0.046, 12, 10), skin, s * 0.01, -0.33, 0.005, arm);
    arm.rotation.z = s * 0.12;
    return arm;
  });
  // 머리: 둥근 얼굴(그린 얼굴) · 귀 · 검은 짧은 머리 (정수리 덮개 + 앞머리)
  const head = new T.Group(); head.name = 'Head'; head.position.set(0, 1.08, 0); root.add(head);
  const face = mesh(new T.SphereGeometry(0.2, 32, 20), new T.MeshStandardMaterial({ map: faceTex(), roughness: 0.8 }), 0, 0, 0, head); face.scale.set(1, 0.96, 0.95);
  for (const s of [-1, 1]) mesh(new T.SphereGeometry(0.042, 12, 10), skin, s * 0.195, -0.01, 0, head).scale.set(0.6, 1, 1);
  // 남자아이 짧은 머리: 정수리 덮개(이마 위까지) + 뒤통수(귀 높이까지, 옆은 귀 위) + 이마 위 짧은 앞머리
  const top = mesh(new T.SphereGeometry(0.212, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.4), hair, 0, 0.004, -0.006, head); top.rotation.x = -0.12;
  const back = mesh(new T.SphereGeometry(0.209, 20, 8, Math.PI, Math.PI, Math.PI * 0.28, Math.PI * 0.27), hair, 0, 0, 0, head); back.scale.set(1, 0.96, 0.95);
  for (let i=-3;i<=3;i++){
    const fringe=mesh(new T.SphereGeometry(.041,12,8),hair,
      i*.041,.107+Math.abs(i)*.004,.154-i*i*.005,head);
    fringe.scale.set(.83,1.27,.72);
    fringe.rotation.set(-.48,0,i<2?-.49:.35);
  }
  // 동네 야구단 모자. 앞머리를 살짝 덮도록 챙을 올린다.
  const hat = new T.Group(); head.add(hat);
  hat.position.y = .081; hat.rotation.set(-.13, -.13, -.065);
  const red = std(0xc33e2a);
  const crown = mesh(new T.SphereGeometry(.222,28,10,0,Math.PI*2,0,Math.PI/2),red,0,0,0,hat);
  crown.scale.y = .72;
  const bill = mesh(new T.SphereGeometry(1,24,8),shorts,0,.007,.18,hat);
  bill.scale.set(.188,.015,.134);
  mesh(new T.SphereGeometry(.019,10,6),sock,0,.16,0,hat);
  const star = new T.Shape();
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5, r=i%2?.023:.048;
    star[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r);
  }
  star.closePath();
  mesh(new T.ShapeGeometry(star),sock,0,.073,.204,hat).rotation.x=-.58;
  // Canvas satchel with a contrasting flap and brass clasp.
  const bag=std(0xa32f22), flap=std(0xd35031), brass=std(0xf5b642);
  mesh(new RoundedBoxGeometry(.286,.274,.128,2,.032),bag,0,.732,-.145,body);
  mesh(new RoundedBoxGeometry(.295,.139,.05,2,.023),flap,0,.798,-.197,body);
  mesh(new RoundedBoxGeometry(.058,.048,.012,1,.006),brass,0,.73,-.224,body);
  for(const side of [-1,1]){
    const strap=mesh(new T.TorusGeometry(.123,.014,6,20),bag,side*.119,.766,-.035,body);
    strap.rotation.y=Math.PI/2;
    strap.scale.y=1.09;
  }
  root.traverse(o => { if (o.isMesh) o.castShadow = false; });

  // 움직임 (표시만): 걷기 팔다리 흔들기, 둘러보기, 바라보기, 손 흔들기, 숨쉬기
  let t = 0, wave = 0;
  function pose(dt, f) {
    t += dt;
    const walking = f.state === 'walk', swing = walking ? Math.sin(f.phase) * 0.55 : 0;
    legs[0].rotation.x = swing; legs[1].rotation.x = -swing;
    body.position.y = walking ? Math.abs(Math.cos(f.phase)) * 0.018 : Math.sin(t * 2) * 0.004;
    head.position.y = 1.08 + body.position.y;
    wave = T.MathUtils.damp(wave, f.state === 'wave' ? 1 : 0, 8, dt);
    arms[0].rotation.x = -swing * 0.8; arms[0].rotation.z = -0.12;
    arms[1].rotation.x = swing * 0.8 * (1 - wave); arms[1].rotation.z = 0.12 + wave * (2.5 + 0.35 * Math.sin(t * 12)); // 오른손을 들어 흔듦
    const lookYaw = f.state === 'look' ? Math.sin(f.look * 1.6) * 0.6 : 0; // 멈추면 고개를 좌우로 둘러봄
    head.rotation.x = .12*wave*Math.sin(t*5) + (f.state === 'talk' ? .075*Math.sin(t*6) : 0);
    head.rotation.y = T.MathUtils.damp(head.rotation.y, lookYaw, 5, dt);
    head.rotation.z = f.state === 'talk' || f.state === 'watch' ? Math.sin(t * 1.5) * 0.05 : 0;
  }
  return { root, pose };
}
