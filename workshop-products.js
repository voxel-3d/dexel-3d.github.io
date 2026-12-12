import {rect,circle,single,tau} from './workshop-solid.js';
import {makeLetterLayout} from './sign-geometry.js';

const compass=(n,r,inner=r)=>Array.from({length:n},(_,i)=>{
  const t=tau*i/n+Math.PI/2, level=i%2?inner:r;
  return [Math.cos(t)*level,Math.sin(t)*level];
});

export function stand(m,p){
  const angle=p.angle*Math.PI/180, w=p.width,t=p.wall,h=p.back;
  const front=-p.device-7, back=(h-5)/Math.tan(angle), end=back+12;
  const opening=Math.min(13,w*.25);
  const title=m.text(p.label,w-8,3.2,0,end+2.4);
  const side=solid=>m.rotate(solid,[0,90,0]);
  if(p.style==='fold'){
    const floor=m.box(w,end-front+5,t,0,(end+front-5)/2);
    const y=2,seat=.35;
    const support=m.profile([[y-4,t-.08],[y+9,t-.08],[y+7,t+9],[y-4,t+6]],w*.65);
    const channel=m.profile([[y-t/2-seat,t-.03],[y+t/2+seat,t-.03],
      [y+t/2+seat+14/Math.tan(angle),14],[y-t/2-seat+14/Math.tan(angle),14]],w*.60);
    const cuts=[channel];
    if(p.cable) cuts.push(m.box(opening,8,t+.3,0,front-.3,-.15));
    const base=m.clipped(m.combine([floor,support]),cuts);
    const label=m.text(p.label,w-8,3.8,0,end-3.2);
    const decorated=m.tint(base,label,'Площадка с наклонным пазом',p.body,p.accent,t);
    const length=h/Math.sin(angle), tongue=w*.52;
    const panel=m.combine([
      m.slice(m.round(w,length,2,0,length/2+4),t),
      m.box(tongue,5,t,0,2,0)
    ]);
    const cut=m.slice(m.round(w*.61,length*.59,2,0,length*.55+4),t+.4,-.2);
    const backrest=p.windows?m.clipped(panel,[cut]):panel;
    const backrestName='Съёмная спинка с язычком';
    const mounted=m.move(m.rotate(backrest,[p.angle,0,0]),[0,y,t]);
    return {groups:[decorated,single(backrest,backrestName,p.body)],
      view:[...decorated,...single(mounted,backrestName,p.body)],note:'Спинка вставляется язычком в наклонный паз площадки.'};
  }
  const ledge=front+(p.style==='game'?p.device*.55:p.device);
  const panel=[[0,t-.06],[t,t-.06],[back+t,h],[back,h]];
  const brace=[[end-t,t-.1],[end,t-.1],[back+t,h-.1],[back,h-.1]];
  const base=m.box(w,end-front+6,t,0,(front+end+6)/2);
  const stop=m.profile([[front,t-.08],[ledge,t-.08],[ledge,t+1.6],[front+t,t+1.6],[front+t,t+7],[front,t+7]],w);
  let frame=m.combine([base,m.profile(panel,w),m.profile(brace,w),stop]);
  const cuts=[];
  if(p.cable) cuts.push(m.box(opening,2*(ledge-front)+10,t+8,0,front,-.1));
  if(p.style==='game') cuts.push(m.box(w*.35,7,t+7,0,front+4,t+.02));
  if(p.windows){
    const radius=Math.min(w*.22,h*.156);
    for(const z of [h*.36,h*.75]){
      const diamond=[[-radius,z],[0,z+radius],[radius,z],[0,z-radius]];
      cuts.push(m.rotate(m.profile(diamond,end+18),[0,0,90]));
    }
  }
  frame=m.clipped(frame,cuts);
  const upright=m.tint(frame,title,'Подставка',p.body,p.accent,t);
  // A continuous cross section may be printed on its side. With recessed
  // graphics and cable notches the base-down pose avoids re-entrant ceilings.
  const print=p.cable||p.label.trim()||p.style==='game'?upright:
    upright.map(part=>({...part,solid:side(part.solid)}));
  return {groups:[print],view:upright,note:print===upright?'Раскладка основанием вниз сохраняет вырез и рельеф.':'Деталь разложена на боковой грани.'};
}

