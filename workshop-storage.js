import {rect,lattice,single} from './workshop-solid.js';

const wallRing=(m,outside,inside,height,z)=>m.slice(m.subtract(outside,inside),height,z);

export function gridfinity(m,p){
  const w=p.nx*42-.5,h=p.ny*42-.5,top=p.units*7;
  const outer=m.round(w,h,3.8),inner=m.inner(outer,1.55), floor=8.5;
  const feet=lattice(p.nx,p.ny,42,42).map(([x,y])=>{
    const foot=m.round(36,36,2.4);
    const taper=m.move(m.loft(foot,3.55,[40.8/36,40.8/36]),[x,y,0]);
    const skirt=m.move(m.loft(m.round(40.65,40.65,2.72),3.7,[45.8/40.65,45.8/40.65],3.52),[x,y,0]);
    return m.combine([taper,skirt]);
  });
  const platform=m.intersect(m.combine(feet),m.slice(outer,floor));
  const panels=[platform,m.slice(outer,floor-7.18,7.18),wallRing(m,outer,inner,top-floor,floor-.015)];
  if(p.divX||p.divY){
    const bars=[];
    for(let i=1;i<=p.divX;i++) bars.push(rect(1.35,h-1,w*(i/(p.divX+1)-.5)));
    for(let i=1;i<=p.divY;i++) bars.push(rect(w-1,1.35,0,h*(i/(p.divY+1)-.5)));
    panels.push(m.slice(m.intersect(m.make(bars),m.inner(outer,.5)),top-floor-1,floor-.05));
  }
  if(p.label){
    // Sloping shelf starts in the front wall and widens at 45°.
    const {min}=outer.bounds(), y=min[1]+.65;
    panels.push(m.profile([[y,top-5],[y+4.4,top-.6],[y+4.4,top],[y,top]],Math.min(w-8,43)));
  }
  let body=m.combine(panels);
  if(p.magnets){
    const holes=[];
    for(const [x,y] of lattice(p.nx,p.ny,42,42)) for(const [dx,dy] of lattice(2,2,25,25)){
      holes.push(m.slice(m.disk(3.1,x+dx,y+dy),2.08,floor-2));
    }
    body=m.clipped(body,holes);
  }
  return {groups:[single(body,'Контейнер Gridfinity',p.body)],
    note:p.magnets?'Магниты устанавливаются изнутри в гнёзда в дне.':'Шаг базы 42 мм · перед серией проверьте посадку на своей базе.'};
}

export function pegboard(m,p){
  const skadis=p.slot==='skadis', peg=skadis?4.6:5.5;
  const aperture=(x,y)=>skadis?m.round(5,15,2.45,x,y):m.disk(3,x,y);
  const pegShape=reach=>m.section([
    [-5,-4],[reach,-4],[reach+3,-2],[reach+3,4],[reach,7],[reach-2,7],
    [reach-2,1],[0,1],[0,5],[-3,5],[-3,1],[-5,1]
  ]);
  const pin=m.slice(pegShape(p.reach),peg);
  const plain=m.slice(m.section([[-5,-4],[p.reach,-4],[p.reach+3,-2],
    [p.reach+3,4],[p.reach,7],[p.reach-2,7],[p.reach-2,1],[-5,1]]),peg);
  if(p.style==='panel'){
    const locations=lattice(p.nx,p.ny,p.pitch,p.pitch);
    const panel=m.round((p.nx-1)*p.pitch+22,(p.ny-1)*p.pitch+24,4);
    const face=m.subtract(panel,m.sectionUnion(locations.map(([x,y])=>aperture(x,y))));
    return {groups:[single(m.slice(face,4),'Перфопанель',p.body)]};
  }
  if(p.style==='hook'||p.style==='double'){
    const hook=p.pegs?pin:plain;
    if(p.style==='hook') return {groups:[single(hook,'Крючок',p.body)]};
    const back=m.box(8,p.pitch+6,peg,-1);
    const two=[p.pitch/2,-p.pitch/2].map(y=>m.move(hook,[0,y,0]));
    return {groups:[single(m.combine([back,...two]),'Двойной крючок',p.body)]};
  }
  const w=p.style==='drivers'?p.nx*16+8:p.reach+13;
  const d=p.style==='drivers'?Math.max(24,p.reach*.8):p.reach+9;
  const outer=m.round(w,d,4);
  const rearHoles=[-1,1].map(sign=>m.round(5.05,3,1,sign*Math.min(p.pitch/2,w/2-5),d/2-3.1));
  const shape=p.pegs?m.subtract(outer,m.sectionUnion(rearHoles)):outer;
  let solid;
  if(p.style==='drivers'){
    const holes=lattice(p.nx,1,16,1).map(([x,y],i)=>m.disk(3.25+i*.42,x,y-2));
    solid=m.slice(m.subtract(shape,m.sectionUnion(holes)),5);
  }else{
    const cavity=m.inner(outer,2);
    solid=m.combine([m.slice(shape,3),wallRing(m,outer,cavity,p.reach,2.98)]);
    if(p.pegs) solid=m.clipped(solid,rearHoles.map(hole=>m.slice(hole,p.reach+4,-.1)));
  }
  const groups=[single(solid,p.style==='drivers'?'Полка для отвёрток':'Стаканчик',p.body)];
  if(p.pegs){
    const clip=m.slice(m.section([[-4,-3],[3,-3],[3,4],[1.3,4],[1.3,7],[-2.8,7],[-2.8,3],[-4,3]]),peg);
    groups.push(single(clip,'Вставной шип 1',p.accent),single(clip,'Вставной шип 2',p.accent));
  }
  return {groups,note:p.pegs?'Шипы печатаются плашмя и вставляются в задние пазы.':''};
}

