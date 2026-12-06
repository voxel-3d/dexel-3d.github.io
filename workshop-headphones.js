import {single,rect} from './workshop-solid.js';
import {thread} from './workshop-storage.js';

const fit=.25;
const moveXYZ=(m,solid,x,y,z)=>m.move(solid,[x,y,z]);
const sideDown=(m,solid)=>m.rotate(solid,[0,90,0]);
const saddleKey=[[-2.25,-.06],[2.25,-.06],[4,3.55],[-4,3.55]];

function saddle(m,p){
  const half=Math.min(p.radius*.59,p.span*.54,29);
  const crown=Math.max(10,p.wall+.4+p.radius-Math.sqrt(p.radius*p.radius-half*half));
  const surface=y=>crown+Math.sqrt(p.radius*p.radius-y*y)-p.radius;
  const samples=Array.from({length:41},(_,i)=>{
    const y=half*(i/20-1);
    return [y,surface(y)];
  });
  const shell=m.section([...samples,...samples.slice().reverse().map(([y,z])=>[y,z-p.wall])]);
  const outer=samples[0][1];
  // The rounded cap is 7 mm above the front of the curved contact surface.
  const cap=Array.from({length:17},(_,i)=>{
    const angle=Math.PI-i*Math.PI/16;
    return [-half+.75+1.6*Math.cos(angle),outer+5.4+1.6*Math.sin(angle)];
  });
  const lip=m.section([[-half-.85,outer-p.wall*.78],...cap,[-half+2.35,outer+.9],
    [-half+3.1,surface(-half+3.1)-p.wall*.60]]);
  const padTop=crown-p.wall+.32;
  const pad=m.section([[-8,0],[8,0],[8,padTop-.8],[5,padTop],[-5,padTop],[-8,padTop-.8]]);
  const socket=m.offset(m.section(saddleKey),fit);
  const section=m.subtract(m.sectionUnion([shell,pad,lip]),socket);
  return m.move(m.rotate(m.slice(section,p.span),[90,0,90]),[-p.span/2,0,0]);
}

function cableHook(m,y,z,sign=1){
  const points=[
    [-2,1.3],[2,1.3],[2,-5],[6,-9],[11,-9],[14,-6],[14,-3.3],
    [17,-3.3],[17,-7.2],[12.2,-12],[4.5,-12],[-2,-5.5]
  ];
  return m.section(points.map(([dy,dz])=>[y+sign*dy,z+dz]));
}

function uprightShape(m,profile,width){
  return m.move(m.rotate(m.slice(profile,width),[90,0,90]),[-width/2,0,0]);
}

function finish(m,groups,view,rest,p,y,z,note){
  groups.push(single(sideDown(m,rest),'Дуга с передним бортиком',p.accent));
  view.push(...single(moveXYZ(m,rest,0,y,z),'Дуга с передним бортиком',p.accent));
  return {groups,view,note,spacing:9};
}

function desk(m,p,rest){
  const t=p.wall,footT=t+2.1,width=Math.max(108,p.span+24);
  const depth=p.tray?121:95, z=footT+p.height;
  const baseOutline=m.round(width,depth,5.5);
  const baseKey=[[-16.4,.02],[16.4,.02],[13.2,footT+.08],[-13.2,footT+.08]];
  const socket=m.offset(m.section(baseKey),fit);
  const groove=m.move(uprightShape(m,socket,width*.57),[width*.285-7.5,0,0]);
  const pan=m.slice(baseOutline,footT);
  const border=p.tray?m.slice(m.subtract(baseOutline,m.inner(baseOutline,t)),4,footT-.05):null;
  const alley=p.tray?[m.box(width*.57,26.8,4.35,width*.285-7.5,0,footT-.1)]:[];
  const pockets=p.tray?[]:[-1,1].flatMap(sign=>[-1,1].map(side=>
    m.slice(m.round(width*.32,18,6,side*width*.239,sign*depth*.322),footT)));
  const foot=m.clipped(border?m.combine([pan,border]):pan,[groove,...alley,...pockets]);
  const profile=m.section([[-13.5,footT-.15],[13.5,footT-.15],[18,footT+12],
    [9,z-15],[8,z],[-8,z],[-10,z-16],[-16,footT+12]]);
  const window=m.section([[-7,footT+18],[0,footT+11],[8,footT+19],[5,z-27],[0,z-22],[-5,z-27]]);
  const key=m.section(saddleKey.map(([y,h])=>[y,z+h]));
  const extras=[m.section(baseKey),key];
  if(p.hook) extras.push(cableHook(m,13,footT+p.height*.48));
  const spine=uprightShape(m,m.subtract(m.sectionUnion([profile,...extras]),window),14.5);
  const groups=[single(foot,'Основание',p.body),single(sideDown(m,spine),'Стойка с ласточкиным хвостом',p.body)];
  const view=[...single(foot,'Основание',p.body),...single(spine,'Стойка с ласточкиным хвостом',p.body)];
  return finish(m,groups,view,rest,p,0,z,'Сдвиньте стойку и дугу в боковые пазы. Зазор посадок на сторону — 0,25 мм.');
}

