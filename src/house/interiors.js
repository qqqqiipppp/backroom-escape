import { loadModel } from '../art/models.js';
import { bounds, dimensions, benchShift } from './rooms.js';

// Only trim the decorative wall skin inside existing openings.
const cuts = {
  parents: 'x < 7.23 && z > 3.4 && z < 4.3',
  bath: 'x < 7.23 && z > 6.9 && z < 7.8',
  family: '(z > 4.79 && x > 5.0 && x < 5.9) || (x > 5.79 && ((z > 1.5 && z < 2.6) || (z > 4.0 && z < 4.22 && y < .17)))',
  kitchen: '(x < 6.22 && ((z > 1.5 && z < 2.6) || (z > 4.0 && z < 4.22 && y < .17) || (z > 6.4 && z < 7.4))) || (x>8.85 && x<9.15 && z>2. && z<2.3 && y<.04)',
  laundry: '(x < 6.22 && ((z > 1.5 && z < 2.4) || (z > 6.5 && z < 7.4))) || (x>8.85 && x<9.15 && z>2. && z<2.3 && y>2.3)',
  entry: '(x<.26 && y<.35 && z>6.85 && z<7.15) || x>3.57 || (x>.38 && x<1.67 && z>7.88) || (x>.32 && x<1.42 && z<6.12)'
};
function trim(mesh,id) {
  const material = mesh.material.clone();
  material.customProgramCacheKey = () => id;
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 roomPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nroomPos=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader = 'varying vec3 roomPos;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',
      `float x=roomPos.x,z=roomPos.z,y=roomPos.y-(${bounds[id][4].toFixed(2)});
       if(y<${id==='entry'||id==='laundry'?'2.6':'2.1'} && (${cuts[id]})) discard;`);
  };
  mesh.material = material;
}
function fitDetails(id,group,mesh) {
  const pos=mesh.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i), z=pos.getZ(i);
    if(group==='Mudroom' && x < -1 && pos.getY(i)<.93 && z > -1.68)
      pos.setZ(i,z+benchShift/dimensions('entry').sz);
    if(group==='Shell'){
      if((id==='kitchen'||id==='laundry') && z>0){
        const edge = id==='kitchen'?2.52:1.906;
        const stretch = (8.95-bounds[id][3])/dimensions(id).sz;
        pos.setZ(i,z+stretch*Math.min(1,z/(edge-.34)));
      }
      if(mesh.material.name==='sky'||mesh.material.name==='glass') pos.setZ(i,z+.119);
    }
    if(group==='Counter' && x < -2.3 && z > -1.2) pos.setZ(i,z*.78+2.05);
    if(group==='Den' && x>2.31 && z>.79){
      pos.setX(i,1.2+z-1.472);
      pos.setZ(i,2.06+x-2.626);
    }
  }
  mesh.geometry.computeBoundingSphere();
}
export async function installRooms(scene,door) {
  const rooms = [];
  await Promise.all(Object.keys(bounds).map(async id=>{
    const {x,y,z,sx,sy,sz,turn}=dimensions(id);
    const room=(await loadModel('house/'+id)).scene;
    room.position.set(x,y,z);
    room.scale.set(sx,sy,sz);
    if(turn)room.rotation.y=Math.PI/2;
    for(const group of [...room.children]){
      if(['Porch','Reveal','PetFlap'].includes(group.name)){room.remove(group);continue;}
      if(group.name==='Table')group.position.z+=1.7;
      group.traverse(m=>{
        if(!m.isMesh)return;
        if(['Shell','Counter','Den','Mudroom'].includes(group.name)) fitDetails(id,group.name,m);
        if(group.name==='Shell'||group.name==='BackDoor')trim(m,id);
      });
    }
    scene.add(room);
    rooms.push({id,room,y});
  }));
  door.pivot.position.x=.115;
  door.lock.position.x=.18;
  // 지금 층의 방만 그림 + 계단·줄 구멍으로 실제로 보이는 다른 층 방(also) (6-C: 2층에서 1층 방까지 그리던 것 정리)
  return (eye, also = []) => {
    for (const {room,y,id} of rooms) {
      room.visible = (eye >= y-.1 && eye <= y+bounds[id][5]+.1) || also.includes(id);
    }
  };
}