const formats={
 AA:[14.9,14.9,15], AAA:[11,11,12], '18650':[19.2,19.2,21],
 CR2032:[20.7,3.6,6], SD:[24.7,2.65,7], microSD:[11.5,1.55,5], USB:[12.65,5.1,8]
};

export function battery(m,p){
  const [a,b,depth]=formats[p.format], xstep=a+4,ystep=b+4;
  const label=p.label?10:0,w=p.nx*xstep+3,h=p.ny*ystep+label+3,z=depth+2;
  const holes=lattice(p.nx,p.ny,xstep,ystep).map(([x,y])=>
    a===b?m.disk(a/2,x,y+label/2):m.round(a,b,.65,x,y+label/2));
  const base=m.clipped(m.slice(m.round(w,h,3),z),[m.slice(m.sectionUnion(holes),depth+.1,2)]);
  const name='Холдер '+(p.format==='USB'?'USB-A':p.format);
  const art=p.label?m.text(p.format,w-5,4.8,0,-h/2+5.5):m.make([]);
  return {groups:[m.tint(base,art,name,p.body,p.accent,z)]};
}

function thread(m,wasm,root,depth,height,pitch,start,clearance=0){
  // Use a swept radial cross-section. Both flanks rise at less than 45°
  // from vertical so the external rib and the recess can print upright.
  const half=depth+.72+clearance;
  const section=[[root-.36,-half],[root+depth,-.1-clearance],
    [root+depth,.1+clearance],[root-.36,half]];
  const steps=Math.ceil(height/pitch*100), positions=[], triangles=[];
  for(let i=0;i<=steps;i++){
    const rise=height*i/steps, angle=2*Math.PI*rise/pitch;
    for(const [radius,z] of section) positions.push(radius*Math.cos(angle),radius*Math.sin(angle),start+rise+z);
    if(i===steps) break;
    for(let j=0;j<4;j++){
      const a=i*4+j,b=i*4+(j+1)%4;
      triangles.push(a,b+4,b,a,a+4,b+4);
    }
  }
  const last=steps*4;
  triangles.push(0,1,2,0,2,3,last,last+2,last+1,last,last+3,last+2);
  const mesh=new wasm.Mesh({numProp:3,vertProperties:new Float32Array(positions),triVerts:new Uint32Array(triangles)});
  return m.keep(new wasm.Manifold(mesh));
}

export function cable(m,p,svg,wasm){
  const d=p.diameter;
  if(p.style==='desk'){
    const step=d+4,w=p.slots*step+7,z=d*.9+4;
    const profile=m.round(w,z,2.1,0,z/2);
    const holes=lattice(p.slots,1,step,1).map(([x])=>m.sectionUnion([
      m.disk(d/2+.18,x,z-d*.7),m.round(d*.69,d+2,.65,x,z-d*.15)
    ]));
    const section=m.subtract(profile,m.sectionUnion(holes));
    return {groups:[single(m.slice(section,19),'Настольный держатель',p.body)],
      note:'Печатайте на боковой грани. Кабель защёлкивается сверху.'};
  }
  if(p.style==='channel'){
    const width=d*2.7+6, h=d+5, span=width-4.4;
    const w=width/2, z=h-2.0;
    const channel=m.profile([[-w,0],[w,0],[w,h],[w-1.6,h],[w-2.8,z],[w-2.2,z-1.2],[w-2.2,2.2],
      [-w+2.2,2.2],[-w+2.2,z-1.2],[-w+2.8,z],[-w+1.6,h],[-w,h]],p.length);
    const lid=m.profile([[-span/2-.2,0],[span/2+.2,0],[span/2-.38,1.6],[-span/2+.38,1.6]],p.length-.5);
    return {groups:[single(channel,'Кабель-канал',p.body),single(lid,'Сдвижная крышка',p.accent)]};
  }
  const r=p.flange/2, hub=r*.48, root=hub-3.1, pitch=4.8, flange=3.1;
  const collar=Math.min(11.8,p.drum*.7);
  const shoulder=p.drum-collar+flange;
  const shaft=m.combine([m.cylinder(r,flange),m.cylinder(hub,shoulder-flange+.02,flange-.02),
    m.cylinder(root,collar+.05,shoulder-.06),
    thread(m,wasm,root,1.08,collar-3.6,pitch,shoulder+1.8)]);
  const topSolid=m.combine([m.cylinder(r,flange),m.cylinder(hub,collar+.02,flange-.02)]);
  const receiver=m.combine([m.cylinder(root+.32,collar+flange+.5,-.15),
    thread(m,wasm,root+.28,1.20,collar+1,pitch,flange+.95,.18)]);
  const lid=m.clipped(topSolid,[receiver]);
  return {groups:[single(shaft,'Шпуля с винтом',p.body),single(lid,'Щёчка с резьбой',p.accent)],
    note:'Резьба с шагом 4,8 мм и зазором. Напечатайте короткий тест перед крупной шпулей.'};
}
