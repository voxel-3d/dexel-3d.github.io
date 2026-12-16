import {rect,lattice,single} from './workshop-solid.js';

const wallRing=(m,outside,inside,height,z)=>m.slice(m.subtract(outside,inside),height,z);

export function gridfinity(m,p){
  const w=p.nx*42-.5,h=p.ny*42-.5,top=p.units*7;
  const outer=m.round(w,h,3.8),inner=m.inner(outer,p.wall),floor=8.5;
  const cells=lattice(p.nx,p.ny,42,42);
  if(p.style==='baseplate'){
    const height=5.1;
    const holes=cells.map(([x,y])=>{
      const pocket=m.round(36.8,36.8,2.65);
      const shift=solid=>m.move(solid,[x,y,0]);
      const bevel=shift(m.loft(pocket,3.8,[41.36/36.8,41.36/36.8],1.45));
      return m.combine([bevel,m.slice(m.round(p.light?34:27,p.light?34:27,2.7,x,y),1.52,-.04),
        m.slice(m.round(36.8,36.8,2.65,x,y),.35,1.42)]);
    });
    const plate=m.clipped(m.slice(m.round(w+.5,h+.5,1.6),height),holes);
    return {groups:[single(plate,'Сетка Gridfinity',p.body)],note:'Шаг ячеек 42 мм. Напечатайте одну ячейку, чтобы проверить посадку на своей базе.'};
  }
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
  if(p.scoop){
    // Sample a shallow cylindrical fillet. Its widest section is supported by the floor.
    const r=Math.min(8,(top-floor)*.65),front=-h/2+p.wall-.2;
    const width=w-2*p.wall+.4;
    const curve=Array.from({length:25},(_,i)=>{
      const t=i*Math.PI/48;
      return [front+r-r*Math.sin(t),floor+r-r*Math.cos(t)];
    });
    const filler=m.profile([[front,floor-.2],[front+r,floor-.2],...curve],width);
    panels.push(m.intersect(filler,m.slice(outer,top)));
  }
  if(p.lip){
    const lipOuter=m.inner(outer,.1);
    const start=p.wall-.14, middle=p.wall+.66, end=.30;
    const opening=(from,to,height,z)=>m.loft(m.inner(outer,from),height,
      [(w-2*to)/(w-2*from),(h-2*to)/(h-2*from)],z);
    const cavity=m.combine([opening(start,middle,1.22,-.06),opening(middle,end,2.02,1.159)]);
    panels.push(m.move(m.clipped(m.slice(lipOuter,3.1),[cavity]),[0,0,top-.12]));
  }
  if(p.label){
    // Sloping shelf starts in the front wall and widens at 45°.
    const {min}=outer.bounds(), y=min[1]+.65;
    panels.push(m.profile([[y,top-5],[y+4.4,top-.6],[y+4.4,top],[y,top]],Math.min(w-8,43)));
  }
  let body=m.combine(panels);
  const magnetCenters=lattice(2,2,25,25);
  if(p.light){
    const hollows=lattice(3,3,9,9).filter(([dx,dy])=>!p.magnets||
      magnetCenters.every(([mx,my])=>Math.hypot(dx-mx,dy-my)>7.1));
    body=m.clipped(body,cells.flatMap(([x,y])=>hollows.map(([dx,dy])=>
      m.move(m.cylinder(3.6,3.9,-.08,0),[x+dx,y+dy,0]))));
  }
  if(p.magnets){
    // Leave the pocket open against the bed and close the roof with a 45° taper.
    const pocket=m.revolve([[0,-.06],[3.1,-.06],[3.1,2.06],[0,5.3]]);
    body=m.clipped(body,cells.flatMap(([x,y])=>magnetCenters.map(([dx,dy])=>m.move(pocket,[x+dx,y+dy,0]))));
  }
  return {groups:[single(body,'Контейнер Gridfinity',p.body)],
    note:p.magnets?'Магниты Ø6 × 2 мм устанавливаются снизу.':'Шаг базы 42 мм · перед серией проверьте посадку на своей базе.'};

}

