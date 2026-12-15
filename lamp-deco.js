import {needsJoint} from './lamp-plates.js';
import {lineRoute,straightTrack} from './lamp-routing.js';
import {single,rect} from './workshop-solid.js';

const brass='#b88b4a',gold='#c99b56';

function halfCircle(radius,x=0,z=0){
  return Array.from({length:41},(_,i)=>{
    const angle=Math.PI*i/40;
    return [x-radius*Math.cos(angle),z+radius*Math.sin(angle)];
  });
}

// The same seven contours define the rebates, glass blanks and exposed windows.
function fanSections(m,w,h){
  const pitch=w/7,r=pitch/2;
  const heights=[.425,.605,.795,.96,.795,.605,.425].map(f=>h*f-r);
  const arches=heights.map((z,i)=>halfCircle(r,(i-3)*pitch,z));
  const outline=m.section([[-w/2,0],...arches.flat(),[w/2,0]]);
  const radius=Math.min(.155*w,.285*h);
  const hub=m.section(halfCircle(radius));
  const valleys=heights.slice(1).map((z,i)=>[(i-2.5)*pitch,Math.min(z,heights[i])]);
  const cells=arches.map((arc,i)=>{
    const left=i?[[0,0],valleys[i-1]]:[[-w/2,0]];
    const right=i<6?[valleys[i],[0,0]]:[[w/2,0]];
    return m.subtract(m.section([...left,...arc,...right]),hub);
  });
  return {outline,cells,radius};
}

