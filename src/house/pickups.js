import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Centimetres. Pack details into vertex colours so each miniature costs at most three draws.
const cream=0xffedc0, white=0xfffaf0, ink=0x1c2740, red=0xdd4138, mint=0x3fcab2,
  blue=0x356ac9, gold=0xeeb047, steel=0xb8cede, teal=0x126568, berry=0xa02743, peach=0xff9650;
const finishes=[
  new T.MeshStandardMaterial({vertexColors:true,roughness:.48}),
  new T.MeshStandardMaterial({vertexColors:true,roughness:.27,metalness:.34}),
  new T.MeshStandardMaterial({vertexColors:true,roughness:1})
];
const unitBall=new T.SphereGeometry(.5,16,10), disc=new T.CylinderGeometry(.5,.5,1,28);
export function floorItem(id) {
  const g=new T.Group(), batches=finishes.map(()=>[]);
  g.scale.setScalar(.01);
  function part(geo,color,w,h,d,x=0,y=h/2,z=0) {
    const m=new T.Mesh(geo,finishes[0]);
    m.scale.set(w,h,d);m.position.set(x,y,z);
    m.tint=color;
    m.finish=color===gold||color===steel?1:0;
    g.add(m);return m;
  }
  function box(c,w,h,d,x=0,y=h/2,z=0,r=.45){
    return part(new RoundedBoxGeometry(w,h,d,1,Math.min(r,w/2,h/2,d/2)),c,1,1,1,x,y,z);
  }
  const oval=(...a)=>part(unitBall,...a);
  const round=(c,w,h,x=0,y=h/2,z=0)=>part(disc,c,w,h,w,x,y,z);
  const loop=(c,w,x=0,y=1,z=0,r=.19)=>part(new T.TorusGeometry(w/2,r,6,32).rotateX(Math.PI/2),c,1,1,1,x,y,z);
  function line(c,r,...pts){
    const path=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
    return part(new T.TubeGeometry(path,pts.length*4,r,6,false),c,1,1,1,0,0,0);
  }
  function flower(x,y,z,r){
    for(let i=0;i<6;i++)oval(cream,r,.28,r,x+r*.72*Math.cos(i*Math.PI/3),y,z+r*.72*Math.sin(i*Math.PI/3));
    round(gold,r*.87,.34,x,y+.04,z);
  }
  round(gold,18,.5,0,-.39); round(ink,17.45,.42,0,-.2);
  loop(gold,17.55,0,-.07,0,.18);loop(0x59637a,16.2,0,.01,0,.055);
  switch(id) {
    case 'dresser':
      round(berry,11.6,1.25);round(red,11.5,.6,0,1.42);
      loop(red,10.2,0,1.78,0,.63);loop(cream,9,0,1.85,0,.15);
      for(const x of [-1.3,1.3])for(const z of [-1.3,1.3])round(ink,1.34,.1,x,1.76,z);
      for(const s of [-1,1])line(cream,.23,[-1.3,1.81,1.3*s],[0,2.12+s*.15,0],[1.3,1.81,-1.3*s]);
      break;
    case 'nightstand':
      for(const s of [-1,1]){
        const x=s*3.26;
        round(0x83b7c8,5.38,.19,x,1.01,1);
        loop(0x563325,5.7,x,1,1,.38); loop(gold,5.26,x,1.13,1,.12);
        line(white,.1,[x-1.55,1.15,1],[x-.98,1.15,-.25],[x,1.15,-.82]);
        line(gold,.18,[s*6.1,1,1],[s*6.27,.68,-1],[s*3,.37,-5],[s*1,.31,-5.5]);
      }
      line(gold,.23,[-.6,1,.8],[0,1.36,.52],[.6,1,.8]);break;
    case 'wardrobe': {
      const outline=new T.Shape();
      [[-1,-4],[1,-4],[2.42,4],[0,6.7],[-2.42,4]].forEach(([x,z],i)=>outline[i?'lineTo':'moveTo'](x,-z));
      outline.closePath();
      const tie=new T.ExtrudeGeometry(outline,{depth:.65,bevelThickness:.13,bevelSize:.14,bevelSegments:2});
      part(tie,berry,1,1,1,0,.2).rotation.x=-Math.PI/2;
      box(red,3.9,1.9,3,0,1,-5,.7);
      for(let i=0;i<4;i++)box(i%2?cream:gold,2.26+i*.48,.12,.56,0,1.04,-2+i*1.9).rotation.y=.35;
      break;
    }
    case 'vanity':
      line(steel,.36,[-1.35,.47,6],[-1.4,.52,-4],[0,.6,-5],[1.4,.52,-4],[1.35,.47,6]);
      for(const s of [-1,1]){
        oval(berry,6,2.9,5.6,s*2.6,1.65,-2.8);
        oval(red,5.5,2.7,5,s*2.5,2,-2.8);
        oval(berry,3.1,.7,2.8,s*2.65,3.15,-2.8);
      }
      box(gold,2.7,3.5,4,0,2.15,-2.8,.9);oval(cream,1.7,1.1,1.7,0,3.89,-2.8);break;
    case 'tub':
      oval(0xffbf24,10,6.7,11.5,0,3.36);oval(0xffce37,7.45,7.1,7.45,0,7.55,2);
      oval(peach,4.7,1.65,3.6,0,7,5.25);oval(red,4,.56,3,0,6.48,5.32);
      oval(0xffbf24,3,4,4,0,4.6,-4.5).rotation.x=-.7;
      for(const s of [-1,1]){
        oval(0xffdb55,2.4,3.6,6,s*4.1,3.8,-.6).rotation.x=.4;
        oval(ink,1.13,1.4,1,s*2,8,4.96);oval(white,.38,.4,.35,s*2,8.31,5.36);
        oval(peach,1.5,.78,.6,s*2.36,6.96,4.63);
      }break;
    case 'sink':
      box(teal,2.25,1.62,10,0,.86,2.2,.8);box(mint,2,1.4,8,0,1.18,2.6,.67);
      box(cream,1.8,1.34,6,0,.78,-4);
      for(let j=0;j<5;j++){
        box(teal,1.55,.16,.26,0,1.9,2+j*.68);
        for(const x of [-.61,0,.61])round(j%2?white:mint,.52,1.75,x,2.23,-6.33+j*.7);
      }break;
    case 'towel':
      [teal,cream,red].forEach((c,i)=>{
        const y=i*1.91+1;
        box(c,11,2,8,0,y,0,.96).finish=2;
        line(i===1?gold:cream,.13,[-4.5,y,4.03],[0,y+.08,4.04],[4.5,y,4.03]);
        for(const x of [-3.8,3.8])box(i===1?gold:cream,.44,.1,7.1,x,y+1,0);
      });flower(0,5.87,0,1);break;
    case 'hamper':
      for(const s of [-1,1]){
        box(cream,3.8,1.5,9,s*2.7,.82,-1,.73).finish=2;
        oval(red,4.3,1.9,4.5,s*2.7+.52,.96,3.64);
        oval(red,2,1.5,3,s*2.7-1.33,.83,1.1);
        for(const z of [-5,-3.76])box(red,3.9,1.7,.61,s*2.7,.88,z);
      }break;
    case 'tv':
      box(0x101727,6.6,2.5,14,0,1.26,0,1.1);
      box(0x39425b,6.5,1.24,13.9,0,2,0,.59);
      round(red,1.34,.43,-1.84,2.76,-5.22);loop(cream,.69,-1.84,3,-5.22,.06);
      box(ink,2.35,.22,1.16,1.21,2.68,-5.22);
      for(const x of [-1.78,0,1.78])for(let i=0;i<3;i++)box(cream,1.25,.53,.97,x,2.79,-3.37+i*1.46);
      round(ink,3.14,.55,0,2.78,1.83);round(mint,1.67,.57,0,2.94,1.83);
      for(const x of [-2.12,2.12])box(steel,.8,.53,2.79,x,2.79,1.83);
      [red,gold,mint,blue].forEach((c,j)=>box(c,1.04,.4,.68,-1.95+j*1.3,2.78,4.8));break;
    case 'shelf':
      box(berry,9.62,.55,11.85);box(cream,9,1.77,11.3,0,1.26);box(blue,9.62,.53,11.85,0,2.35);
      box(berry,1.16,2.64,11.88,-4.44,1.32,0);
      round(gold,3.26,.15,1.8,2.66,-2.83);
      for(const [x,z,c] of [[-1,1,teal],[1.5,1.5,mint]]){
        const peak=new T.Shape();
        peak.moveTo(-2.3,0);peak.lineTo(2.3,0);peak.lineTo(0,3.95);peak.closePath();
        part(new T.ShapeGeometry(peak),c,1,1,1,x,2.75+x*.04,z+2).rotation.x=-Math.PI/2;
      }
      box(cream,5,.13,.46,.35,2.76,4.73);break;
    case 'basket':
      for(const [x,z,c] of [[-3,-2,blue],[3,-2,red],[0,3,gold]]){
        box(c,5.86,4.76,4.92,x,2.4,z);
        for(const a of [-1.35,1.35])for(const b of [-1.16,1.16])round(c,1.84,.9,x+a,5.15,z+b);
      }break;
    case 'lamp':
      round(ink,5.45,9);round(blue,5.52,6.1,0,4.2);round(gold,5.54,2,0,8.24);
      loop(steel,5.14,0,9.24);round(steel,2.12,1.09,0,9.74);
      box(white,2,.33,.16,0,5.69,2.77);box(white,.33,2,.16,0,5.69,2.77);
      box(white,2,.33,.16,0,2.61,2.77);break;
    case 'sinkK':
      box(0xffb92f,11.5,3.5,7.6,0,1.8,0,1.27);box(teal,11.55,1.26,7.68,0,3.67,0,.59).finish=2;
      for(let i=0;i<36;i++){
        const x=(i%9-4)*1.12,z=(Math.floor(i/9)-1.5)*1.61;
        oval(i%3?0x358372:0x214f45,.6,.32,.94,x,4.26,z).rotation.y=i*1.73;
        if(i<18)oval(0xe49328,.25+i%3*.1,.39,.24,x,1.23+i%2,3.76);
      }break;
    case 'oven':
      loop(gold,2,0,.3,6.75);
      box(berry,7,3.62,10,0,1.82,-.6,1.8).finish=2;oval(red,7.19,3.74,8.64,0,1.92,-1.5);
      oval(red,4.1,3.25,6.7,3.16,1.66,.32).rotation.y=-.56;
      for(const i of [-2,0,2])for(const s of [-1,1])box(0xff845e,.19,.13,4.1,0,3.74,i-1).rotation.y=s*.79;
      box(cream,7.35,3.92,2.86,0,1.96,4.43,.9);box(mint,7.4,4,.45,0,2.03,4.52);break;
    case 'fridge':
      round(blue,11.4,1.67);round(white,10,.3,0,1.76);loop(blue,8.84,0,1.97,0,.16);
      for(let j=0;j<28;j++){const a=j*Math.PI/14;round(0x6899ea,.38,1.31,5.63*Math.sin(a),.82,5.63*Math.cos(a))}
      oval(blue,3.93,.45,4.26,0,2,1);
      for(let j=0;j<5;j++)oval(blue,3.52-j*.72,.42,1,0,2,-.22-j*.6);break;
    case 'island':
      oval(steel,5.44,1.95,7.53,0,1,-3.8);oval(0x7393ad,4.29,.54,5.35,0,1.76,-3.85);
      line(steel,.72,[0,1,-.6],[0,1.18,1.47],[0,.75,5.94]);oval(steel,2.5,1.23,4.56,0,.72,5.1);
      line(white,.14,[-1.63,1.98,-5],[-1.76,1.97,-4],[-1.42,1.94,-2.76]);break;
    case 'chair':
      box(red,12.5,4.53,10.89,0,2.27,0,2.1).finish=2;
      oval(red,12.56,4,10.88,0,3.2);
      line(gold,.14,...[[-5,-5],[5,-5],[6,-4],[6,4],[5,5],[-5,5],[-6,4],[-6,-4],[-5,-5]].map(([x,z])=>[x,2.4,z]));
      for(const s of [-1,1])for(const t of [-1,1])round(gold,.95,.36,s*2.38,4.91,t*1.99);break;
    case 'hutch':
      round(cream,13,.8);loop(gold,12.2,0,.52);
      oval(white,9.4,7.1,9.4,0,4.32);round(white,9.1,3.5,0,6.35);
      loop(gold,9,0,8.13);round(0x783826,8.58,.13,0,8.04);loop(white,4.8,5.19,5.39,0,.59).rotation.z=Math.PI/2;
      loop(teal,9.12,0,6.95,0,.21);
      for(let j=0;j<10;j++)oval(red,.76,1.29,.76,4.55*Math.cos(j*.628),5,4.55*Math.sin(j*.628));
      break;
    case 'cart':
      line(red,.68,[0,.69,7],[0,.69,-3],[.52,.69,-4.26],[4.52,.69,-5.81]);
      for(let j=0;j<6;j++)round(white,1.42,.83,0,.69,-2.37+j*1.54).rotation.x=1.57;
      for(let j=0;j<4;j++)round(berry,1.6,.24,.62+j*.32,.69,-4.25-j*.17).rotation.z=1.57;
      break;
    case 'washer':
      for(const s of [-1,1]){
        box(0xe29a4c,3.54,1.46,13.55,0,1.95+s*.88,0,.26).rotation.x=-s*.09;
        box(cream,2.44,.19,4.54,0,2.85+s*.35,4,.1).rotation.x=-.09;
      }
      for(let i=-3;i<=3;i++)loop(steel,3.54,i*.44,1.91,0,.19).rotation.z=1.57;
      line(steel,.18,[-1.56,1.91,0],[-1.56,3.7,0],[-1.56,3.69,2],[1.56,3.69,2]);break;
    case 'dryer':
      for(let i=0;i<25;i++){
        const a=i*2.4,r=4.44*Math.sqrt(i/25);
        oval([0xab91c9,0xe3ccf3,0xc9bdeb,0xffe4ea][i%4],4.6,4.6,4.6,r*Math.sin(a),2.38+4.72-r,r*Math.cos(a)).finish=2;
      }
      for(let j=0;j<6;j++)loop(cream,4,3*Math.cos(j),4.3,3*Math.sin(j),.096).rotation.x=j;break;
    case 'lbasket':
      round(red,6.82,8.3);
      for(let i=0;i<17;i++)loop(i%3?red:berry,6.81,0,1+i*.43,0,.24).rotation.x=.05*Math.sin(i);
      for(const y of [.45,8.43])round(cream,8.53,.9,0,y);
      round(berry,2.6,.1,0,8.91);
      line(red,.17,[3.47,2,0],[4,.19,2],[2,.18,5],[-3,.18,6]);break;
    case 'detergent':
      round(mint,8.7,8.4);round(teal,8.14,.1,0,8.37);loop(cream,8.5,0,8.48);
      line(mint,.67,[4,7,0],[7,6.85,0],[6.65,3.55,0],[4,3,0]);
      for(let j=0;j<6;j++)box(white,j%2?1.49:2.75,.23,.21,0,1.6+j,4.32);
      box(mint,2.6,.79,1.65,-4.5,8.25).rotation.y=.77;break;
    case 'toolshelf':
      round(steel,2.03,9,0,1.5,-2).rotation.x=1.57;
      box(steel,3.26,.71,2,0,1.5,-6.5,.15);
      part(new T.CylinderGeometry(1.68,1.68,5.63,6),gold,1,1,1,0,1.54,4.13).rotation.x=1.57;
      for(const z of [2.24,5.69])round(ink,3.46,.48,0,1.54,z).rotation.x=1.57;break;
    case 'bench':
      loop(steel,4.4,0,.89,5.29,.86);box(steel,2.44,1.65,9,0,.83);
      box(0x63839b,1.29,.13,5.22,0,1.67);
      box(steel,5.66,1.71,2.64,0,.86,-3.96,.77);
      for(const s of [-1,1])box(steel,1.66,1.71,3.88,s*2.43,.86,-5.68,.54).rotation.y=-s*.22;break;
    case 'paint':
      box(red,2.18,1.84,8.71,0,.95,3,.89);round(ink,.89,.22,0,1.85,5.92);
      box(steel,5.48,2,3.08,0,1.05,-1.89,.41);
      for(const z of [-2.74,-1.14])box(0x7393ad,5.58,2.13,.29,0,1.07,z);
      for(let j=-5;j<=5;j++){
        box(j%2?gold:peach,.51,1.74,3.91,j*.47,.92,-5);
        box(teal,.51,1.84,1+Math.cos(j)*.45,j*.47,.95,-6.5);
      }break;
    default: throw new Error('Missing pickup '+id);
  }
  for(const m of g.children){
    const geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();
    m.updateMatrix();geo.applyMatrix4(m.matrix);
    const rgb=new T.Color(m.tint), pos=geo.attributes.position, colors=[];
    for(let i=0;i<pos.count;i++){
      const ao=.75+.25*Math.min(1,Math.max(0,pos.getY(i))/2);
      colors.push(rgb.r*ao,rgb.g*ao,rgb.b*ao);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    batches[m.finish].push(geo);
  }
  g.clear();
  batches.forEach((list,i)=>{
    if(list.length)g.add(new T.Mesh(mergeGeometries(list,false),finishes[i]));
    list.forEach(geo=>geo.dispose());
  });
  return g;
}
