import {rect,circle,single,tau} from './workshop-solid.js';
import {emblemContours} from './chevron-emblems.js';

const compass=(n,r,inner=r)=>Array.from({length:n},(_,i)=>{
  const t=tau*i/n+Math.PI/2, level=i%2?inner:r;
  return [Math.cos(t)*level,Math.sin(t)*level];
});

export function stand(m,p){
  const tilt=p.angle*Math.PI/180, w=p.width;
  const h=p.style==='game'?38:49;
  const back=6+(h-8)/Math.tan(tilt), depth=back+11;
  const side=[[-15,0],[depth,0],[depth,3],[back+4.2,h],[back,h],
    [6,8],[-9,8],[-10,13],[-14,13],[-15,10]];
  if(p.style==='fold'){
    const beam=m.profile(side,5);
    const second=m.move(beam,[7,0,0]);
    const crossBar=m.box(w,17,4);
    const slots=[1,-1].map(s=>m.box(5.35,8.4,4.2,s*(w/2-9),4.6,-.1));
    if(p.cable) slots.push(m.box(12,5,4.2,0,7.2,-.1));
    const label=m.text(p.label,w-14,4.8,0,-3.3);
    return {groups:[single(beam,'Левая боковина',p.body),single(second,'Правая боковина',p.body),
      m.tint(m.clipped(crossBar,slots),label,'Съёмная поперечина',p.body,p.accent,4)],
      note:'Боковины соединяются поперечиной через пазы и разбираются для перевозки.'};
  }
  let body=m.profile(side,w);
  const cuts=[];
  if(p.cable) cuts.push(m.box(12,18,h+1,0,-13,-.1));
  if(p.style==='game'){
    // Recesses between the two supports leave room for the controller grip.
    cuts.push(m.box(w*.35,15,h+1,0,-3,3));
  }
  body=m.clipped(body,cuts);
  if(!p.label.trim()) return {groups:[single(body,'Подставка',p.body)]};
  // Place the lettering on a real flat area of the base or on the rear edge.
  const plate=m.slice(m.round(w,11,2,0,depth+2),3.7);
  const text=m.text(p.label,w-6,5,0,depth+4.4);
  return {groups:[m.tint(m.combine([body,plate]),text,'Подставка',p.body,p.accent,3.7)]};
}

function tagOutline(m,p){
  const w=p.width/2,h=p.height/2;
  if(p.style==='shield') return m.section([[0,-h],[w*.73,-h*.64],[w,h*.20],
    [w,h*.78],[w*.76,h],[-w*.76,h],[-w,h*.78],[-w,h*.2],[-w*.73,-h*.64]]);
  if(p.style==='oval') return m.section(circle(w).map(([x,y])=>[x,y*h/w]));
  return m.round(p.width,p.height,5);
}

export function dogtag(m,p){
  const original=tagOutline(m,p), w=p.width, h=p.height;
  const eyeX=-w/2-2;
  const outline=p.eye?m.sectionUnion([original,m.disk(5.3,eyeX,0)]):original;
  const base=p.eye?m.subtract(outline,m.disk(2.15,eyeX,0)):outline;
  const safe=m.inner(original,2);
  const icon=p.icon!=='none';
  const lines=[p.line1,p.line2,p.line3].filter(line=>line.trim());
  const spacing=h*.68/Math.max(1,lines.length);
  const textParts=lines.map((line,i)=>m.intersect(safe,m.text(line,w*(icon?.65:.85),
    Math.min(7,spacing*.66),icon?-w*.08:0,(lines.length/2-i-.5)*spacing+h*.05)));
  const art=textParts.length?m.sectionUnion(textParts):m.make([]);
  const groups=m.tint(m.slice(base,2.4),art,'Жетон',p.body,p.accent,2.4);
  if(icon){
    const shapes=emblemContours(p.icon).flatMap(symbol=>symbol.groups).map(group=>m.make(group.map(loop=>
      loop.map(([x,y])=>[x*h*.36+w*.35,y*h*.36+h*.05]))));
    if(shapes.length){
      const shape=m.subtract(m.intersect(safe,m.sectionUnion(shapes)),art);
      if(!shape.isEmpty()) groups.push({solid:m.slice(shape,.6,2.4),name:'Иконка',color:p.accent});
    }
  }
  return {groups:[groups]};
}

