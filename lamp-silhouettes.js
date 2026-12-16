import {japaneseLamp} from './lamp-japanese.js?v=4';
import {fujiLamp} from './lamp-fuji.js?v=beam-2';
import {needsJoint} from './lamp-plates.js';
import {lineRoute,straightTrack,tiltedTrack} from './lamp-routing.js?v=aim-1';
import {decoLamp} from './lamp-deco.js?v=ref-shape-1';
import {single} from './workshop-solid.js';

export const silhouetteNames={
  deco:'Арт-деко · веер',shoji:'Ширма Сёдзи',noren:'Норен',fuji:'Фудзи',
  origami:'Оригами',bamboo:'Бамбук',tsuki:'Цуки · луна',wave:'Сэйгайха · волна',torii:'Тории'
};
export const isSilhouette=p=>Object.hasOwn(silhouetteNames,p.architecture);

function bar(m,a,b,width){
  const [x,z]=a,[u,v]=b;
  const length=Math.hypot(u-x,v-z);
  const dx=(v-z)*width/(2*length),dz=(x-u)*width/(2*length);
  return m.section([[x+dx,z+dz],[u+dx,v+dz],[u-dx,v-dz],[x-dx,z-dz]]);
}

function shoji(s){
  const {m,w,h,rail}=s;
  // A solid lower apron hides the tape; the two side returns meet the
  // pedestal so the only intentional optical exit is through the panels.
  const gap=.4,front=-7,back=9;
  for(const [i,[center,share,rise]] of [[-.36,.28,.74],[0,.44,1],[.36,.28,.81]].entries()){
    const x=center*w,width=share*w-gap,top=h*rise,bottom=Math.max(6,h*.105);
    const H=top-bottom,frame=m.round(width,H,.35,x,bottom+H/2);
    const cols=i===1?4:3,cell=width/cols;
    const mid=bottom+H*.56;
    const motif=[],leg=Math.min(rail*1.35,width*.17);
    for(let j=1;j<cols;j++)motif.push(m.round(.85,H,0,x-width/2+j*cell,bottom+H/2));
    for(const z of [bottom+H*.075,bottom+H*.925])motif.push(m.round(width,.9,0,x,z));
    const half=Math.min(H*.21,cell*.49);
    if(cell>=5)for(let j=0;j<cols;j++){
      const cx=x-width/2+(j+.5)*cell;
      const points=[[cx-cell/2,mid],[cx,mid+half],[cx+cell/2,mid],[cx,mid-half]];
      for(let k=0;k<4;k++){
        motif.push(bar(m,points[k],points[(k+1)%4],.9));
        if(cell>=11){
          const inset=([a,b])=>[cx+(a-cx)*.53,mid+(b-mid)*.52];
          motif.push(bar(m,inset(points[k]),inset(points[(k+1)%4]),.82));
        }
      }
      motif.push(bar(m,points[0],points[2],.85),bar(m,[cx,bottom],[cx,top],.85));
    }
    const apron=m.round(width,bottom+.42,.12,x,(bottom+.42)/2);
    const legs=[apron],rearLegs=[apron];
    for(const side of [-1,1]){
      const root=x+side*(width-leg)/2;
      legs.push(m.round(leg,bottom+4,.15,root,(bottom-2)/2));
      s.slot(leg,root,front,s.frameDepth);
      rearLegs.push(m.round(leg,bottom+4,.15,root,(bottom-2)/2));
      s.slot(leg,root,back,1);
      const span=back-front-s.frameDepth;
      const outer=(i===0&&side<0)||(i===2&&side>0),start=outer?0:bottom;
      s.part(m.box(span+.03,top-start,1,0,(top-start)/2),'Боковина ширмы '+(i+1),s.p.body,
        solid=>m.move(m.rotate(solid,[90,0,90]),[x+side*(width-1)/2-.5,back-span/2,s.deck+start]),
        false,[side*6,7,10]);
    }
    s.screen(frame,'Секция Сёдзи '+(i+1),front,m.sectionUnion(motif),false,legs);
    s.panel(m.sectionUnion([frame,...rearLegs]),1,'Задник Сёдзи с двумя стойками '+(i+1),s.p.body,back);
    s.part(m.box(width,back-front+3,1.2),'Карниз Сёдзи '+(i+1),s.p.body,
      solid=>m.move(solid,[x,(front+back)/2,s.deck+top]),false,[0,0,45]);
  }
}