export function decoLamp(m,p){
  const groups=[],view=[],exploded=[];
  const w=p.bottom,h=p.height,depth=Math.max(44,w*.19);
  const rise=p.feet?Math.max(11,w*.076):6;
  const deck=rise+4,groove=p.wall+.3,front=groove/2+4;
  const rim=Math.max(2.15,w*.013);
  const {outline,cells,radius}=fanSections(m,w,h);

  function add(solid,name,color,pose,shift,glow=false){
    groups.push(single(solid,name,color));
    const mounted={solid:pose(solid),name,color,glow,glowOrigin:deck};
    view.push(mounted);
    exploded.push({...mounted,solid:m.move(mounted.solid,shift),glowOrigin:deck+shift[2]});
  }
  // Print in XY, then stand up against the back plane of each layer.
  const stand=(y,z=deck)=>solid=>m.move(m.rotate(solid,[90,0,0]),[0,y,z]);
  const raise=z=>solid=>m.move(solid,[0,0,z]);
  const holes=inset=>m.sectionUnion(cells.map(cell=>m.inner(cell,inset)));
  const windows=holes(rim);
  const tab=m.section(rect(w-1,2.1,0,-.85));
  const frame=m.sectionUnion([tab,m.subtract(outline,windows)]);
  // The first ledge holds the glass. The second keeps the LED plane
  // 12 mm behind it. Print the shallow, wider ledge against the bed.
  const rebate=m.sectionUnion([tab,m.subtract(outline,holes(1.25))]);
  const shell=m.subtract(outline,m.inner(outline,1.2));
  const spacer=m.combine([m.slice(rebate,groove),m.slice(shell,12.05,groove-.05)]);
  add(m.slice(frame,4),'Лицевая решётка',p.body,stand(-groove/2),[0,-32,23]);
  const rear=groove/2+12;
  const length=w-12,trackZ=8;
  const coverCuts=[straightTrack(m,length,trackZ,3)];
  if(p.wire)coverCuts.push(m.move(m.cylinder(2.25,4,-.5),[length/2-3,trackZ,0]));
  const cover=m.clipped(m.slice(outline,3),coverCuts);
  add(cover,'Задняя крышка с каналом LED',p.body,stand(rear+3),[0,55,23]);
  add(spacer,'Дистанционная рамка с пазами',p.body,
    solid=>m.move(m.rotate(m.rotate(solid,[90,0,0]),[0,0,180]),[0,-groove/2,deck]),[0,24,23]);
  cells.forEach((cell,i)=>{
    const glass=m.inner(cell,1.48);
    add(m.slice(glass,p.wall),'Рассеиватель '+(i+1),p.accent,stand(p.wall/2),[(i-3)*5,0,32],true);
  });

  // One connected brass grille keeps all six rays aligned during assembly.
  const border=m.inner(outline,Math.max(.7,rim*.53));
  const sun=m.section(halfCircle(radius+.45));
  const grille=m.subtract(m.subtract(border,windows),sun);
  add(m.slice(grille,1.2),'Канты семи арок и шесть лучей',brass,stand(-front),[0,-62,23]);
  groups.at(-1)[0].seamOffset=-9;
  if(needsJoint(m,groups.at(-1)[0].solid)){
    // Cap the staggered joints at the crown without blocking the window.
    const cap=m.intersect(grille,m.section(rect(24,rim*3,-3,h*.96-rim)));
    add(m.slice(cap,.9),'Замковый кант арки',gold,stand(-front-1.2),[0,-79,24]);
  }
  for(const side of [-1,1]){
    const postHeight=h*.425-w/14;
    const post=m.section(rect(Math.max(1.2,w*.009),postHeight,side*w*2.5/7,postHeight/2));
    add(m.slice(post,1.2),'Крайняя стойка '+(side<0?'слева':'справа'),gold,
      stand(-front-1.2),[side*7,-76,23]);
  }
  const halo=m.subtract(m.section(halfCircle(radius)),m.section(halfCircle(radius*.88)));
  add(m.slice(halo,1.6),'Графитовая дуга солнца',p.body,stand(-front),[0,-78,15]);
  const rings=[.87,.69,.49].map((scale,i)=>{
    const contour=m.section(halfCircle(radius*scale));
    const step=m.slice(contour,.82,i*.8);
    const bevel=m.loft(contour,.42,[.968,.968],i*.8+.8);
    return m.combine([step,bevel]);
  });
  add(m.combine(rings),'Восходящее солнце · три ступени',brass,stand(-front),[0,-88,15]);

  const width=w+7;
  const top=m.round(width,depth,3);
  const slot=m.section(rect(w+.45,front*2+.45));
  const cuts=[m.slice(slot,2.2,1.95)];
  const cableX=length/2-3;
  if(p.wire)cuts.push(m.box(4,depth/2,3.2,cableX,depth/4+rear+3,1));
  for(const side of [-1,1]){
    cuts.push(m.slice(m.round(w*.7,2.8,1.3,0,side*(front+3)),4.4,-.2));
  }
  add(m.clipped(m.slice(top,4),cuts),'Верхняя плита с пазом',p.body,raise(rise),[0,0,0]);
  const belt=m.subtract(m.round(width+1.6,depth+1.6,3.8),m.offset(top,.12));
  const beltSolid=m.clipped(m.slice(belt,1.7),p.wire?[m.box(4,4,2,cableX,depth/2,-.1)]:[]);
  add(beltSolid,'Латунный пояс',gold,raise(rise+2.25),[0,0,9]);

  const shoe=Math.min(10,w*.07);
  const base=m.subtract(top,m.round(width-2*shoe,depth-5,2));
  add(m.slice(base,2),'Нижняя обвязка',p.body,raise(0),[0,0,-29]);
  for(const side of [-1,1]){
    const x=side*(width-shoe-2)/2;
    add(m.slice(m.round(shoe,depth-2,2,x),rise-2),'Торцевая опора',p.body,raise(2),[side*15,0,-16]);
  }
  const span=width-2*shoe-2,archHeight=rise-2;
  const rail=(width,z)=>m.section(rect(width,1.35,0,z));
  const opening=m.round(span-4,archHeight*1.65,archHeight*.69,0,-archHeight*.025);
  const arch=m.subtract(m.section(rect(span,archHeight,0,archHeight/2)),opening);
  function brace(side,center,thickness){
    const curve=Array.from({length:25},(_,i)=>{
      const t=i/24;
      return [side*(center+archHeight*.6*t*t),archHeight*t];
    });
    return m.section([...curve,...curve.reverse().map(([x,z])=>[x-side*thickness,z])]);
  }
  const accents=[];
  for(const side of [-1,1]){
    for(const center of [span*.12,span/2-archHeight*.63]){
      accents.push(brace(side,center,1.45));
    }
  }
  const trim=m.sectionUnion([rail(span,archHeight-.675),...accents]);
  const fascia=m.sectionUnion([arch,trim,rail(span,.675)]);
  const crossbar=m.section(rect(span,1.35,0,archHeight*.51));
  add(m.slice(crossbar,2),'Средняя перемычка',p.body,stand(1,2),[0,0,-14]);
  for(const side of [-1,1]){
    const y=side*(depth/2-2.5);
    add(m.slice(fascia,2.5),'Арочный фасад цоколя',p.body,stand(y+1.25,2),[0,side*21,-14]);
  }
  add(m.slice(trim,1),'Бронзовые распорки',brass,stand(-depth/2+1.25,2),[0,-38,-14]);
  groups.at(-1)[0].seamOffset=-10;
  if(needsJoint(m,beltSolid)){
    const clasp=m.round(20,1.7,.35,0,rise+3.1);
    add(m.slice(clasp,1),'Накладка стыка пояса',brass,stand(-depth/2-.8,0),[0,-45,-6]);
  }
  const led=lineRoute(length,rear+1.2,deck+trackZ,p.wire?[cableX,depth/2,deck-1.5]:null,'на внутренней стороне задней крышки');
  led.vertical=true;
  led.cable=p.wire?[[cableX,rear+1.2,deck+trackZ],[cableX,rear+3.1,deck+trackZ],
    [cableX,rear+3.1,deck-1.5],led.exit]:[];
  return {groups,view,exploded,led,note:'Печатайте рамки и вставки плашмя. Уложите семь рассеивателей в пазовую рамку, закройте её с двух сторон. Приклейте кант, стойки и солнце. Установите веер в паз плиты.'};
}
