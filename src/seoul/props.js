// 서울 소품 모형 (표시 전용 — 충돌·규칙과 무관). ChatGPT가 GLB로 바꿀 때는 이 함수만 바꾸면 됨
import * as T from 'three';
import { part, cyl, mat, contact } from '../art/kit.js';

// 1980년대 중국집 배달 철가방: 낡은 은색 상자, 위 손잡이, 앞쪽 여닫이 문(경첩), 작은 잠금쇠, 금속 테두리, 찍힌 자국·때
// 원점 = 바닥 가운데, 앞문 = +z. 크기 약 42×38×30cm
export function tiffinModel() {
  const g = new T.Group(); g.name = 'tiffin';
  const body = mat('metal', 0xb9bec3), rim = mat('metal', 0x8d9398), dark = mat('lam', 0x5d6266), brass = mat('metal', 0xc9a24a), grime = mat('lam', 0x7d7f7a);
  const W = 0.42, H = 0.36, D = 0.3, y0 = 0.025;
  const steel = canvasTex(512,384,(c,w,h)=>{
    const shine=c.createLinearGradient(0,0,w,h);
    ['#858b90','#e5e3d9','#a7b1bb','#f4f6ef','#8b9499'].forEach((color,i)=>shine.addColorStop(i/4,color));
    c.fillStyle=shine;c.fillRect(0,0,w,h);
    for(let i=0;i<1500;i++){
      c.fillStyle=i%2?'#20263312':'#fff9e417';
      c.fillRect((i*97)%w,(i*157)%h,12+i%127,.8);
    }
    c.translate(w/2,h/2);
    c.fillStyle=c.strokeStyle='#a52619';c.lineWidth=9;c.lineCap='round';
    c.beginPath();c.arc(0,0,129,0,7);c.stroke();
    c.beginPath();c.arc(0,4,84,0,Math.PI);c.fill();
    c.fillRect(-38,85,76,10);
    for(const x of [-40,0,40]){
      c.beginPath();c.moveTo(x,-15);c.bezierCurveTo(x+32,-41,x-25,-54,x,-85);c.stroke();
    }
    for(const x of [-228,228])for(const y of [-165,165]){
      c.fillStyle='#596068';c.beginPath();c.arc(x,y,8,0,7);c.fill();
      c.fillStyle='#f7f7ed';c.fillRect(x-4,y-4,8,3);
    }
  });
  const plate=new T.Mesh(new T.PlaneGeometry(.327,.244),mat('metal',0xffffff,steel));
  plate.position.set(0,.205,.165);g.add(plate);
  const lid=plate.clone();lid.rotation.x=-Math.PI/2;lid.position.set(0,.392,0);g.add(lid);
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

// 도깨비불 곁의 가짜 기차표 조각(진짜와 비슷하게, 번호는 ?) + 푸른 빛무리. 실시간 광원 없이 더하기 섞기 스프라이트만
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
export function wispLure(char = '울') {
  const g = new T.Group(); g.name = 'wisp-lure';
  const paper = canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = '#efe2b8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8a6a3a'; c.lineWidth = 4; c.setLineDash([9, 6]); c.strokeRect(4, 4, w - 8, h - 8);
    c.fillStyle = '#af4939'; c.font = 'bold 50px "Noto Sans KR", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(char, w / 2, h / 2 - 10);
    c.font = '16px "Noto Sans KR", sans-serif'; c.fillStyle = '#6a5a3a'; c.fillText('승차권 ?/8', w / 2, h - 20);
    c.setLineDash([]); c.strokeStyle='#ae503d';c.lineWidth=3;
    for(const x of [42,214]){
      c.beginPath();c.arc(x,63,20,0,Math.PI*2);c.stroke();
      c.fillStyle='#ae503d';c.font='bold 28px serif';c.fillText('✦',x,64);
    }
    c.globalCompositeOperation='destination-out';
    for(const x of [0,w]){c.beginPath();c.arc(x,h/2,13,0,7);c.fill()}
  });
  const piece = new T.Sprite(new T.SpriteMaterial({ map: paper, color: 0xd8ecff, transparent: true, depthWrite: false }));
  piece.scale.set(0.44, 0.22, 1); piece.position.set(0, -0.3, 0); g.add(piece); g.piece = piece;
  const glow = canvasTex(64, 64, (c, w) => { const r = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(150,210,255,.9)'); r.addColorStop(0.4, 'rgba(70,140,255,.35)'); r.addColorStop(1, 'rgba(40,80,255,0)'); c.fillStyle = r; c.fillRect(0, 0, w, w); });
  const halo = new T.Sprite(new T.SpriteMaterial({ map: glow, blending: T.AdditiveBlending, transparent: true, depthWrite: false }));
  halo.scale.setScalar(1.3); g.add(halo); g.halo = halo;
  halo.position.y = .28;
  // The false ticket breaks into two curved trails and scattered stars.
  const flare = canvasTex(256,256,c=>{
    c.translate(128,128);
    for(let i=0;i<12;i++){
      c.rotate(Math.PI/6);
      const r=i%3===0?15:6, y=-(i%2?88:108);
      c.fillStyle=i%3===0?'#fff4ab':'#83fff6';
      c.beginPath(); c.moveTo(0,y-r); c.lineTo(r*.32,y);
      c.lineTo(0,y+r); c.lineTo(-r*.32,y); c.fill();
      if(i%6===0){
        c.strokeStyle='#afffff'; c.lineWidth=3;
        c.beginPath(); c.arc(0,0,92,.12,1.43); c.stroke();
      }
    }
  });
  const burst = new T.Sprite(new T.SpriteMaterial({map:flare,transparent:true,depthWrite:false}));
  burst.position.y=.33; g.add(burst); g.burst=burst;
  // Eight rising embers share a single draw call and follow the reveal flare.
  const positions=new T.BufferAttribute(new Float32Array(24),3);
  const sparks=new T.Points(new T.BufferGeometry().setAttribute('position',positions),
    new T.PointsMaterial({map:glow,size:.095,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  sparks.frustumCulled=false;
  let time=0,last=0;
  sparks.onBeforeRender=()=>{
    const now=performance.now();
    time+=Math.min(60,now-last)*.00048;last=now;
    for(let i=0;i<8;i++){
      const phase=(time+i*.375)%1,a=i*2.4+phase*2;
      const radius=(.23+.14*Math.sin(phase*Math.PI))*halo.scale.x/1.3;
      positions.setXYZ(i,radius*Math.cos(a),phase*.85-.1,radius*Math.sin(a));
    }
    positions.needsUpdate=true;
    piece.material.rotation=.1*Math.sin(time*5);
  };
  g.add(sparks);
  return g;
}
