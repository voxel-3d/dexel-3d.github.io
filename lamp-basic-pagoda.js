import {cableY,spindleSeat,withSpindle} from './lamp-spindle.js';
import {lineRoute,trackWidth} from './lamp-routing.js';
import {rect,single} from './workshop-solid.js';
import {basicRoof} from './lamp-basic-roof.js';
import {wallDesign} from './lamp-wall-editor.js';
import {grilleSection,resolveGrille} from './lamp-grilles.js';
import {accessoryParts,mountAccessory} from './lamp-accessories.js?v=annex-1';

const silver='#a6aeb8';

function chamfer(m,w,c,x=0,y=0){
  const a=w/2;
  return m.section([[-a+c,-a],[a-c,-a],[a,-a+c],[a,a-c],[a-c,a],[-a+c,a],[-a,a-c],[-a,-a+c]]
    .map(([u,v])=>[x+u,y+v]));
}
function onFace(m,solid,r,z=0,side=0){
  return m.rotate(m.move(m.rotate(solid,[90,0,90]),[r,0,z]),[0,0,90*side]);
}
function baseParts(m,p,k,d,add){
  const shape=chamfer(m,122*k,4*k);
  const skirt=m.subtract(m.combine([m.slice(shape,7),m.loft(shape,2,[1-4/(122*k),1-4/(122*k)],7)]),
    m.slice(chamfer(m,113*k,3*k),9.2,-.1));
  const cuts=[];
  for(let side=0;side<4;side++)for(let i=-3;i<=3;i++){
    const x=i*4.4*k,b=.9;
    cuts.push(onFace(m,m.slice(m.section([[x-b,2],[x+b,2],[x+b,7.99],[x,8.95],[x-b,7.99]]),8*k),55*k,0,side));
  }
  if(p.wire)cuts.push(onFace(m,m.slice(m.section([[-2,-.1],[2,-.1],[2,3],[0,5],[-2,3]]),14*k),51*k,0,1));
  add(single(m.clipped(skirt,cuts),'Основание · нижняя ступень',p.body),[0,0,d],[0,0,-10]);
  const shoulder=chamfer(m,110*k,3*k);
  const ledge=m.subtract(chamfer(m,117.9*k,3.8*k),chamfer(m,109*k,2*k));
  const walls=m.subtract(shoulder,chamfer(m,105*k,2*k));
  const collar=m.combine([m.slice(walls,9),m.slice(ledge,1.3)]);
  add(single(collar,'Основание · полая ступень',p.body),[0,0,d+9],[0,0,0]);

  const deck=m.slice(shoulder,3);
  const recess=m.cylinder(p.mount*.5+.3,3.2,-.1);
  const radius=Math.max(6,49.5*k-13);
  const strip=p.socket==='strip';
  const port=strip?[0,cableY,0]:[-radius-3,radius,0];
  const wireCuts=p.wire?[m.move(m.cylinder(2.25,3.2,-.1),port)]:[];
  for(let side=0;side<4;side++){
    for(const i of [-1,1]){
      const oval=m.round(25*k,2.4,.8,i*17*k,51*k);
      wireCuts.push(m.rotate(m.slice(oval,3.2,-.1),[0,0,90*side]));
    }
    const socket=chamfer(m,7.5*k+.26,.85*k,50*k,50*k);
    wireCuts.push(m.rotate(m.slice(socket,1,2.1),[0,0,90*side]));
  }
  if(!strip)wireCuts.push(recess,m.slice(m.section(rect(2*radius,trackWidth,0,radius)),1.1,2));
  const plate=m.clipped(deck,wireCuts);
  add(single(strip?spindleSeat(m,plate,3):plate,'Основание · посадочная плита',p.body),
    [0,0,d+18],[0,0,7]);
  for(let i=0;i<4;i++){
    const a=90*i;
    if(p.feet){
      const foot=m.move(m.loft(m.round(15.8*k,14*k,1.3),5,[.72,.8]),[53.5*k,53.5*k,0]);
      add(single(m.rotate(foot,[0,0,a]),'Опора · 5 мм',p.trim?silver:p.body),[0,0,0],[0,0,-18]);
    }
    if(p.trim){
      const outline=m.section([[0,1.4],[2,0],[12,0],[14,2],[14,7],[11,8.6],[0,8.6]].map(([x,y])=>[x*k,y]));
      const armor=m.slice(outline,1.4);
      const ribs=[2.5,6,9.5].map(x=>m.box(1.2,4.5,.85,x*k,4,1.39));
      add(single(m.combine([armor,...ribs]),'Угловая накладка основания',silver),
        s=>onFace(m,m.move(s,[44*k,0,0]),61*k,d,i),[Math.cos(a*Math.PI/180)*18,Math.sin(a*Math.PI/180)*18,-6]);
    }
  }
}