export function pegboard(m,p){
  const skadis=p.slot==='skadis', peg=skadis?4.6:4.35;
  const aperture=(x,y)=>skadis?m.round(5,15,2.45,x,y):m.disk(3,x,y);
  const pegShape=reach=>m.section([
    [-5,-4],[reach,-4],[reach+3,-2],[reach+3,4],[reach,7],[reach-2,7],
    [reach-2,1],[0,1],[0,5],[-3,5],[-3,1],[-5,1]
  ]);
  const pin=m.slice(pegShape(p.reach),peg);
  const plain=m.slice(m.section([[-5,-4],[p.reach,-4],[p.reach+3,-2],
    [p.reach+3,4],[p.reach,7],[p.reach-2,7],[p.reach-2,1],[-5,1]]),peg);
  if(p.style==='panel'){
    const w=(p.nx-1)*p.pitch+32,h=(p.ny-1)*p.pitch+25,t=4;
    const panel=m.round(w,h,3);
    const holes=lattice(p.nx,p.ny,p.pitch,p.pitch).map(([x,y])=>m.slice(aperture(x,y),t+.4,-.2));
    const extras=[], tabs=[];
    const dovetail=m.section([[-5,-.35],[-7,4.6],[7,4.6],[5,-.35]]);
    const butterfly=m.section([[-4.7,0],[-6.5,4.7],[6.5,4.7],[4.7,0],[6.5,-4.7],[-6.5,-4.7]]);
    const atEdge=(solid,angle,x,y)=>m.move(m.rotate(solid,[0,0,angle]),[x,y,0]);
    if(p.joints==='dovetail'){
      const tab=m.slice(dovetail,t);
      tabs.push(atEdge(tab,0,0,h/2),atEdge(tab,-90,w/2,0));
      const slot=m.slice(m.offset(dovetail,p.jointFit),t+.4,-.2);
      holes.push(atEdge(slot,0,0,-h/2),atEdge(slot,-90,-w/2,0));
    }else if(p.joints==='clip'){
      const notch=m.slice(m.offset(butterfly,p.jointFit),t+.4,-.2);
      holes.push(...[[0,0,h/2],[180,0,-h/2],[-90,w/2,0],[90,-w/2,0]].map(([a,x,y])=>atEdge(notch,a,x,y)));
      const clip=m.slice(butterfly,t-.2);
      extras.push(single(clip,'Соединительная клипса',p.accent));
    }
    const spacers=[];
    if(p.screws){
      for(const [x,y] of lattice(2,2,w-15,h-15)){
        const straight=m.cylinder(2.12,t+p.spacer+.4,-.2);
        // Print front face down; the countersink narrows upwards at 45°.
        const sink=m.cylinder(4.25,2.2,-.08,2.1);
        holes.push(m.move(m.combine([straight,sink]),[x,y,0]));
        spacers.push(m.move(m.cylinder(5.2,p.spacer+.08,t-.08),[x,y,0]));
      }
    }
    const solid=m.clipped(m.combine([m.slice(panel,t),...tabs,...spacers]),holes);
    const upright=m.rotate(solid,[-90,0,0]);
    const display=m.move(upright,[0,0,-upright.boundingBox().min[2]]);
    return {groups:[single(solid,'Перфопанель',p.body),...extras],
      view:single(display,'Перфопанель',p.body),
      note:p.screws?'Потай рассчитан под саморез Ø4 мм. Проставки печатаются заодно с панелью.':''};

  }
  if(p.style==='hook'||p.style==='double'){
    const hook=p.pegs?pin:plain;
    if(p.style==='hook') return {groups:[single(hook,'Крючок',p.body)]};
    const back=m.box(8,p.pitch+6,peg,-1);
    const two=[p.pitch/2,-p.pitch/2].map(y=>m.move(hook,[0,y,0]));
    return {groups:[single(m.combine([back,...two]),'Двойной крючок',p.body)]};
  }
  const toolRack=['drivers','hex'].includes(p.style);
  const w=toolRack?p.nx*16+8:p.style==='shelf'?Math.max(58,p.pitch+20):p.reach+13;
  const d=toolRack?Math.max(24,p.reach*.8):p.reach+9;
  const outer=m.round(w,d,4);
  const rearHoles=[-1,1].map(sign=>m.round(5.05,3,1,sign*Math.min(p.pitch/2,w/2-5),d/2-3.1));
  const shape=p.pegs?m.subtract(outer,m.sectionUnion(rearHoles)):outer;
  let solid;
  if(toolRack){
    const holes=lattice(p.nx,1,16,1).map(([x,y],i)=>m.disk(3.25+i*.42,x,y-2,p.style==='hex'?6:64));
    solid=m.slice(m.subtract(shape,m.sectionUnion(holes)),5);
  }else{
    const cavity=m.inner(outer,2);
    solid=m.combine([m.slice(shape,3),wallRing(m,outer,cavity,p.style==='shelf'?6:p.reach,2.98)]);
    if(p.pegs) solid=m.clipped(solid,rearHoles.map(hole=>m.slice(hole,p.reach+4,-.1)));
  }
  const groups=[single(solid,toolRack?'Держатель инструмента':p.style==='shelf'?'Полка с бортиком':'Стаканчик',p.body)];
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
  const rows=p.format==='combo'?['SD','microSD','USB'].map(format=>({format,count:p.ny})):
    [{format:p.format,count:p.ny}];
  const wall=p.wall,z=p.seat+2,baseHeight=2, pitch=a=>a+wall*2+1.6;
  const depth=rows.reduce((sum,row)=>sum+pitch(formats[row.format][1])*row.count,0);
  const label=p.label?8:0, width=p.nx*Math.max(...rows.map(row=>pitch(formats[row.format][0])))+3;
  const total=depth+label*rows.length+3;
  const outer=m.round(width,total,2.4);
  const outlineBase=m.slice(outer,baseHeight);
  const shells=[], labels=[], cutouts=[];
  let y=total/2-1.5;
  for(const {format,count} of rows){
    const [a,b]=formats[format], dx=pitch(a),dy=pitch(b);
    const pocket=(x,y)=>a===b?m.disk(a/2,x,y):m.round(a,b,.72,x,y);
    for(let i=0;i<p.nx;i++) for(let j=0;j<count;j++){
      const x=(i-(p.nx-1)/2)*dx, cy=y-(j+.5)*dy;
      const cavity=pocket(x,cy);
      const shape=m.subtract(m.offset(cavity,wall),cavity);
      const solid=m.slice(shape,z-baseHeight+.04,baseHeight-.03);
      if(p.light&&p.seat>=7) {
        const half=Math.min(a*.23,5),mid=baseHeight+p.seat*.48;
        const window=m.rotate(m.profile([[-half,mid],[-half,mid+1],[0,mid+1+half],
          [half,mid+1],[half,mid]],b+wall*2+.6),[0,0,90]);
        shells.push(m.clipped(solid,[m.move(window,[x,cy,0])]));
      } else shells.push(solid);
      if(p.light) cutouts.push(m.slice(m.disk(Math.min(a,b)*.24,x,cy),baseHeight+.3,-.15));
    }
    y-=dy*count+label;
    if(p.label) labels.push(m.text(format,width-6,4.1,0,y+label*.5));
  }
  const floor=m.clipped(outlineBase,cutouts);
  const body=m.combine([floor,...shells]);
  const art=labels.length?m.sectionUnion(labels):m.make([]);
  return {groups:[m.tint(body,art,'Холдер '+p.format,p.body,p.accent,baseHeight)],
    note:p.light?'Гнёзда имеют отдельные стенки, продувочные отверстия и разгруженное дно.':''};
}

