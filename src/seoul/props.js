import * as T from 'three';
import {group,box,oval,drum,pack,add} from '../art/miniatures.js';

// Painted steel. Draw the four syllables as brush strokes, independent of device fonts.
function steelSheet(marked){
  const map=canvasTex(512,512,c=>{
    let seed=913;
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const wash=c.createLinearGradient(0,0,190,512);
    ['#aba998','#dedbd0','#bab9ae','#d4d2c8','#918b78'].forEach((v,i)=>wash.addColorStop(i/4,v));
    c.fillStyle=wash;c.fillRect(0,0,512,512);
    for(let i=0;i<6800;i++){
      c.fillStyle=i%2?'#ffffff14':'#433a2811';
      c.fillRect(rnd()*512,rnd()*512,rnd()*59,.8);
    }
    if(marked){
      function glyph(x,y,strokes){
        c.save();c.translate(x,y);c.transform(1.52,-.12,-.07,1.48,0,0);
        for(const pts of strokes){
          c.fillStyle='#a1150d';c.beginPath();
          for(let j=2;j<pts.length;j+=2){
            const x0=pts[j-2],y0=pts[j-1],dx=pts[j]-x0,dy=pts[j+1]-y0;
            for(let k=0;k<=24;k++){
              const u=k/24,r=3.4+2.7*Math.sin(u*2.92)+rnd();
              c.beginPath();c.ellipse(x0+dx*u,y0+dy*u,r,r*.77,-.6,0,7);c.fill();
            }
          }
        }
        c.restore();
      }
      glyph(74,43,[[37,9,29,24,9,41],[30,24,53,39],[75,5,75,56],[24,57,25,77,80,75]]);
      glyph(74,177,[[42,5,32,18,12,27],[36,15,65,26],[40,29,40,42],[4,46,83,43],[18,60,68,57,66,83]]);
      glyph(281,219,[[8,14,9,69,39,66,40,11],[11,39,39,36],[62,8,61,75],[61,39,81,37],[83,4,83,81]]);
      glyph(281,352,[[46,7,11,10,11,33,47,30],[65,4,65,40],[65,21,83,19],[19,49,66,47,65,61,20,64,20,80,72,78]]);
    }
    for(let i=0;i<5500;i++){
      const x=rnd()*512,y=512*(1-rnd()**3);
      c.fillStyle=i%3?'#55321452':'#fffbe456';
      c.fillRect(x,y,rnd()*3,rnd()*3);
    }
    for(let i=0;i<165;i++){
      const x=rnd()*512,y=rnd()*512;
      c.strokeStyle=i%2?'#faf6e69a':'#4d453a59';c.lineWidth=rnd()*2;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+rnd()*47,y+rnd()*31-15);c.stroke();
    }
  });
  return new T.MeshStandardMaterial({map,metalness:.21,roughness:.66});
}
export function tiffinModel(){
  const g=group();g.name='tiffin';
  const rim=0x858379,edge=0xbcbab0,sheet=steelSheet(false),paint=steelSheet(true);
  box(g,sheet,0,.194,0,.406,.382,.306);
  for(const s of [-1,1]){
    box(g,rim,0,.195+s*.187,0,.424,.015,.322);
    box(g,rim,s*.205,.195,0,.014,.373,.316);
    box(g,edge,s*.195,.194,.16,.018,.368,.018);
    box(g,rim,s*.151,.418,0,.019,.075,.061);
    box(g,edge,s*.15,.397,0,.053,.015,.083);
    for(const h of [.035,.35])oval(g,0x615e56,s*.195,h,.171,.005,.005,.003);
    add(g,new T.PlaneGeometry(.366,.348),paint,0,.19,s*.155).rotation.y=s===1?0:Math.PI;
    add(g,new T.PlaneGeometry(.275,.333),paint,s*.213,.19,0).rotation.y=s*Math.PI/2;
  }
  box(g,edge,0,.372,.165,.374,.014,.024);
  drum(g,edge,0,.458,0,.018,.318).rotation.z=Math.PI/2;
  pack(g);return g;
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