function noren(s){
  const {m,w,h,rail,depth}=s;
  const beam=1;
  const leg=Math.max(rail*2.7,w*.075);
  const x=(w-leg)/2;
  for(const side of [-1,1]){
    s.panel(m.round(leg,h+3,.6,side*x,(h-3)/2),s.frameDepth,'Стойка рамы',s.p.body,0);
    s.slot(leg,side*x,0,s.frameDepth);
    const sideDepth=depth*.35;
    s.part(m.box(sideDepth,h,1.2,0,h/2),'Боковина рамы',s.p.body,
      solid=>m.move(m.rotate(solid,[90,0,90]),[side*x-.6,s.frameDepth+sideDepth/2,s.deck]),
      false,[side*15,10,12]);
  }
  const roofDepth=depth*.89;
  const ribs=Array.from({length:7},(_,i)=>m.box(1.2,roofDepth,.9,(i-3)*w/6,0,beam-.05));
  s.part(m.combine([m.box(w+6,roofDepth,beam),...ribs]),'Верхняя перекладина',s.p.body,
    solid=>m.move(solid,[0,depth*.14,s.deck+h]),false,[0,0,38]);
  if(needsJoint(m.box(w+6,roofDepth,beam))){
    s.panel(m.round(18,beam,.5,0,h+beam/2),1.2,'Накладка балки',s.p.body,depth*.14-roofDepth/2-1.2);
  }
  const width=(w-2*leg)/3;
  [.52,.68,.52].forEach((ratio,i)=>{
    const center=(i-1)*width;
    const height=h*ratio,top=h;
    const outline=m.section([[center-width/2+.6,top],[center+width/2-.6,top],
      [center+width/2-1.6,top-height],[center-width/2+1.6,top-height]]);
    const inset=Math.min(rail*.55,width*.1);
    const border=m.subtract(outline,m.inner(outline,inset));
    s.panel(border,1.2,'Кромка полотна '+(i+1),s.p.body,-1.2);
    s.panel(outline,s.wall,'Рассеиватель · полотно '+(i+1),s.p.accent,0,true);
  });
}

function bamboo(s){
  const {m,w,h}=s;
  const width=w*.48;
  for(const [i,[dx,rise,y,dir]] of [[-.25,1,0,1],[.25,.78,0,-1],[-.07,.54,-4,1]].entries()){
    const x=w*dx,z=h*rise,tip=Math.min(width*.52,z*.23);
    const edge=Array.from({length:25},(_,j)=>{
      const u=j/24;
      return [x+dir*width*(.5-u),z-tip*u*u];
    });
    const panel=m.section([[x-dir*width/2,-3],[x+dir*width/2,-3],...edge]);
    const gap=Math.min(width*.15,8),cx=x+dir*width*.36;
    const slots=[.25,.72].map(v=>m.round(gap,z*.445,gap/2,cx,z*v));
    const stem=x-dir*width*.41;
    const detail=[m.disk(1.05,x-dir*width*.11,z*.73),bar(m,[stem,0],[stem,z-tip],1.2)];
    for(const f of [.3,.64])detail.push(m.round(width*.15,1.2,.3,stem,z*f));
    const bud=[x-dir*width*.11,z*.73];
    detail.push(bar(m,[stem,z*.32],bud,1.15));
    for(const [u,v] of [[.33,.06],[.32,-.09],[.14,-.17],[-.18,-.08],[-.19,.04]]){
      const [a,b]=bud,dx=dir*u*width,dz=v*z;
      detail.push(m.section([[a,b],[a+dx*.42-dir*width*.03,b+dz*.42+1.6],[a+dx,b+dz],
        [a+dx*.5+dir*width*.03,b+dz*.5-1.6]]));
    }
    const grille=m.subtract(panel,m.sectionUnion(slots));
    s.panel(grille,1.2,'Бамбуковая пластина '+(i+1),s.p.body,y);
    s.panel(m.intersect(grille,m.sectionUnion(detail)),.8,'Ветвь бамбука '+(i+1),'#66683a',y-.8);
    s.panel(m.round(gap+2,z*.96,.6,cx,z*.49),s.wall,'Рассеиватель · щель '+(i+1),s.p.accent,y+1.2,true);
    s.slot(width,x,y,1.2);
  }
}

