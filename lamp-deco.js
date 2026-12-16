import {needsJoint} from './lamp-plates.js';
import {lineRoute} from './lamp-routing.js';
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
  // The stepped shoulders also define the six ray endpoints. Derive
  // both halves from the same three offsets to avoid cumulative drift.
  const breaks=[-.5,-.38,-.246,-.107,.107,.246,.38,.5].map(t=>t*w);
  const crowns=[.38,.565,.765,.965,.765,.565,.38].map(t=>Math.max(22,t*h));
  const springs=[];
  const arches=crowns.map((top,i)=>{
    const x=(breaks[i]+breaks[i+1])/2,r=(breaks[i+1]-breaks[i])/2;
    const rise=Math.min(r,top-17.4);
    springs.push(top-rise);
    return halfCircle(r,x).map(([u,z])=>[u,top-rise+z*rise/r]);
  });
  const outline=m.section([[-w/2,0],...arches.flat(),[w/2,0]]);
  const radius=Math.min(.158*w,.29*h);
  const hub=m.section(halfCircle(radius));
  const valleys=springs.slice(1).map((z,i)=>[breaks[i+1],Math.min(z,springs[i])]);
  const cells=arches.map((arc,i)=>{
    const left=i?[[0,0],valleys[i-1]]:[[-w/2,0]];
    const right=i<6?[valleys[i],[0,0]]:[[w/2,0]];
    return m.subtract(m.section([...left,...arc,...right]),hub);
  });
  return {outline,cells,radius,postX:breaks[6],postHeight:springs[6],crown:crowns[3]};
}