function windowPlan(h,tiers){
  const plan=[];
  let start=0;
  for(let i=1;i<tiers;i++){
    const seam=tiers===2?h*65.5/175:h*i/tiers;
    plan.push([start+(i===1?6.5:3.5),seam-3.5]);
    start=seam;
  }
  plan.push([start+(start?3.5:6.5),h-6.5]);
  return plan;
}

function pagodaPattern(m,p,w,lo,hi){
  return grilleSection(m,resolveGrille(p),w,hi-lo,p.grilleDensity??5,p.grilleBar??1.8,p.grilleCorner??.2,(lo+hi)/2);
}

function walls(m,p,k,base,add){
  const h=p.height,plan=windowPlan(h,p.tiers);
  const faceRadius=51.2*k,windowWidth=90*k,glassWidth=96.4*k;
  const glass=Math.min(2,Math.max(1.6,p.wall));
  const post=chamfer(m,8.5*k,1*k,50*k,50*k);
  const grooves=m.sectionUnion([
    m.section(rect(2.6,3.2*k,49.5*k,46.9*k)),
    m.section(rect(3.2*k,2.6,46.9*k,49.5*k))
  ]);

  const clipLevels=[0,...plan.slice(0,-1).map(([,hi])=>hi+3.5),h];
  let lightArea=0;
  const voids=m.sectionUnion(plan.map(([lo,hi])=>m.section(rect(windowWidth,hi-lo,0,(lo+hi)/2))));
  const perimeter=m.subtract(m.section(rect(91.5*k,h,0,h/2)),voids);
  const pane=m.box(glassWidth,h-.6,glass,0,h/2);
  for(let i=0;i<4;i++){
    const angle=i*90,x=Math.cos(angle*Math.PI/180),y=Math.sin(angle*Math.PI/180);
    const taper=7.5/8.5;
    const shoe=chamfer(m,7.5*k,taper*k);
    const plug=m.move(m.slice(shoe,.82,-.8),[50*k,50*k,0]);
    const ramp=m.move(m.loft(shoe,k,[1/taper,1/taper]),[50*k,50*k,0]);
    // Keep the locating plug whole below the panes so the two grooves cannot split the post.
    const leg=m.subtract(m.combine([m.slice(post,h-k,k),plug,ramp]),m.slice(grooves,h+.1));
    add(single(m.rotate(leg,[0,0,angle]),'Угловая стойка '+(i+1),p.body),[0,0,base],[x*25,y*25,8]);
    const face=s=>onFace(m,s,faceRadius,base,i);
    const proposed=p.manualWall?wallDesign(m,p.manualWall,i,windowWidth/2,h):
      p.lattice&&resolveGrille(p)!=='clean'?m.sectionUnion(plan.map(([lo,hi])=>pagodaPattern(m,p,windowWidth,lo,hi))):null;
    const mask=m.intersect(proposed??m.make([]),voids);
    lightArea+=voids.area()-mask.area();
    const mode=p.manualWall?'relief':p.grilleMode;
    const paneParts=[{solid:pane,name:'Матовый рассеиватель '+(i+1),color:p.accent,glow:true}];
    if(mode==='relief'&&!mask.isEmpty())paneParts.push(...single(m.slice(mask,p.grilleDepth??1.8,glass),'Рельеф окна',p.body));
    add(paneParts,s=>onFace(m,s,49.5*k-glass/2,base,i),[x*13,y*13,14]);
    const belts=plan.slice(0,-1).map(([,hi])=>m.box(91.4*k,7,.5,0,hi+3.5,1.98));
    const frame=m.combine([m.slice(perimeter,2),...belts]);
    const bars=proposed&&m.intersect(proposed,m.section(rect(91.3*k,h-1,0,h/2)));
    if(mode==='overlay'&&bars&&!bars.isEmpty()){
      const rim=m.subtract(m.offset(voids,-.28),m.offset(voids,-2));
      const full=m.sectionUnion([rim,m.intersect(bars,m.offset(voids,-.28))]);
      for(const component of full.decompose()){
        m.keep(component);
        if(component.area()>2)add(single(m.slice(component,p.grilleDepth??1.8),'Сменная решётка',p.grilleColor||p.body),s=>onFace(m,s,49.5*k+glass/2,base,i),[x*37,y*37,18]);
      }
    }
    const ledge=mode==='frame'&&bars&&!bars.isEmpty()?m.combine([frame,m.slice(bars,p.grilleDepth??1.8)]):frame;
    add(single(ledge,'Рамка окна '+(i+1),p.body),face,[x*27,y*27,12]);
    if(p.trim)for(const level of clipLevels){
      const z=base+Math.min(h-15,Math.max(1,level-7.5));
      const shape=m.section([[0,3],[2.5,0],[9,0],[11,2],[11,13],[9,15],[2.5,15],[0,12]]);
      add(single(m.slice(shape,1.3),'Межъярусная скоба',silver),s=>onFace(m,m.move(s,[43*k,0,0]),54.25*k,z,i),[x*40,y*40,13]);
    }
  }
  return lightArea;
}