const moonDiskFactor=.60;
function tsuki(s){
  const {m,w}=s;
  const r=w*.45;
  const center=r-2;
  const discR=r*moonDiskFactor;
  const moonX=r*.29,moonZ=center+r*.18;
  const outer=m.disk(r,0,center,96);
  const inner=m.disk(r*.86,r*.34,center+r*.23,96);
  const flat=m.round(w,2*r+1,.04,0,r-2.5);
  const shell=m.intersect(m.subtract(outer,inner),flat);
  const saddle=m.intersect(m.disk(discR+Math.min(s.rail,r*.1),moonX,moonZ),m.round(r*1.75,r*.56,.1,0,center-r*.53));
  const cradle=m.subtract(m.sectionUnion([shell,saddle]),m.disk(discR-.6,moonX,moonZ));
  const foot=m.round(r*.96,6,.3,0,-.1);
  const rim=m.sectionUnion([cradle,foot]);
  const bezel=m.subtract(m.disk(discR+.7,moonX,moonZ),m.disk(discR-1,moonX,moonZ));
  const reveal=m.intersect(m.subtract(m.inner(shell,1.5),m.inner(shell,2.4)),m.round(w,2*r,0,0,r+.1));
  s.panel(reveal,.8,'Рельеф полумесяца',s.p.body,-.8);
  s.panel(rim,s.frameDepth,'Дуга полумесяца',s.p.body,0);
  s.panel(m.disk(discR,moonX,moonZ),s.wall,'Рассеиватель · лунный диск',s.p.accent,s.frameDepth,true);
  s.panel(bezel,1.2,'Обод диска',s.p.body,s.frameDepth+s.wall);
  s.slot(r*.96,0,0,s.frameDepth);
  // Two independent keyed posts carry the disk load into the plinth.
  // Their rear ledges catch the disk without intruding into its optical face.
  const braceY=s.frameDepth+s.wall*.65+.35;
  const thickness=Math.max(3.2,s.wall+1.9);
  const wPost=Math.max(5,Math.min(8.2,r*.107)),key=wPost*.78;
  const diskClear=m.disk(discR+.12,moonX,moonZ,96);
  const diskCatch=m.disk(discR+1.05,moonX,moonZ,96);
  for(const sign of [-1,1]){
    const dx=sign*discR*.48,x=moonX+dx;
    const sill=moonZ-Math.sqrt(discR*discR-dx*dx);
    const profile=m.sectionUnion([
      m.round(wPost,sill+3,.52,x,(sill+3)/2),
      m.round(key,3.28,.18,x,-1.44),
      m.round(wPost+2.1,4.8,.52,x,2.25)
    ]);
    const solid=m.combine([m.slice(m.subtract(profile,diskClear),thickness),
      m.slice(m.intersect(profile,diskCatch),1.14)]);
    const name=sign<0?'Опора диска · левая':'Опора диска · правая';
    s.part(solid,name,'#b99160',
      part=>m.move(m.rotate(part,[90,0,0]),[0,braceY+thickness,s.deck]),false,[sign*11,9,10]);
    s.slot(key,x,braceY,thickness);
  }
}

const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const unit=v=>v.map(x=>x/Math.hypot(...v));

