import * as T from 'three';
import {mat,part,paint,bakeStatic} from '../art/kit.js';
import {group,line,oval} from '../art/miniatures.js';

const scarlet='#bd2922',blue='#174782',ink='#272d30',cream='#fff2ce';
function graphic(g,key,w,h,x,y,z,rot,draw){
  const map=paint('summer-88-'+key,(c,r,S)=>{
    c.fillStyle=cream;c.fillRect(0,0,S,S);
    c.scale(S/600,S/600);
    const text=(str,x,y,size,color=ink,width=555)=>{
      c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
      c.font='900 '+size+'px serif';c.fillText(str,x,y,width);
    };
    draw(c,text,r);
  },{size:key==='banner'?1024:512,grain:10});
  const material=mat('lam',0xffffff,map);
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material);
  mesh.position.set(x,y,z);mesh.rotation.y=rot;g.add(mesh);
  return mesh;
}
function rings(c,x,y,r,light=false){
  for(const [i,[dx,dy]] of [[-2.24,0],[0,0],[2.24,0],[-1.12,1],[1.12,1]].entries()){
    c.strokeStyle=light?'#fffdeb':['#006fb9','#171927','#d6212b','#f5b320','#00855b'][i];
    c.lineWidth=r*.18;c.beginPath();c.arc(x+dx*r,y+dy*r,r,0,Math.PI*2);c.stroke();
  }
}
function banner(c,t){
  c.scale(1/3,600/213);
  c.fillStyle='#fff9e9';c.fillRect(0,0,1800,213);
  for(let i=0;i<5;i++){
    c.fillStyle=['#0064af','#009260','#ffbe18','#ee6821','#cf252c'][i];
    for(const end of [0,1]){
      c.save();if(end){c.translate(1800,213);c.rotate(Math.PI)}
      c.transform(1,0,-.42,1,0,0);c.fillRect(45+i*19,0,18,213);c.restore();
    }
  }
  rings(c,246,109,29);
  c.font='900 34px sans-serif';c.textAlign='center';c.fillStyle=ink;c.fillText('SEOUL 1988',246,66,193);
  t('88 서울올림픽',664,92,132,scarlet,591);
  t('성공 개최를 기원합니다',1318,94,97,'#103362',683);
  t('새 봄 동   주 민 일 동',976,178,38,ink,394);
  for(const y of [9,201]){
    c.fillStyle='#9b734f66';c.fillRect(5,y,1790,2);
    for(const x of [17,1783]){c.fillStyle=ink;c.beginPath();c.arc(x,y,6,0,7);c.fill()}
  }
}
function silhouette(c,color,d){c.fillStyle=color;c.fill(new Path2D(d))}
function type(c,str,x,y,size,width,color='#fff9e4'){
  c.font='900 '+size+'px Arial,sans-serif';c.fillStyle=color;c.textAlign='center';
  c.textBaseline='middle';c.fillText(str,x,y,width);
}
function torch(c){
  const sky=c.createRadialGradient(300,310,0,300,310,465);
  sky.addColorStop(0,'#3985d7');sky.addColorStop(.48,'#124198');sky.addColorStop(1,'#020825');
  c.fillStyle=sky;c.fillRect(0,0,600,764);
  c.save();c.globalCompositeOperation='lighter';
  for(let j=0;j<198;j++){
    const a=j*Math.PI/99,dx=Math.cos(a),dy=Math.sin(a);
    c.beginPath();c.moveTo(300+dx*108,310+dy*102);c.lineTo(300+dx*560,310+dy*560);
    c.lineWidth=2;c.strokeStyle=j%2?'#1567b188':'#ae275789';c.stroke();
  }
  for(let j=0;j<32;j++){
    const k=j/31;
    c.lineWidth=1.6;c.strokeStyle=j%3?'#fe514448':'#85dfff99';
    for(const dx of [-2,-1,0,1,2]){
      c.beginPath();c.arc(300+dx*(54+94*k),304+(dx%2?50:0),48+k*76,0,7);c.stroke();
    }
  }
  c.globalCompositeOperation='source-over';c.shadowBlur=8;c.shadowColor='#ff8a5b';rings(c,300,304,49,true);c.restore();
  type(c,'S E O U L',300,54,78,194);type(c,'1988',300,116,66,102,'#ff6388');
  type(c,'SEP.17 – OCT.2',300,158,19,125,'#ff97ad');
  silhouette(c,'#ffffff77','M265 352L240 568L248 569Z M334 352L348 580L367 611Z');
  silhouette(c,'#f69759','M244 573Q265 538 324 564Q294 563 285 575Q268 571 244 582Z');
  silhouette(c,'#ffe3ad','M234 580L257 580L244 631Z M242 579Q261 563 286 568L254 580Z');
  silhouette(c,'#e69266','M298 610L286 595L280 601L277 590L270 590L275 569Q297 549 310 580L305 600L331 621L349 639L324 662L314 654L332 637L307 620L292 680L334 710L388 700L391 714L331 729L287 701L274 742L259 744L265 693L275 632L248 644L229 616L240 606L254 628L282 606Z');
  silhouette(c,'#191532','M273 571Q282 552 305 565Q320 574 305 596L295 590L290 575Z');
  silhouette(c,'#fffbed','M285 603Q291 616 305 599L318 609Q297 616 311 636L305 654L318 680L296 699L284 686L265 680L276 649Z M259 739L275 739L274 756L232 756L235 751Z M384 699L398 693L416 729L409 729L387 714Z');
  type(c,'GAMES OF THE XXIVth OLYMPIAD',492,741,13,190);
}
function athlete(c,football,kit,skin){
  const fill=(color,d)=>silhouette(c,color,d),white='#fff6df',navy='#132447';
  if(football){
    fill(skin,'M241 339L335 361L356 451L327 590L290 591L301 463L252 414Z M306 331L401 406L499 324L522 349L420 465Q407 475 390 461L270 399Z');
    fill(white,'M294 511L343 520L327 591L290 592Z M451 362L479 401L522 349L499 324Z');
    fill(navy,'M290 580L331 586L369 609L369 616L282 615Z M494 322L521 300L543 360L531 366Z');
    fill(skin,'M267 207L158 244L86 224L55 235L87 250L164 276L255 257L343 240L429 308L478 312L462 294L436 289L345 192Z');
    fill(kit,'M282 160L329 166L390 222L358 258L335 241L339 326L219 330L241 233L189 244L179 200Z');
    type(c,'8',285,253,88,65);
    fill(white,'M221 315L341 311L386 381L328 422L295 392L248 421L207 387Z');
  }else{
    fill(skin,'M292 339L168 401L89 363L64 379L161 451L291 406L388 390L519 456L541 426L398 339Z');
    fill(white,'M447 413L470 389L541 426L519 456Z M134 386L110 413L65 378L87 362Z');
    fill(navy,'M510 449L546 387L562 387L543 466Z M89 362L63 351L37 408L51 405Z');
    fill(skin,'M268 201L184 210L72 295L54 331L89 317L196 251L257 250L381 293L481 296L503 275L400 260L341 185Z');
    fill(kit,'M278 176L317 169L352 204L315 318L200 341L244 255L232 207Z');
    fill(navy,'M204 315L320 301L373 330L330 404L263 389L206 425L168 359Z');
    fill(white,'M248 230L326 224L314 278L234 284Z');type(c,skin==='#783722'?'88':'27',280,254,44,59,navy);
  }
  fill(skin,'M279 172L283 143Q254 92 314 85Q354 88 343 128L351 144L339 144L332 166L312 163L308 191Z');
  fill(navy,'M283 149Q248 123 274 89Q307 55 351 98L338 115L304 112L304 137L294 126Z');
}
function sport(c,football){
  const grad=c.createLinearGradient(0,0,230,760);
  grad.addColorStop(0,football?'#042d3c':'#902519');grad.addColorStop(1,football?'#57ae6d':'#f68d31');
  c.fillStyle=grad;c.fillRect(0,0,600,764);
  for(let y=0;y<760;y+=62){
    c.fillStyle='#ffffff19';c.fillRect(0,y,600,19);
  }
  c.save();c.translate(football?-122:-106,football?118:27);c.scale(.73,football ? .78 : .72);
  athlete(c,football,'#e34724','#a45437');c.restore();
  if(football){
    c.save();c.translate(-16,72);athlete(c,true,'#1461c1','#f5b47b');c.restore();
    c.save();c.translate(535,342);
    c.fillStyle='#fff9e7';c.beginPath();c.arc(0,0,46,0,7);c.fill();
    for(let i=0;i<5;i++){
      silhouette(c,'#142042','M0 -18L17 -6L10 14H-10L-17 -6Z M-3 -18L0 -31L-12 -40L0 -46L14 -42L4 -30L1 -16Z');
      c.rotate(Math.PI*2/5);
    }c.restore();
  }else{
    athlete(c,false,'#fff5dd','#783722');
    c.fillStyle='#fff7dc';c.fillRect(28,476,544,31);c.fillRect(41,502,15,262);c.fillRect(545,502,15,262);
    for(let j=0;j<5;j++){c.fillStyle='#1b2532';c.fillRect(36+j*110,476,57,31)}
  }
  const y=football?56:591;
  type(c,'SEOUL 1988',448,y,47,218);type(c,football?'FOOTBALL':'ATHLETISME / ATHLETICS',435,y+40,23,201);
  rings(c,502,y+86,12,true);
}
export function summerStreet(city){
  const g=group(city);g.name='Summer1988';
  // Opposite faces use upright lettering in both directions.
  const span=group(g,-21.43,3.92,.051);span.rotation.y=Math.PI/2-.1145;
  for(const s of [-1,1]){
    graphic(span,'banner',6.69,.791,0,0,s*.006,s===1?0:Math.PI,banner);
    for(const y of [-.36,.36])line(span,0x766348,.013,[3.33*s,y,0],[3.73*s,y+.08,0]);
  }
  bakeStatic(g);
}
function calendar(g){
  const cal=group(g,.883,1.841,-1.295);cal.rotation.y=-Math.PI/2;
  part(cal,mat('lam',0x864524),.56,.034,.041,0,.375,0);
  graphic(cal,'calendar',.532,.733,0,0,.012,0,(c,t)=>{
    t('一九八八',300,40,30);t('8',300,114,125,scarlet);t('1988',102,131,35);
    t('八月',500,131,35);
    c.fillStyle=ink;c.fillRect(28,187,544,3);
    [...'일월화수목금토'].forEach((v,i)=>t(v,72+i*76,215,31,i===0?scarlet:ink));
    for(let d=1;d<=31;d++){
      const col=d%7;
      t(String(d),72+col*76,266+Math.floor(d/7)*58,42,col===0||d===15?scarlet:col===6?blue:ink);
    }
    c.fillStyle=blue;c.fillRect(0,543,600,57);t('구 포 상 회',300,572,39,cream);
  });
  const paper=group(g,-1.786,.324,.119);paper.rotation.y=.154;
  part(paper,mat('lam',0xd9caac),.342,.011,.432,0,0,0,.002);
  graphic(paper,'news',.34,.43,0,.007,0,0,(c,t,r)=>{
    t('새 봄 신 문',300,55,69);t('1988년 8월  ·  동네 소식',300,115,23);
    c.fillStyle=ink;c.fillRect(25,139,550,5);
    t('서울올림픽 준비 한창',300,195,54);
    c.fillStyle='#697572';c.fillRect(30,244,252,142);
    for(let j=0;j<11;j++){
      const h=35+r()*70;c.fillStyle='#263938';c.fillRect(34+j*22,382-h,21,h);
    }
    for(let j=0;j<12;j++)for(let i=0;i<23;i++){
      if(j<6&&i<11)continue;
      c.fillStyle='#534c40';c.fillRect(30+i*24,248+j*26,13+r()*6,4+r()*14);
    }
  }).rotation.x=-Math.PI/2;
}
function schoolBoard(g){
  const b=group(g,-3.16,1.89,3.513);b.rotation.y=Math.PI;
  part(b,mat('lam',0x79471f),3.24,1.255,.052,0,0,0);
  part(b,mat('lam',0x2e675c),3.158,1.169,.025,0,0,.031);
  for(let i=0;i<3;i++){
    graphic(b,'sport'+i,.792,1.008,(i-1)*.993,0,.056,0,(c,t,r)=>{
      c.save();c.scale(1,600/764);
      if(i===1)torch(c);
      else{
        c.save();c.translate(12,12);c.scale(.96,.87);
        c.beginPath();c.rect(0,0,600,764);c.clip();sport(c,i===2);c.restore();
        t(i===0?'힘차게 달려요':'대한민국을 응원합니다',300,719,47,blue,524);
      }
      c.restore();
      for(let j=0;j<1300;j++){c.fillStyle='#fff5dc22';c.fillRect(r()*600,r()*600,6,2)}
    });
    for(const x of [-.334,.334])oval(b,0xe9b745,(i-1)*.993+x,.45,.065,.015,.015,.009);
  }
}
export function summerRoom(room,id){
  if(id!=='home'&&id!=='school')return;
  const g=group(room);g.name='SummerInterior88';
  if(id==='home')calendar(g);else schoolBoard(g);
  bakeStatic(g);
}

