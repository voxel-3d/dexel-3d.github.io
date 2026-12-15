import {rect,single} from './workshop-solid.js';
import {grilleSection} from './lamp-grilles.js';

// Distance along the developed cylinder fixes both the winding angle
// and the spacing. Choose a ready-made length in 50 mm increments.
function winding(radius,start,end,exit,port){
  const rise=end-start,circumference=2*Math.PI*radius;
  const length=50*Math.floor(Math.hypot(rise,rise*circumference/11.5)/50);
  const turns=Math.sqrt(length**2-rise**2)/circumference;
  const pitch=rise/turns,count=Math.ceil(turns*96);
  const points=Array.from({length:count+1},(_,i)=>{
    const a=2*Math.PI*turns*i/count;
    return [-radius*Math.sin(a),radius*Math.cos(a),start+rise*i/count];
  });
  const cable=exit?[points[0],[0,port,start-2],[0,port,exit[2]],exit]:null;
  return {points,cable,exit,helix:{radius,pitch,turns,length},
    location:'Лента 8–10 мм, длина '+length+' мм. Намотайте с тыльной стороны вверх диодами наружу, без резки и пайки. '+
      'Число витков — '+turns.toFixed(2)+', шаг '+pitch.toFixed(1)+' мм, радиус стойки 13 мм'};
}

