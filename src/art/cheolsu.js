import * as T from 'three';
import {group,box,oval,drum,line,pack} from './miniatures.js';
const skin=0xf6c78d, white=0xfff9ea, ink=0x321912, blue=0x81bbe5, navy=0x224168;
function face(p,mom){
  const hair=mom?0x46241a:0x56260f;
  oval(p,skin,0,0,0,.203,.216,.186,32);
  oval(p,skin,0,-.054,.025,.2,.17,.171,32);
  oval(p,hair,0,.064,-.068,.236,.222,.192,28);
  for(const s of [-1,1]){
    oval(p,skin,s*.199,-.039,.012,.044,.049,.026);
    oval(p,0xd98b65,s*.205,-.04,.035,.016,.023,.005);
    const x=s*.084,y=mom?-.027:.001;
    const eye=group(p,x,y,.174);eye.rotation.y=s*.4;
    oval(eye,ink,0,0,0,.044,mom?.025:.059,.011,20);
    oval(eye,white,0,-.002,.003,.041,mom?.021:.055,.011,20);
    oval(eye,ink,mom?0:.004,0,.014,mom?.021:.012,mom?.022:.014,.006,16);
    oval(eye,white,-.006,.008,.020,.005,.005,.002);
    if(mom)line(eye,ink,.004,[-.045,.012,.012],[0,.023,.013],[.045,.012,.012]);
    line(eye,hair,.0035,[-s*.04,.068,.001],[0,.084,0],[s*.032,.066,-.011]);
    pack(eye);
    if(mom){
      oval(p,hair,s*.102,.175,.079,.151,.083,.116,24).rotation.z=-s*.59;
      oval(p,hair,s*.194,.061,.003,.047,.111,.112,18);
      oval(p,hair,s*.147,-.084,-.107,.095,.032,.075,18).rotation.z=s*.34;
    }else{
      oval(p,hair,s*.199,.082,-.026,.087,.119,.137,22);
      oval(p,hair,s*.181,.054,.066,.025,.088,.04);
    }
  }
  if(!mom){
    oval(p,hair,.014,.209,.053,.246,.149,.185,32).rotation.z=.12;
    for(let i=-3;i<=3;i++)oval(p,hair,i*.051,.139-.003*i*i,.181-.009*i*i,.041,.039,.037,16);
  }
  line(p,0xb9764d,.003,[-.008,-.036,.198],[.011,-.04,.21],[.005,-.054,.196]);
  line(p,0x823d2a,.004,[-.038,-.106,.185],[.003,-.114,.186],[.038,-.102,.185]);
  pack(p);
}

export function makeCheolsu(){
  const root=group(), body=group(root), head=group(root,0,1.08),legs=[],arms=[];
  root.name='Cheolsu';face(head,false);
  drum(body,skin,0,.878,0,.063,.135);
  oval(body,blue,0,.69,0,.156,.213,.113,24);
  drum(body,blue,0,.632,0,.132,.181,.163,24).scale.z=.72;
  drum(body,navy,0,.523,0,.149,.082,.151,24).scale.z=.72;
  box(body,white,0,.756,.104,.032,.148,.012);
  for(const s of [-1,1]){
    box(body,white,s*.055,.837,.078,.096,.076,.037).rotation.z=s*.51;
    const a=group(root,s*.158,.789,0),l=group(root,s*.082,.5,0);
    arms.push(a);legs.push(l);
    oval(a,blue,0,-.043,0,.065,.093,.071);
    drum(a,white,0,-.107,0,.063,.025);
    drum(a,skin,0,-.213,0,.041,.19,.035);
    oval(a,skin,0,-.326,.009,.045,.058,.046);
    oval(a,skin,-s*.03,-.318,.039,.018,.031,.019);
    drum(l,navy,0,-.064,0,.078,.16,.081).scale.z=1.21;
    drum(l,skin,0,-.255,0,.047,.24,.038);
    drum(l,white,0,-.378,0,.044,.099);
    oval(l,white,0,-.444,.028,.058,.052,.102);
    oval(l,navy,0,-.481,.028,.061,.018,.105);
    for(let j=0;j<2;j++)box(l,blue,0,-.401+j*.004,.07-j*.024,.065,.01,.012);
    pack(l);pack(a);
  }
  pack(body);
  // 움직임 (표시만): 걷기 팔다리 흔들기, 둘러보기, 바라보기, 손 흔들기, 숨쉬기
  let t = 0, wave = 0;
  function pose(dt, f) {
    t += dt;
    const walking = f.state === 'walk', swing = walking ? Math.sin(f.phase) * 0.55 : 0;
    legs[0].rotation.x = swing; legs[1].rotation.x = -swing;
    body.position.y = walking ? Math.abs(Math.cos(f.phase)) * 0.018 : Math.sin(t * 2) * 0.004;
    head.position.y = 1.048 + body.position.y;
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

export function makeMother(){
  const root=group(),p=group(root),head=group(p,0,1.192);
  root.name='parent';face(head,true);
  const silk=0xb7e0eb;
  drum(p,skin,0,.992,0,.066,.14);
  const profile=[[.01,.054],[.29,.054],[.288,.12],[.257,.39],[.191,.71],[.152,.83]];
  const geo=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),80);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),f=1+.039*Math.cos(20*Math.atan2(x,z));
    pos.setXYZ(i,x*f,pos.getY(i),z*f*.78);
  }
  geo.computeVertexNormals();
  const skirt=new T.Mesh(geo,new T.MeshLambertMaterial({color:navy,side:T.DoubleSide}));root.add(skirt);
  oval(p,silk,0,.861,0,.193,.151,.133,28);
  drum(p,silk,0,.802,0,.185,.102,.194,24).scale.z=.72;
  for(const s of [-1,1]){
    oval(root,ink,s*.082,.044,.042,.068,.045,.122);
    line(p,silk,.081,[s*.147,.921,0],[s*.223,.797,.053],[s*.151,.736,.172]);
    oval(p,white,s*.154,.735,.171,.066,.066,.059);
    oval(p,skin,s*.123,.735,.215,.044,.039,.054);
    line(p,white,.016,[s*.067,.993,.048],[s*.046,.943,.11],[0,.895,.138]);
  }
  line(p,navy,.017,[.073,.99,.065],[.006,.9,.14],[-.061,.842,.141]);
  for(const s of [-1,1]){
    box(p,navy,-.05+s*.03,.796,.149,.038,.131,.014).rotation.z=s*.2;
    oval(p,navy,-.047+s*.04,.853,.152,.052,.019,.02).rotation.z=s*.19;
  }
  box(p,0xedc878,0,.762,.231,.227,.112,.146);
  box(p,0xf9d693,0,.815,.231,.235,.024,.151);
  box(p,0x963c30,0,.766,.231,.022,.126,.155);
  box(p,0x963c30,0,.757,.231,.237,.018,.154);
  pack(p);let t=0;
  root.tick=(dt,target)=>{
    t+=dt;p.position.y=.004*Math.sin(t*2);head.rotation.z=.032*Math.sin(t*1.3);
    if(target)root.rotation.y=Math.atan2(target.x-root.position.x,target.z-root.position.z);
  };
  return root;
}

