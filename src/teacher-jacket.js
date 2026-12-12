import * as THREE from 'three';

const profile = [
  // y from the waist pivot, half-width, half-depth
  [-.028,.225,.138],[.003,.238,.149],[.095,.238,.145],[.218,.212,.135],
  [.36,.226,.148],[.467,.255,.149],[.531,.272,.131],[.565,.211,.112],[.61,.098,.077],
];
function jacketGeometry() {
  const verts=[], indices=[], uv=[];
  const power=v=>Math.sign(v)*Math.pow(Math.abs(v),0.6);
  for (const [j,[y,w,d]] of profile.entries()) {
    for(let i=0;i<=32;i++) {
      const a=i*2*Math.PI/32;
      verts.push(w*power(Math.cos(a)),y,d*power(Math.sin(a)));
      uv.push(i/32,j/(profile.length-1));
      const k=j*33+i;
      if(j&&i) indices.push(k-34,k-1,k,k-34,k,k-33);
    }
  }
  const last = (profile.length - 1) * 33;
  for (let j = 1; j < 31; j++) indices.push(0, j, j + 1, last, last + j + 1, last + j);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices); g.computeVertexNormals();return g;
}
function surface(x,y) {
  const i=profile.findIndex(row=>row[0]>=y);
  const top=profile[Math.max(i,1)], bot=profile[Math.max(i-1,0)];
  const t=THREE.MathUtils.clamp((y-bot[0])/(top[0]-bot[0]),0,1);
  const w=THREE.MathUtils.lerp(bot[1],top[1],t), d=THREE.MathUtils.lerp(bot[2],top[2],t);
  return d*Math.pow(Math.max(0,1-Math.pow(Math.abs(x/w),3.333)),.3);
}
export function makeJacket(group) {
  const cloth=new THREE.TextureLoader().load('assets/textures/jacket-weave.png');
  cloth.colorSpace=THREE.SRGBColorSpace;
  const material=color=>new THREE.MeshLambertMaterial({color,map:cloth,side:THREE.DoubleSide});
  group.add(new THREE.Mesh(jacketGeometry(),material(0x354965)));
  const collar=new THREE.Mesh(new THREE.CylinderGeometry(.065,.079,.087,30),material(0xfff1dc));
  collar.position.set(0,.638,.007);
  group.add(collar);
  // Tailored panels follow the jacket's convex front. Rows go from hem to neck.
  function panel(color, rows, lift) {
    const p=[],idx=[],uv=[];
    const sampled=[rows[0]];
    for (let j=1;j<rows.length;j++) {
      const a=rows[j-1], b=rows[j], steps=Math.ceil((b[0]-a[0])/.012);
      for(let k=1;k<=steps;k++) sampled.push(a.map((v,n)=>THREE.MathUtils.lerp(v,b[n],k/steps)));
    }
    for (const [i,[y,l,r]] of sampled.entries()) {
      for (let j=0;j<=4;j++) {
        const x=l+(r-l)*j/4;
        p.push(x,y,surface(x,y)+lift);uv.push(j/4,i/sampled.length);
        const k=5*i+j;
        if(i&&j)idx.push(k-6,k-5,k,k-6,k,k-1);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    group.add(new THREE.Mesh(g,material(color)));
  }
  panel(0xfff5df,[[.213,-.003,.003],[.432,-.052,.052],[.545,-.080,.080],[.597,-.071,.071]],.004);
  for(const s of [-1,1]) {
    const rows=[[.21,.005,.009],[.36,.040,.090],[.46,.058,.145],[.485,.065,.116],[.504,.070,.150],[.56,.068,.124],[.594,.069,.091]];
    panel(0x546986,rows.map(([y,l,r])=>[y,Math.min(s*l,s*r),Math.max(s*l,s*r)]),.009);
  }
  panel(0xb33f49,[[.258,-.002,.002],[.283,-.018,.018],[.455,-.013,.013],[.535,-.009,.009]],.010);
  panel(0xce5360,[[.515,-.008,.008],[.548,-.022,.022],[.565,-.014,.014]],.013);
  for(const s of [-1,1]){
    const rows=[[.516,.033,.036],[.548,.010,.059],[.584,.032,.077],[.595,.042,.076]];
    panel(0xf0ecdf,rows.map(([y,l,r])=>[y,Math.min(l*s,r*s),Math.max(l*s,r*s)]),.014);
  }
  for (const side of [-1,1]) {
    for (const height of [.13,.166]) {
      const rows = [[height,.184,.189],[height+.024,.102,.14],[height+.043,.06,.061]];
      panel(0x2c405c,rows.map(([y,l,r])=>[y,Math.min(side*l,side*r),Math.max(side*l,side*r)]),.003);
    }
  }
  panel(0x263950,[[.373,.120,.180],[.382,.119,.180]],.008);
  panel(0xefdfc6,[[.381,.124,.175],[.393,.134,.170],[.402,.148,.149]],.010);
  const brass=new THREE.MeshStandardMaterial({color:0xc69d68,metalness:.32,roughness:.64});
  for(const y of [.13,.196]){
    const button=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),brass);
    button.scale.set(.010,.010,.005);button.position.set(.009,y,surface(.009,y)+.004);group.add(button);
  }
}