// One clock face for every room, redrawn only when the displayed minute changes.
let face,minute=-1;
export function syncClocks(root){
  root.traverse(o=>{
    if(o.material?.name!=='clock')return;
    if(!face){
      const c=document.createElement('canvas');c.width=c.height=256;
      face=new T.CanvasTexture(c);face.colorSpace=T.SRGBColorSpace;face.flipY=false;
      updateClocks(17.5);
    }
    o.material=o.material.clone();o.material.map=face;
  });
}
export function updateClocks(hour){
  const value=Math.floor(hour*60);
  if(!face||value===minute)return;
  minute=value;
  const c=face.image.getContext('2d');
  c.fillStyle=cream;c.fillRect(0,0,256,256);c.fillStyle=ink;
  c.font='bold 26px serif';c.textBaseline='middle';c.textAlign='center';
  for(let i=1;i<=12;i++)c.fillText(i,128+94*Math.sin(i*Math.PI/6),128-94*Math.cos(i*Math.PI/6));
  for(const [period,len,w] of [[720,55,10],[60,83,6]]){
    const a=value*2*Math.PI/period;
    c.strokeStyle=ink;c.lineWidth=w;c.beginPath();c.moveTo(128,128);
    c.lineTo(128+len*Math.sin(a),128-len*Math.cos(a));c.stroke();
  }
  c.fillStyle=scarlet;c.beginPath();c.arc(128,128,8,0,7);c.fill();face.needsUpdate=true;
}
