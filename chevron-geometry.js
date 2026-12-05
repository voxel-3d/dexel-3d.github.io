import {ExtrudeGeometry,Path,Shape} from 'three';
import {context,readMesh} from './mesh-solid.js';
import {vectorText} from './vector-text.js';
import {emblemContours} from './chevron-emblems.js?v=badge-plus-1';

const curveSegments=24;
const full=2*Math.PI;
const ellipse=(rx,ry,cx=0,cy=0)=>Array.from({length:96},(_,i)=>[cx+rx*Math.cos(i*full/96),cy+ry*Math.sin(i*full/96)]);
const rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
const move=(a,b,d)=>{
  const t=d/Math.hypot(b[0]-a[0],b[1]-a[1]);
  return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
};

function smoothCorners(vertices,radius,cut) {
  if (!radius) return vertices;
  const corners=vertices.map((point,i)=>{
    const before=vertices.at(i-1),after=vertices[(i+1)%vertices.length];
    const l1=Math.hypot(point[0]-before[0],point[1]-before[1]),l2=Math.hypot(point[0]-after[0],point[1]-after[1]);
    const incoming=before.map((value,j)=>(value-point[j])/l1),outgoing=after.map((value,j)=>(value-point[j])/l2);
    const dot=Math.max(-1,Math.min(1,incoming[0]*outgoing[0]+incoming[1]*outgoing[1]));
    const opening=Math.acos(dot);
    if(Math.abs(Math.PI-opening)<1e-6||opening<1e-6) return {a:point,b:point};
    const tangent=Math.tan(opening/2);
    const distance=Math.min(cut?radius:radius/tangent,.47*l1,.47*l2);
    const a=move(point,before,distance),b=move(point,after,distance);
    if(cut||distance<.00001) return {a,b};
    const r=distance*tangent;
    const axis=incoming.map((value,j)=>value+outgoing[j]);
    const factor=Math.hypot(distance,r)/Math.hypot(...axis);
    const center=point.map((value,j)=>value+factor*axis[j]);
    const from=Math.atan2(a[1]-center[1],a[0]-center[0]),to=Math.atan2(b[1]-center[1],b[0]-center[0]);
    const swept=Math.atan2(Math.sin(to-from),Math.cos(to-from));
    return {a,b,center,from,swept,r};
  });
  return corners.flatMap(({a,b,center,from,swept,r})=>{
    if(!center) return a===b?[a]:[a,b];
    const steps=Math.max(2,Math.ceil(curveSegments*Math.abs(swept)/(Math.PI/2)));
    return Array.from({length:steps+1},(_,i)=>{
      if(i===0) return a;
      if(i===steps) return b;
      const t=from+swept*i/steps;
      return [center[0]+r*Math.cos(t),center[1]+r*Math.sin(t)];
    });
  });
}

function outline(p,w,h) {
  if(p.shape==='round'||p.shape==='oval') return ellipse(w/2,h/2);
  if(p.shape==='rocker') {
    const samples=Array.from({length:49},(_,i)=> {
      const x=(i/48-.5)*w;
      return [x,Math.sin(i/48*Math.PI)*h*.34];
    });
    const contour=samples.map(([x,y])=>[x,y-h*.5])
      .concat([...samples].reverse().map(([x,y])=>[x,y+h*.16]));
    return smoothCorners(contour,p.corner,p.cornerType==='cut');
  }
  let polygon;
  if(p.shape==='shield') polygon=[[0,-h/2],[w*.32,-h*.33],[w/2,-h*.10],[w/2,h*.46],[w*.43,h/2],[-w*.43,h/2],[-w/2,h*.46],[-w/2,-h*.10],[-w*.32,-h*.33]];
  if(p.shape==='varangian') polygon=[[0,-h/2],[w*.40,-h*.23],[w/2,h/2],[w*.14,h*.43],[0,h*.49],[-w*.14,h*.43],[-w/2,h/2],[-w*.40,-h*.23]];
  polygon??=rect(-w/2,-h/2,w/2,h/2);
  return smoothCorners(polygon,p.corner,p.shape==='octagon'||p.cornerType==='cut');
}

function dimensions(p) {
  const values=p.size==='custom'?[p.width,p.height]:p.size.split('x').map(Number);
  if(p.shape==='round') values[1]=values[0];
  return values;
}

