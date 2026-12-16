import {rect,single} from './workshop-solid.js';
import {cableY,spindleSeat,withSpindle} from './lamp-spindle.js';
import {accessoryParts,mountAccessory} from './lamp-accessories.js?v=annex-1';
function ray(m,x,z,u,v,t=.95){
  const n=Math.hypot(u-x,v-z),dx=(v-z)*t/(2*n),dz=(x-u)*t/(2*n);
  return m.section([[x+dx,z+dz],[u+dx,v+dz],[u-dx,v-dz],[x-dx,z-dz]]);
}
export function extraTower(m,p){
  const pagoda=p.architecture==='pagodaLantern';
  const w=Math.min(210,Math.max(56,p.bottom)),h=Math.min(230,Math.max(58,p.height)),r=w/2,t=1.2,d=p.wall;
  const groups=[],view=[],exploded=[];
  const bar=(w,h,x=0,y=0)=>m.section(rect(w,h,x,y)),sq=s=>bar(2*s,2*s);
  const ring=(r,inset)=>m.subtract(sq(r),sq(r-inset));
  const raise=z=>s=>m.move(s,[0,0,z]);
  const face=(angle,r,z)=>s=>m.rotate(m.move(m.rotate(s,[90,0,0]),[0,-r,z]),[0,0,angle*90]);
  function add(solid,name,pose,offset=[0,0,0],glow=false){
    const color=glow?p.accent:p.body;
    groups.push(single(solid,name,color));
    const part={solid:pose(solid),name,color,glow};
    view.push(part);exploded.push({...part,solid:m.move(part.solid,offset)});
  }
  const plinth=r+(pagoda?8:10),z=6.8,capZ=z+h;
  const inside=r-1.4,step=outer=>m.subtract(sq(outer),sq(inside));
  const foot=m.combine([m.slice(step(plinth),2.35),m.slice(step(plinth-2),2.35,2.3),
    m.slice(step(plinth-4),2.24,4.6)]);
  const rear=m.box(11,plinth-cableY+1,7.1,0,(plinth+cableY)/2+.2,0);
  add(m.clipped(foot,p.wire?[rear]:[]),'Ступени цоколя',raise(0),[0,0,-12]);
  const seat=m.slice(sq(r+4),t),register=m.slice(ring(r-t-d-.2,1.2),2,.95),port=m.box(7,4.5,2,0,cableY,-.25);
  add(spindleSeat(m,m.combine([m.clipped(seat,p.wire?[port]:[]),register]),t),'Основание · ввод кабеля',raise(z-t));
  for(let side=0;side<4;side++){
    const s=r-(side%2?t:0),edge=Math.max(2.4,w*.055),open=s-edge,length=2*s;
    const grille=[m.subtract(bar(length,h,0,h/2),bar(2*open,h-2*edge,0,h/2))];
    if(pagoda){
      for(const x of [-open*.5,0,open*.5])grille.push(bar(1.2,h,x,h/2));
      for(const f of [.18,.31,.71,.83])grille.push(bar(length,1.2,0,h*f));
    }else{
      for(const invert of [false,true]){
        const v=q=>invert?h-q:q,low=v(edge-.4),high=v(h*.29);
        grille.push(bar(length,1.05,0,high));
        for(const x of [-open,-open*.66,-open*.33,0,open*.33,open*.66,open])grille.push(ray(m,0,low,x,high));
      }
      for(const x of [-open*.82,open*.82])grille.push(bar(1,h,x,h/2));
    }
    const a=side*Math.PI/2,offset=[Math.sin(a)*23,-Math.cos(a)*23,12];
    add(m.slice(m.sectionUnion(grille),t),'Каркас · '+(side+1),face(side,r,z),offset);
    add(m.slice(bar(2*open+1,h-2*edge+1,0,h/2),d),'Рассеиватель · '+(side+1),face(side,r-t,z),[offset[0]*1.55,offset[1]*1.55,24],true);
  }
  add(m.slice(ring(r-t-d-.2,1.2),2),'Верхний фиксатор стенок',raise(capZ-2),[0,0,35]);
  let roofTop;
  if(pagoda){
    const slope=(r,inset,height)=>{
      const outer=m.loft(sq(r),height,[(r-inset)/r,(r-inset)/r]);
      const rr=r-1.85,end=rr-inset-.3;
      return m.subtract(outer,m.loft(sq(rr),height+.6,[end/rr,end/rr],-.3));
    };
    const inset=Math.min(17,r*.37),r1=r+1,r2=r1-inset+.7,rh=inset+2;
    add(slope(r1,inset,rh),'Крыша · нижний карниз',raise(capZ),[0,0,48]);
    add(slope(r2,inset,rh),'Крыша · верхний карниз',raise(capZ+rh),[0,0,62]);
    roofTop=capZ+2*rh;
    add(m.slice(sq(r2-inset+1),1.2),'Крыша · навершие',raise(roofTop),[0,0,75]);
  }else{
    roofTop=capZ+3.5;
    add(m.combine([m.slice(sq(r+6),1.2),m.slice(sq(r+3),1.2,1.15),m.slice(sq(r),1.2,2.3)]),'Ступенчатое навершие',raise(capZ),[0,0,48]);
  }
  const original=view.slice(),anchors={bottom:z,cap:capZ,roofRadius:r+3,roofTop,roofX:0,baseTop:z,baseRadius:plinth,face:r};
  for(const item of p.accessories??[])if(item.enabled){
    const parts=accessoryParts(m,item).map(part=>item.material==='same'?part:{...part,material:item.material});
    const {place,explode}=mountAccessory(m,item,{...p,sides:4},anchors,parts,original);
    groups.push(parts);
    for(const part of parts){
      const solid=place(part.solid); view.push({...part,solid});exploded.push({...part,solid:m.move(solid,explode)});
    }
  }
  return withSpindle(m,p,{groups,view,exploded,lightArea:4*w*h,note:
    'Вставьте четыре рассеивателя за рамами. Закрепите рамы в основании и верхнем фиксаторе, затем установите крышу.'},z,capZ-2,p.wire?[0,plinth,2.25]:null);
}
