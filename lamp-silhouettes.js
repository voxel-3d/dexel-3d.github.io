import {fujiLamp} from './lamp-fuji.js';
import {needsJoint} from './lamp-plates.js';
import {lineRoute,straightTrack} from './lamp-routing.js';
import {decoLamp} from './lamp-deco.js';
import {single} from './workshop-solid.js';

export const silhouetteNames={
  deco:'Арт-деко · веер',shoji:'Ширма Сёдзи',noren:'Норен',fuji:'Фудзи',
  origami:'Оригами',bamboo:'Бамбук',tsuki:'Цуки · луна'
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
  const sections=[[-.34,.31,.73],[0,.36,1],[.34,.31,.81]];
  sections.forEach(([center,share,rise],i)=>{
    const x=center*w,width=share*w,top=rise*h,bottom=h*.15;
    const frame=m.round(width,top-bottom,.55,x,(top+bottom)/2);
    const mullions=[];
    for(const ratio of [-.25,0,.25])mullions.push(m.round(rail*.5,top-bottom,.17,x+ratio*width,(top+bottom)/2));
    for(const ratio of [.34,.7])mullions.push(m.round(width,rail*.5,.17,x,bottom+(top-bottom)*ratio));
    const diamond=m.rotate(m.slice(m.round(width*.24,width*.24,.3),1),[0,0,45]);
    const shifted=m.move(diamond,[x,bottom+(top-bottom)*.55,0]);
    const motif=m.keep(shifted.slice(.5));
    mullions.push(m.subtract(motif,m.inner(motif,rail*.5)));
    const legs=[-1,1].map(side=>m.round(rail*1.4,bottom+4,.3,x+side*(width/2-rail*.7),(bottom-2)/2));
    s.screen(frame,'Секция Сёдзи '+(i+1),0,m.sectionUnion(mullions),false,legs);
    for(const side of [-1,1])s.slot(rail*1.4,x+side*(width/2-rail*.7),0,s.frameDepth);
  });
}

function noren(s){
  const {m,w,h,rail,depth}=s;
  const beam=1.2;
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
  s.part(m.box(w+6,roofDepth,beam),'Верхняя перекладина',s.p.body,
    solid=>m.move(solid,[0,depth*.14,s.deck+h]),false,[0,0,38]);
  if(needsJoint(m.box(w+6,roofDepth,beam))){
    s.panel(m.round(18,beam,.5,0,h+beam/2),1.2,'Накладка балки',s.p.body,depth*.14-roofDepth/2-1.2);
  }
  const width=(w-2*leg)/3;
  [.52,.68,.52].forEach((ratio,i)=>{
    const center=(i-1)*width;
    const height=h*ratio,top=h;
    const outline=m.section([[center-width/2+.6,top],[center+width/2-.6,top],
      [center+width/2-1.6,top-height],[center-width/2+1.6,top-height+height*.035]]);
    const inset=Math.min(rail*.55,width*.1);
    const border=m.subtract(outline,m.inner(outline,inset));
    s.panel(border,1.2,'Кромка полотна '+(i+1),s.p.body,-1.2);
    s.panel(outline,s.wall,'Рассеиватель · полотно '+(i+1),s.p.accent,0,true);
  });
}

function bamboo(s){
  const {m,w,h}=s;
  const heights=[.57,.82,1,.72,.48];
  const width=w/5;
  heights.forEach((rise,i)=>{
    const x=(i-2)*width,y=(i%2)*s.depth*.18,z=h*rise;
    const left=x-width*.46,right=x+width*.46;
    const tip=Math.min(width*.55,z*.22);
    const section=m.section([[left,-3],[right,-3],[right,z-tip],[right-width*.2,z-tip*.38],
      [x,z-tip*.13],[left,z],[left,z*.74],[left+width*.07,z*.47],[left,z*.28]]);
    const slit=m.round(Math.max(1.45,width*.16),z*.83,width*.075,x,z*.475);
    const segments=[.25,.5,.75].map(level=>bar(m,[left,z*level],[right,z*level+tip*.22],s.rail*.53));
    const grille=m.sectionUnion([m.subtract(section,slit),...segments.map(band=>m.intersect(band,section))]);
    s.panel(grille,s.frameDepth,'Бамбуковая пластина '+(i+1),s.p.body,y);
    s.panel(m.intersect(section,m.round(width*.55,z*.9,.25,x,z*.47)),s.wall,
      'Рассеиватель · щель '+(i+1),s.p.accent,y+s.frameDepth,true);
    s.slot(width*.93,x,y,s.frameDepth);
  });
}