function sectionStroke(m, loops, width) {
  const strokes=[];
  for(const loop of loops){
    const edges=loop.map((a,i)=>[a,loop[(i+1)%loop.length]]);
    const lengths=edges.map(([a,b])=>Math.hypot(b[0]-a[0],b[1]-a[1]));
    const count=Math.max(2,Math.round(lengths.reduce((sum,n)=>sum+n,0)/Math.max(3.2,width*3.1)));
    const step=lengths.reduce((sum,n)=>sum+n,0)/count;
    let edge=0, consumed=0;
    for(let i=0;i<count;i++){
      const target=(i+.5)*step;
      while(edge<edges.length-1&&consumed+lengths[edge]<target) consumed+=lengths[edge++];
      const [a,b]=edges[edge];
      if (!lengths[edge]) continue;
      const [x,y]=move(a,b,target-consumed);
      const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
      const c=Math.cos(angle),s=Math.sin(angle);
      strokes.push(ellipse(Math.min(step*.34,width*1.1),width*.34).filter((_,j)=>j%4===0)
        .map(([u,v])=>[x+u*c-v*s,y+u*s+v*c]));
    }
  }
  return m.make(strokes);
}

function bevelSolid(wasm,m,section,height,z) {
  const {Mesh,Manifold}=wasm;
  const solids=[];
  for(const component of section.decompose()){
    m.keep(component);
    const [outer,...holes]=component.toPolygons();
    const path=(poly,shape)=>{
      shape.moveTo(...poly[0]);
      for(const point of poly.slice(1)) shape.lineTo(...point);
      shape.closePath();
      return shape;
    };
    const shape=path(outer,new Shape());
    shape.holes=holes.map(hole=>path(hole,new Path()));
    let output;
    // Thinner islands need a smaller setback so their top remains solid.
    for(const bevel of [Math.min(.3,height*.45),Math.min(.14,height*.35),.06]){
      const inset=m.inner(component,bevel);
      if(inset.isEmpty()||inset.area()<component.area()*.22) continue;
      const geo=new ExtrudeGeometry(shape,{depth:height-bevel,bevelEnabled:true,bevelSize:bevel,bevelOffset:-bevel,
        bevelSegments:1,bevelThickness:bevel,curveSegments});
      const p=geo.getAttribute('position').array;
      const vertices=[], indices=[], existing=new Map();
      for(let i=0;i<p.length;i+=3){
        const point=[p[i],p[i+1],p[i+2]];
        const key=point.map(n=>Math.round(n*1e6)).join(',');
        if(!existing.has(key)){
          existing.set(key,vertices.length/3);
          vertices.push(...point);
        }
        indices.push(existing.get(key));
      }
      geo.dispose();
      try{
        const beveled=m.keep(new Manifold(new Mesh({numProp:3,vertProperties:new Float32Array(vertices),triVerts:new Uint32Array(indices)})));
        if(beveled.status()!=='NoError'||beveled.isEmpty()) continue;
        const clean=m.keep(beveled.trimByPlane([0,0,1],0));
        if(clean.status()!=='NoError'||clean.isEmpty()) continue;
        output=m.keep(clean.translate([0,0,z]));
        break;
      }catch{ /* Try a smaller bevel for intricate outlines. */ }
    }
    solids.push(output||m.slice(component,height,z));
  }
  return m.combine(solids);
}

function attachment(m,face,p,w,h) {
  if(!['holes','molle'].includes(p.mount)) return face;
  const safe=m.inner(face,1.3);
  const cuts=[];
  if(p.mount==='molle'){
    if(h<33) throw new Error('Для прорезей MOLLE нужна высота от 33 мм.');
    for(const factor of [.36,.31,.25,.19,.14,.10]){
      const d=w*factor;
      const slots=[-d,d].map(x=>smoothCorners(rect(x-1.6,-12.5,x+1.6,12.5),1.1,false));
      const candidate=m.make(slots);
      if(m.subtract(candidate,safe).area()<.005){ cuts.push(...slots); break; }
    }
    if(!cuts.length) throw new Error('Прорези 25 мм не помещаются в этой форме. Увеличьте высоту.');
  } else {
    for(const dy of [-1,1]) for(const dx of [-1,1]){
      const targets=[[.40,.33],[.35,.32],[.27,.28],[.22,.24],[.14,.20]];
      for(const [fx,fy] of targets){
        const hole=ellipse(1.05,1.05,dx*w*fx,dy*h*fy);
        if(m.subtract(m.make([hole]),safe).area()<.005){cuts.push(hole);break;}
      }
    }
    if(cuts.length!==4) throw new Error('Четыре отверстия не помещаются. Увеличьте размеры.');
  }
  return m.subtract(face,m.make(cuts));
}