// Window and roof panels are built face down in XY. Only the assembly transforms tilt
// the four identical roof leaves; the print meshes retain a flat underside.
export function tieredPagoda(m,p){
  const groups=[],view=[],exploded=[];
  const w=p.bottom,n=p.tiers,glass=p.wall,skin=1.2;
  const square=r=>m.section(rect(2*r,2*r));
  const ring=(r,inset)=>m.subtract(square(r),square(r-inset));
  const raise=z=>s=>m.move(s,[0,0,z]);
  const face=(side,r,z,tilt=90)=>s=>m.rotate(m.move(m.rotate(s,[tilt,0,0]),[0,-r,z]),[0,0,side*90]);
  function add(solid,name,pose,dz,side=0,out=0,glow=false,appearance={}){
    const color=glow?p.accent:p.body;
    groups.push(single(solid,name,color));
    const part={solid:pose(solid),name,color,glow,...appearance};
    view.push(part);
    const a=side*Math.PI/2;
    exploded.push({...part,solid:m.move(part.solid,[out*Math.sin(a),-out*Math.cos(a),dz])});
  }

  // The webs outside the trapezoidal cutouts form the four feet.
  const radius=w*.59,foot=p.feet?Math.max(14,w*.25):6;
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
  const spindle=13,bore=spindle-skin,port=17.5,base=foot+skin;
  const tube=(r,h)=>m.subtract(m.cylinder(r,h),m.cylinder(r-skin,h+2,-1));
  const slots=[-1,1].map(s=>m.slice(m.round(3,w*.52,1,s*Math.max(16,w*.31),0),2,-.2));
  if(p.wire)slots.push(m.move(m.cylinder(2.25,2,-.2),[0,port,0]));
  const deck=m.clipped(m.slice(square(radius+1),skin),slots);
  const lip=m.slice(ring(radius-.6,1.2),1.25,skin-.05);
  const socket=m.move(tube(bore-.2,4.1),[0,0,skin-.1]);
  add(m.combine([deck,lip,socket]),'Основание · посадка стойки LED',raise(foot),0);

  let z=base,lightArea=0,top;
  // Leave room to slide the tiers over an already wrapped spindle.
  const clearance=16.5;
  const half=i=>Math.max(clearance+skin+glass,w*.5*Math.pow(.81,i));
  for(let i=0;i<n;i++){
    const r=half(i),last=i===n-1,h=Math.max(14,p.height*(i?1:2.08)/(n+1.08));
    const label='Ярус '+(i+1)+' · ',lift=10+i*48;
    const edge=Math.min(h*.115,w*.045),post=Math.min(r*.235,w*.077);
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
        for(const x of (i?[-.4,.4]:[-.72,-.44,0,.44,.72])){
          bars.push(m.section(rect(x===0?t*1.95:t,h,x*(width/2-post),h/2)));
        }
        for(const f of (i?[.16,.33,.51]:[.5])){
          bars.push(m.section(rect(width,i?t*1.22:t,0,edge+(h-2*edge)*f)));
        }
      }
      const frame=m.sectionUnion(bars).decompose().map(part=>m.keep(part))
        .reduce((a,b)=>a.area()>b.area()?a:b);
      lightArea+=border.area()-frame.area();
      add(m.box(pane,h,glass,0,h/2),label+'матовое окно '+(side+1),
        face(side,r-skin-glass,z),lift,side,10,true);
      // A raised sill and lintel stay within the solid margins of the frame.
      const rails=[edge/2,h-edge/2].map(y=>m.box(width-.6,edge*.74,1.05,0,y,skin-.05));
      const surround=m.combine([m.slice(frame,skin),...rails]);
      add(surround,label+'переплёт '+(side+1),face(side,r-skin,z),lift,side,28,
        false,{lintel:{side,r,top:z+h,edge}});
    }
    z+=h;
    if(last)top=z-1;
    const outer=Math.min(122,w*.855*Math.pow(.903,i));
    const inner=last?w*.098:half(i+1);
    const run=outer-inner;
    const pitch=Math.min(last?.44:.345,h*.52/(outer-r));
    const theta=Math.atan(pitch),cos=Math.cos(theta),length=run/cos;
    // Sloping seat under the eaves; central hole stays open to the next tier.
    // Limit the ledge height below the upper ring on nearly equal tiers.
    const land=Math.min(4,r*.2,r-clearance-1,r-inner+.45/pitch),scale=(r-land)/r;
    const ledge=m.combine([m.slice(ring(r,land+1),skin),
      m.subtract(m.loft(square(r),land*pitch,[scale,scale],skin),
        m.slice(square(r-land-1),land*pitch+1,skin-.1))]);
    add(ledge,label+'опорный пояс',raise(z),lift+6);
    const low=z+skin-(outer-r)*pitch;
    const leaf=m.section([[-outer,0],[outer,0],[inner,length],[-inner,length]]);
    // The lip rises along its outer quarters. All relief grows from
    // the flat sheet so the print orientation never needs a bridge.
    const edgeX=outer-2;
    const rise=p.trim?Math.min(1.8,w*.019):0;
    const crown=Array.from({length:49},(_,j)=>{
      const u=1-j/24;
      const t=Math.max(0,(Math.abs(u)-.62)/.38);
      return [u*edgeX,2.38+rise*t*t];
    });
    const lip=m.profile([[-edgeX,.98],[edgeX,.98],...crown],1.6);
    const ribs=[m.slice(leaf,1),m.move(m.rotate(lip,[0,0,-90]),[0,.8,0])];
    for(const f of [-1,-.5,0,.5,1]){
      const hip=Math.abs(f)===1;
      const x=y=>f*(outer-y*cos-1.6);
      const end=length-3,b=hip?1.12:.66;
      const strip=m.section([[x(0)-b,0],[x(0)+b,0],[x(end)+b*.7,end],[x(end)-b*.7,end]]);
      ribs.push(m.slice(strip,hip?1.65:1.12,.98));
      if(hip&&p.trim){
        const tip=m.profile([[0,.98],[9,.98],[9,2.5],[6,2.85],[3,3.8],[1,5.25],[0,5.65]],2.55);
        ribs.push(m.keep(tip.warp(v=>{v[0]+=x(v[1]);})));
      }
    }
    // Trim the upper edge to a horizontal glue land for the next square ring.
    const stop=run*pitch+.55*cos;
    const clip=m.rotate(m.box(outer*3,outer*4,20,0,0,stop),[-theta*180/Math.PI,0,0]);
    const roof=m.subtract(m.combine(ribs),clip);
    for(let side=0;side<4;side++){
      add(roof,label+'скат '+(side+1),face(side,outer,low,theta*180/Math.PI),lift+17,side,19,false,{eave:{side,r,outer}});
    }
    z=low+stop;
    add(m.slice(last?square(inner+2):ring(inner+2,Math.min(inner+2-clearance,6)),skin),
      label+'верхний пояс',raise(z),lift+28);
    z+=skin;
  }
  // Print upright. Tall custom bodies use a flush butt joint with
  // an internal locating sleeve, keeping the winding surface continuous.
  const count=Math.ceil((top-base)/230),span=(top-base)/count;
  for(let i=0;i<count;i++){
    const at=base+i*span;
    add(tube(spindle,span),'Стойка LED · '+(i+1),raise(at),5+24*i);
    if(i)add(tube(bore-.2,16),'Муфта LED · '+i,raise(at-8),17+24*(i-1));
  }
  const exit=p.wire?[0,radius,p.feet?foot*.46:foot-2.25]:null;
  const led=winding(spindle+.6,base+6,top-6,exit,port);
  const lift=n*48;
  for(let i=0;i<4;i++){
    const r=w*[.112,.089,.08,.07][i],height=w*(i?.032:.063);
    const bevel=height*.36;
    const plate=m.combine([m.slice(square(r),height-bevel),
      m.loft(square(r),bevel,[.76,.76],height-bevel)]);
    add(plate,'Шпиль · ступень '+(i+1),raise(z),lift+8*i);
    z+=height;
    if(i<3){
      add(m.slice(square(w*(.045-.006*i)),w*.052),'Шпиль · шейка '+(i+1),raise(z),lift+8*i+4);
      z+=w*.052;
    }
  }
  const neck=w*.048;
  const finial=m.combine([m.slice(square(neck),w*.014),
    m.loft(square(neck),w*.156,[.54,.54],w*.014)]);
  add(finial,'Шпиль · конус',raise(z),lift+34);
  add(m.loft(square(w*.034),w*.046,[.08,.08]),'Шпиль · пик',raise(z+w*.17),lift+40);
  return {groups,view,exploded,lightArea,led,note:'Склейте боковины цоколя. '+(p.wire?'Выведите провод через задний вырез. ':'')+(count>1?'Склейте секции стойки на внутренней муфте. ':'')+'Вклейте стойку на кольцо основания и намотайте ленту до установки ярусов. Окна вклейте за переплётом. Скаты печатайте рёбрами вверх, склейте по диагональным кромкам и посадите на наклонные пояса. Собирайте снизу вверх.'};
}
