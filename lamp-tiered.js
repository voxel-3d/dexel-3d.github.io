import {rect,single} from './workshop-solid.js';
import {grilleSection} from './lamp-grilles.js';
import {lineRoute} from './lamp-routing.js';

// All panels are built face down in XY. Only the assembly transforms tilt
// the four identical roof leaves; the print meshes retain a flat underside.
export function tieredPagoda(m,p){
  const groups=[],view=[],exploded=[];
  const w=p.bottom,n=p.tiers,glass=p.wall,skin=1.2;
  const square=r=>m.section(rect(2*r,2*r));
  const ring=(r,inset)=>m.subtract(square(r),square(r-inset));
  const raise=z=>s=>m.move(s,[0,0,z]);
  const face=(side,r,z,tilt=90)=>s=>m.rotate(m.move(m.rotate(s,[tilt,0,0]),[0,-r,z]),[0,0,side*90]);
  function add(solid,name,pose,dz,side=0,out=0,glow=false){
    const color=glow?p.accent:p.body;
    groups.push(single(solid,name,color));
    const part={solid:pose(solid),name,color,glow};
    view.push(part);
    const a=side*Math.PI/2;
    exploded.push({...part,solid:m.move(part.solid,[out*Math.sin(a),-out*Math.cos(a),dz])});
  }

  // The webs outside the trapezoidal cutouts form the four feet.
  const radius=w*.59,foot=p.feet?Math.max(14,w*.23):6;
  for(let i=0;i<4;i++){
    const half=radius-(i%2?skin:0);
    const wall=m.section(rect(2*half,foot,0,foot/2));
    const cut=m.section([[-half*.72,-1],[half*.72,-1],[half*.6,foot*.63],[-half*.6,foot*.63]]);
    const outlet=m.section(rect(4.6,5,0,foot-2));
    const side=p.feet?m.sectionUnion([m.subtract(wall,cut),
      m.section(rect(half*1.6,skin,0,skin*1.3))]):wall;
    add(m.slice(p.wire&&i===2&&!p.feet?m.subtract(side,outlet):side,skin),'Опора цоколя '+(i+1),
      face(i,radius-skin,0),-12,i,14);
  }
  const stripLength=w*.76,port=-stripLength/2-3;
  const slots=[-1,1].map(s=>m.slice(m.round(w*.52,3,1,0,s*w*.31),2,-.2));
  if(p.wire)slots.push(m.move(m.cylinder(2.25,2,-.2),[port,0,0]));
  const deck=m.clipped(m.slice(square(radius+1),skin),slots);
  const lip=m.slice(ring(radius-.6,1.2),1.25,skin-.05);
  const rails=[-1,1].map(s=>m.box(stripLength,1,1.3,0,s*6,skin-.1));
  add(m.combine([deck,lip,...rails]),'Основание · прямой канал LED',raise(foot),0);
  const led=lineRoute(stripLength,0,foot+skin,p.wire?[0,radius,p.feet?foot*.46:foot-2.25]:null,
    'одним куском до '+Math.floor(stripLength)+' мм без резки и пайки. Свет проходит через открытые ярусы');
  if(p.wire)led.cable=[led.points[0],[port,0,foot+skin],[port,0,led.exit[2]],led.exit];

  let z=foot+skin,lightArea=0;
  const half=i=>w*.5*Math.pow(.84,i);
  for(let i=0;i<n;i++){
    const r=half(i),last=i===n-1,h=Math.max(14,p.height*(i?1:2)/(n+1));
    const label='Ярус '+(i+1)+' · ',lift=10+i*48;
    const edge=Math.min(h*.14,w*.038),post=Math.min(r*.22,w*.068);
    const t=Math.min(p.grilleBar,h*.068);
    for(let side=0;side<4;side++){
      const width=2*(r-(side%2?skin:0));
      const pane=2*(r-skin-(side%2?glass:0));
      const border=m.section(rect(width,h,0,h/2));
      const opening=m.section(rect(width-2*post,h-2*edge,0,h/2));
      const bars=[m.subtract(border,opening)];
      if(p.lattice&&!['auto','clean'].includes(p.screen)){
        const design=grilleSection(m,p.screen,width-2*post,h-2*edge,p.grilleDensity,t,p.grilleCorner,h/2);
        bars.push(m.intersect(design,border));
      }else if(p.lattice&&p.screen==='auto'){
        for(const x of (i?[-.4,.4]:[-.68,-.4,0,.4,.68])){
          bars.push(m.section(rect(x===0?t*1.6:t,h,x*(width/2-post),h/2)));
        }
        for(const f of (i?[.21,.38,.55]:[.5])){
          bars.push(m.section(rect(width,t,0,edge+(h-2*edge)*f)));
        }
      }
      const frame=m.sectionUnion(bars).decompose().map(part=>m.keep(part))
        .reduce((a,b)=>a.area()>b.area()?a:b);
      lightArea+=border.area()-frame.area();
      add(m.box(pane,h,glass,0,h/2),label+'матовое окно '+(side+1),
        face(side,r-skin-glass,z),lift,side,10,true);
      add(m.slice(frame,skin),label+'переплёт '+(side+1),face(side,r-skin,z),lift,side,28);
    }
    z+=h;
    const outer=Math.min(122,w*.93*Math.pow(.9,i));
    const inner=last?w*.09:half(i+1);
    const run=outer-inner;
    const pitch=Math.min(last?.39:.30,h*.52/(outer-r));
    const theta=Math.atan(pitch),cos=Math.cos(theta),length=run/cos;
    // Sloping seat under the eaves; central hole stays open to the next tier.
    const land=Math.min(4,r*.2),scale=(r-land)/r;
    const ledge=m.combine([m.slice(ring(r,land+1),skin),
      m.subtract(m.loft(square(r),land*pitch,[scale,scale],skin),
        m.slice(square(r-land-1),land*pitch+1,skin-.1))]);
    add(ledge,label+'опорный пояс',raise(z),lift+6);
    const low=z+skin-(outer-r)*pitch;
    const leaf=m.section([[-outer,0],[outer,0],[inner,length],[-inner,length]]);
    const ribs=[m.slice(leaf,1),m.box(outer*2-4,1.6,1.3,0,.8,.98)];
    for(const f of [-1,-.5,0,.5,1]){
      const x=y=>f*(outer-y*cos-1.6);
      const end=length-3;
      const strip=m.section([[x(0)-.7,0],[x(0)+.7,0],[x(end)+.7,end],[x(end)-.7,end]]);
      ribs.push(m.slice(strip,1.05,.98));
      if(Math.abs(f)===1&&p.trim){
        // Lift the outer end of each hip, keeping its entire footprint
        // supported by the leaf when printed flat.
        const tip=m.profile([[0,.98],[7,.98],[7,2],[4,2.4],[2,3.2],[0,4.7]],1.8);
        ribs.push(m.keep(tip.warp(v=>{v[0]+=x(v[1]);})));
      }
    }
    // Trim the upper edge to a horizontal glue land for the next square ring.
    const stop=run*pitch+.55*cos;
    const clip=m.rotate(m.box(outer*3,outer*4,20,0,0,stop),[-theta*180/Math.PI,0,0]);
    const roof=m.subtract(m.combine(ribs),clip);
    for(let side=0;side<4;side++){
      add(roof,label+'скат '+(side+1),face(side,outer,low,theta*180/Math.PI),lift+17,side,19);
    }
    z=low+stop;
    add(m.slice(last?square(inner+2):ring(inner+2,Math.min(inner-1,6)),skin),
      label+'верхний пояс',raise(z),lift+28);
    z+=skin;
  }
  const lift=n*48;
  for(let i=0;i<4;i++){
    const r=w*(.093-i*.011),height=w*(i?.035:.057);
    add(m.slice(square(r),height),'Шпиль · ступень '+(i+1),raise(z),lift+8*i);
    z+=height;
    if(i<3){
      add(m.slice(square(w*.033),w*.047),'Шпиль · шейка '+(i+1),raise(z),lift+8*i+4);
      z+=w*.047;
    }
  }
  add(m.loft(square(w*.049),w*.15,[.55,.55]),'Шпиль · конус',raise(z),lift+34);
  add(m.loft(square(w*.037),w*.047,[.03,.03]),'Шпиль · пик',raise(z+w*.15),lift+40);
  return {groups,view,exploded,lightArea,led,note:'Склейте боковины цоколя. '+(p.wire?'Выведите провод через задний вырез. ':'')+'Окна вклейте за переплётом. Скаты печатайте рёбрами вверх, склейте по диагональным кромкам и посадите на наклонные пояса. Собирайте снизу вверх.'};
}