function origami(s){
  const {m,w,h,depth}=s;
  // Each face is built in its own plane and printed flat. The outer belt
  // and smaller top ring leave a hollow interior for perimeter light.
  const sides=6;
  const ring=(radius,d,z)=>Array.from({length:sides},(_,i)=>{
    const angle=(i+.5)*Math.PI*2/sides;
    return [w*radius*Math.cos(angle),depth*d*Math.sin(angle),z];
  });
  const floor=ring(.29,.29,0),belt=ring(.55,.55,h*.46),crown=ring(.29,.29,h);
  const seat=m.section(floor.map(([x,y])=>[x,y]));
  s.slotShape(m.subtract(m.offset(seat,2.2),seat));
  function face(points,glow,name){
    const origin=points[0];
    const x=unit(sub(points[1],origin)),normal=unit(cross(x,sub(points[2],origin))),y=cross(normal,x);
    const section=m.section(points.map(point=>{
      const v=sub(point,origin);
      return [dot(v,x),dot(v,y)];
    }));
    const outline=section;
    const transform=[...x,0,...y,0,...normal,0,origin[0],origin[1],origin[2]+s.deck,1];
    const place=solid=>m.keep(solid.transform(transform));
    const thickness=glow?s.wall:1.2;
    const blade=m.slice(outline,thickness);
    const groove=!glow?m.subtract(m.inner(outline,.65),m.inner(outline,1.12)):null;
    const shell=groove&&!groove.isEmpty()?m.subtract(blade,m.slice(groove,.3,thickness-.24)):blade;
    s.part(shell,name,glow?s.p.accent:s.p.body,place,glow,
      [normal[0]*22,normal[1]*22,9+normal[2]*18]);
  }
  for(let i=0;i<sides;i++){
    const j=(i+1)%sides;
    face([floor[i],floor[j],belt[j]],true,'Нижняя грань '+(i*2+1));
    face([floor[i],belt[j],belt[i]],true,'Нижняя грань '+(i*2+2));
    face([belt[i],belt[j],crown[j]],i%2===0,'Верхняя грань '+(i*2+1));
    face([belt[i],crown[j],crown[i]],i%2===1,'Верхняя грань '+(i*2+2));
  }
  s.part(m.slice(m.section(crown.map(([x,y])=>[x,y])),1.2),'Верхняя крышка',s.p.body,
    solid=>m.move(solid,[0,0,s.deck+h]),false,[0,0,35]);
}

const builders={shoji,noren,origami,bamboo,tsuki};
const assemblyNotes={
  noren:'Приклейте боковины к основанию и перекладине. Приклейте верхние кромки полотен под перекладиной.',
  origami:'Соедините грани по рёбрам изнутри и приклейте нижние грани к основанию. Верхняя крышка закрывает сборку.',
  shoji:'Вставьте передние и задние стойки в два ряда пазов. Наклейте ленту внутри основания за нижней планкой. Боковины доведите до основания, чтобы свет не выходил через щели.',
  tsuki:'Вставьте обе опоры диска в отдельные пазы основания. Посадите диск на обе полки, установите дугу и закрепите диск ободом.',
  bamboo:'Приклейте рассеиватели за световыми щелями и установите пластины в пазы.',
};