function tagOutline(m,p){
  const w=p.width/2,h=p.height/2;
  if(p.style==='shield') return m.section([[0,-h],[w*.73,-h*.64],[w,h*.20],
    [w,h*.78],[w*.76,h],[-w*.76,h],[-w,h*.78],[-w,h*.2],[-w*.73,-h*.64]]);
  if(p.style==='oval') return m.section(circle(w).map(([x,y])=>[x,y*h/w]));
  return m.round(p.width,p.height,5);
}

export async function badgeArtwork(params){
  const lines=[params.label,params.role].filter(value=>value.trim());
  return Promise.all(lines.map(async (text,index)=>(await makeLetterLayout({
    text,font:params.font,height:params.height*(lines.length===1?.40:index===0?.34:.24),spacing:.55
  })).letters));
}

export function deskBadge(m,p,lines){
  const w=p.width,h=p.height,outline=m.round(w,h,p.radius);
  const qr=p.style==='tent'&&p.qr, qrSize=Math.min(h*.60,w*.24);
  const captions=lines.map((letters,i)=>{
    const textWidth=letters.flat(2).reduce((max,[x])=>Math.max(max,2*Math.abs(x)),0);
    const scale=Math.min(1,w*(qr?.53:.84)/(textWidth||1));
    const center=lines.length===2?(i?-h*.19:h*.18):0;
    return m.make(letters.flat().map(loop=>loop.map(([x,y])=>[x*scale+(qr?-w*.14:0),y*scale+center])));
  });
  const border=p.border?m.subtract(m.inner(outline,1),m.inner(outline,2.1)):null;
  const art=m.sectionUnion([...captions,...(border?[border]:[])]);
  if(p.style==='badge'){
    const isMag=p.mount.startsWith('magnet'),isPin=p.mount.startsWith('pin');
    const t=isMag||isPin?3.5:2.6;
    let shape=outline;
    if(p.mount==='loop'){
      const tab=m.round(14,11,2,0,h/2+3.1);
      const slot=m.round(9,3.4,1.5,0,h/2+5.25);
      shape=m.subtract(m.sectionUnion([outline,tab]),slot);
    }
    const pockets=[];
    if(isMag){
      const size=+p.mount.slice(6);
      if(w<size*2+9) throw new Error('Для двух магнитов увеличьте ширину бейджа.');
      const x=Math.min(w*.25,w/2-size/2-2);
      for(const sign of [-1,1]) pockets.push(m.disk(size/2+.18,x*sign));
    }else if(isPin){
      const pin=+p.mount.slice(3);
      if(w<pin+5) throw new Error('Для выбранной булавки увеличьте ширину бейджа.');
      pockets.push(m.round(pin+.5,pin===25?5.4:6.4,.65));
    }
    const face=m.slice(shape,t);
    const body=m.clipped(face,pockets.map(pocket=>m.slice(pocket,2.15+.1,-.1)));
    const safeArt=m.intersect(art,m.inner(outline,.5));
    const raised=m.tint(body,safeArt,'Бейдж',p.body,p.accent,t);
    if(!pockets.length) return {groups:[raised],view:raised};
    // Keep the recesses open upward on the print bed. The face is a flush inlay.
    const inset=.58;
    const inlay=m.slice(safeArt,inset,t-inset);
    const base=m.clipped(body,[m.slice(safeArt,inset+.08,t-inset)]);
    const print=solid=>m.move(m.rotate(solid,[180,0,0]),[0,0,t]);
    return {groups:[[...single(print(base),'Бейдж с нишей',p.body),
      ...(safeArt.isEmpty()?[]:single(print(inlay),'Инлей',p.accent))]],
      view:[...single(base,'Бейдж',p.body),...(safeArt.isEmpty()?[]:single(inlay,'Инлей',p.accent))],
      note:'Ниши открыты вверх при печати. На лицевой стороне — цветной инлей в 3MF.'};
  }
  const qrX=w*.32;
  const mark=qr?m.subtract(m.round(qrSize,qrSize,1.2,qrX),m.round(qrSize-1.6,qrSize-1.6,.6,qrX)):null;
  const plate=m.tint(m.slice(outline,2),mark?m.sectionUnion([art,mark]):art,'Лицевая пластина',p.body,p.accent,2);
  const run=h*.60, rise=Math.sqrt(h*h-run*run), t=2;
  const front=-run*.67, rear=run*.65, ridge=front+run;
  const slope=Math.atan2(rise,run), tilt=slope*180/Math.PI;
  const rearRun=rear-ridge;
  const leftInner=front+t/Math.sin(slope);
  const rightInner=rear-t*Math.hypot(rearRun,rise)/rise;
  const peak=rise*(rightInner-leftInner)/(rear-front);
  const apex=leftInner+run*peak/rise;
  const shell=m.section([[front,0],[ridge,rise],[rear,0],[rightInner,0],[apex,peak],[leftInner,0]]);
  const ledge=m.section([[front-5,0],[front+.25,0],[front+2.2,2.4],[front-2.85,2.4],
    [front-3.85,3.8],[front-5,3.8]]);
  const frame=m.move(m.rotate(m.slice(m.sectionUnion([shell,ledge]),w),[90,0,90]),[-w/2,0,0]);
  const normal=[-Math.sin(slope),Math.cos(slope)];
  const assembled=plate.map(part=>({...part,solid:m.move(m.rotate(part.solid,[tilt,0,0]),
    [0,front+run/2+normal[0]*.05,rise/2+normal[1]*.05])}));
  return {groups:[single(m.rotate(frame,[0,90,0]),'Полая призма, стенка 2 мм',p.body),plate],
    view:[...single(frame,'Призма',p.body),...assembled],
    note:qr?'Поле QR рассчитано под наклейку. Полый корпус печатается на торце.':'Полый корпус печатается на торце, лицевая пластина — плашмя.'};

}

