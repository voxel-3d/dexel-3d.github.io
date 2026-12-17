import {attachTailoredAccessories} from './lamp-tailored-mount.js?v=1';
import {extraTower} from './lamp-extra-towers.js?v=deco-trace-1';
import {industrialTower} from './lamp-industrial.js?v=cyber-reference-1';
import {cableY,spindleSeat,withSpindle} from './lamp-spindle.js';
import {tieredPagoda} from './lamp-tiered.js?v=ref-shape-1';
import {lineRoute,straightTrack} from './lamp-routing.js';
import {isSilhouette,silhouetteLamp} from './lamp-silhouettes.js?v=shoji-400-1';
import {basicPagoda} from './lamp-basic-pagoda.js?v=refine-six-1';
import {crown,lampArchitecture,lampFootprint,lampRegister,petalOffset,referenceBio,bioRibbonPhase} from './lamp-architecture.js?v=bio-feet-2';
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
  a-=referenceBio(p)?bioRibbonPhase(p,t):turn;
  const angleStep=tau/p.sides;
  const polygon=p.profile==='polygon'?Math.cos(angleStep/2)/Math.cos((fraction(a/angleStep+.5)-.5)*angleStep):1;
  const facet=p.roundDock?mix(1,polygon,smooth(Math.min(1,t*12))):polygon;
  const phase=p.seed?(p.seed%3571)/3571*tau:0;
  const wave=(a*p.frequency+phase);
  const edge=Math.min(1,t*16,(1-t)*16);
  let relief=0;
  switch(p.pattern){
    case 'rib': case 'twist': relief=(.5+.5*Math.cos(wave))**2;break;
    case 'wave': relief=.5+.5*Math.sin(wave+t*tau*2);break;
    case 'diamond': relief=(1-Math.abs(Math.sin(wave*.5+t*tau*2.5)))*(1-Math.abs(Math.sin(wave*.5-t*tau*2.5)));break;
    case 'gothic': {
      const row=t*2.15;
      const section=fraction(row);
      const aisle=Math.abs(fraction(wave/tau+.5)-.5);
      const arch=section<.54?.34:.34*Math.sqrt(Math.max(0,1-((section-.54)/.45)**2));
      relief=Math.max(0,1-Math.abs(aisle-arch)*24)*Math.min(1,section*28,(1-section)*22);
      break;
    }
    case 'honeycomb': {
      const row=t*p.frequency*.67, col=a*p.frequency/tau;
      let edgeDistance=Infinity;
      for(const rowIndex of [Math.floor(row),Math.ceil(row)]){
        const x=Math.abs(fraction(col-rowIndex*.5+.5)-.5);
        const y=Math.abs(row-rowIndex);
        edgeDistance=Math.min(edgeDistance,Math.abs(Math.max(x,x*.5+y*.73)-.48));
      }
      relief=Math.max(0,1-edgeDistance*9);
      break;
    }
    case 'step': relief=Math.min(1,Math.floor(t*13)%3*.48);break;
    case 'modular': relief=-Math.max(0,1-Math.abs((fraction(a*p.sides/tau)-.5)*13));break;
  }
  const drift=p.seed?Math.sin(a*3+phase)*Math.sin(Math.PI*t)*(.3+(p.seed%71)/100):0;
  return desiredRadius(p,t)*facet + edge*(p.relief*relief+drift);
}

