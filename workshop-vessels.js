import {single,tau} from './workshop-solid.js';

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const mix=(a,b,t)=>a+(b-a)*t;
const fraction=value=>value-Math.floor(value);
const smooth=t=>t*t*(3-2*t);

function desiredRadius(p,t) {
  const shape=p.profile;
  const lower=p.bottom/2, middle=p.waist/2, upper=p.top/2;
  if(shape==='cylinder'||shape==='polygon'){
    return t<.5?mix(lower,middle,t*2):mix(middle,upper,t*2-1);
  }
  if(shape==='cone') return mix(lower,upper,t);
  const waist=shape==='amphora'?.70:shape==='tulip'?.29:.5;
  const radius=t<waist?mix(lower,middle,smooth(t/waist)):
    mix(middle,upper,smooth((t-waist)/(1-waist)));
  const swell=shape==='barrel'?.12:shape==='amphora'?.10:0;
  return radius+lower*swell*Math.sin(Math.PI*t);
}

function surfaceRadius(p,t,angle){
  let a=angle;
  const turn=(p.pattern==='twist'||(p.profile==='polygon'&&p.pattern!=='modular'))?p.twist*t*Math.PI/180:0;
  a-=turn;
  const angleStep=tau/p.sides;
  const facet=p.profile==='polygon'?Math.cos(angleStep/2)/Math.cos((fraction(a/angleStep+.5)-.5)*angleStep):1;
  const phase=p.seed?(p.seed%3571)/3571*tau:0;
  const wave=(a*p.frequency+phase);
  const edge=Math.min(1,t*16,(1-t)*16);
  let relief=0;
  switch(p.pattern){
    case 'rib': case 'twist': relief=(.5+.5*Math.cos(wave))**2;break;
    case 'wave': relief=.5+.5*Math.sin(wave+t*tau*2);break;
    case 'diamond': relief=(1-Math.abs(Math.sin(wave*.5+t*tau*2.5)))*(1-Math.abs(Math.sin(wave*.5-t*tau*2.5)));break;
    case 'step': relief=Math.min(1,Math.floor(t*13)%3*.48);break;
    case 'modular': relief=-Math.max(0,1-Math.abs((fraction(a*p.sides/tau)-.5)*13));break;
  }
  const drift=p.seed?Math.sin(a*3+phase)*Math.sin(Math.PI*t)*(.3+(p.seed%71)/100):0;
  return desiredRadius(p,t)*facet + edge*(p.relief*relief+drift);
}

function vesselRings(p) {
  const columnFactor=Math.max(8,Math.ceil(128/p.sides));
  const count=p.sides*columnFactor;
  const height=p.height;
  const steps=Math.max(72,Math.ceil(height/.95));
  // A floor ring coincides with the start of the cavity.
  const heights=[0,...Array.from({length:steps},(_,i)=>(i+1)*height/steps),p.floor]
    .sort((a,b)=>a-b).filter((z,i,list)=>!i||z-list[i-1]>.0001);
  const radii=[];
  for(const z of heights){
    const collar=p.flatCollar??0;
    const t=Math.max(0,(z-collar)/(height-collar));
    const ring=[];
    for(let i=0;i<count;i++){
      const target=surfaceRadius(p,t,i*tau/count);
      const old=radii.at(-1)?.[i]??target;
      const limit=radii.length?(z-heights[radii.length-1])*.79:0;
      ring.push(Math.max(p.wall+3,clamp(target,old-limit,old+limit)));
    }
    radii.push(ring);
  }
  return {radii,heights,count};
}

function tubeMesh(m,wasm,p,rings,solidBlank=false){
  const {radii,heights,count}=rings;
  const firstInterior=heights.findIndex(z=>z>=p.floor-.001);
  const positions=[],indices=[];
  function append(i,wall){
    for(let j=0;j<count;j++){
      const r=radii[i][j]-wall,a=j*tau/count;
      positions.push(r*Math.cos(a),r*Math.sin(a),heights[i]);
    }
  }
  function quad(a,b,c,d){indices.push(a,b,c,a,c,d);}
  const stitch=(a,b,reverse=false)=>{
    for(let i=0;i<count;i++){
      const next=(i+1)%count;
      if(reverse) quad(a+i,b+i,b+next,a+next);
      else quad(a+i,a+next,b+next,b+i);
    }
  };
  function cap(ring,z,reverse){
    const center=positions.length/3;
    positions.push(0,0,z);
    for(let i=0;i<count;i++){
      const a=ring+i,b=ring+(i+1)%count;
      indices.push(center,reverse?b:a,reverse?a:b);
    }
  }
  heights.forEach((z,i)=>append(i,0));
  for(let i=1;i<heights.length;i++) stitch((i-1)*count,i*count);
  const rim=(heights.length-1)*count;
  if(solidBlank) cap(rim,heights.at(-1),false);
  else{
    const inside=positions.length/3;
    for(let i=firstInterior;i<heights.length;i++) append(i,p.wall);
    for(let i=firstInterior+1;i<heights.length;i++) stitch(inside+(i-firstInterior-1)*count,inside+(i-firstInterior)*count,true);
    stitch(rim,inside+(heights.length-1-firstInterior)*count);
    cap(inside,heights[firstInterior],false);
  }
  cap(0,0,true);
  const mesh=new wasm.Mesh({numProp:3,vertProperties:new Float32Array(positions),triVerts:new Uint32Array(indices)});
  return m.keep(new wasm.Manifold(mesh));
}

