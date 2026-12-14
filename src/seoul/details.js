import * as T from 'three';
import {part,cyl,mat} from '../art/kit.js';

// Scale from the ground, keeping the grip ends inside the hands.
export function enlargeCart(root){
  const cart=root.getObjectByName('Cart');
  cart.traverse(m=>{
    if(!m.isMesh)return;
    const geo=m.geometry=m.geometry.clone(), v=geo.attributes.position;
    for(let i=0;i<v.count;i++){
      const z=v.getZ(i), k=T.MathUtils.smoothstep(.76-z,0,.5);
      v.setXYZ(i,v.getX(i)*(1+.38*k),v.getY(i)+.31*k*(v.getY(i)+cart.position.y),z+.31*k*(z-.32));
    }
    v.needsUpdate=true;
    geo.computeBoundingSphere();
  });
}

// A labelled little keepsake on a brass pickup token.
export function prize(item,label){
  const g=new T.Group(), yellow=mat('glow',0xffcb4b), red=mat('lam',0xee4835),
    blue=mat('lam',0x126b84), paper=mat('lam',0xfff3cc);
  cyl(g,yellow,.184,.18,.021,0,.012,0,32);
  cyl(g,blue,.165,.165,.024,0,.018,0,32);
  if(/동전|원짜리|뚜껑|번호표/.test(item)){
    for(let i=0;i<4;i++)cyl(g,i%2?yellow:paper,.084,.084,.026,i%2*.02,.048+i*.027,0);
  }else if(/캡슐|전구|조이스틱|모자|바가지/.test(item)){
    const ball=new T.Mesh(new T.SphereGeometry(.108,16,12),red);
    ball.position.y=.14;g.add(ball);cyl(g,paper,.114,.114,.036,0,.139,0);
  }else if(/공책|메뉴판|출석부|악보|사진첩|카드|스티커|쪽지|안내서|짐표/.test(item)){
    for(const s of [-1,1])part(g,red,.211,.016,.248,0,.065+s*.028,0);
    part(g,paper,.20,.046,.236,0,.065,0);
    part(g,yellow,.122,.006,.053,0,.104,-.05);
  }else{
    part(g,red,.215,.17,.19,0,.119,0,.017);
    part(g,yellow,.044,.179,.196,0,.119,0);
    part(g,yellow,.222,.18,.037,0,.119,0);
  }
  const tag=label(item,'#ffdf77');
  tag.scale.set(.69,.17,1);tag.position.y=.46;g.add(tag);
  g.name='reward-'+item;
  return g;
}

export async function schoolPosters(room) {
  const map = await new T.TextureLoader().loadAsync(new URL('../../assets/seoul/school-posters.webp', import.meta.url).href);
  map.colorSpace = T.SRGBColorSpace;
  const paper = new T.MeshBasicMaterial({map});
  room.traverse(m => {
    if (m.isMesh && ['flowers','print','poster'].includes(m.material.name)) m.visible = false;
  });
  for (let i=0; i<4; i++) {
    const geo = new T.PlaneGeometry(.455,.634), uv = geo.attributes.uv;
    for (let j=0; j<uv.count; j++) {
      uv.setXY(j, (i%2)*.5+.004+.492*uv.getX(j), (i<2 ? .5 : 0)+.004+.492*uv.getY(j));
    }
    const sheet = new T.Mesh(geo, paper);
    sheet.position.set(1.614,1.795,-2.085+i*.657);
    sheet.rotation.y = -Math.PI/2;
    room.add(sheet);
  }
}

// Paint the existing storefront UVs and a single enamel price board.
export function asawon(root, inside=false) {
  function texture(w,h,draw){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d');
    g.textAlign='center';g.textBaseline='middle';
    const rect=(color,...a)=>{g.fillStyle=color;g.fillRect(...a)};
    rect('#f2ead4',0,0,w,h);
    draw(g,rect);
    for(let j=0;j<w*h/65;j++)rect('#69381015',(j*431.77)%w,(j*j*.83)%h,2,2);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return map;
  }
  if(!inside){
    root.traverse(o=>{
      const n=o.material?.name;
      if(n!=='title3' && n!=='blade3')return;
      const tall=n==='blade3',w=tall?256:1792,h=tall?824:260;
      const tex=texture(w,h,(g,rect)=>{
        rect('#f0bd26',0,h*.79,w,h*.21);
        g.font='900 168px "Noto Sans CJK KR",sans-serif';
        [...(tall?'아사원':'중화요리아사원')].forEach((v,i)=>{
          const x=tall?128:129+i*244+(i>3?60:0),y=tall?108+i*216:100;
          g.fillStyle='#58443b';g.fillText(v,x+6,y+9);
          g.fillStyle=g.strokeStyle=!tall&&i<4?'#ac3031':'#183968';
          g.lineWidth=5;g.strokeText(v,x,y);g.fillText(v,x,y);
        });
        if(!tall){g.fillStyle='#443018';g.font='bold 37px serif';g.fillText('식 사 부     ◆     요 리 부     ◆     배 달 환 영',896,232)}
      });
      tex.flipY=false;o.material=o.material.clone();o.material.map=tex;o.material.color.set(0xffffff);
    });return;
  }
  const menu=texture(1536,600,(g,rect)=>{
    rect('#201f39',0,0,1536,600);rect('#f6f2df',19,19,1498,562);
    rect('#ae2219',19,19,1498,101);rect('#125545',19,490,1498,91);
    g.fillStyle='#fff3cb';g.font='bold 76px serif';g.fillText('가     격     표',768,68);
    g.font='bold 55px serif';g.fillText('중 화 요 리     아 사 원',768,534);
    for(const x of [474,768,1223])rect('#696653',x,120,3,370);
    for(const y of [243,366])rect('#878574',19,y,1498,2);
    const rows=[['짜장면','500'],['짬뽕','600'],['볶음밥','700'],['탕수육','2,500'],['군만두','800'],['난자완스','3,000']];
    rows.forEach(([name,price],i)=>{
      const x=i<3?19:768,y=180+i%3*123;
      g.fillStyle='#162949';g.font='bold 72px "Noto Serif CJK KR",serif';
      [...name].forEach((v,k)=>g.fillText(v,x+75+305*k/(name.length-1),y));
      g.font='italic bold 69px serif';g.fillText(price,x+598,y);
    });
    g.font='bold 34px serif';g.fillStyle='#fff3cb';g.fillText('단위  원',1240,69);
  });
  const board=new T.Mesh(new T.PlaneGeometry(5.25,1.86),new T.MeshBasicMaterial({map:menu}));
  board.position.set(-1.84,1.97,-3.026);root.add(board);
}
