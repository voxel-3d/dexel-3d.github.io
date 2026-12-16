import {tailoredCatalog} from './lamp-tailored-catalog.js?v=1';
import {single} from './workshop-solid.js';

const baseName=/^(основан|нижняя (крышка основания|обвязка|плита)|скошенный цоколь|ступен|опора цоколя|броня ножек|опорное кольцо|подставка)/i;
const overlap=(a,b)=>a.min.every((x,i)=>x<=b.max[i]+.002&&a.max[i]>=b.min[i]-.002);
const combine=(m,parts)=>parts.length?m.combine(parts):null;
function clipLargest(m,solid){
  if(solid.isEmpty())return null;
  const pieces=solid.decompose().map(m.keep);
  return pieces.sort((a,b)=>b.volume()-a.volume())[0]??null;
}
function pose(m,profile,y,depth){
  return m.move(m.rotate(m.slice(profile,depth),[90,0,0]),[0,y+depth,0]);
}
function wireZones(m,led){
  const zones=[];
  for(let i=1;i<(led?.cable?.length??0);i++){
    const a=led.cable[i-1],b=led.cable[i];
    // Internal vertical traces are outside the dock; the lateral exit remains clear.
    const lo=a.map((v,j)=>Math.min(v,b[j])-2.4),hi=a.map((v,j)=>Math.max(v,b[j])+2.4);
    zones.push(m.box(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2],(hi[0]+lo[0])/2,(hi[1]+lo[1])/2,lo[2]));
  }
  return zones;
}
function dock(m,entry,side,parts,base,cable){
  const minY=Math.min(...base.map(o=>o.box.min[1])),maxY=Math.max(...base.map(o=>o.box.max[1]));
  const ys=[0,-.18,.18,-.34,.34,-.43,.43].map(t=>(minY+maxY)/2+t*(maxY-minY));
  const reach=entry.reach??29;
  const ground=Math.min(...base.map(o=>o.box.min[2]),0);
  const ySize=Math.max(6,Math.min(11,(maxY-minY)*.27));
  for(const yc of ys){
    const hits=[];
    for(const z of [1,3,5,7,9,11,13,16,19]){
      const ray=[side*1200,yc,z],to=[-side*1200,yc,z];
      for(const {solid,box} of base){
        if(yc<box.min[1]||yc>box.max[1]||z<box.min[2]||z>box.max[2])continue;
        const h=solid.rayCast(ray,to)[0];
        if(h)hits.push({edge:h.position[0]*side,z});
      }
    }
    hits.sort((a,b)=>b.edge-a.edge);
    const seen=new Set();
    for(const {edge,z} of hits){
      const tag=Math.round(edge*2);
      if(seen.has(tag))continue;seen.add(tag);
      const y0=yc-ySize/2,padHeight=Math.max(9,z+3.5);
      const point=(x,h)=>[side*(edge+x),ground+h];
      const pad=m.section([point(-4,0),point(14,0),point(14,2.4),point(5,padHeight-1.6),point(0,padHeight),point(-4,padHeight)]);
      const join=pose(m,pad,y0,ySize);
      const relevantBase=base.filter(p=>overlap(p.box,join.boundingBox())).map(p=>p.solid);
      const seating=combine(m,relevantBase);
      if(!seating||m.intersect(join,seating).volume()<2)continue;
      for(const [push,height] of [[5,1],[9,1],[12,.72]]){
        const profile=m.sectionUnion(entry.outlines.map(poly=>m.section(poly.map(([u,v])=>point(push+reach*u,(entry.rise??29)*height*v)))));
        const trim=pose(m,profile,y0,Math.min(6,ySize));
        const sole=m.box(reach+push-3,ySize,1.9,side*(edge+(reach+push+3)/2),yc,ground);
        const blank=m.combine([join,trim,sole]);
        const bounds=blank.boundingBox();
        const cuts=parts.filter(p=>overlap(p.box,bounds)).map(o=>o.solid);
        for(const solid of cable)if(overlap(solid.boundingBox(),bounds))cuts.push(solid);
        const mask=combine(m,cuts);
        if(!mask)continue;
        if(m.intersect(trim,mask).volume()>trim.volume()*.14)continue;
        const finished=clipLargest(m,m.subtract(blank,mask));
        if(!finished||finished.status()!=='NoError'||finished.volume()<blank.volume()*.55)continue;
        if(m.intersect(m.move(finished,[-side*.09,0,0]),seating).volume()<.09)continue;
        if(Math.abs(finished.boundingBox().min[2]-ground)>.005)continue;
        return finished;
      }
    }
  }
  return null;
}
export function attachTailoredAccessories(m,p,built){
  const entries=tailoredCatalog[p.architecture],selected=p.tailoredAccessories;
  if(!entries?.length||!selected?.length)return built;
  const parts=built.view.map(part=>({solid:part.solid,box:part.solid.boundingBox(),name:part.name}));
  let base=parts.filter(o=>baseName.test(o.name)&&o.box.min[2]<21&&o.box.max[2]>0);
  if(!base.length)base=parts.filter(o=>o.box.min[2]<7&&o.box.max[2]<24);
  if(!base.length)return {...built,note:built.note+' Подходящей поверхности для обвеса нет.'};
  const notes=[],placed=new Set(),cable=wireZones(m,built.led);
  for(const item of selected.slice(0,2)){
    const side=item.side==='left'?-1:item.side==='right'?1:0;
    const entry=entries.find(x=>x.id===item.id);
    if(!entry||!side||placed.has(side))continue;
    placed.add(side);
    const at=side<0?'слева':'справа';
    const solid=dock(m,entry,side,parts,base,cable);
    if(!solid){notes.push('Не удалось посадить «'+entry.label+'» '+at+' при текущих размерах.');continue;}
    const name='Декор · '+entry.label+' ('+at+')',color=p.body;
    const [itemView]=single(solid,name,color);
    built.view.push(itemView);
    built.exploded.push({...itemView,solid:m.move(solid,[side*18,0,4])});
    built.groups.push(single(m.rotate(solid,[90,0,0]),name,color));
    parts.push({solid,box:solid.boundingBox(),name});
  }
  if(built.view.some(o=>o.name.startsWith('Декор · ')))notes.unshift('Примерьте дополнения к боковинам основания и приклейте по месту. Снизу они опираются на стол.');
  return {...built,note:[built.note,...notes].filter(Boolean).join(' ')};
}