export function thread(m,wasm,root,depth,height,pitch,start,clearance=0){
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
    const holder=m.slice(section,19);
    return {groups:[single(holder,'Настольный держатель',p.body)],
      view:single(m.rotate(holder,[90,0,0]),'Настольный держатель',p.body),note:'Печатайте на боковой грани. Кабель защёлкивается сверху.'};
  }
  if(p.style==='channel'){
    const width=d*2.7+6, h=d+5, span=width-4.4;
    const w=width/2, z=h-2.0;
    const channel=m.profile([[-w,0],[w,0],[w,h],[w-1.6,h],[w-2.8,z],[w-2.2,z-1.2],[w-2.2,2.2],
      [-w+2.2,2.2],[-w+2.2,z-1.2],[-w+2.8,z],[-w+1.6,h],[-w,h]],p.length);
    const lid=m.profile([[-span/2-.2,0],[span/2+.2,0],[span/2-.38,1.6],[-span/2+.38,1.6]],p.length-.5);
    return {groups:[single(channel,'Кабель-канал',p.body),single(lid,'Сдвижная крышка',p.accent)],
      view:[...single(channel,'Кабель-канал',p.body),...single(m.move(lid,[0,0,z-1.6]),'Сдвижная крышка',p.accent)]};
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
  const cuts=[];
  if(p.windows){
    const inside=hub+.85,outside=r-1.6;
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      const points=[...Array.from({length:17},(_,j)=>{
        const angle=a-.492+.984*j/16;
        return [outside*Math.cos(angle),outside*Math.sin(angle)];
      }),...Array.from({length:17},(_,j)=>{
        const angle=a+.492-.984*j/16;
        return [inside*Math.cos(angle),inside*Math.sin(angle)];
      })];
      cuts.push(m.slice(m.section(points),flange+.2,-.1));
    }
  }
  if(p.locks){
    for(const angle of [30,210]) cuts.push(m.rotate(m.box(5,2.5,flange+.4,r-1.3,0,-.2),[0,0,angle]));
  }
  const base=m.clipped(shaft,cuts),lid=m.clipped(topSolid,[receiver,...cuts]);
  const saved=100*(1-(base.volume()+lid.volume())/(shaft.volume()+topSolid.volume()-m.intersect(topSolid,receiver).volume()));
  const collarHeight=shoulder+collar+flange-.02;
  return {groups:[single(base,'Шпуля с винтом',p.body),single(lid,'Щёчка с резьбой',p.accent)],
    view:[...single(base,'Шпуля с винтом',p.body),...single(m.move(m.rotate(lid,[180,0,0]),[0,0,collarHeight]),'Щёчка',p.accent)],
    note:'Резьба с шагом 4,8 мм.'+(saved>.5?' В сравнении со сплошной шпулей: −'+Math.round(saved)+'% объёма пластика.':'')};
}
