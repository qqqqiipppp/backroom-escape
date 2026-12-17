import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeRng } from './maze.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new T.Vector3(x, y, z);
function texture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function put(parent, geo, mat, x, y, z) {
  const mesh = new T.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// One soft floor shadow, including a separate contact patch under each foot.
function shade(parent, width, depth, feet) {
  const map = texture(256, 128, (c, w, h) => {
    c.translate(w/2, h/2);
    c.scale(w/width, h/depth);
    for (const [x,z,rx,rz,a] of [[0,0,width/2,depth/2,.44], ...feet]) {
      c.save();
      c.translate(x,z);
      c.scale(rx,rz);
      const g = c.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0, 'rgba(12,4,2,'+a+')');
      g.addColorStop(.46, 'rgba(12,4,2,'+a*.55+')');
      g.addColorStop(1, 'rgba(12,4,2,0)');
      c.fillStyle = g;
      c.fillRect(-1,-1,2,2);
      c.restore();
    }
  });
  const mat = new T.MeshBasicMaterial({map, transparent:true, depthWrite:false});
  put(parent,new T.PlaneGeometry(width,depth),mat,0,.004,0).rotation.x = -Math.PI/2;
}

// Static batches keep decorative details from costing one draw call per part.
function batch(parent) {
  const sets = new Map();
  for (const mesh of [...parent.children]) {
    if (!mesh.isMesh || mesh.material.transparent) continue;
    if (!sets.has(mesh.material)) sets.set(mesh.material, []);
    sets.get(mesh.material).push(mesh);
  }
  for (const [mat, meshes] of sets) {
    if (meshes.length < 2) continue;
    const geometries = meshes.map(m => {
      m.updateMatrix();
      parent.remove(m);
      const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
      return geo.applyMatrix4(m.matrix);
    });
    put(parent, mergeGeometries(geometries), mat, 0,0,0);
  }
}