export function decoLamp(m,p){
  const groups=[],view=[],exploded=[];
  const w=p.bottom,h=p.height,depth=Math.max(48,w*.21),panelDepth=20;
  const rise=p.feet?Math.max(11,w*.076):6;
  const deck=rise+4,groove=p.wall+.3,front=groove/2+1.2;
  const rim=Math.max(2.05,w*.0115);
  const {outline,cells,radius,postX,postHeight,crown}=fanSections(m,w,h);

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
  // 20 mm behind it. Print the shallow, wider ledge against the bed.
  const rebate=m.sectionUnion([tab,m.subtract(outline,holes(1.25))]);
  const shell=m.subtract(outline,m.inner(outline,1));
  const spacer=m.combine([m.slice(rebate,groove),m.slice(shell,panelDepth+.05,groove-.05)]);
  add(m.slice(frame,1.2),'Лицевая решётка',p.body,stand(-groove/2),[0,-32,23]);
  const rear=groove/2+panelDepth;
  // A single straight run crosses the cover joints. A flat backing and
  // two raised lips provide a 12 x 5 mm passage, open towards the glass.
  const trackZ=8.6,channel=12;
  const trackLength=w-10,length=trackLength-6,cableX=trackLength/2-3;
  const ledStart=-trackLength/2;
  const coverCuts=[];
  if(p.wire)coverCuts.push(m.move(m.cylinder(2.25,4,-.5),[cableX,trackZ,0]));
  const lips=[-1,1].map(side=>m.box(trackLength,1.15,5.1,0,trackZ+side*(channel+1.15)/2,.9));
  const cover=m.clipped(m.combine([m.slice(outline,1),...lips]),coverCuts);
  add(cover,'Задняя крышка с каналом LED',p.body,stand(rear+1),[0,55,23]);
  add(spacer,'Дистанционная рамка с пазами',p.body,
    solid=>m.move(m.rotate(m.rotate(solid,[90,0,0]),[0,0,180]),[0,-groove/2,deck]),[0,24,23]);
  cells.forEach((cell,i)=>{
    const glass=m.inner(cell,1.48);
    add(m.slice(glass,p.wall),'Рассеиватель '+(i+1),p.accent,stand(p.wall/2),[(i-3)*5,0,32],true);
  });

  // One connected brass grille keeps all six rays aligned during assembly.
  const border=m.inner(outline,Math.max(.85,rim*.53));
  const innerRadius=radius*.934;
  const halo=m.section(halfCircle(innerRadius));
  const posts=[-1,1].map(side=>m.section(rect(Math.max(1.25,w*.008),postHeight,side*postX,postHeight/2)));
  // A continuous brass lip meets every ray at the outer solar ring.
  const grille=m.subtract(m.sectionUnion([m.subtract(border,windows),...posts]),halo);
  add(m.slice(grille,1.2),'Канты семи арок, стойки и шесть лучей',brass,stand(-front),[0,-62,23]);
  groups.at(-1)[0].seamOffset=-9;
  if(needsJoint(groups.at(-1)[0].solid)){
    const cap=m.intersect(grille,m.section(rect(24,rim*3,-3,crown-rim)));
    add(m.slice(cap,.9),'Замковый кант арки',gold,stand(-front-1.2),[0,-79,24]);
  }
  const ring=m.subtract(halo,m.section(halfCircle(radius*.88)));
  add(m.slice(ring,1.4),'Графитовая дуга солнца',p.body,stand(-front),[0,-78,15]);
  const rings=[.88,.705,.515].map((scale,i)=>{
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
  if(p.wire)cuts.push(m.box(4.6,depth/2,3.2,cableX,depth/4+rear+1.2,1));
  for(const side of [-1,1]){
    cuts.push(m.slice(m.round(w*.7,2.8,1.3,0,side*(front+3)),4.4,-.2));
  }
  // Preserve the channel, socket and edge flange; thin the unused ledges.
  const inset=front+5;
  for(const side of [-1,1]){
    const span=depth/2-inset-1.6;
    cuts.push(m.slice(m.round(w-24,span,1,0,side*(inset+span/2)),3,1.2));
  }
  add(m.clipped(m.slice(top,4),cuts),'Верхняя плита с пазом',p.body,raise(rise),[0,0,0]);
  const belt=m.subtract(m.round(width+3,depth+3,4.5),m.offset(top,.12));
  const beltSolid=m.clipped(m.slice(belt,2.5),p.wire?[m.box(4.6,5,3,cableX,depth/2,-.1)]:[]);
  add(beltSolid,'Латунный пояс',gold,raise(rise+1.5),[0,0,9]);

  const shoe=Math.min(13,w*.073);
  const base=m.subtract(top,m.round(width-2*shoe,depth-5,2));
  add(m.slice(base,2),'Нижняя обвязка',p.body,raise(0),[0,0,-29]);
  const span=width-2*shoe-2,archHeight=rise-2;
  for(const side of [-1,1]){
    const x=side*(span+shoe)/2;
    for(const end of [-1,1]){
      const pillar=m.round(shoe,depth*.23,Math.min(2,shoe*.35),x,end*(depth*.385-1));
      add(m.slice(m.subtract(pillar,m.inner(pillar,1.2)),archHeight),'Угловая опора',p.body,raise(2),[side*15,end*7,-16]);
    }
  }
  const rail=(width,z)=>m.section(rect(width,1.35,0,z));
  const upper=rail(span,archHeight-.675);
  const lower=rail(span,.675);
  // Mirror the same smooth S-curve at both shoulders and under the sun.
  const run=Math.min(archHeight*.64,span*.066);
  const anchors=[Math.min(radius*.65,span*.12),span/2-run-1];
  function brace(side,center,thickness){
    const curve=Array.from({length:33},(_,i)=>{
      const t=i/32;
      return [side*(center+run*t*t*(3-2*t)),archHeight*t];
    });
    return m.section([...curve,...curve.reverse().map(([x,z])=>[x-side*thickness,z])]);
  }
  const braces=t=>anchors.flatMap(x=>[-1,1].map(side=>brace(side,x,t)));
  const openingWidth=2*anchors[1],archTop=archHeight*.58;
  const arch=m.subtract(m.section(rect(openingWidth,archTop,0,archTop/2)),
    m.round(openingWidth-3,2*(archTop-1.35),Math.min(archTop*.78,run),0,0));
  const trim=m.sectionUnion([upper,...braces(1.25)]);
  const fascia=m.sectionUnion([upper,lower,arch,...braces(Math.max(1.9,Math.min(3.2,w*.016)))]);
  for(const side of [-1,1]){
    const y=side*(depth/2-2.5);
    add(m.slice(fascia,1.2),'Арочный фасад цоколя',p.body,stand(y+.6,2),[0,side*21,-14]);
  }
  add(m.slice(trim,1),'Бронзовые распорки',brass,stand(-depth/2+1.9,2),[0,-38,-14]);
  groups.at(-1)[0].seamOffset=-10;
  if(needsJoint(beltSolid)){
    const clasp=m.round(20,2.5,.35,0,rise+2.75);
    add(m.slice(clasp,1),'Накладка стыка пояса',brass,stand(-depth/2-1.5,0),[0,-45,-6]);
  }
  const led=lineRoute(length,rear,deck+trackZ,p.wire?[cableX,depth/2+1.5,deck-1.5]:null,
    'на задней крышке одним куском до '+length+' мм без резки и пайки. Начните справа у выхода провода');
  led.points=[[ledStart+length,rear,deck+trackZ],[ledStart,rear,deck+trackZ]];
  led.vertical=true;
  led.width=channel;
  led.depth=5;
  if(p.wire)led.cable=[led.points[0],[cableX,rear,deck+trackZ],
    [cableX,rear+5,deck+trackZ],[cableX,rear+5,deck-1.5],led.exit];
  return {groups,view,exploded,led,note:'Печатайте рамки и вставки плашмя. Уложите семь рассеивателей в пазовую рамку, закройте её с двух сторон. Приклейте кант, стойки и солнце. Установите веер в паз плиты.'};
}