export function deskBadge(m,p,letters){
  const w=p.width,h=p.height,outline=m.round(w,h,3);
  const qr=p.style==='tent'&&p.qr, qrSize=Math.min(h*.68,w*.28);
  const textWidth=letters.flat(2).reduce((max,[x])=>Math.max(max,2*Math.abs(x)),0);
  const scale=Math.min(1,w*(qr?.59:.88)/(textWidth||1));
  const title=m.make(letters.flat().map(loop=>loop.map(([x,y])=>[x*scale+(qr?-w*.14:0),y*scale])));
  if(p.style==='badge'){
    const pocket=p.mount==='magnet'?m.disk(4.15):m.round(Math.min(w-6,25.6),4.4,1.3);
    const face=m.slice(outline,1.25,2.1);
    const base=p.mount==='none'?m.slice(outline,3.35):m.combine([face,m.slice(m.subtract(outline,pocket),2.1)]);
    const inlay=m.intersect(title,m.inner(outline,1.5));
    // With a recess, put the design face on the bed and use two flush materials.
    if(p.mount!=='none'){
      const bottom=m.clipped(base,[m.slice(inlay,.63,2.75)]);
      const print=solid=>m.move(m.rotate(solid,[180,0,0]),[0,0,3.35]);
      const pieces=single(print(bottom),'Бейдж с нишей',p.body);
      if(!inlay.isEmpty()) pieces.push({solid:print(m.slice(inlay,.60,2.75)),name:'Инлей',color:p.accent});
      return {groups:[pieces],note:'Бейдж с утопленной нишей печатается лицом вниз.'};
    }
    return {groups:[m.tint(base,inlay,'Бейдж',p.body,p.accent,3.35)]};
  }
  const qrX=w*.32;
  const mark=qr?m.subtract(m.round(qrSize,qrSize,1.2,qrX),m.round(qrSize-1.6,qrSize-1.6,.6,qrX)):null;
  const plate=m.tint(m.slice(outline,2),qr?m.sectionUnion([title,mark]):title,'Лицевая пластина',p.body,p.accent,2);
  const rise=h*.72, d=h*.65;
  const frame=m.profile([[-d/2-4,0],[d/2,0],[1.5,rise],[0,rise],[-d/2,4],
    [-d/2-3,4],[-d/2-4,3]],w);
  return {groups:[single(frame,'Призма с нижней полкой',p.body),plate],
    note:'Лицевая пластина ставится на нижнюю полку призмы. Поле QR рассчитано под наклейку.'};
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
  const inside=m.inner(outline,1.05),stamp=m.inner(outline,1.55);
  if(inside.isEmpty()||stamp.isEmpty()) throw new Error('Контур слишком тонкий для вырубки и штампа.');
  const razor=m.slice(m.subtract(outline,inside),p.rise-1.7,1.7);
  const handle=m.slice(m.subtract(m.offset(outline,2.2),inside),1.75);
  const cutter=m.combine([handle,razor]);
  const face=m.slice(stamp,2.6);
  const coords=m.text(p.label,w*.60,w*.17);
  // Mirror the paths so the imprint on dough reads normally.
  const text=m.keep(coords.mirror([1,0]));
  const art=m.intersect(m.inner(stamp,.65),text);
  const knob=m.combine([m.cylinder(11,2),m.cylinder(5,6,1.95),m.cylinder(5,4,7.9,8)]);
  return {groups:[single(cutter,'Вырубка с бортиком',p.body),m.tint(face,art,'Рабочая пластина штампа',p.body,p.accent,2.6,1.2),
    single(knob,'Ручка штампа',p.body)],
    note:'Ручка печатается отдельно и приклеивается к обратной стороне штампа.'};
}
