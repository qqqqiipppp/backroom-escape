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