// Reflected rafters, window panes and luminous strips. Sample in world space so
// reflections travel over the surface as the player moves, without a cube pass.
function lacquer() {
  const room = texture(1024,512,(c,w,h) => {
    const sky=c.createLinearGradient(0,0,0,h);
    for(const [p,v] of [[0,'#702b36'],[.19,'#330d18'],[.39,'#ba7d78'],[.5,'#2a0e17'],
      [.515,'#4f1d24'],[.565,'#cb957e'],[.66,'#b67468'],[.82,'#7e3933'],[1,'#42191b']]) sky.addColorStop(p,v);
    c.fillStyle=sky; c.fillRect(0,0,w,h);
    for(let i=0;i<16;i++) {
      const x=i*64;
      c.fillStyle= i%3===1 ? '#150913' : '#4b1522';
      c.fillRect(x,128,60,132);
      c.fillStyle='#210b14';
      c.fillRect(x,47,6,203);
      c.fillRect(x,128,63,10);

      if(i%4===2 || i===0 || i===11) {
        c.fillStyle='#cf8c87'; c.fillRect(x+2,143,55,104);
        c.fillStyle='#220611'; c.fillRect(x+13,143,3,104);
        c.fillRect(x+2,219,55,4);
      }
    }
    c.fillStyle='#200411'; c.fillRect(0,250,w,5);
    for(const [x,y,l,b] of [[54,86,122,15],[302,95,58,22],[520,72,129,12],
      [824,106,90,13],[174,151,8,62],[617,142,13,51],[905,147,5,52],[383,196,23,9]]) {
      c.shadowColor='#ffe8cd'; c.shadowBlur=16;
      c.fillStyle='#fffefa'; c.fillRect(x,y,l,b);
      c.shadowBlur=0;
    }
  });
  room.wrapS=T.RepeatWrapping;
  return new T.ShaderMaterial({
    fog:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog), room:{value:room}},
    vertexShader:`
      #include <fog_pars_vertex>
      varying vec3 N;
      varying vec3 eye;
      varying float shade;
      attribute float ao;
      void main(){
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        N=mat3(modelMatrix)*normal;
        eye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
        shade=ao;
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      uniform sampler2D room;
      varying vec3 N;
      varying vec3 eye;
      varying float shade;
      void main(){
        vec3 n=normalize(N), v=normalize(eye);
        vec3 r=reflect(-v,n);
        vec2 uv=vec2(atan(r.z,r.x)*.159155+.5, asin(clamp(r.y,-1.,1.))*.31831+.5);
        // Avoid choosing the coarsest mip where longitude jumps from 1 to 0.
        vec2 dx=dFdx(uv), dy=dFdy(uv);
        dx.x-=floor(dx.x+.5);
        dy.x-=floor(dy.x+.5);
        vec3 ref=textureGrad(room,uv,dx,dy).rgb;
        float edge=pow(1.-clamp(dot(n,v),0.,1.),4.);
        float shine=smoothstep(.51,.96,ref.g);
        vec3 red=vec3(.018,.0004,.001)+vec3(1.30,.012,.014)*ref.r;
        red+=vec3(.085,.005,.003)*max(0.,-n.y);
        red*=.62+.38*smoothstep(-.84,.12,n.y);
        vec3 col=mix(red,ref,edge*.59)+shine*vec3(1.8,1.1,1.);
        col*=shade;
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
}

// Surface of revolution with a curved axis. Radius and distance are interpolated
// together so a rounded tip can taper into a narrow twisted joint.
function lobe(a,b,profile,bow=[0,0,0],sides=32) {
  const base=V(...a), axis=V(...b).sub(base), dir=axis.clone().normalize();
  const u=V(0,0,1).cross(dir).normalize(), v=dir.clone().cross(u);
  const path=new T.CatmullRomCurve3(profile.map(([t,r])=>V(t,r,0)),false,'catmullrom',.42);
  const rings=path.getPoints((profile.length-1)*3);
  const positions=[], indices=[], ao=[];
  const radius=Math.max(...profile.map(p=>p[1]));
  rings.forEach(({x:t,y:r},i) => {
    const center=base.clone().addScaledVector(axis,t).addScaledVector(V(...bow),4*t*(1-t));
    for(let j=0;j<sides;j++) {
      const angle=TAU*j/sides;
      const pinch=(1-Math.min(1,r/radius))**3;
      const rr=Math.max(.0001,r)*(1+.027*pinch*Math.cos(angle*8+t*9));
      const p=center.clone().addScaledVector(u,rr*Math.cos(angle)).addScaledVector(v,rr*Math.sin(angle));
      positions.push(p.x,p.y,p.z);
      ao.push((.53+.47*Math.min(1,r/radius*1.6))*(.48+.52*Math.min(1,Math.abs(p.z)/.16+Math.max(0,p.y-.46)*.48))*(.56+.44*Math.min(1,p.y/.15)));
      if(i>0){
        const k=i*sides+j, m=i*sides+(j+1)%sides;
        indices.push(k-sides,m-sides,k, m-sides,m,k);
      }
    }
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('ao',new T.Float32BufferAttribute(ao,1));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function makeBalloonDog() {
  const group=new T.Group();
  group.name='벌룬독';
  const pieces=[], feet=[];
  function segment(...args){ pieces.push(lobe(...args)); }
  const leg=[[0,.035],[.075,.099],[.21,.157],[.46,.196],[.68,.204],[.83,.191],[.93,.157],[.98,.105],[1,.061],[1,0]];
  const ear=[[0,.042],[.09,.094],[.29,.149],[.54,.165],[.73,.159],[.87,.141],[.96,.096],[.995,.046],[1,0]];
  for (const side of [-1,1]) {
    for (const end of [-1,1]) {
      segment([end*.365,.942,side*.033],[end*.531,.019,side*.196],leg,[end*.036,0,side*.067]);
      feet.push([end*.531,side*.196,.32,.235,.95]);
    }
    segment([-.553,1.426,side*.035],[-.432,2.046,side*.16],ear,[.031,0,side*.042]);
  }
  const link=[[0,.04],[.075,.085],[.23,.124],[.49,.14],[.72,.131],[.91,.091],[1,.04]];
  segment([-.384,.932,0],[.384,.932,0],link,[0,-.018,0]);
  segment([-.368,.921,0],[-.56,1.44,0],link,[-.021,0,0]);
  segment([-.535,1.433,0],[-1.112,1.359,0],
    [[0,.048],[.13,.096],[.37,.144],[.62,.157],[.8,.144],[.9,.118],[.969,.077],[1,.033]],[0,-.025,0]);
  segment([-1.102,1.359,0],[-1.242,1.35,0],
    [[0,.039],[.32,.023],[.72,.027],[.83,.043],[.96,.046],[1,.039],[.965,.025],[.69,.009]], [0,0,0],20);
  segment([.363,.931,0],[.635,1.445,0],
    [[0,.032],[.16,.082],[.44,.122],[.67,.128],[.82,.109],[.93,.071],[1,.022]],[-.026,0,0]);
  segment([.628,1.434,0],[.703,1.574,0],[[0,.027],[.38,.017],[.89,.016],[1,.01],[1,0]],[0,0,0],16);
  for (const [x,y] of [[-.55,1.43],[-.37,.934],[.37,.934]]) {
    segment([x-.084,y,0],[x+.084,y,0],[[0,0],[.14,.058],[.5,.084],[.86,.058],[1,0]], [0,0,0],20);
  }
  const body=mergeGeometries(pieces);
  body.computeBoundingBox();
  const box=body.boundingBox;
  const offset=-(box.max.x+box.min.x)/2;
  body.translate(offset,-box.min.y,0);
  put(group,body,lacquer(),0,0,0);
  shade(group,2.58,1.27,feet.map(([x,...rest])=>[x+offset,...rest]));
  return group;
}

function walnut() {
  return texture(512,256,(c,w,h)=>{
    const random=makeRng(7331);
    c.fillStyle='#9a5330'; c.fillRect(0,0,w,h);
    for(let i=0;i<1150;i++){
      const y=random()*h, phase=random()*6;
      c.beginPath();
      c.strokeStyle=random()<.5?'rgba(49,17,8,.19)':'rgba(235,149,80,.13)';
      c.lineWidth=.25+random()*1.2;
      for(let x=0;x<=w;x+=4){
        const q=(x-223)/76, d=(y-90)/18;
        c.lineTo(x,y+3*Math.sin(x*.018+y*.04)+Math.sin(x*.032+phase)
          +21*d*Math.exp(-q*q-d*d*.3)+random()*.75);
      }
      c.stroke();
    }
  });
}
function radioDial() {
  return texture(1024,128,(c,w,h)=>{
    const bg=c.createLinearGradient(0,0,0,h);
    bg.addColorStop(0,'#191316'); bg.addColorStop(.6,'#644226'); bg.addColorStop(1,'#1e1917');
    c.fillStyle=bg; c.fillRect(0,0,w,h);
    c.fillStyle='#ffe5a1'; c.font='bold 21px Georgia'; c.textAlign='center';
    c.fillText('FM',42,41); c.fillText('AM',42,102);
    for(let i=0;i<=100;i++) {
      const x=102+i*8.7;
      const size=i%10===0?18:i%5===0?12:6;
      c.fillRect(x,63-size,2,size);
      c.fillRect(x,68,2,size*.66);
      if(i%10===0){
        c.fillText(String(88+i/5),x,36);
        c.fillText(String(540+i*10),x,110);
      }
    }
    c.shadowBlur=9; c.shadowColor='#ff5816'; c.fillStyle='#ff6937'; c.fillRect(630,3,6,122);
  });
}

function vinylFace(){
  return texture(512,512,(c,w,h)=>{
    c.translate(w/2,h/2);
    c.fillStyle='#10101a'; c.fillRect(-256,-256,512,512);
    const ray=c.createConicGradient(0,0,0);
    for(let i=0;i<=2;i++){
      ray.addColorStop(i/2,'#15141b');
      if(i===2) break;
      for(const [k,col] of [[.12,'#17171e'],[.174,'#515161'],[.182,'#757180'],[.22,'#23232a'],[.37,'#121218'],[.41,'#2b2831']])
        ray.addColorStop(i/2+k,col);
    }
    c.fillStyle=ray; c.fillRect(-256,-256,512,512);
    const circle=(r,col,line=0)=>{
      c.beginPath();c.arc(0,0,r,0,TAU);
      if(line){c.lineWidth=line;c.strokeStyle=col;c.stroke()}
      else {c.fillStyle=col;c.fill()}
    };
    for(let r=86;r<252;r+=2)circle(r,'rgba(0,0,0,.52)',r%34===0?2.7:.85);
    circle(251,'#85848e',1.5);circle(80,'#07070c',5);
    circle(76,'#ac201b');circle(70,'#efaf62',1.3);
    c.fillStyle='#ffdfaa'; c.textAlign='center';
    c.font='bold 14px Georgia';c.fillText('DANGEROUS',0,-27);
    c.font='bold 9px sans-serif';c.fillText('BLACK OR WHITE',0,34);
    c.font='8px sans-serif';c.fillText('MICHAEL JACKSON',0,46);
    c.fillText('A',-45,3); c.fillText('33⅓',45,3);
  });
}

export function makeRecordPlayer(){
  const base=new T.Group(), disc=new T.Group(), arm=new T.Group();
  base.name='전축'; disc.name='LP'; arm.name='톤암';
  const metal=(color,specular=0xb6aca1)=>new T.MeshPhongMaterial({color,specular,shininess:44});
  const wood=new T.MeshLambertMaterial({map:walnut()});
  const gold=metal(0xd49a51), silver=metal(0xcccdd0), dark=metal(0x242025,0x464149);
  const black=new T.MeshLambertMaterial({color:0x110e14});
  const trim=metal(0x472924,0x432114);
  const linen=new T.MeshLambertMaterial({map:texture(384,256,(c,w,h)=>{
    c.fillStyle='#392723';c.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=4) for(let x=0;x<w;x+=6){
      c.fillStyle=y%8?'#966d46':'#c09b6c';c.fillRect(x+y%8*.75,y,3,2);
    }
  })});
  const lamp=new T.MeshBasicMaterial({color:0x812619});
  const box=(g,m,w,h,d,x,y,z,r=0)=>put(g,r?
    new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z);
  const cyl=(g,m,r,h,x,y,z,n=36,top=r)=>put(g,new T.CylinderGeometry(top,r,h,n),m,x,y,z);
  const face=(g,m,w,h,x,y,z)=>put(g,new T.PlaneGeometry(w,h),m,x,y,z);
  const feet=[];
  for(const s of [-1,1]) for(const t of [-1,1]){
    const x=s*.376,z=t*.165;
    const foot=cyl(base,trim,.016,.175,x-s*.003,.119,z-t*.002,16,.029);
    foot.rotation.z=s*.18; foot.rotation.x=-t*.11;
    cyl(base,gold,.018,.035,x+s*.0155,.021,z+t*.009,16,.0195).rotation.copy(foot.rotation);
    feet.push([x,z,.105,.082,.92]);
  }
  shade(base,1.18,.7,feet);
  // A low 1960s-style stereo cabinet with woven speaker cloth and a glass dial.
  box(base,trim,.878,.064,.42,0,.199,0,.009);
  box(base,wood,.924,.473,.474,0,.444,0,.017);
  box(base,black,.884,.418,.014,0,.445,.236,.005);
  for(const s of [-1,1]){
    const x=s*.323;
    box(base,gold,.219,.39,.02,x,.445,.24,.005);
    box(base,trim,.213,.384,.02,x,.445,.243,.004);
    face(base,linen,.204,.374,x,.445,.254);
    for(let i=-3;i<=3;i++) box(base,wood,.007,.376,.009,x+i*.026,.445,.257,.002);
  }
  box(base,wood,.41,.398,.023,0,.444,.244,.008);
  box(base,gold,.382,.105,.02,0,.565,.255,.006);
  box(base,dark,.37,.094,.017,0,.565,.259,.005);
  face(base,new T.MeshBasicMaterial({map:radioDial()}),.351,.072,0,.565,.268);
  box(base,trim,.386,.136,.012,0,.34,.255,.005);
  for(let i=-3;i<=3;i++) box(base,wood,.37,.008,.01,0,.34+i*.017,.263);
  box(base,gold,.075,.02,.013,0,.34,.273,.004);
  for(const x of [-.145,-.05,.05,.145]){
    const r=Math.abs(x)>.1?.037:.024;
    for(const [m,rad,z,h] of [[black,r+.005,.259,.009],[gold,r,.272,.024],[dark,r*.82,.285,.006]]){
      cyl(base,m,rad,h,x,.464,z).rotation.x=Math.PI/2;
    }
    box(base,gold,.003,r*.46,.003,x+.004,.464+r*.46,.289).rotation.z=-.3;
  }
  box(base,trim,.928,.028,.478,0,.682,0,.008);
  box(base,gold,.925,.005,.476,0,.694,0);
  box(base,wood,.942,.035,.49,0,.714,0,.01);
  box(base,black,.697,.012,.443,0,.733,0,.009);
  box(base,dark,.683,.012,.433,0,.74,0,.006);
  const px=-.108;
  cyl(base,black,.196,.018,px,.751,0,72);
  cyl(base,silver,.192,.017,px,.765,0,88);
  cyl(base,dark,.193,.004,px,.766,0,88);
  cyl(base,black,.189,.007,px,.776,0,88);
  base.add(disc);
  disc.position.set(px,.78,0);
  cyl(disc,black,.183,.004,0,.002,0,96);
  const label=new T.MeshBasicMaterial({map:vinylFace()});
  put(disc,new T.CircleGeometry(.1825,96),label,0,.0043,0).rotation.x=-Math.PI/2;
  cyl(base,silver,.005,.018,px,.791,0,16);
  // Stepped pivot, counterweight, S-shaped pickup arm and cartridge.
  const ax=.155, az=-.118;
  cyl(base,black,.055,.027,ax,.759,az);
  cyl(base,silver,.047,.018,ax,.78,az);
  cyl(base,dark,.039,.041,ax,.805,az);
  cyl(base,gold,.04,.006,ax,.825,az);
  cyl(base,silver,.022,.016,ax,.835,az);
  cyl(base,silver,.006,.052,.183,.772,.039,16);
  box(base,dark,.051,.009,.011,.183,.801,.039,.003);
  base.add(arm);
  arm.position.set(ax,.823,az);
  const curve=new T.CatmullRomCurve3([V(0,0,-.055),V(0,0,0),V(.004,0,.108),V(-.009,0,.18),V(-.037,-.006,.233)]);
  put(arm,new T.TubeGeometry(curve,24,.006,10,false),silver,0,0,0);
  cyl(arm,dark,.022,.047,0,0,-.052).rotation.x=Math.PI/2;
  cyl(arm,silver,.023,.007,0,0,-.065).rotation.x=Math.PI/2;
  box(arm,black,.027,.018,.048,-.041,-.011,.24,.003).rotation.y=-.49;
  box(arm,gold,.021,.012,.03,-.045,-.024,.247).rotation.y=-.49;
  box(arm,silver,.041,.004,.005,-.02,-.006,.252).rotation.z=.26;
  cyl(arm,silver,.001,.009,-.046,-.034,.249,8,.003);
  for (const z of [-.148,.131]){
    cyl(base,black,.034,.009,.275,.751,z);
    cyl(base,silver,.029,.021,.275,.765,z);
    cyl(base,dark,.024,.004,.275,.776,z);
    box(base,gold,.003,.002,.014,.275,.779,z-.014);
  }
  for(let i=0;i<4;i++) box(base,i===0?gold:silver,.05,.011,.017,.276,.752,-.044+.029*i,.002);
  cyl(base,lamp,.009,.006,.275,.75,-.083,16);
  batch(base);
  batch(arm);
  let lowered=0;
  function update(audio,dt){
    const playing=audio && !audio.paused && !audio.ended;
    if(!playing && lowered===0) return;
    lowered=T.MathUtils.clamp(lowered+(playing?1:-1)*dt*2.1,0,1);
    const t=T.MathUtils.smoothstep(lowered,0,1);
    if(playing) disc.rotation.y=-audio.currentTime*TAU*5/9;
    const progress=audio?.duration ? Math.min(1,audio.currentTime/audio.duration) : 0;
    arm.rotation.y=.32-t*(.67+.08*progress);
    arm.rotation.x=-.05*(1-t)-.10*Math.sin(t*Math.PI);
    lamp.color.set(playing?0xff6021:0x812619);
  }

  arm.rotation.set(-.05,.32,0);
  return {group:base,update};
}