function countersinks(m,points,t){
  return points.map(([x,y])=>m.move(m.combine([
    m.cylinder(2.12,t+.4,-.2),
    m.cylinder(2.12,2.1,t-1.95,4.22)
  ]),[x,y,0]));
}

function wall(m,p,rest){
  const thickness=Math.max(3.2,p.wall+1), width=Math.max(54,p.span*.75), height=67;
  const armWidth=Math.max(8.8,p.wall*3.4), y=-66, z=54;
  const hookSlotZ=36;
  const tabZ=[13,48];
  const plate=m.slice(m.round(width,height,3,0,height/2),thickness);
  const slots=tabZ.map(z=>m.box(armWidth+2*fit,8+2*fit,thickness+.4,0,z,-.2));
  if(p.style==='wall'&&p.wallFix==='screws') slots.push(...countersinks(m,[[-width*.345,39],[width*.345,39]],thickness));
  if(p.style==='skadis'){
    for(const x of [-20,20]) slots.push(m.box(4.5,8.5,thickness+.4,x,hookSlotZ,-.2));
  }
  const back=m.rotate(m.clipped(plate,slots),[90,0,0]);
  const structure=m.section([[-79,z],[-79,z-4.3],[-55,z-4.3],[-7,z-52],[-.0,z-52],[0,z],[-79,z]]);
  const opening=m.section([[-38,z-8],[-6,z-8],[-6,z-40]]);
  const tabs=tabZ.map(zz=>m.section(rect(thickness+.12,8,(thickness-.12)/2,zz)));
  const extras=[...tabs,m.section(saddleKey.map(([u,h])=>[u+y,z+h]))];
  if(p.hook) extras.push(cableHook(m,-55,z-6,-1));
  const section=m.sectionUnion([m.subtract(structure,opening),...extras]);
  // The datum is the front face of the plate; only the two ears enter it.
  const mounted=moveXYZ(m,uprightShape(m,section,armWidth),0,-thickness,0);
  const groups=[single(m.rotate(back,[-90,0,0]),'Монтажная пластина',p.body),
    single(sideDown(m,mounted),'Консоль с косынкой',p.body)];
  const view=[...single(back,'Монтажная пластина',p.body),...single(mounted,'Консоль с косынкой',p.body)];
  if(p.style==='skadis'){
    // The part passes through a 5 × 15 mm slot. A raised rear nose keeps the hook seated.
    const z0=hookSlotZ;
    const profile=m.section([[-thickness,z0-3.98],[-thickness,z0+3.98],[2.3,z0+3.98],
      [4.5,z0+7],[7.2,z0+7],[7.2,z0+3.25],[4.5,z0-3.98]]);
    const flange=m.section(rect(1.2,10.5,-thickness-.6,z0));
    const peg=uprightShape(m,m.sectionUnion([profile,flange]),4.23);
    for(const x of [-20,20]){
      groups.push(single(sideDown(m,peg),'Зацеп Skadis',p.accent));
      view.push(...single(moveXYZ(m,peg,x,0,0),'Зацеп Skadis',p.accent));
    }
  }
  const note=p.style==='skadis'?'Два зацепа под прорези 5 × 15 мм, шаг 40 мм.':
    p.wallFix==='tape'?'Монтажная пластина с гладкой тыльной поверхностью.':'Два отверстия Ø4 мм с потаем на лицевой стороне.';
  return finish(m,groups,view,rest,p,y-thickness,z,note);
}

