import {context,readMesh} from './mesh-solid.js';
import {vectorText} from './vector-text.js';
import {buildHolder} from './coaster-holder.js';
import {circle,rect,rounded,patternSection} from './coaster-patterns.js';

export const stencilUsesLogo=p=>p.mode==='coaster'?p.content==='logo':p.stencilContent==='logo';

function dimensions(section){
  const {min,max}=section.bounds();
  return {x:(min[0]+max[0])/2,y:(min[1]+max[1])/2,w:max[0]-min[0],h:max[1]-min[1],min,max};
}

function artSection(m,p,logo,width,height,count){
  if(stencilUsesLogo(p)){
    if(!logo) throw new Error('Загрузите SVG или контрастный PNG.');
    const ratio=Math.min(width,height);
    const groups=logo.groups.map(group=>{
      const contours=group.map(loop=>loop.map(([x,y])=>[x*ratio,y*ratio]));
      return logo.evenOdd?m.keep(new m.CrossSection(contours,'EvenOdd')):m.make(contours);
    });
    return m.sectionUnion(groups);
  }
  if(p.mode==='coaster'&&p.content==='none') return null;
  const rows=[p.artText,p.line2,p.line3].slice(0,count);
  const gap=height/rows.length;
  const parts=rows.map((line,i)=>vectorText(line,width,gap*.76,0,((rows.length-1)/2-i)*gap)).filter(a=>a.length).map(a=>m.make(a));
  if(!parts.length&&p.mode==='stencil') throw new Error('Введите текст для трафарета.');
  return parts.length?m.sectionUnion(parts):null;
}

function coasterBody(m,p,size){
  if(p.shape==='circle') return m.make([circle(size/2)]);
  if(p.shape==='square') return rounded(m,0,0,size,size,p.rounding);
  const n=p.shape==='hex'?6:8;
  const points=circle(size/2,0,0,n,n===8?Math.PI/8:0);
  const normalized=m.make([points]);
  const r=Math.min(p.rounding,size*.2);
  const smooth=r?m.keep(m.inner(normalized,r).offset(r,'Round',2,96)):normalized;
  const {w,h}=dimensions(smooth);
  const scale=size/Math.max(w,h);
  return m.keep(smooth.scale([scale,scale]));
}

