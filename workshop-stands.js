import {single,rect} from './workshop-solid.js';
import {thread} from './workshop-storage.js';
import {stand} from './workshop-products.js';

const radians=degrees=>degrees*Math.PI/180;

function saddle(m,p){
  const half=Math.min(p.radius*.61,p.span*.54);
  const top=Array.from({length:29},(_,i)=>{
    const y=half*(i/14-1);
    return [y,8+Math.sqrt(p.radius*p.radius-y*y)-p.radius];
  });
  const shell=top.map(([y,z])=>[y,z-p.wall]);
  // The slot runs across the printed profile, leaving both ends open.
  const inside=shell.filter(([y])=>Math.abs(y)>3);
  const mid=inside.findIndex(([y])=>y>0);
  inside.splice(mid,0,[-3,4],[-2.9,6.4],[2.9,6.4],[3,4]);
  return m.profile([...inside,...top.slice().reverse()],p.span);
}

function laySide(m,solid){
  return m.rotate(solid,[0,90,0]);
}
function fromFlat(m,solid){
  return m.rotate(solid,[90,0,0]);
}

export function headphoneStand(m,p,art,wasm){
  const t=p.wall;
  const rest=saddle(m,p);
  const groups=[single(laySide(m,rest),'Дуга оголовья',p.accent)];
  const view=[];
  const mountRest=(x,y,z)=>view.push(...single(m.move(rest,[x,y,z]),'Дуга оголовья',p.accent));

  if(p.style==='desk'){
    const baseWidth=Math.max(102,p.span+30), baseDepth=p.tray?121:91;
    const foot=m.round(baseWidth,baseDepth,5);
    const t0=t+1.6, postY=5;
    const low=m.section(rect(28.55,baseDepth/2-postY+4,0,(baseDepth/2+postY-4)/2));
    const keyhole=m.loft(low,t0+.35,[24/28.55,1],-.13);
    const walls=p.tray?[m.slice(m.subtract(foot,m.inner(foot,t)),4,t0-.06)]:[];
    const rearChannel=m.box(24.4,baseDepth/2-postY+4,4.2,0,(baseDepth/2+postY-4)/2,t0-.08);
    const base=m.clipped(m.combine([m.slice(foot,t0),...walls]),[keyhole,...(p.tray?[rearChannel]:[])]);
    const profile=m.section([[-14,-t0],[-11.8,0],[-16,9],[-10,p.height-5],
      [-7.3,p.height-5],[-7.3,p.height+2],[7.3,p.height+2],[7.3,p.height-5],[10,p.height-5],
      [16,9],[11.8,0],[14,-t0]]);
    const window=m.section([[-8,17],[0,9],[8,17],[5,p.height-18],[0,p.height-13],[-5,p.height-18]]);
    const cableSlot=m.round(7,11,2,13,p.height*.41);
    const hook=p.hook?m.subtract(m.round(13,17,2,13,p.height*.41),cableSlot):null;
    const stem=m.slice(m.subtract(hook?m.sectionUnion([profile,hook]):profile,window),4.4,-2.2);
    const upright=m.move(fromFlat(m,stem),[0,postY,t0]);
    groups.unshift(single(base,'Основание с пазом',p.body),single(stem,'Стойка с ласточкиным хвостом',p.body));
    view.push(...single(base,'Основание',p.body),...single(upright,'Стойка',p.body));
    mountRest(0,postY,t0+p.height-4.3);
    return {groups,view,note:'Задвиньте стойку сзади в ласточкин хвост базы. Дуга надевается на верхний язычок.'};
  }

  if(p.style==='clamp'){
    const clear=p.table+1.15, width=Math.max(34,p.span*.69), reach=43;
    const screwMode=p.fix==='screw';
    const foot=8, top=5.4, frame=t*2.35;
    const frameOutline=m.section([[-reach,-foot],[-reach,0],[-t,0],[-t,clear],[-reach,clear],[-reach,clear+top],
      [t,clear+top],[t,-foot]]);
    const cable=p.hook?m.section([[t-.1,clear*.40],[t+8,clear*.53],[t+10,clear*.68],
      [t+13,clear*.68],[t+10,clear*.49],[t-.1,clear*.33]]):null;
    const keyWidth=9, keyY=-26;
    const cut=m.make([rect(17.5,4.9,keyY,-1.62),rect(9.4,3.8,-12,clear+4.4)]);
    const outline=m.subtract(cable?m.sectionUnion([frameOutline,cable]):frameOutline,cut);
    const cheek=m.slice(outline,frame,-frame/2);
    const cfg={r:4.85,pitch:4.4};
    const padWidth=width+frame*2;
    const plate=m.slice(m.round(padWidth,17,1.3),4);
    const ports=[];
    if(screwMode){
      ports.push(m.cylinder(cfg.r+.25,foot+2,-.4),
        thread(m,wasm,cfg.r+.28,1.03,foot+2,cfg.pitch,.05,.16));
    }else if(p.fix==='screws'){
      for(const x of [-width*.28,width*.28]) ports.push(m.move(m.cylinder(2.15,foot+1,-.2),[x,0,0]));
    }
    const pad=m.clipped(plate,ports);
    const topBar=m.box(padWidth,keyWidth,2.9);
    for(const x of [-width/2,width/2]){
      groups.push(single(cheek,'Боковина скобы',p.body));
      view.push(...single(m.move(m.rotate(fromFlat(m,cheek),[0,0,90]),[x,0,0]),'Боковина',p.body));
    }
    groups.push(single(pad,screwMode?'Гайка-мостик':'Нижняя площадка',p.body),single(topBar,'Мостик оголовья',p.accent));
    view.push(...single(m.move(pad,[0,keyY,-4.05]),'Нижняя площадка',p.body),
      ...single(m.move(topBar,[0,-12,clear+2.56]),'Мостик оголовья',p.accent));
    mountRest(0,-12,clear+top-3.9);
    if(screwMode){
      const shaft=m.combine([m.cylinder(cfg.r,23,3.8),m.cylinder(10,4),
        thread(m,wasm,cfg.r,.82,18,cfg.pitch,6)]);
      groups.push(single(shaft,'Прижимной винт',p.accent));
      view.push(...single(m.move(shaft,[0,keyY,-20]),'Винт',p.accent));
    }
    return {groups,view,note:screwMode?'Сдвиньте боковины на мостики и заверните винт в нижнюю площадку.':'Выберите площадку под скотч или саморезы.'};
  }

  const width=Math.max(50,p.span*.73), z=47;
  const outline=m.section([[0,0],[0,z],[-t,z],[-t,11],[-33,34],[-52,34],[-52,31],[-34,31],[-t,5],[-t,0]]);
  const wire=m.section([[-20,18],[-13,11],[-10,11],[-10,16],[-13,16],[-17,22]]);
  const tabs=[6,36].map(z=>m.round(t+.6,7.55,.65,t*.23,z));
  const arm=m.sectionUnion([outline,...tabs,...(p.hook?[wire]:[])]);
  const bracket=m.slice(arm,t*3,-t*1.5);
  const posed=m.move(m.rotate(fromFlat(m,bracket),[0,0,90]),[0,-t-.16,0]);
  const mount=m.round(width,47,3,0,23.5);
  const slots=[m.round(t*3+.4,8,.8,0,36),m.round(t*3+.4,8,.8,0,6)];
  const pegs=[-20,20];
  if(p.style==='wall'&&p.fix!=='tape'){
    for(const x of pegs) slots.push(m.disk(2.25,x,37));
  }else if(p.style==='skadis'){
    for(const x of pegs) slots.push(m.round(4.85,5.1,.4,x,32));
  }
  const plate=m.slice(m.subtract(mount,m.sectionUnion(slots)),t);
  groups.push(single(bracket,'Настенный кронштейн',p.body),single(plate,'Монтажная пластина',p.body));
  view.push(...single(posed,'Кронштейн',p.body),...single(fromFlat(m,plate),'Монтажная пластина',p.body));
  if(p.style==='skadis'){
    const peg=m.slice(m.section([[-.1,29],[6,29],[6,36],[4.3,36],[4.3,34],[-.1,34]]),4.55,-2.275);
    for(const x of pegs){
      groups.push(single(peg,'Зацеп Skadis',p.accent));
      view.push(...single(m.move(m.rotate(fromFlat(m,peg),[0,0,90]),[x,0,0]),'Зацеп Skadis',p.accent));
    }
  }
  mountRest(0,-47-t,30.1);
  return {groups,view,note:p.style==='skadis'?'Два съёмных зацепа с шагом 40 мм.':'Монтажная пластина под скотч или саморезы.'};
}