export function silhouetteLamp(m,p){
  if(['wave','torii'].includes(p.architecture))return japaneseLamp(m,p);
  if(p.architecture==='fuji')return fujiLamp(m,p);
  if(p.architecture==='deco')return decoLamp(m,p);
  const groups=[],view=[],exploded=[],slots=[];
  const w=p.bottom,h=p.height,wall=p.wall;
  const depth=p.architecture==='origami'?Math.max(45,w*.66):Math.min(72,Math.max(44,w*.31));
  const lift=p.feet?5:0,baseHeight=lift?(p.architecture==='shoji'?4.8:4.6):7,deck=lift+baseHeight;
  const frameDepth=1.2,rail=Math.min(3,Math.max(1.6,w*.012));
  function part(solid,name,color,place,glow=false,offset=[0,0,0]){
    const printable=single(solid,name,color);
    const mounted={...printable[0],solid:place(solid),glow};
    groups.push(printable);
    view.push(mounted);
    exploded.push({...mounted,solid:m.move(mounted.solid,offset)});
  }
  function panel(section,thickness,name,color,y,glow=false){
    part(m.slice(section,thickness),name,color,solid=>m.move(m.rotate(solid,[90,0,0]),[0,y+thickness,deck]),glow,
      [0,Math.sign(y|| (glow?1:-1))*(11+Math.abs(y)),glow?30:14]);
  }
  function slotShape(section){
    slots.push(m.slice(section,3.5,baseHeight-3.4));
  }
  function slot(width,x,y,thickness){
    slotShape(m.round(width+.4,thickness+.4,0,x,y+thickness/2));
  }
  function screen(outline,name,y,decoration,seat,legs=[]){
    const opening=m.inner(outline,rail);
    const frame=m.subtract(outline,opening);
    const sections=[frame,...legs];
    if(decoration)sections.push(m.intersect(outline,decoration));
    panel(m.sectionUnion(sections),frameDepth,'Рама · '+name,p.body,y);
    const glass=seat?m.intersect(outline,m.offset(opening,rail*.55)):m.offset(opening,rail-1.1);
    panel(glass,wall,'Рассеиватель · '+name,p.accent,y+frameDepth,true);
    if(seat)slot(w,0,y,frameDepth+wall);
  }
  builders[p.architecture]({m,p,w,h,wall,depth,deck,frameDepth,rail,part,panel,slot,slotShape,screen});

  const folded=p.architecture==='origami';
  const screenLamp=p.architecture==='shoji';
  const moon=p.architecture==='tsuki',curtain=p.architecture==='noren',stalk=p.architecture==='bamboo';
  const raised=moon||curtain||stalk;
  const baseDepth=screenLamp?32:folded?depth*.58+12:depth+8;
  const baseWidth=folded?w*.51+12:moon?w*.72+8:w+12;
  const base=m.round(baseWidth,baseDepth,moon?baseDepth/2:3);
  const y=screenLamp?3.7:moon||curtain?Math.min(22,baseDepth/2-6):raised?14:0;
  const length=folded?w*.34:curtain?w*.76:moon?w*.36:raised?w*.65:screenLamp?w-15:w-8;
  const x=moon?w*.45*.29:0,feed=stalk?0:x-length/2;
  const cableY=raised?y+4:y;
  const exit=p.wire?[feed,baseDepth/2,lift?lift/2:1.5]:null;
  const z=moon?w*.45*1.18-2:curtain?h-7:h*.39;
  const led=lineRoute(length,y,raised?deck+z:deck-1.2,exit,
    raised?'за рассеивателем, диодами к окнам':'вдоль плоского канала в основании');
  const cuts=[];
  if(stalk){
    const lo=Math.max(6,h*.075),hi=h*.955;
    const web=[m.box(14,hi+3,.9,0,(hi-3)/2)];
    for(const side of [-1,1])web.push(m.box(.95,hi-lo,1.3,side*5.725,(lo+hi)/2,.85));
    const port=m.move(m.cylinder(2.25,2,-.1),[0,lo,0]);
    const carrier=m.combine(web);
    slot(14,0,y,.9);
    part(p.wire?m.subtract(carrier,port):carrier,'Задняя крышка · вертикальный канал LED',p.body,
      solid=>m.move(m.rotate(solid,[90,0,0]),[0,y+.9,deck]),false,[0,45,20]);
    led.vertical=true;
    led.points=[[0,y,deck+lo],[0,y,deck+hi]];
  }else if(raised){
    // Print the reflector back down. Its lips grow vertically from the
    // sheet and hide the strip from above while leaving the front open.
    const carrier=moon?m.disk(w*.45*moonDiskFactor+.7,x,z,96):m.round(length+9,14,0,x,z);
    const web=[m.slice(carrier,.9)];
    for(const side of [-1,1]){
      web.push(m.box(length+1,.95,1.3,x,z+side*5.725,.85));
    }
    if(moon){
      const edge=m.subtract(carrier,m.inner(carrier,1));
      web.push(m.slice(edge,y-frameDepth-wall-1.15,.85));
    }else if(!curtain){
      for(const side of [-1,1]){
        web.push(m.box(3,z+3,.9,x+side*length*.42,(z-3)/2));
        slot(3,x+side*length*.42,y,.9);
      }
    }
    const hole=m.move(m.cylinder(2.25,2,-.1),[feed,z,0]);
    const carrierBody=m.combine(web);
    part(p.wire?m.subtract(carrierBody,hole):carrierBody,'Задняя крышка · канал LED',p.body,
      solid=>m.move(m.rotate(solid,[90,0,0]),[0,y+.9,deck]),false,[0,45,20]);
    led.vertical=true;
    led.points=[[feed,y,deck+z],[x+length/2,y,deck+z]];
  }else{
    cuts.push(straightTrack(m,length,y,baseHeight));
    const sections=Math.ceil(length/123),segment=length/sections;
    for(let i=0;i<sections;i++){
      const angle=folded?55:Math.max(7,Math.min(25,Math.atan2(y+5.25,h*.43)*180/Math.PI));
      const support=tiltedTrack(m,segment-.12,y,deck-1.2,angle);
      const x=-length/2+segment*(i+.5);
      part(support.solid,'Держатель LED · наклонная площадка '+(i+1),p.body,
        solid=>m.move(solid,[x,0,0]),false,[0,0,10]);
      if(i===0){
        led.points=led.points.map(([x])=>[x,support.y,support.z]);
        led.direction=support.direction;
        if(screenLamp)led.enclosed=true;
        led.location='на наклонной площадке в основании, диодами к рассеивателю';
      }
    }
  }
  // A through port lets the cable pass below all panel seats. The
  // underside groove has a self-supporting pitched roof.

  if(exit){
    const run=baseDepth/2-cableY;
    const port=m.move(m.cylinder(2.25,8,-.5),[feed,cableY,0]);
    const roof=m.profile([[-2,-.2],[2,-.2],[2,3],[0,5],[-2,3]],run+1);
    cuts.push(port);
    if(!lift)cuts.push(m.move(m.rotate(roof,[0,0,90]),[feed,cableY+run/2,0]));
    led.cable=[led.points[0],...(raised?[[feed,cableY,led.points[0][2]]]:[]),[feed,cableY,exit[2]],exit];
  }
  // Build up only the rim, panel sockets and LED shelf from a thin floor.
  cuts.push(...slots);
  const lands=[m.subtract(base,m.inner(base,1.2))];
  if(!raised)lands.push(m.round(length+2.4,12.9,.8,0,y));
  else if(exit)lands.push(m.disk(3.55,feed,cableY));
  for(const cut of slots)lands.push(m.offset(m.keep(cut.project()),1.2));
  if(!lift)lands.push(m.round(7,baseDepth/2-cableY,0,feed,(baseDepth/2+cableY)/2));
  const ribs=m.intersect(base,m.sectionUnion(lands));
  const blank=m.combine([m.slice(base,1),m.slice(ribs,baseHeight-.95,.95)]);
  const plinth=m.clipped(blank,cuts);
  part(plinth,'Основание',p.body,solid=>m.move(solid,[0,0,lift]));
  groups.at(-1)[0].seamOffset=-12;
  groups.unshift(groups.pop());
  if(needsJoint(plinth)){
    panel(m.round(18,baseHeight,.6,-10,-baseHeight/2),1.2,'Накладка стыка основания',p.body,-baseDepth/2-1.2);
  }
  if(lift&&screenLamp)for(const sx of [-1,1])for(const sy of [-1,1]){
    const pad=m.round(9,6.4,1.1);
    part(m.slice(pad,lift),sy<0?'Передняя опора основания':'Задняя опора основания',p.body,
      solid=>m.move(solid,[sx*w*.41,sy*(baseDepth/2-4.2),0]),false,[sx*11,sy*11,-12]);
  }else if(lift)for(const side of [-1,1]){
    const pad=m.round(9,p.architecture==='tsuki'?baseDepth*.36:Math.min(depth*.7,baseDepth-4),1.8);
    part(m.slice(m.subtract(pad,m.inner(pad,1.2)),lift),'Опора основания',p.body,
      solid=>m.move(solid,[side*(folded?baseWidth*.39:moon?baseWidth*.38:w*.4),0,0]),false,[side*13,0,-11]);
  }
  return {groups,view,exploded,led,note:(raised?'Приклейте ленту между бортиками задника до установки панелей. ':'Приклейте наклонную площадку в паз и направьте ленту к рассеивателю. ')+assemblyNotes[p.architecture]+' Печатайте панели плашмя.'};
}
