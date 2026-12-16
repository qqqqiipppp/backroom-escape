import * as T from 'three';
import {group,box,oval,drum,line,pack,add} from '../art/miniatures.js';
const navy=0x224168,milk=0xfff4d7,black=0x262535,red=0xd63827,blue=0x327dbc,ice=0x77d6d2,
 green=0x387444,gold=0xf5ad34,steel=0xb3c4cc,wood=0xca8741;
export function prize(item,label){
  const root=group(),p=group(root);
  const B=(c,x,z,w,d,h=.025,y=h/2)=>box(p,c,x,y,z,w,h,d);
  const D=(c,x,z,r,h,y=h/2,b=r)=>drum(p,c,x,y,z,r,h,b,24);
  const O=(c,x,z,r,h,y=h,d=r)=>oval(p,c,x,y,z,r,h,d,16);
  const L=(c,r,...pts)=>line(p,c,r,...pts.map(([x,z,y=r])=>[x,y,z]));
  function print(word,c,y,w=.18,d=.085,z=0,x=0){
    const el=document.createElement('canvas');el.width=256;el.height=128;
    const ctx=el.getContext('2d');ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle='#'+c.toString(16).padStart(6,'0');ctx.font='bold 89px sans-serif';
    ctx.fillText(word,128,67,247);
    const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace;
    add(p,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),x,y,z).rotation.x=-Math.PI/2;
  }
  function book(c,word,h=.048){
    B(milk,0,0,.214,.279,h);
    B(c,0,0,.223,.29,.009,h+.004);B(c,-.108,0,.018,.292,h+.01);
    B(milk,.006,-.046,.174,.081,.005,h+.011);print(word,black,h+.015,.154,.064,-.046);
  }
  function cloth(c){
    for(let i=0;i<3;i++)B(c,0,0,.28,.162,.026,.014+i*.027).rotation.y=.06*i;
    for(const s of [-1,1])B(milk,.105*s,0,.014,.153,.004,.084);
  }
  switch(item){
    case '국자':
      add(p,new T.SphereGeometry(.092,20,9,0,Math.PI*2,Math.PI/2,Math.PI/2),
        new T.MeshStandardMaterial({color:steel,side:T.DoubleSide,emissive:0x646a72,metalness:.08,roughness:.43}),-.13,.092,0);
      add(p,new T.TorusGeometry(.092,.006,6,28),steel,-.13,.092,0).rotation.x=Math.PI/2;
      L(steel,.012,[-.05,0,.08],[.04,0,.091],[.19,0,.122]);
      L(0x87341e,.019,[.09,0,.1],[.216,0,.128]);break;
    case '철가방 고리':
      add(p,new T.TorusGeometry(.09,.018,8,24,5.3),steel,0,.022,0).rotation.x=Math.PI/2;
      B(steel,.111,0,.102,.045,.04);B(black,.134,0,.018,.047,.043);break;
    case '나무젓가락':
      for(const s of [-1,1])B(0xffda98,0,s*.019,.405,.019,.019).rotation.y=-s*.042;
      B(red,.09,0,.12,.074,.028);print('福',milk,.03,.075,.068,0,.09);break;
    case '메뉴판':book(red,'메뉴',.02);break;
    case '독후감 공책':book(blue,'독후감');break;
    case '공책':book(ice,'공책',.024);break;
    case '출석부':book(green,'출석부',.065);break;
    case '사진첩':book(0x813f28,'사진첩',.084);B(gold,0,.062,.116,.062,.01,.1);break;
    case '악보':
      B(milk,0,0,.31,.23,.009);
      for(let i=0;i<5;i++)B(black,0,(i-2)*.019,.29,.003,.003,.011);
      print('♪ ♫ ♪',black,.016,.26,.132);break;
    case '진료 카드':
      B(milk,0,0,.29,.172,.016);B(red,-.083,0,.08,.025,.005,.02);B(red,-.083,0,.025,.08,.005,.02);
      for(let i=-1;i<2;i++)B(blue,.053,i*.03,.116,.008,.004,.019);break;
    case '짐표':case '번호표':
      B(item==='짐표'?wood:milk,0,0,.225,.145);print(item==='짐표'?'서울':'17',black,.027);
      if(item==='짐표')L(wood,.007,[.098,0,.03],[.19,-.038],[.19,.026],[.095,0,.03]);break;
    case '열차 안내서':book(0x155170,'열차',.018);B(gold,0,.06,.218,.026,.006,.032);break;
    case '시간표 쪽지':case '쪽지':
      B(milk,0,0,.245,.177,.01);print(item==='쪽지'?'쪽지':'10:35',blue,.012);
      for(const s of [-1,1])B(red,0,s*.06,.225,.009,.003,.012);break;
    case '스티커':
      B(milk,0,0,.2,.25,.01);
      for(let i=0;i<6;i++)D([red,blue,gold,green,ice,0xef80a5][i],i%2*.089-.044,Math.floor(i/2)*.077-.077,.032,.005,.014);break;
    case '딱지':
      B(red,0,0,.21,.21);B(blue,0,0,.148,.148,.009,.029).rotation.y=.785;
      B(gold,0,0,.092,.092,.008,.037);break;
    case '분필':
      [milk,0xff9294,ice].forEach((c,i)=>{const m=D(c,0,(i-1)*.058,.02,.26,.021);m.rotation.z=1.571});break;
    case '걸레':cloth(0xa9a495);for(let i=0;i<12;i++)B(0xbab39f,-.15,i*.013-.073,.045,.007,.009);break;
    case '수건':cloth(0xf7acaf);break;
    case '이태리타월':cloth(0x66c654);for(let i=0;i<3;i++)B(black,-.075+i*.015,0,.007,.151,.006,.087);break;
    case '도장':D(red,0,0,.068,.04);D(0x642822,0,0,.033,.116,.096,.057);O(0x642822,0,0,.059,.051,.161);break;
    case '청진기':
      L(black,.012,[-.137,-.14],[-.146,-.008],[-.067,.089],[.072,.129],[.144,.027],[.095,-.064]);
      L(steel,.009,[-.08,-.145],[-.038,-.122],[-.032,-.035],[-.066,.089]);
      D(steel,.094,-.075,.061,.032);D(blue,.094,-.075,.046,.006,.035);
      for(const x of [-.137,-.08])O(black,x,-.14,.019,.018);break;
    case '체온계':B(milk,0,0,.341,.048,.03);B(red,0,0,.235,.009,.006,.032);B(steel,-.17,0,.06,.023);for(let i=0;i<9;i++)B(black,i*.021-.09,.014,.004,.009,.004,.032);break;
    case '반창고':B(0xf4c592,0,0,.254,.085);for(const s of [-1,1])D(0xf4c592,.126*s,0,.042,.025);B(milk,0,0,.084,.075,.01,.03);break;
    case '동전':case '오락실 동전':case '백 원짜리':{
      const c=item==='백 원짜리'?steel:item==='동전'?wood:gold;
      D(c,0,0,.114,.026);D(0x755232,0,0,.098,.006,.028);D(c,0,0,.093,.006,.032);
      print(item==='동전'?'10':item==='백 원짜리'?'100':'★',black,.037);break;
    }
    case '필름':D(black,0,0,.067,.167);D(gold,0,0,.069,.123,.082);D(steel,0,0,.025,.036,.18);B(0x763f21,.096,0,.09,.011,.117,.079);break;
    case '현상액':D(0x714322,0,0,.084,.162);D(milk,0,0,.086,.077,.08);D(0x764225,0,0,.042,.047,.184,.084);D(red,0,0,.046,.042,.223);break;
    case '전구':O(0xffe99b,0,0,.107,.114,.158);D(steel,0,0,.054,.091);for(let i=0;i<3;i++)D(black,0,0,.056,.007,.012+i*.02);break;
    case '조이스틱 볼':D(black,0,0,.073,.03);D(steel,0,0,.02,.13,.09);O(red,0,0,.082,.082,.183);break;
    case '뽑기 캡슐':O(ice,0,0,.113,.113,.114);add(p,new T.SphereGeometry(.115,18,8,0,6.284,0,1.571),red,0,.114,0);D(milk,0,0,.12,.014,.114);break;
    case '잃어버린 모자':O(navy,0,.096,.116,.013,.015,.114);add(p,new T.SphereGeometry(.122,18,9,0,6.284,0,1.571),red,0,.017,0);O(milk,0,0,.014,.012,.139);break;
    case '바가지':D(red,0,0,.136,.108,.054,.087);D(0x9d2b14,0,0,.123,.006,.109);B(red,.156,0,.134,.061,.032,.092);break;
    case '바나나우유 뚜껑':case '병뚜껑':{
      const c=item==='병뚜껑'?red:green;
      D(c,0,0,.101,.05);for(let i=0;i<18;i++)D(c,.1*Math.sin(i*.349),.1*Math.cos(i*.349),.011,.047);
      print(c===red?'★':'우유',milk,.052,.14);break;
    }
    case '쫀드기':for(let i=0;i<9;i++)B(i%2?gold:0xe8822f,0,(i-4)*.016,.298,.015,.026);B(red,.093,0,.071,.153,.032);break;
    case '하드':B(wood,0,0,.33,.037);B(0xf89a32,-.056,0,.225,.122,.074);for(let i of [-1,1])B(gold,-.06,.03*i,.161,.017,.009,.078);break;
    case '과자 봉지':case '라면':{
      const c=item==='라면'?red:gold;
      B(c,0,0,.235,.253,.091);for(const s of [-1,1])B(c,0,.14*s,.236,.037,.014,.039);
      B(milk,0,0,.213,.105,.006,.094);print(c===red?'라면':'과자',c===red?red:blue,.099);break;
    }
  }
  const mesh=pack(p);
  const outline=new T.Mesh(mesh.geometry,new T.ShaderMaterial({
    side:T.BackSide,vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*.004,1.);}',
    fragmentShader:'void main(){gl_FragColor=vec4(1.,.73,.22,1.);}'
  }));if(item!=='국자')p.add(outline);
  else add(p,new T.TorusGeometry(.098,.003,6,26),new T.MeshBasicMaterial({color:0xffcc46}),-.13,.092,0).rotation.x=Math.PI/2;p.rotation.y=.36;
  const sparks=group(root);
  for(let i=0;i<3;i++){
    const star=group(sparks,Math.cos(i*2.1)*.196,.09+i*.052,Math.sin(i*2.1)*.196);
    for(let j=0;j<2;j++){
      const m=add(star,new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffdc74}));
      m.scale.set(.004,.027,.004);m.rotation.z=j*1.571;
    }
  }
  root.pulse=t=>sparks.children.forEach((s,i)=>{s.scale.setScalar(.55+.45*Math.sin(t*.004+2*i));s.rotation.y=t*.001+i});
  const tag=label(item,'#ffdf77');tag.scale.set(.69,.17,1);tag.position.y=.46;root.add(tag);
  root.name='reward-'+item;return root;
}