function rearProfile(m,face,p,w,h) {
  if(p.mount==='recess'){
    const section=m.inner(face,1.35);
    if(section.isEmpty()) throw new Error('В этой форме нет места под нишу для липучки.');
    return m.slice(section,.66,-.06);
  }
  if(p.mount!=='magnets') return null;
  const radius=Number(p.magnetDiameter)/2+.15;
  if(p.base-p.magnetDepth<.6) throw new Error('Увеличьте толщину основы: над гнездом нужно оставить не менее 0,6 мм.');
  const safe=m.inner(face,1.15);
  for(const y of [0,h*.12,-h*.12,h*.24,-h*.24]){
    for(const x of [w*.32,w*.25,w*.19,w*.12]){
      if(x<radius+1) continue;
      const pair=m.make([-x,x].map(cx=>ellipse(radius,radius,cx,y)));
      if(m.subtract(pair,safe).area()<.005) return m.slice(pair,p.magnetDepth+.06,-.06);
    }
  }
  throw new Error('Два гнезда под магниты не помещаются. Увеличьте шеврон или уменьшите диаметр.');
}

function fitComposition(m,sections,region) {
  if(!sections.length) return sections;
  const combined=m.sectionUnion(sections);
  if(m.subtract(combined,region).area()<.002) return sections;
  const center=section=>{
    const {min,max}=section.bounds();
    return [(min[0]+max[0])/2,(min[1]+max[1])/2];
  };
  const origin=center(combined), anchor=center(region);
  const move=(section,f)=>m.keep(m.keep(section.scale(f)).translate([anchor[0]-origin[0]*f,anchor[1]-origin[1]*f]));
  let lower=0,upper=1;
  for(let i=0;i<14;i++){
    const scale=(lower+upper)/2;
    if(m.subtract(move(combined,scale),region).area()<.002) lower=scale;
    else upper=scale;
  }
  return lower>.02?sections.map(section=>move(section,lower)):sections;
}

function exportMesh(m,body,color,name){
  const mesh=readMesh(m.keep(body.simplify(.001)),color);
  const vertices=mesh.positions;
  const key=i=>[0,1,2].map(j=>Math.round(vertices[i+j]*1e5)).join(',');
  let length=0;
  for(let i=0;i<vertices.length;i+=9){
    const a=key(i), b=key(i+3), c=key(i+6);
    if(a===b||b===c||c===a) continue;
    if(length!==i) vertices.copyWithin(length,i,i+9);
    length+=9;
  }
  return {...mesh,positions:vertices.subarray(0,length),name};
}