function clampScrew(m,wasm,t){
  const root=4.15, pitch=3.8, approach=3.0, bite=.77;
  const length=12.8;
  const core=m.cylinder(root,length,approach);
  const wave=thread(m,wasm,root,bite,10.3,pitch,approach+1.45);
  const center=m.disk(7.5), wings=m.round(25,6.6,3);
  const knob=m.slice(m.sectionUnion([center,wings]),approach+.08);
  const shaft=m.combine([knob,core,wave]);
  const bore=m.cylinder(root+.22,t+.6,-.3);
  const female=thread(m,wasm,root+.28,bite+.12,t+10.2,pitch,approach+1.45-3*pitch,.14);
  return {shaft,voids:[bore,female],pitch};
}

function clamp(m,p,rest,wasm){
  const mouth=p.table, reach=42, baseH=8, padT=5.6, topH=8;
  const frameWidth=Math.max(4.5,p.wall*2.35), center=Math.min(19,p.span*.29);
  const z=-9.5, y=-53;
  // Positive Y is the table. The forward, lower console stays entirely in negative Y.
  const outline=m.section([[reach,-baseH],[reach,0],[0,0],[0,mouth],[reach,mouth],
    [reach,mouth+topH],[-6,mouth+topH],[-6,0],[-22,z],[-66,z],[-66,z-4.7],
    [-20,z-4.7],[-7,-baseH]]);
  const web=m.section([[-23,z-.05],[-7,-.02],[-7,-5.4],[-22,z-4.3]]);
  const cradle=m.section(saddleKey.map(([u,h])=>[u+y,z+h]));
  const saddleSeat=m.subtract(m.sectionUnion([outline,web]),m.section(rect(72,40,y,z+20)));
  const extras=[saddleSeat,cradle];
  if(p.hook) extras.push(cableHook(m,-50,z-3.6,-1));
  const padSpan=center*2+frameWidth-0.8;
  const seatY=22, padDepth=25, lowerZ=-padT, upperZ=mouth;
  const pocket=(bottom,h)=>m.section(rect(padDepth+2*fit,h,seatY,bottom+h/2));
  const cheeks=uprightShape(m,m.subtract(m.sectionUnion(extras),
    m.sectionUnion([pocket(lowerZ,padT+.18),pocket(upperZ-.18,padT+.18)])),frameWidth);
  const skeleton=[-center,center].map(x=>moveXYZ(m,cheeks,x,0,0));
  const jaw=m.slice(m.round(padSpan,padDepth,1.4,0,seatY),padT);
  const screwMode=p.fix==='screw';
  let fastener, lower;
  if(screwMode){
    fastener=clampScrew(m,wasm,padT);
    lower=m.clipped(jaw,fastener.voids.map(cut=>moveXYZ(m,cut,0,seatY,0)));
  }else{
    lower=m.clipped(jaw,countersinks(m,[[-padSpan*.29,seatY],[padSpan*.29,seatY]],padT));
  }
  const groups=[single(sideDown(m,cheeks),'Боковина скобы 1',p.body),
    single(sideDown(m,cheeks),'Боковина скобы 2',p.body),
    single(jaw,'Верхняя губка',p.body),single(lower,'Нижняя губка',p.body)];
  const view=[...skeleton.flatMap(shape=>single(shape,'Боковина скобы',p.body)),
    ...single(moveXYZ(m,jaw,0,0,upperZ),'Верхняя губка',p.body),
    ...single(moveXYZ(m,lower,0,0,lowerZ),'Нижняя губка',p.body)];
  if(fastener){
    const {shaft,pitch}=fastener;
    groups.push(single(shaft,'Винт с барашком',p.accent));
    // The male and female threads share their angular datum.
    view.push(...single(moveXYZ(m,shaft,0,seatY,lowerZ-3*pitch),'Винт с барашком',p.accent));
  }
  return finish(m,groups,view,rest,p,y,z,'Просвет '+mouth+' мм, заход '+reach+' мм. Дуга находится снаружи, ниже кромки.');
}


export function headphoneStand(m,p,art,wasm){
  const rest=saddle(m,p);
  if(p.style==='desk') return desk(m,p,rest);
  if(p.style==='clamp') return clamp(m,p,rest,wasm);
  return wall(m,p,rest);
}