function exportVector(art){
  const point=([x,y])=>x.toFixed(3)+' '+(-y).toFixed(3);
  const bounds=art.map(({section})=>section.bounds());
  const min=[Math.min(...bounds.map(b=>b.min[0]))-2,Math.min(...bounds.map(b=>b.min[1]))-2];
  const max=[Math.max(...bounds.map(b=>b.max[0]))+2,Math.max(...bounds.map(b=>b.max[1]))+2];
  const w=(max[0]-min[0]).toFixed(3),h=(max[1]-min[1]).toFixed(3);
  const content=art.map(({section,color})=>{
    const d=section.toPolygons().map(loop=>loop.map((xy,i)=>(i?'L':'M')+point(xy)).join('')+'Z').join('');
    return '<path fill="'+color+'" fill-rule="nonzero" d="'+d+'"/>';
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'mm" height="'+h+'mm" viewBox="'+min[0]+' '+(-max[1])+' '+w+' '+h+'">'+content+'</svg>';
}

function buildCoaster(m,p,logo){
  const base=coasterBody(m,p,p.size);
  const rimWidth=p.rim==='on'?p.rimWidth:0;
  const safe=m.inner(base,rimWidth+.7);
  const center=artSection(m,p,logo,p.size*.43,p.size*.26,Math.min(2,Number(p.lines)));
  const medallion=center?m.make([circle(p.size*.255)]):null;
  const generated=patternSection(m,p.pattern,p.size*.61,p.density);
  const engrave=p.finish==='engrave';
  const pattern=generated?m.intersect(safe,medallion?m.subtract(generated,medallion):generated):null;
  const lettering=center?m.intersect(center,safe):null;
  const decoration=[pattern,lettering].filter(section=>section&&!section.isEmpty());
  const rim=rimWidth?m.subtract(m.inner(base,.06),m.inner(base,rimWidth)):null;
  const surface=decoration.length?m.sectionUnion(decoration):null;
  let solid=m.slice(base,p.bottom);
  if(surface&&engrave) solid=m.subtract(solid,m.slice(surface,p.raise+.05,p.bottom-p.raise));
  const parts=[{section:base,solid,name:'Костер — основа',color:p.body}];
  const graphics=[{section:base,color:p.body}];
  if(rim&&!rim.isEmpty()){
    parts.push({section:rim,solid:m.slice(rim,p.rimHeight,p.bottom),name:'Бортик',color:p.border});
    graphics.push({section:rim,color:p.border});
  }
  if(surface){
    if(!engrave) parts.push({section:surface,solid:m.slice(surface,p.raise,p.bottom),name:'Узор и надпись',color:p.ink});
    graphics.push({section:surface,color:p.ink});
  }
  let holder=null;
  if(p.holder!=='none'){
    const height=p.bottom+Math.max(rim?p.rimHeight:0,surface&&!engrave?p.raise:0);
    const support=buildHolder(m,base,p,height);
    const measured=dimensions(base), footprint=dimensions(support.floor);
    const right=[measured.max[0]-footprint.min[0]+7,0];
    const above=[0,measured.max[1]-footprint.min[1]+7];
    const footprintSize=([x,y])=>Math.max(
      Math.max(measured.max[0],footprint.max[0]+x)-Math.min(measured.min[0],footprint.min[0]+x),
      Math.max(measured.max[1],footprint.max[1]+y)-Math.min(measured.min[1],footprint.min[1]+y));
    const [x,y]=footprintSize(right)<=footprintSize(above)?right:above;
    holder={solid:m.keep(support.solid.translate([x,y,0])),center:[x,y],name:'Органайзер на '+p.holderCount+' костеров',color:p.holderColor};
    graphics.push({section:m.keep(support.floor.translate([x,y])),color:p.body},
      {section:m.keep(support.top.translate([x,y])),color:p.holderColor});
  }
  return {parts,holder,graphics};
}

function horizontalSegments(loop,axis,offset){
  const other=1-axis;
  const crossings=[];
  for(let i=0;i<loop.length;i++){
    const a=loop[i],b=loop[(i+1)%loop.length];
    if((a[other]>offset)===(b[other]>offset)) continue;
    crossings.push(a[axis]+(b[axis]-a[axis])*(offset-a[other])/(b[other]-a[other]));
  }
  return crossings.sort((a,b)=>a-b);
}

function automaticBridges(m,art){
  const bridges=[];
  for(const component of art.decompose()){
    m.keep(component);
    const [shell,...holes]=component.toPolygons();
    for(const hole of holes){
      const shape=m.make([hole]);
      const {x,y,w,h}=dimensions(shape);
      const width=Math.min(1.45,Math.max(.7,Math.min(w,h)*.38));
      const candidates=[];
      for(const axis of [0,1]){
        const mid=axis===0?y:x;
        const inside=horizontalSegments(hole,axis,mid);
        const outer=horizontalSegments(shell,axis,mid);
        for(let i=0;i<inside.length;i+=2){
          const midpoint=(inside[i]+inside[i+1])/2;
          const before=outer.findLast(a=>a<midpoint),after=outer.find(a=>a>midpoint);
          if(before!==undefined) candidates.push({axis,mid,from:before-.7,to:midpoint,length:midpoint-before});
          if(after!==undefined) candidates.push({axis,mid,from:midpoint,to:after+.7,length:after-midpoint});
        }
      }
      const best=candidates.sort((a,b)=>a.length-b.length)[0];
      if(!best) continue;
      const along=(best.from+best.to)/2,l=best.to-best.from;
      bridges.push(best.axis===0?rect(along,best.mid,l,width):rect(best.mid,along,width,l));
    }
  }
  return bridges.length?m.make(bridges):null;
}

function manualBridges(m,opening,bridges){
  const loops=opening.toPolygons();
  const bars=[];
  for(const {x,y,width,vertical} of bridges){
    const fixed=vertical?x:y, pos=vertical?y:x;
    const edges=loops.flatMap(loop=>horizontalSegments(loop,vertical?1:0,fixed)).sort((a,b)=>a-b);
    for(let i=0;i<edges.length-1;i+=2){
      const [a,b]=[edges[i],edges[i+1]];
      if(pos<a-.1||pos>b+.1) continue;
      const mid=(a+b)/2, l=b-a+2;
      bars.push(vertical?rect(fixed,mid,width,l):rect(mid,fixed,l,width));
      break;
    }
  }
  return bars.length?m.make(bars):null;
}

function buildStencil(m,p,logo,bridges){
  const w=p.width,h=p.plate==='round'?w:p.height;
  const margin=Math.min(p.margin,Math.min(w,h)*.26);
  const fit=p.plate==='round'?.70:1;
  let source=artSection(m,p,logo,(w-2*margin)*fit,(h-2*margin)*fit,Number(p.lines));
  let base=p.plate==='round'?m.make([circle(w/2)]):rounded(m,0,0,w,h,Math.min(margin,5));
  if(p.plate==='contour'){
    const expanded=m.keep(source.offset(margin,'Round',2,96));
    const outlines=expanded.decompose();
    outlines.forEach(m.keep);
    // Keep an unbroken plate even when widely separated words or rows do not touch.
    base=outlines.length===1?m.make([outlines[0].toPolygons()[0]]):
      m.keep(m.keep(source.hull()).offset(margin,'Round',2,96));
  }
  const {min,max}=dimensions(base);
  if(p.handle){
    const tab=rounded(m,max[0]+8,(min[1]+max[1])/2,23,Math.min(24,h*.50),5);
    base=m.sectionUnion([base,tab]);
  }
  source=m.intersect(source,m.inner(base,Math.min(2.4,margin*.7)));
  if(source.isEmpty()) throw new Error('Не удалось разместить надпись в пределах пластины.');
  const automatic=automaticBridges(m,source);
  const manual=manualBridges(m,source,bridges);
  const removed=[automatic,manual].filter(Boolean);
  let opening=removed.length?m.subtract(source,m.sectionUnion(removed)):source;
  const bore=[];
  if(p.holes){
    const available=m.inner(base,4);
    for(const dx of [-1,1]) for(const dy of [-1,1]){
      for(const k of [.43,.39,.33,.28,.22]){
        const x=dx*w*k,y=dy*h*k;
        const hole=m.make([circle(1.55,x,y)]);
        if(m.subtract(hole,available).area()<.005&&m.intersect(hole,m.keep(opening.offset(1.1))).isEmpty()){
          bore.push(hole);
          break;
        }
      }
    }
    if(bore.length!==4) throw new Error('Для четырёх крепёжных отверстий увеличьте поля или размер пластины.');
  }
  if(bore.length) opening=m.sectionUnion([opening,...bore]);
  const cut=m.subtract(base,opening);
  const pieces=cut.decompose();
  pieces.forEach(m.keep);
  const warning=pieces.length!==1?'Есть отдельный островок. Добавьте перемычку через соседний вырез.':'';
  let solid=m.slice(cut,p.thickness);
  const parts=[],graphics=[{section:cut,color:p.body}];
  if(p.ticks){
    const marks=m.make([rect(min[0]+3,0,3,.6),rect(max[0]-3,0,3,.6),rect(0,min[1]+3,.6,3),rect(0,max[1]-3,.6,3)]);
    const safe=m.intersect(marks,cut);
    const depth=Math.min(.3,p.thickness*.3);
    if(!safe.isEmpty()){
      solid=m.subtract(solid,m.slice(safe,depth+.02,p.thickness-depth));
      graphics.push({section:safe,color:p.border});
    }
  }
  parts.push({section:cut,solid,name:'Трафарет',color:p.body});
  return {parts,graphics,openPaths:source.toPolygons(),warning};
}

export function buildStencilTool(wasm,p,logo,bridges){
  const m=context(wasm);
  try{
    const design=p.mode==='coaster'?buildCoaster(m,p,logo):buildStencil(m,p,logo,bridges);
    const asMesh=part=>({...readMesh(part.solid,part.color),name:part.name});
    const total=m.combine(design.parts.map(part=>part.solid));
    if(total.status()!=='NoError') throw new Error('Не удалось построить замкнутую модель.');
    const parts=design.parts.map(asMesh);
    const stl=[readMesh(total,p.body)];
    if(design.holder){parts.push(asMesh(design.holder));stl.push(asMesh(design.holder));}
    const {shift,width,depth}=centerPrintLayout(parts,stl);
    const assembly=design.holder&&p.holderType!=='rack'?parts.map((part,index)=>{
      if(index===parts.length-1) return part;
      const [x,y]=design.holder.center;
      return {...part,positions:part.positions.map((value,i)=>value+[x,y,p.holderWall][i%3])};
    }):undefined;
    return {parts,stl,assembly,svg:exportVector(design.graphics),openPaths:design.openPaths,warning:design.warning,shift,width,depth,holder:Boolean(design.holder)};

  }finally{m.dispose();}
}


function centerPrintLayout(parts,stl){
  const min=[Infinity,Infinity],max=[-Infinity,-Infinity];
  for(const {positions} of parts) for(let i=0;i<positions.length;i+=3) for(let axis=0;axis<2;axis++){
    min[axis]=Math.min(min[axis],positions[i+axis]);
    max[axis]=Math.max(max[axis],positions[i+axis]);
  }
  const shift=min.map((value,i)=>-(value+max[i])/2);
  for(const {positions} of new Set([...parts,...stl])) for(let i=0;i<positions.length;i+=3){
    positions[i]+=shift[0];positions[i+1]+=shift[1];
  }
  return {shift,width:max[0]-min[0],depth:max[1]-min[1]};
}