function triangleSupport(m,d,rise,t,lip=0){
  const width=d/2;
  const form=m.section([[-width,0],[width,0],[width,rise],[-width,lip]]);
  const opening=m.inner(form,t*2);
  return opening.isEmpty()?form:m.subtract(form,opening);
}

function framedRack(m,p){
  const laptop=p.style==='laptop',monitor=p.style==='monitor';
  const w=p.width,d=p.depth,t=p.wall;
  const tilt=laptop?p.laptopAngle:p.speakerAngle;
  const rise=monitor?p.monitorHeight:Math.tan(radians(tilt))*d+Math.max(7,t*2);
  const groups=[],view=[];
  const frameWidth=Math.min(9,t*3),bed=monitor?p.monitorBed:245;
  const parts=Math.ceil(w/bed), span=w/parts;
  const crossX=Array.from({length:parts+1},(_,i)=>-w/2+frameWidth/2+(w-frameWidth)*i/parts);
  let frameShape;
  if(monitor){
    const outer=m.section([[-d/2,0],[d/2,0],[d/2-7,rise],[7-d/2,rise]]);
    const opening=m.inner(outer,2.25*t);
    const webs=m.make([rect(t*2.7,rise,0,rise/2),
      [[-d*.39,2],[-d*.35,2],[d*.30,rise-2],[d*.27,rise-2]],
      [[d*.39,2],[d*.35,2],[-d*.30,rise-2],[-d*.27,rise-2]].reverse()]);
    frameShape=m.sectionUnion([m.subtract(outer,opening),m.intersect(webs,outer)]);
  }else{
    frameShape=triangleSupport(m,d,rise,t,7);
    if(p.lip){
      const toe=m.round(p.device*.58,8,1.8,-d/2+1,9);
      frameShape=m.sectionUnion([frameShape,toe]);
    }
  }
  const socketLength=10, keys=monitor?[-d*.31,d*.31]:[-d*.32,d*.30];
  const supportSlots=keys.map(y=>{
    const height=monitor?rise:7+(rise-7)*(y+d/2)/d;
    return rect(socketLength+.4,5.4,y,height-1.05);
  });
  const frame=m.slice(m.subtract(frameShape,m.make(supportSlots)),frameWidth);
  for(const x of crossX){
    const body=m.move(m.rotate(m.rotate(frame,[90,0,0]),[0,0,90]),[x+frameWidth/2,0,0]);
    groups.push(single(frame,'Ферменная опора',p.body));
    view.push(...single(body,'Ферменная опора',p.body));
  }
  for(let i=0;i<parts;i++){
    const clipWidth=span+.15, x=-w/2+span*(i+.5);
    for(const y of keys){
      const h=monitor?rise:7+(rise-7)*(y+d/2)/d;
      const cross=m.box(clipWidth,10,3);
      groups.push(single(cross,'Поперечина в паз',p.accent));
      view.push(...single(m.move(cross,[x,y,h-3]),'Поперечина в паз',p.accent));
    }
    if(monitor){
      const deck=m.round(clipWidth,d-4,2.2);
      const rim=m.subtract(deck,m.inner(deck,t));
      const ribs=[-.24,0,.24].map(offset=>m.box(clipWidth-3,t,4,0,d*offset,t-.04));
      const pane=m.combine([m.slice(deck,t),m.slice(rim,4,t-.04),...ribs]);
      groups.push(single(pane,'Облегчённая полка',p.accent));
      view.push(...single(m.move(m.rotate(pane,[180,0,0]),[x,0,rise+4+t]),'Полка',p.accent));
    }
  }
  return {groups,view,note:monitor&&parts>1?'Полка разделена на '+parts+' секции для выбранного стола. Соедините их на общей средней опоре.':
    'Поперечины вставляются в верхние пазы боковых рам.'};
}

