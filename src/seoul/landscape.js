import * as T from 'three';
import { avenues, heightAt, TOWN } from './layout.js';
import { makeRng } from '../maze.js';

// Bake all branches, foliage and stone facets into one vertex-coloured mesh.
export function landscape(city) {
  const old = city.getObjectByName('Greenery');
  old.removeFromParent();
  const random=makeRng(789), xyz=[], rgb=[], point=new T.Vector3(), normal=new T.Vector3();
  const sun=new T.Vector3(-.55,.82,.32).normalize();
  const ball=new T.IcosahedronGeometry(1,1), twig=new T.CylinderGeometry(.62,1,1,8).toNonIndexed();
  const up=new T.Vector3(0,1,0),rot=new T.Quaternion(), color=new T.Color();
  function stamp(geo,base,x,y,z,w,h,d,grain=0) {
    const {position,normal:n}=geo.attributes;
    color.setHex(base);
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i);
      const bump=1+grain*Math.sin(13*point.x+7*point.y+5*point.z+x+z);
      const shade=.52+.50*Math.max(0,normal.fromBufferAttribute(n,i).applyQuaternion(rot).dot(sun))+.16*point.y;
      point.set(point.x*w,point.y*h,point.z*d).multiplyScalar(bump).applyQuaternion(rot);
      xyz.push(point.x+x,point.y+y,point.z+z);
      rgb.push(color.r*shade,color.g*shade,color.b*shade);
    }
  }
  function wood(x,y,z,dx,dy,dz,r){
    const v=new T.Vector3(dx,dy,dz),len=v.length();
    rot.setFromUnitVectors(up,v.normalize());
    stamp(twig,0x855638,x+dx/2,y+dy/2,z+dz/2,r,len,r);
  }
  const palettes=[[0x437049,0x679747,0x96ba50],[0x316659,0x4c8858,0x80af54],[0x586e35,0x8eaa40,0xc5c857]];
  const leaf=new T.OctahedronGeometry(1);
  function foliage(x,y,z,r,colors) {
    for(let i=0;i<36;i++){
      const a=i*2.4, b=(i/18)-.97, q=Math.sqrt(1-b*b);
      rot.setFromAxisAngle(up,a);
      const size=r*(.09+.12*random());
      stamp(leaf,colors[b+random()*.7>.75?2:b>-.35?1:0],x+r*q*Math.cos(a),y+.83*r*b,z+r*q*Math.sin(a),size,size*.57,size*1.33,.08);
    }
  }
  for(const [x,z,r] of avenues){
    const y=heightAt(x+TOWN.x,z+TOWN.z), h=2.35+random()*.54, colors=palettes[Math.floor(random()*3)];
    wood(x,y-.06,z,.08,h,0,r);
    for(let j=0;j<6;j++){
      const a=j*2.4+x, dx=.62*Math.cos(a),dz=.62*Math.sin(a),rise=.22*j;
      wood(x+.04,y+h*.57,z,dx,1.02+rise,dz,.072);
      rot.setFromAxisAngle(up,a);
      const cy=y+h*.57+1.35+rise;
      stamp(ball,colors[j<3?0:1],x+dx,cy,z+dz,.85,.72,.81,.09);
      foliage(x+dx,cy,z+dz,.83,colors);
      rot.setFromAxisAngle(up,a);
      stamp(ball,colors[j<3?1:2],x+dx*1.27,cy+.33,z+dz*1.27,.58,.51,.59,.13);
    }
    stamp(ball,colors[2],x,y+h*.57+2.65,z,.87,.72,.91,.08);
  }
  // The exported Ground also has clumps of polygonal shrubs along the ridge.
  // Preserve the pavement and distant hills, replacing only these isolated shells.
  city.getObjectByName('Ground').traverse(m=>{
    if(!m.isMesh || m.material.name!=='paint')return;
    const g=m.geometry, pos=g.attributes.position;
    if(pos.count!==23575 || !g.index)return;
    const omit=new Uint8Array(pos.count);
    for(const start of [17859,18247,18635,19023,19941,20329,20717,21105,22279]){
      for(let k=0;k<(start===22279?12:3);k++){
        const first=start+108*k,box=new T.Box3();
        for(let i=first;i<first+108;i++)box.expandByPoint(point.fromBufferAttribute(pos,i));
        // Never remove surrounding masonry if a later asset changes the grouping.
        if(box.max.y-box.min.y<.6 || box.max.x-box.min.x>5)continue;
        omit.fill(1,first,first+108);
        const {x,y,z}=box.getCenter(point),r=(box.max.x-box.min.x)*.5;
        const canopy=start!==22279 && y>5;
        if(canopy && k===1){
          wood(x,2.1,z,0,y-2.1,0,.23);
          for(const side of [-1,1])wood(x,4,z,.85*side,1.95,.1,.11);
        }
        for(let j=0;j<4;j++){
          const dx=.48*r*Math.cos(j*1.57),dz=.48*r*Math.sin(j*1.57);
          rot.setFromAxisAngle(up,j);
          if(canopy) stamp(ball,0x365738,x+dx,y-.29*r,z+dz,.77*r,.67*r,.75*r,.1);
          else stamp(ball,0x847d72,x+dx,y-.34*r,z+dz,.73*r,.71*r,.7*r,.17);
          stamp(ball,palettes[k%3][j%2],x+dx,y+.17*r,z+dz,.69*r,.62*r,.7*r,.14);
          foliage(x+dx,y+.17*r,z+dz,.7*r,palettes[k%3]);
        }
      }
    }
    const indices=g.index.array;
    g.setIndex(new T.BufferAttribute(indices.filter((v,i)=>!omit[indices[i-i%3]]),1));
  });
  // Exposed granite and moss along the retaining banks, clear of the central path.
  for(const sign of [-1,1])for(let i=0;i<14;i++){
    const z=-20.7+i*.61,x=sign*(2.87+random()*.31),y=heightAt(x+35,z+41);
    rot.setFromAxisAngle(up,random()*6);
    const h=.38+random()*.58;
    stamp(ball,[0x9a8f80,0x887e76,0xb4aa92][i%3],x,y+.1,z,.52,h,.68,.16);
    stamp(ball,0x698549,x,y+h*.86,z,.42,.19,.53,.17);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true}));
  mesh.name='Avenues'; city.add(mesh);
  ball.dispose(); twig.dispose(); leaf.dispose();
}