export function basicPagoda(m,p,wasm,customCrown){
  const groups=[],view=[],exploded=[];
  const k=p.bottom/100;
  const foot=p.feet?5:0,base=foot+21,cap=base+p.height;
  function add(parts,offset,explode){
    groups.push(parts);
    for(const part of parts){
      const solid=typeof offset==='function'?offset(part.solid):m.move(part.solid,offset);
      view.push({...part,solid});
      exploded.push({...part,solid:m.move(solid,explode)});
    }
  }
  baseParts(m,p,k,foot,add);
  const lightArea=walls(m,p,k,base,add);
  let topHeight,topX=0;
  if(p.customRoof||p.roof!=='pagoda'){
    const {roof,tiers=[],top,z}=customCrown(m,wasm,p,54.25*k);
    add(roof,[0,0,cap],[0,0,33]);
    tiers.forEach((parts,i)=>add(parts,[0,0,cap],[0,0,46+14*i]));
    add(single(top,'Навершие',p.trim?silver:p.body),[0,0,cap+z],[0,0,54+14*tiers.length]);
    const box=top.boundingBox();
    topHeight=cap+z+box.max[2];
    topX=(box.min[0]+box.max[0])/2;
  }else{
    const {lower,neck,upper,peak}=basicRoof(m,wasm,p,k,p.body,silver);
    add(lower,[0,0,cap],[0,0,33]);
    add(neck,[0,0,cap+26],[0,0,46]);
    add(upper,[0,0,cap+34],[0,0,59]);
    add(peak,[0,0,cap+55],[0,0,68]);
    topHeight=cap+55+peak[0].solid.boundingBox().max[2];
  }
  const surfaces=view.slice();
  const anchors={bottom:base,cap,roofRadius:56*k,roofTop:topHeight,roofX:topX,baseTop:base,baseRadius:61*k,face:54.25*k};
  for(const item of p.accessories||[])if(item.enabled){
    const material=item.material==='same'?null:item.material;
    const parts=accessoryParts(m,item).map(part=>material?{...part,material,name:part.name+' · '+material}:part);
    const {place,explode}=mountAccessory(m,item,p,anchors,parts,surfaces);
    add(parts,place,explode);
  }
  const note='Печатайте окна и накладки плашмя. Вставьте матовые панели в пазы, закрепите стойки и примеряйте крышу без клея на стыке с корпусом. Соберите секции самой крыши отдельно.';
  const model={groups,view,exploded,lightArea,note};
  if(p.socket==='strip')return withSpindle(m,p,model,base,cap-2,[0,61*k,foot+1.5],13);
  const radius=Math.max(6,49.5*k-13);
  const led=lineRoute(2*radius,radius,base-1,p.wire?[0,61*k,foot+1.5]:null,'по прямой без пайки и разрезов');
  if(p.wire)led.cable=[led.points[0],[-radius-3,radius,base-1],[-radius-3,radius,foot+1.5],led.exit];
  return {...model,led};
}