function rollers(m,p){
  const width=p.spoolWidth,space=width+7;
  const metal=p.bearing==='metal',height=22,t=p.wall;
  const axle=metal?3.92:3.85;
  const coreRadius=metal?13:10.4;
  const hole=metal?11.04:axle+.20;
  const foot=m.round(space+17,86,4);
  const keys=[-space/2,space/2].flatMap(x=>[-33,33].map(y=>m.round(4.5,10.4,.4,x,y)));
  const floor=m.slice(m.subtract(foot,m.sectionUnion([m.round(space-4,25,3),...keys])),t);
  const mount=m.combine([m.profile([[-41,t-.04],[-41,14],[-30,height+6],[30,height+6],[41,14],[41,t-.04]],4.2),
    ...[-33,33].map(y=>m.box(4.2,9.95,t,0,y,0))]);
  const cuts=[-27,27].map(y=>m.move(m.rotate(m.cylinder(axle+.16,6,-3),[0,90,0]),[0,y,height]));
  const supports=m.clipped(mount,cuts);
  const round=metal?m.revolve([[hole,0],[coreRadius,0],[coreRadius,width],[hole,width],
    [hole,width-7.15],[9.55,width-8.8],[9.55,8.8],[hole,7.15]]):
    m.clipped(m.cylinder(coreRadius,width),[m.cylinder(hole,width+.4,-.2)]);
  const shaft=m.combine([m.cylinder(axle,space+9,1.95),m.cylinder(axle+2.5,2)]);
  const groups=[single(floor,'Рама',p.body),single(laySide(m,supports),'Левая щёчка',p.body),
    single(laySide(m,supports),'Правая щёчка',p.body)];
  const view=[...single(floor,'Рама',p.body)];
  for(const x of [-space/2,space/2]) view.push(...single(m.move(supports,[x,0,0]),'Щёчка',p.body));
  for(const y of [-27,27]){
    groups.push(single(round,'Ролик',p.accent),single(shaft,'Ось',p.body));
    view.push(...single(m.move(m.rotate(round,[0,90,0]),[-width/2,y,height]),'Ролик',p.accent),
      ...single(m.move(m.rotate(shaft,[0,90,0]),[-space/2-4,y,height]),'Ось',p.body));
  }
  return {groups,view,note:metal?'В каждый ролик устанавливаются два подшипника 608ZZ.':'Печатная ось вращается в сквозной втулке ролика.'};
}

export function universalStand(m,p){
  if(p.style==='spool') return rollers(m,p);
  if(['laptop','monitor','speaker'].includes(p.style)) return framedRack(m,p);
  return stand(m,{...p,style:p.style==='game'?'game':'phone',width:p.smallWidth,
    back:p.style==='phone'?34:40,windows:true,cable:p.style==='book'?false:p.cable,label:''});
}
