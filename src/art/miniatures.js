import * as T from 'three';

// Small props use one vertex-colour draw per rigid part.
export function group(p,x=0,y=0,z=0){
  const g=new T.Group();g.position.set(x,y,z);p?.add(g);return g;
}
const mats=new Map(), flat=new T.MeshLambertMaterial({vertexColors:true});
export function add(p,geo,c,x=0,y=0,z=0){
  if(typeof c==='number'&&!mats.has(c))mats.set(c,new T.MeshLambertMaterial({color:c}));
  const m=new T.Mesh(geo,mats.get(c)||c);
  m.position.set(x,y,z);p.add(m);return m;
}
export const box=(p,c,x,y,z,w,h,d)=>add(p,new T.BoxGeometry(w,h,d),c,x,y,z);
export function oval(p,c,x,y,z,w,h,d,n=12){
  const m=add(p,new T.SphereGeometry(1,n,Math.max(6,n/2)),c,x,y,z);
  m.scale.set(w,h,d);return m;
}
export const drum=(p,c,x,y,z,r,h,b=r,n=16)=>add(p,new T.CylinderGeometry(r,b,h,n),c,x,y,z);
export function line(p,c,r,...pts){
  const path=new T.CatmullRomCurve3(pts.map(a=>new T.Vector3(...a)));
  return add(p,new T.TubeGeometry(path,pts.length*3,r,6),c);
}
export function pack(g){
  const xyz=[],rgb=[],norm=[],v=new T.Vector3(),mat=new T.Matrix3();
  for(const m of [...g.children]){
    if(!m.isMesh||m.material.map||m.material.isMeshBasicMaterial||m.material.vertexColors)continue;
    m.updateMatrix();mat.getNormalMatrix(m.matrix);
    const a=m.geometry.attributes,idx=m.geometry.index;
    for(let i=0;i<(idx?.count??a.position.count);i++){
      const j=idx?idx.getX(i):i;
      v.fromBufferAttribute(a.position,j).applyMatrix4(m.matrix);xyz.push(v.x,v.y,v.z);
      v.fromBufferAttribute(a.normal,j).applyMatrix3(mat).normalize();norm.push(v.x,v.y,v.z);
      const c=m.material.color;rgb.push(c.r,c.g,c.b);
    }
    g.remove(m);m.geometry.dispose();
  }
  if(!xyz.length)return;
  const geo=new T.BufferGeometry();
  for(const [name,data] of Object.entries({position:xyz,color:rgb,normal:norm}))
    geo.setAttribute(name,new T.Float32BufferAttribute(data,3));
  return add(g,geo,flat);
}