export function vasePlanter(m,p,art,wasm){
  const rings=vesselRings(p);
  const body=tubeMesh(m,wasm,p,rings);
  if(p.style==='vase'){
    if(!p.spiral) return {groups:[single(body,'Ваза',p.body)]};
    const blank=tubeMesh(m,wasm,p,rings,true);
    return {groups:[single(blank,'Заготовка для Vase Mode',p.body)],view:single(body,'Предпросмотр одной стенки',p.body),
      massVolume:body.volume(),note:'В слайсере включите спиральную печать, задайте ширину линии и толщину дна. Экспорт содержит цельную заготовку; масса оценена по одной стенке.'};
  }
  const diameter=Math.max(...rings.radii[0]),drain=diameter*.57;
  const holes=Array.from({length:p.drainage},(_,i)=>{
    const a=i*tau/p.drainage,r=Math.min(3,diameter*.105);
    return m.move(m.cylinder(r,p.floor+1,-.2),[drain*Math.cos(a),drain*Math.sin(a),0]);
  });
  const drained=m.clipped(body,holes);
  const t=2.3,r=diameter+7;
  const tray=m.revolve([[0,0],[r,0],[r,8],[r-t,8],[r-t,t],[0,t]]);
  const feet=Array.from({length:3},(_,i)=>{
    const a=i*tau/3;
    return m.move(m.cylinder(3.1,2.4,t-.08,2.1),[diameter*.83*Math.cos(a),diameter*.83*Math.sin(a),0]);
  });
  const saucer=m.combine([tray,...feet]);
  return {groups:[single(drained,'Кашпо',p.body),single(saucer,'Поддон',p.accent)],
    view:[...single(saucer,'Поддон',p.accent),...single(m.move(drained,[0,0,t+2.32]),'Кашпо',p.body)]};
}

export function lamp(m,p,art,wasm){
  const ratio=p.profile==='polygon'?Math.cos(Math.PI/p.sides):1;
  const bottom=Math.max(p.bottom,(p.mount+2*(p.wall+6))/ratio);
  const params={...p,bottom,floor:0,flatCollar:4};
  const rings=vesselRings({...params,floor:.25});
  // Build two boundary surfaces between exactly the same rings so the
  // diffuser is open at each end and seats in the base groove.
  const shell=lampShade(m,wasm,params,rings);
  const r=Math.max(...rings.radii[0]),fit=.25;
  const dock=p.profile==='polygon'?m.section(rings.radii[0].map((x,i)=>[x*Math.cos(i*tau/rings.count),x*Math.sin(i*tau/rings.count)])):m.disk(r);
  const shelf=m.disk(r+2.8);
  const socketRadius=p.mount/2;
  const bottomHeight=2.5, seatHeight=3.2;
  const blank=m.slice(shelf,bottomHeight);
  const outerGuide=m.subtract(shelf,m.offset(dock,fit));
  const insideGuide=m.subtract(m.inner(dock,p.wall+fit),m.disk(socketRadius+.25));
  const deck=m.combine([blank,m.slice(outerGuide,seatHeight+.1,bottomHeight-.1),
    m.slice(insideGuide,seatHeight+.1,bottomHeight-.1)]);
  const through=['e27','e14'].includes(p.socket);
  const recess=m.cylinder(socketRadius+.25,7,through?-.2:1.55);
  // A V-sided cable outlet grows from the print bed without a flat roof.
  const notch=p.wire?m.rotate(m.profile([[-3.4,-.14],[3.4,-.14],[.04,3.8]],r+4),[0,0,90]):null;
  const outlet=notch?m.move(notch,[0,-(r+4)/2,0]):null;
  const base=m.clipped(deck,[recess,...(outlet?[outlet]:[])]);
  const diffuser=p.accent;
  const lifted=m.move(shell,[0,0,bottomHeight]);
  return {groups:[single(base,'Основание',p.body),single(shell,'Рассеиватель',diffuser)],
    view:[...single(base,'Основание',p.body),{solid:lifted,name:'Рассеиватель',color:diffuser,glow:true}],
    note:'Направляющий паз с зазором 0,25 мм. Диаметр посадки измеряйте по своей светодиодной вставке.'};
}

function lampShade(m,wasm,p,{radii,heights,count}){
  const positions=[],indices=[],n=heights.length;
  for(const wall of [0,p.wall]){
    radii.forEach((ring,k)=>{
      ring.forEach((r,j)=>{
        const a=j*tau/count;
        positions.push((r-wall)*Math.cos(a),(r-wall)*Math.sin(a),heights[k]);
      });
    });
  }
  const block=n*count;
  for(let i=0;i<n;i++) for(let j=0;j<count;j++){
    const a=i*count+j,b=i*count+(j+1)%count,c=a+count,d=b+count;
    if(i<n-1) indices.push(a,b,d,a,d,c,a+block,d+block,b+block,a+block,c+block,d+block);
    if(i===n-1) indices.push(a,b,b+block,a,b+block,a+block);
    if(i===0) indices.push(a,a+block,b+block,a,b+block,b);
  }
  return m.keep(new wasm.Manifold(new wasm.Mesh({numProp:3,vertProperties:new Float32Array(positions),
    triVerts:new Uint32Array(indices)})));
}