function vesselRings(p) {
  const columnFactor=Math.max(8,Math.ceil((referenceBio(p)?216:128)/p.sides));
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
  const built=buildLamp(m,p,art,wasm);
  return attachTailoredAccessories(m,p,built);
}
function buildLamp(m,p,art,wasm){
  if(['pagodaLantern','decoTower'].includes(p.architecture))return extraTower(m,p);
  if(['modular','cyber'].includes(p.architecture)&&p.sides===4&&p.pattern==='modular'&&
    p.profile==='polygon'&&p.plinth==='facets'&&p.socket==='strip'&&p.roof==='terrace'&&
    p.tiers===(p.architecture==='cyber'?2:1)&&p.screen==='auto'&&p.lattice&&
    p.grilleMode==='frame'&&!p.customRoof&&!p.manualWall)return industrialTower(m,p);
  if(isSilhouette(p))return silhouetteLamp(m,p);
  if(p.basicPagoda&&p.architecture==='pagoda'&&p.sides===4){
    if(p.socket==='strip'&&p.roof==='pagoda'&&!p.customRoof&&!p.manualWall&&
      !p.accessories?.some(item=>item.enabled)&&p.grilleMode==='frame')return tieredPagoda(m,p);
    return basicPagoda(m,p,wasm,crown);
  }
  const ratio=p.profile==='polygon'?Math.cos(Math.PI/p.sides):1;
  const bottom=Math.max(p.bottom,p.socket==='strip'?54:p.mount+60,(p.mount+2*(p.wall+6))/ratio);
  const params={...p,bottom,floor:0,flatCollar:6,roundDock:true};
  const spindle=p.socket==='strip';
  // The flat window panels already diffuse the light. Omit the duplicate
  // bayonet shade and its solid seat on the panelled strip towers.
  if(spindle&&['modular','gothic','cyber'].includes(p.architecture)){
    const r=bottom/2,seat=p.feet?1.2:6,lift=p.feet?(p.architecture==='gothic'?6:12):0;
    const footprint=lampFootprint(m,p,r+7);
    const plate=m.combine([m.slice(footprint,seat),lampRegister(m,p,r+1.2,seat)]);
    const rear=footprint.bounds().max[1],run=rear-cableY+1;
    const cuts=[];
    if(p.wire){
      cuts.push(m.move(m.cylinder(2.25,seat+1,-.5),[0,cableY,0]));
      if(!lift){
        const notch=m.profile([[-2,-.1],[2,-.1],[2,3],[0,5],[-2,3]],run);
        cuts.push(m.move(m.rotate(notch,[0,0,90]),[0,cableY+run/2,0]));
      }
    }
    const deck=m.clipped(spindleSeat(m,plate,seat),cuts);
    const result=lampArchitecture(m,wasm,p,r,null,null,deck,seat);
    return withSpindle(m,p,result,lift+seat,lift+seat+p.height-5,[0,rear,lift?lift/2:1.5]);
  }
  const rings=vesselRings({...params,floor:.25});
  if(spindle){
    // Leave clearance for the strip even with a narrow custom waist.
    for(const ring of rings.radii)for(let i=0;i<ring.length;i++)ring[i]=Math.max(ring[i],p.wall+16.5);
  }
  const shadeRings=p.architecture==='bio'?{
    ...rings,radii:rings.radii.map((ring,i)=>ring.map(value=>value+petalOffset(p,rings.heights[i])))
  }:rings;
  const shell=lampShade(m,wasm,params,shadeRings);
  const r=rings.radii[0][0],fit=.25;
  const socketRadius=p.mount/2;
  const floor=p.feet?(spindle?1.6:3.2):9.5, collar=5.8, keyDepth=1.35, keyHeight=1.55;
  const inner=r-p.wall-fit;
  const maxShade=Math.max(...rings.radii.map(ring=>Math.max(...ring)));
  const clearance=Math.max(maxShade+1.1,r+3.1)+(p.architecture==='bio'?0:2.3);
  const fittedBio=referenceBio(p);
  const outerRadius=fittedBio?r+1.85:clearance+(p.architecture==='bio'?2.35:1.2);
  const plinth=outerRadius+(fittedBio?2.45:p.trim?5:3);
  const lower=lampFootprint(m,p,plinth+(fittedBio?1.25:2.4));
  const upper=lampFootprint(m,p,plinth);
  const register=lampRegister(m,p,outerRadius,floor);
  const shelf=m.disk(r+2.8);
  const outerGuide=m.subtract(shelf,m.disk(r+fit));
  const receiver=m.subtract(m.disk(inner),m.disk(inner-3.1));
  const socketLand=m.subtract(m.disk(socketRadius+2.35),m.disk(socketRadius+.25));
  const insideGuide=p.socket==='strip'?receiver:m.sectionUnion([receiver,socketLand]);
  const deck=m.combine([m.slice(lower,1.22),m.slice(upper,floor-1.2,1.2),register,
    m.slice(outerGuide,collar+.05,floor-.05),m.slice(insideGuide,collar+.05,floor-.05)]);

  const through=['e27','e14'].includes(p.socket);
  const trackY=spindle?cableY:Math.max(inner-13,p.socket==='strip'?0:socketRadius+9);
  const length=2*Math.sqrt((inner-3.5)**2-(trackY+5.25)**2);
  const track=spindle?null:straightTrack(m,length,trackY,floor);
  const recess=p.socket==='strip'?track:
    m.combine([track,m.cylinder(socketRadius+.25,floor+collar+.5,through?-.2:floor-.95)]);

  const keys=[],slots=[];
  const angular=(outline,start,sweep)=>m.rotate(m.revolve(outline,sweep),[0,0,start]);
  for(const angle of [0,120,240]){
    const root=r-p.wall, tip=root-keyDepth;
    keys.push(angular([[tip,0],[root+.12,0],[root+.12,keyHeight],[tip,keyHeight-.25]],angle,9));
    const angularFit=fit/inner*180/Math.PI;
    const channelStart=angle-angularFit, channelAngle=32+2*angularFit;
    const cutRadius=tip-fit;
    const roof=floor+keyHeight+fit;
    slots.push(angular([[cutRadius,floor-.03],[inner+.06,floor-.03],[inner+.06,roof+inner-cutRadius+.06],
      [cutRadius,roof]],channelStart,channelAngle));
    slots.push(angular([[cutRadius,floor-.03],[inner+.055,floor-.03],[inner+.055,floor+collar+.2],
      [cutRadius,floor+collar+.2]],channelStart,9+2*angularFit));
  }
  const shade=m.combine([shell,...keys]);
  // The outlet is open at the outer edge. Its roof rises at 45°.
  const rear=lower.bounds().max[1];
  const run=rear-trackY+1;
  const notch=m.profile([[-2,-.14],[2,-.14],[2,3],[0,5],[-2,3]],run);
  const outlet=p.wire?m.move(m.rotate(notch,[0,0,90]),[0,trackY+run/2,0]):null;
  const cablePort=p.wire?m.move(m.cylinder(2.25,floor+.15,-.1),[0,trackY,0]):null;
  const base=m.clipped(spindle?spindleSeat(m,deck,floor):deck,[...(recess?[recess]:[]),...(cablePort?[cablePort]:[]),...slots,...(outlet&&!p.feet?[outlet]:[])]);
  const lifted=m.move(m.rotate(shade,[0,0,21]),[0,0,floor]);
  const result=lampArchitecture(m,wasm,p,clearance,shade,lifted,base,floor,lower);
  const lift=p.feet?6:0;
  if(spindle)return withSpindle(m,p,result,lift+floor,lift+floor+p.height-5,[0,rear,lift?lift/2:1.5]);
  const led=lineRoute(length,trackY,lift+floor-1.2,p.wire?[0,rear,lift?lift/2:1.5]:null,'внутри основания вдоль хорды');
  if(p.wire)led.cable=[[0,trackY,lift+floor-1.2],[0,trackY,lift?lift/2:1.5],led.exit];
  return {...result,led};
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