function cookieOutline(m,p,svg){
  const r=p.width/2;
  if(svg){
    const contour=m.sectionUnion(svg.map(group=>m.make(group.map(loop=>loop.map(([x,y])=>[x*p.width,y*p.width])))));
    const parts=contour.decompose();
    parts.forEach(m.keep);
    if(parts.length!==1) throw new Error('В SVG нужен единый замкнутый внешний контур.');
    return contour;
  }
  if(p.style==='heart'){
    const heart=Array.from({length:100},(_,i)=>{
      const t=tau*i/100;
      return [r*Math.sin(t)**3,(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))*r/16];
    });
    return m.section(heart);
  }
  if(p.style==='star') return m.section(compass(10,r,r*.57));
  if(p.style==='hex') return m.section(compass(6,r));
  if(p.style==='shield') return tagOutline(m,{style:'shield',width:p.width,height:p.width});
  return m.disk(r);
}

export function cookie(m,p,svg){
  const outline=cookieOutline(m,p,svg), w=p.width;
  const inside=m.inner(outline,p.edge),stamp=m.inner(outline,1.55);
  if(inside.isEmpty()||stamp.isEmpty()) throw new Error('Контур слишком тонкий для вырубки и штампа.');
  const razor=m.slice(m.subtract(outline,inside),p.rise-1.7,1.7);
  const handle=m.slice(m.subtract(m.offset(outline,p.rim),inside),1.75);
  const cutter=m.combine([handle,razor]);
  const thickness=4.2;
  const reverseSeat=m.profile([[-1.85,-.06],[1.85,-.06],[0,2.02]],10.4);
  const face=m.clipped(m.slice(stamp,thickness),[reverseSeat]);
  const coords=m.text(p.label,w*.60,w*.17);
  // Mirror the paths so the imprint on dough reads normally.
  const text=m.keep(coords.mirror([1,0]));
  const art=m.intersect(m.inner(stamp,.65),text);
  const tongue=m.profile([[-1.65,9.3],[1.65,9.3],[0,11.12]],9.85);
  const knob=m.combine([m.cylinder(8.3,3.8,0,4.7),m.cylinder(4.7,4.4,3.75),m.cylinder(4.7,1.3,8.07,5.35),tongue]);
  const printing=m.tint(face,art,'Рабочая пластина штампа',p.body,p.accent,thickness,p.relief);
  const x=p.width*.63+p.rim;
  const view=[...single(m.move(cutter,[-x,0,0]),'Вырубка',p.body),
    ...printing.map(part=>({...part,solid:m.move(part.solid,[0,0,9.15])})),
    ...single(knob,'Ручка штампа',p.body)];
  return {groups:[single(cutter,'Вырубка с бортиком',p.body),printing,single(knob,'Ручка штампа',p.body)],view,
    note:'Ручка печатается отдельно и приклеивается к обратной стороне штампа.'};
}