function tsuki(s){
  const {m,w}=s;
  const r=w*.45;
  const center=r-2;
  const discR=r*.68;
  const moonX=r*.23,moonZ=center+r*.08;
  const outer=m.disk(r,0,center,96);
  const inner=m.disk(r*.86,r*.34,center+r*.23,96);
  const flat=m.round(w,2*r+1,.04,0,r-2.5);
  const shell=m.intersect(m.subtract(outer,inner),flat);
  const saddle=m.intersect(m.disk(discR+Math.min(s.rail,r*.1),moonX,moonZ),m.round(r*1.75,r*.46,.1,0,center-r*.63));
  const cradle=m.subtract(m.sectionUnion([shell,saddle]),m.disk(discR-.6,moonX,moonZ));
  const foot=m.round(r*.96,6,.3,0,-.1);
  const rim=m.sectionUnion([cradle,foot]);
  const bezel=m.subtract(m.disk(discR+.7,moonX,moonZ),m.disk(discR-1,moonX,moonZ));
  s.panel(rim,s.frameDepth,'Дуга полумесяца',s.p.body,0);
  s.panel(m.disk(discR,moonX,moonZ),s.wall,'Рассеиватель · лунный диск',s.p.accent,s.frameDepth,true);
  s.panel(bezel,1.2,'Обод диска',s.p.body,s.frameDepth+s.wall);
  s.slot(r*.96,0,0,s.frameDepth);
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
  const floor=ring(.29,.30,0),belt=ring(.55,.48,h*.5),crown=ring(.27,.29,h);
  const seat=m.section(floor.map(([x,y])=>[x,y]));
  s.slotShape(m.subtract(m.offset(seat,3),m.inner(seat,3)));
  function face(points,glow,name){
    const origin=points[0];
    const x=unit(sub(points[1],origin)),normal=unit(cross(x,sub(points[2],origin))),y=cross(normal,x);
    const section=m.section(points.map(point=>{
      const v=sub(point,origin);
      return [dot(v,x),dot(v,y)];
    }));
    const outline=m.inner(section,.4);
    const transform=[...x,0,...y,0,...normal,0,origin[0],origin[1],origin[2]+s.deck,1];
    const place=solid=>m.keep(solid.transform(transform));
    s.part(m.slice(outline,glow?s.wall:1.2),name,glow?s.p.accent:s.p.body,place,glow,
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
  shoji:'Приклейте рассеиватели за переплётом и установите стойки ширмы в пазы.',
  tsuki:'Вклейте дугу в паз, приложите диск с тыльной стороны и закрепите его ободом.',
  bamboo:'Приклейте рассеиватели за световыми щелями и установите пластины в пазы.',
};

export function silhouetteLamp(m,p){
  if(p.architecture==='fuji')return fujiLamp(m,p);
  if(p.architecture==='deco')return decoLamp(m,p);
  const groups=[],view=[],exploded=[],slots=[];
  const w=p.bottom,h=p.height,wall=p.wall;
  const depth=p.architecture==='origami'?Math.max(45,w*.66):Math.min(72,Math.max(44,w*.31));
  const lift=p.feet?5:0,baseHeight=lift?4.6:7,deck=lift+baseHeight;
  const frameDepth=1.2,rail=Math.max(1.45,w*.024);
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
    slotShape(m.round(width+.45,thickness+.45,0,x,y+thickness/2));
  }
  function screen(outline,name,y,decoration,seat,legs=[]){
    const opening=m.inner(outline,rail);
    const frame=m.subtract(outline,opening);
    const sections=[frame,...legs];
    if(decoration)sections.push(m.intersect(outline,decoration));
    panel(m.sectionUnion(sections),frameDepth,'Рама · '+name,p.body,y);
    const glass=seat?m.intersect(outline,m.offset(opening,rail*.55)):m.offset(opening,rail*.55);
    panel(glass,wall,'Рассеиватель · '+name,p.accent,y+frameDepth,true);
    if(seat)slot(w,0,y,frameDepth+wall);
  }
  builders[p.architecture]({m,p,w,h,wall,depth,deck,frameDepth,rail,part,panel,slot,slotShape,screen});

  const folded=p.architecture==='origami';
  // Leave the rear cable channel inside the
  // slim plinth on wide screens. The panel positions stay unchanged.
  const slim=w+12>250&&w+12<=300&&p.architecture==='shoji';
  const baseDepth=slim?52:depth+8;
  const base=m.round(w+12,baseDepth,3);
  const y=folded?Math.max(0,depth*.30-13):-11;
  const length=folded?w*.34:p.architecture==='noren'?w*.68:w-8;
  const track=straightTrack(m,length,y,baseHeight);
  const exit=p.wire?[0,baseDepth/2,lift?lift/2:1.5]:null;
  const led=lineRoute(length,y,deck-1.2,exit,'вдоль плоского канала в основании');
  // A through port lets the cable pass below all panel seats. The
  // underside groove has a self-supporting pitched roof.
  const cuts=[...slots,track];
  if(exit){
    const run=baseDepth/2-y;
    const port=m.move(m.cylinder(2.25,8,-.5),[0,y,0]);
    const roof=m.profile([[-2,-.2],[2,-.2],[2,3],[0,5],[-2,3]],run+1);
    cuts.push(port);
    if(!lift)cuts.push(m.move(m.rotate(roof,[0,0,90]),[0,y+run/2,0]));
    led.cable=[[0,y,deck-1.2],[0,y,lift?lift/2:1.5],exit];
  }
  // Recess the unused rear field from above, leaving the panel seat,
  // a perimeter flange and a 1.2 mm floor. Keep the cable spine intact.
  if(!folded){
    const start=p.architecture==='bamboo'?depth*.18+4:6;
    const span=baseDepth/2-start-1.5;
    for(const side of [-1,1]){
      cuts.push(m.slice(m.round(w/2-2,span,1,side*(w/4+5),start+span/2),baseHeight,1.2));
    }
  }
  if(folded){
    // Leave the hexagonal seat and the LED channel on full-height lands.
    const inset=depth*.30+5;
    for(const side of [-1,1]){
      const span=baseDepth/2-inset-1.5;
      cuts.push(m.slice(m.round(w-4,span,1,0,side*(inset+span/2)),baseHeight,1.2));
      cuts.push(m.slice(m.round(w*.20,2*inset-2,1,side*w*.4,0),baseHeight,1.2));
    }
  }
  const plinth=m.clipped(m.slice(base,baseHeight),cuts);
  part(plinth,'Основание',p.body,solid=>m.move(solid,[0,0,lift]));
  groups.at(-1)[0].seamOffset=-12;
  groups.unshift(groups.pop());
  if(needsJoint(plinth)){
    panel(m.round(18,baseHeight,.6,-10,-baseHeight/2),1.2,'Накладка стыка основания',p.body,-baseDepth/2-1.2);
  }
  if(lift)for(const side of [-1,1]){
    part(m.slice(m.round(10,Math.min(depth*.77,baseDepth-3),1.8),lift),'Опора основания',p.body,
      solid=>m.move(solid,[side*w*.4,0,0]),false,[side*13,0,-11]);
  }
  return {groups,view,exploded,led,note:assemblyNotes[p.architecture]+' Печатайте панели плашмя.'};
}