export function buildChevron(wasm,p,logo) {
  const m=context(wasm);
  try{
    const [w,h]=dimensions(p), perimeter=m.make([outline(p,w,h)]);
    const face=attachment(m,perimeter,p,w,h);
    const cutOut=m.subtract(perimeter,face);
    const decorated=p.edge!=='none';
    const inset=decorated?p.edgeInset+p.edgeWidth:0;
    const insetFace=m.inner(perimeter,inset+.75);
    if(insetFace.isEmpty()) throw new Error('Кант с таким отступом не помещается. Уменьшите ширину или отступ.');
    const artwork=m.subtract(insetFace,m.keep(cutOut.offset(.65)));
    const art=[];
    let occupied;
    const add=(section,color,name,height=p.raise,finished=false)=>{
      if(occupied) section=m.subtract(section,occupied);
      if(section.isEmpty()||section.area()<.001) return;
      art.push({section,color,name,height,finished});
      occupied=occupied?m.sectionUnion([occupied,section]):section;
    };
    const band=(outside,inside)=>m.subtract(outside,inside);
    let border;
    const outer=decorated&&p.edgeInset>0?m.inner(perimeter,p.edgeInset):perimeter;
    if(['single','tactical'].includes(p.edge)){
      border=band(outer,m.inner(outer,p.edgeWidth));
      if(p.edge==='tactical'){
        const gap=Math.min(w,h)*.07;
        border=m.subtract(border,m.make([rect(-gap,-h,gap,h),rect(-w,-gap,w,gap)]));
      }
    }
    if(p.edge==='double'){
      const d=p.edgeWidth;
      border=m.sectionUnion([band(outer,m.inner(outer,d*.43)),band(m.inner(outer,d*.70),m.inner(outer,d))]);
    }
    if(p.edge==='stitch') border=sectionStroke(m,m.inner(outer,p.edgeWidth*.62).toPolygons(),p.edgeWidth);
    if(border){
      const printArea=m.subtract(perimeter,m.keep(cutOut.offset(.3)));
      add(m.intersect(border,printArea),p.border,'Кант',p.edgeHeight,true);
    }
    const symbols=p.icon==='upload'?(logo?[logo]:[]):emblemContours(p.icon);
    if(p.icon==='upload'&&!logo) throw new Error('Загрузите PNG, JPG или SVG.');
    const side=symbols.length&&['left','right'].includes(p.iconSlot);
    const upper=symbols.length&&p.iconSlot==='center';
    const {min,max}=insetFace.bounds();
    const availableW=max[0]-min[0], availableH=max[1]-min[1];
    const iconSize=Math.min(availableW*.27,availableH*(upper?.35:.66))*p.iconScale/100;
    const reserve=side?iconSize+.9:0;
    const span=Math.max(2,availableW-2.5-reserve);
    const textX=side?(p.iconSlot==='left'?1:-1)*reserve/2:0;
    const rows=Number(p.lines), spacing=availableH*(upper?.49:.72)/rows;
    const centerY=(min[1]+max[1])/2;
    const textY=centerY+(upper?-availableH*.18:0);
    const items=[];
    const alignText={sans:1,wide:1.16,narrow:.8}[p.font];
    for(let i=1;i<=rows;i++){
      const letters=vectorText(p['line'+i],span,Math.min(p['typeSize'+i],spacing*.83),textX+p['x'+i],
        textY+(1+(rows-1)/2-i)*spacing+p['y'+i],false,{
          aspect:alignText,tracking:p['track'+i],align:p['align'+i]});
      if(letters.length) items.push({section:m.make(letters),color:p.ink,name:'Текст',height:p.raise,finished:true});
    }
    if(rows>1&&p.divider!=='none'){
      const dividerY=textY+(rows/2-1)*spacing;
      const halfWidth=span*(p.divider==='plate'?.38:.30);
      const halfHeight=p.divider==='plate'?Math.min(spacing*.17,1.25):.24;
      const section=m.make([smoothCorners(rect(textX-halfWidth,dividerY-halfHeight,textX+halfWidth,dividerY+halfHeight),.2,false)]);
      items.push({section,color:p.border,name:'Разделитель',height:p.raise*.7});
    }
    if(symbols.length){
      const x=p.iconX+(side?(p.iconSlot==='left'?-1:1)*(availableW/2-1-iconSize/2):0);
      const y=p.iconY+centerY+(upper?availableH*.245:0);
      const angle=p.iconAngle*Math.PI/180, cos=Math.cos(angle), sin=Math.sin(angle);
      symbols.forEach(symbol=>{
        const zones=symbol.groups.map(g=>{
          const loops=g.map(loop=>loop.map(([u,v])=>[x+(u*cos-v*sin)*iconSize,y+(u*sin+v*cos)*iconSize]));
          return symbol.evenOdd?m.keep(new wasm.CrossSection(loops,'EvenOdd')):m.make(loops);
        });
        if(zones.length) items.push({section:m.sectionUnion(zones),color:symbol.color||p.iconColor,name:'Эмблема',
          height:p.iconSlot==='watermark'?p.raise*.56:p.raise});
      });
    }
    const fitted=p.autoFit?fitComposition(m,items.map(item=>item.section),insetFace):items.map(item=>item.section);
    items.forEach(({color,name,height,finished},i)=>{
      let section=m.intersect(fitted[i],artwork);
      if(name==='Эмблема'){
        const text=art.filter(part=>part.name==='Текст'||part.name==='Разделитель').map(part=>part.section);
        if(text.length) section=m.subtract(section,m.keep(m.sectionUnion(text).offset(.18)));
      }
      add(section,color,name,height,finished);
    });
    const inlay=p.reliefMode==='inlay';
    const backside=rearProfile(m,face,p,w,h);
    const backing=m.slice(face,p.base);
    let base=backside?m.subtract(backing,backside):backing;
    const floor=p.mount==='recess'?.6:p.mount==='magnets'?p.magnetDepth:0;
    const depth=Math.min(p.raise,p.base-.65,p.base-floor-.35);
    if(inlay&&depth<.399) throw new Error('Добавьте толщину основы или уменьшите глубину гнёзд: для инлея нужно от 0,4 мм.');

    if(inlay&&occupied) base=m.subtract(base,m.slice(occupied,depth+.05,p.base-depth));
    const solids=[{color:p.body,name:'Основа',body:base}];
    for(const {section,color,name,height,finished} of art){
      const body=inlay?m.slice(section,depth,p.base-depth):
        p.chamfer==='soft'&&finished?bevelSolid(wasm,m,section,height,p.base):m.slice(section,height,p.base);
      solids.push({color,name,body});
    }
    // The full backing is the monochrome STL for an inlay. 3MF keeps each
    // colored insert separate, face-down at Z=0, without duplicated volume.
    const combined=inlay?(backside?m.subtract(backing,backside):backing):m.combine(solids.map(part=>part.body));
    if(combined.status()!=='NoError') throw new Error('Не удалось построить замкнутый шеврон.');
    const arrange=body=>inlay?m.keep(m.keep(body.rotate([180,0,0])).translate([0,0,p.base])):body;
    const parts=solids.map(({body,name,color})=>exportMesh(m,body,color,name));
    const exportParts=inlay?solids.map(({body,name,color})=>exportMesh(m,arrange(body),color,name)):parts;
    return {parts,exportParts,inlayDepth:inlay?depth:null,stl:[exportMesh(m,arrange(combined),p.body,'Шеврон')]};
  }finally{m.dispose();}
}