export function makeClerk(root){
  // Retain the uniform cap, visor and badge on the animated Head node.
  const head=root.getObjectByName('Head'),geo=head.geometry.clone();
  const {position:v,color:c}=geo.attributes,idx=geo.index,keep=[];
  for(let i=0;i<idx.count;i+=3){
    const a=idx.getX(i),b=idx.getX(i+1),d=idx.getX(i+2);
    if(Math.min(v.getY(a),v.getY(b),v.getY(d))>.35&&
       (c.getZ(a)>c.getX(a)||c.getX(a)>.8&&c.getY(a)<.6))keep.push(a,b,d);
  }
  geo.setIndex(keep);head.geometry=geo;
  const p=group(head),hair=0x67241b,cream=0xffd9ae;
  function cut(color,pts,z,depth,r=.007){
    const shape=new T.Shape(pts.map(([x,y])=>new T.Vector2(x,y)));
    const mesh=new T.Mesh(new T.ExtrudeGeometry(shape,{depth,bevelSegments:2,steps:1,bevelSize:r,bevelThickness:r}),new T.MeshLambertMaterial({color}));
    mesh.position.z=z;p.add(mesh);return mesh;
  }
  cut(hair,[[-.195,.09],[-.178,.28],[-.102,.36],[.117,.383],[.183,.281],[.213,.062],[.184,.079],[.153,.055],[.127,.071],[.104,.049],[-.14,.051]],-.14,.14);
  oval(p,hair,0,.264,-.006,.177,.14,.154,24);
  const faceGeo=new T.LatheGeometry([[.002,.002],[.057,.029],[.108,.103],[.142,.183],[.144,.27],[.112,.347],[.005,.384]].map(([x,y])=>new T.Vector2(x,y)),28);
  const faceMesh=new T.Mesh(faceGeo,new T.MeshLambertMaterial({color:cream}));
  faceMesh.position.z=.025;faceMesh.scale.z=.95;p.add(faceMesh);
  cut(hair,[[-.229,.199],[-.119,.343],[-.066,.367],[.112,.354],[.171,.267],[.15,.17],[.095,.307],[.03,.258],[.05,.302],[-.028,.248],[-.013,.309],[-.134,.196]],.112,.037,.004);
  for(const s of [-1,1]){
    const x=s*.079;
    box(p,0x3d2924,x,.206,.17,.15,.097,.014).rotation.z=.057;
    box(p,0xf7f8ff,x,.206,.18,.14,.087,.008).rotation.z=.057;
    line(p,0xffffff,.003,[x-.047,.181,.186],[x+.023,.231,.186]);
    line(p,0x412922,.005,[s*.151,.217,.169],[s*.158,.21,.045]);
  }
  box(p,ink,0,.208,.17,.026,.008,.009);
  line(p,0xa56550,.003,[0,.153,.161],[-.011,.124,.163],[-.004,.114,.15]);
  line(p,0x75362d,.003,[-.019,.076,.116],[0,.072,.118],[.019,.08,.119]);
  pack(p);return root;
}
