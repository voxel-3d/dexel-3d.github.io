import {cyberReferenceTower} from './lamp-cyber-reference.js?v=cyber-reference-1';
import {rect,single} from './workshop-solid.js';
import {cableY,spindleSeat,withSpindle} from './lamp-spindle.js';
import {accessoryParts,mountAccessory} from './lamp-accessories.js?v=annex-1';
const steel='#666d76',silver='#979ca4',orange='#c86a26';
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i));
function cutFrame(m,outline,holes,t=1.2){
  return m.slice(holes.length?m.subtract(outline,m.sectionUnion(holes)):outline,t);
}
function beam(m,a,b,t){
  const x=b[0]-a[0],y=b[1]-a[1],s=t/(2*Math.hypot(x,y)),u=-y*s,v=x*s;
  return m.section([[a[0]+u,a[1]+v],[b[0]+u,b[1]+v],[b[0]-u,b[1]-v],[a[0]-u,a[1]-v]]);
}
function slot(m,x,w,y,h,c=Math.min(w*.30,h*.11)){
  return m.section([[x-w/2+c,y],[x+w/2-c,y],[x+w/2,y+c],[x+w/2,y+h-c],
    [x+w/2-c,y+h],[x-w/2+c,y+h],[x-w/2,y+h-c],[x-w/2,y+c]]);
}
function longPane(m,x,w,y,h){
  const lip=w*.25,k=Math.min(w*.37,h*.15);
  return m.section([[x-lip,y],[x+lip,y],[x+w/2,y+k],[x+w/2,y+h-k],[x+lip,y+h],[x-lip,y+h],[x-w/2,y+h-k],[x-w/2,y+k]]);
}
// Sheet-built reference chassis. Optical panels and armor share the same front datum.
export function industrialTower(m,p){
  if(p.architecture==='cyber')return cyberReferenceTower(m,p);
  const cyber=p.architecture==='cyber',w=Math.max(52,p.bottom),r=Math.max(25,w*.43),
    h=p.height,t=1.2,plinth=p.feet?Math.max(12,w*.18):6,flare=Math.max(3,w*.09);
  const groups=[],view=[],exploded=[];
  let lightArea=0;
  const square=r=>m.section(rect(2*r,2*r));
  const ring=(r,d)=>m.subtract(square(r),square(r-d));
  const raise=z=>s=>m.move(s,[0,0,z]);
  const face=(i,y,z,angle=90)=>s=>m.rotate(m.move(m.rotate(s,[angle,0,0]),[0,-y,z]),[0,0,i*90]);
  const bevel=(a,b,span,amount)=>{
    const levels=Math.hypot(span,amount),angle=Math.atan2(span,amount)*180/Math.PI;
    return {outline:m.section([[-a,0],[a,0],[b,levels],[-b,levels]]),height:levels,angle};
  };
  function add(s,name,color,pose,dz=0,i=0,pull=0,glow=false){
    const print=single(s,name,color),mounted={...print[0],solid:pose(s),glow};
    groups.push(print);view.push(mounted);
    exploded.push({...mounted,solid:m.move(mounted.solid,[pull*Math.sin(i*Math.PI/2),-pull*Math.cos(i*Math.PI/2),dz])});
  }
  const baseOuter=r+flare,lightDeck=plinth+2;
  for(let i=0;i<4;i++){
    const a=baseOuter-(i%2?t:0),b=r+.5-(i%2?t:0);
    const {outline,height,angle}=bevel(a,b,plinth,flare);
    const mouth=slot(m,0,a*1.18,height*.16,height*.57,Math.min(3,height*.17));
    const outlet=p.wire&&i===2?slot(m,0,4.6,height*.33-2.2,4.4,.45):null;
    const holes=[...(p.feet?[mouth]:[]),...(outlet?[outlet]:[])];
    add(cutFrame(m,outline,holes),'Скошенный цоколь '+(i+1),steel,face(i,baseOuter,0,angle),-15,i,18);
    if(p.feet){
      const count=cyber?7:9,grill=m.offset(mouth,-1.05);
      const slits=repeat(count,j=>slot(m,(j-(count-1)/2)*a*1.03/count,a*.54/count,height*.19,height*.52,.32));
      add(cutFrame(m,grill,outlet?[...slits,outlet]:slits,1),'Вентиляция основания '+(i+1),p.body,face(i,baseOuter-t,0,angle),-13,i,12);
    }
    if(p.trim){
      const armor=m.sectionUnion([-1,1].map(side=>slot(m,side*a*.79,a*.25,0,height*.72,.7)));
      add(m.slice(armor,1.2),'Броня ножек '+(i+1),silver,face(i,baseOuter+1,0,angle),-10,i,21);
    }
  }
  const shelf=m.combine([m.slice(square(r+1.65),2),m.slice(ring(r+1.65,1.55),1.9,1.97)]);
  const wire=p.wire?m.move(m.cylinder(2.25,3,-.2),[0,cableY,0]):null;
  add(spindleSeat(m,m.clipped(shelf,wire?[wire]:[]),2),'Основание · посадка стойки LED',p.body,raise(plinth));
  let z=lightDeck;
  const faceW=r*2,band=cyber?Math.max(17,h*.21):0,main=h-band;
  if(cyber)add(m.slice(ring(r+3.45,4.25),1.2),'Верхний несущий пояс',p.body,raise(z+main),24);
  for(let i=0;i<4;i++){
    const e=r-(i%2?t:0),side=i%2?-1:1,name=String(i+1);
    const outline=m.section([[-e,0],[e,0],[e,main*.085],[e-1.9,main*.16],[e-1.9,main*.84],[e,main*.915],[e,main],[-e,main],[-e,main*.915],[-e+1.9,main*.84],[-e+1.9,main*.16],[-e,main*.085]]);
    const center=cyber?side*r*.36:0;
    const pane=longPane(m,center,faceW*(cyber?.36:.58),main*(cyber?.115:.12),main*(cyber?.77:.76));
    const holes=[pane];
    if(cyber){
      for(const [a,b] of [[.24,.055],[.355,.045],[.54,.037],[.64,.06],[.76,.045]])
        holes.push(slot(m,-side*r*.43,faceW*.24,main*a,main*b));
    }else for(const sign of [-1,1]){
      holes.push(slot(m,sign*r*.72,faceW*.10,main*.2,main*.60));
      for(const yy of [main*.035,main*.85])holes.push(slot(m,sign*r*.48,faceW*.19,yy,main*.115));
    }
    lightArea+=m.sectionUnion(holes).area();
    add(cutFrame(m,outline,holes),'Каркас · панель '+name,p.body,face(i,r,z),14,i,23);
    const glass=slot(m,0,faceW-2*p.wall-1.9,.22,main-.44,.7);
    add(m.slice(glass,p.wall),'Рассеиватель · панель '+name,p.accent,face(i,r-p.wall-.30,z),11,i,13,true);
    if(p.trim){
      const rim=m.subtract(m.offset(pane,1.43),m.offset(pane,.10));
      const ribs=[];
      for(const sign of [-1,1]){
        const x=sign*r*.88;
        ribs.push(beam(m,[x,2],[x,main*.12],3.8),beam(m,[x,main*.88],[x,main-2],3.8),
          beam(m,[x,main*.17],[x,main*.83],1.8));
        if(!cyber)ribs.push(
          beam(m,[x,main*.02],[sign*r*.19,main*.135],2.05),beam(m,[x,main*.18],[sign*r*.18,main*.015],1.65),
          beam(m,[x,main*.98],[sign*r*.19,main*.865],2.05),beam(m,[x,main*.82],[sign*r*.18,main*.985],1.65));
      }
      if(cyber){
        const panel=slot(m,-side*r*.46,faceW*.37,main*.19,main*.60,1.7);
        ribs.push(m.subtract(panel,m.sectionUnion(repeat(3,j=>slot(m,-side*r*.46,faceW*.235,main*(.25+.156*j),main*.105,1)))));
      }
      add(m.slice(m.sectionUnion([rim,...ribs]),1.2),'Накладки · панель '+name,silver,face(i,r+t-.02,z),17,i,30);
      if(cyber){
        const lower=beam(m,[side*r*.06,main*.025],[side*r*.81,main*.15],3),
          end=beam(m,[side*r*.81,main*.15],[side*r*.87,main*.025],2.1),
          upper=beam(m,[-side*r*.70,main*.84],[side*r*.16,main*.91],2.6);
        add(m.slice(m.sectionUnion([lower,end,upper]),1.15),'Оранжевые скобы '+name,orange,face(i,r+t*2-.05,z),19,i,36);
      }
    }
    if(cyber){
      const board=slot(m,0,faceW*1.11,0,band,Math.min(4,band*.18)),port=slot(m,0,faceW*.78,band*.20,band*.60,2.2);
      const windows=m.subtract(port,slot(m,side*faceW*.11,faceW*.037,band*.19,band*.62,.35));
      lightArea+=windows.area();
      add(cutFrame(m,board,[windows]),'Верхний блок '+name,steel,face(i,r+3,z+main),28,i,27);
      add(m.slice(m.offset(port,1.8),p.wall),'Рассеиватель · верхний блок '+name,p.accent,face(i,r+3-p.wall-.25,z+main),26,i,14,true);
      if(p.trim)add(m.slice(m.subtract(m.offset(port,2.2),port),1.25),'Обод верхнего блока '+name,silver,face(i,r+4.18,z+main),30,i,32);
    }
  }
  z+=h;
  if(!cyber){
    for(let j=0;j<2;j++){
      const a=r+(j?-5:3),b=r+(j?-12:-5),span=Math.max(7,w*(j?.10:.15));
      const {outline,height,angle}=bevel(a,b,span,a-b);
      for(let i=0;i<4;i++){
        const holes=repeat(j?5:7,k=>slot(m,(k-(j?2:3))*a*.21,1.7,height*.22,height*.54,.3));
        add(cutFrame(m,outline,holes),'Вентиляция крыши '+(j+1)+' · '+(i+1),j?steel:silver,face(i,a,z,angle),34+j*17,i,22);
      }
      z+=span;
      add(m.slice(ring(b+.32,1.3),1.1),'Пояс крыши '+(j+1),p.body,raise(z),36+j*16);
    }
    add(m.slice(square(r-11.5),1.45),'Плоская верхушка',p.body,raise(z),72);
  }else{
    add(m.combine([m.slice(square(r+3.2),1.3),m.slice(square(r-2.8),1.3,1.28)]),'Низкая крышка',p.body,raise(z),42);
    if(p.trim)for(let i=0;i<4;i++){
      const h=Math.max(5,w*.092),span=faceW*.75;
      add(cutFrame(m,slot(m,0,span,0,h,1.5),[slot(m,0,widthSafe(span),h*.26,h*.42,.7)]),
        'Ручка верхнего блока '+(i+1),silver,face(i,r+1.9,z+1.3,78),50,i,19);
    }
  }
  const surfaces=view.slice(),anchors={bottom:lightDeck,cap:lightDeck+h,roofRadius:r+3,roofTop:z+1.5,roofX:0,baseTop:lightDeck,baseRadius:baseOuter,face:r+1.2};
  for(const item of p.accessories??[])if(item.enabled){
    const parts=accessoryParts(m,item).map(part=>item.material==='same'?part:{...part,material:item.material});
    const {place,explode}=mountAccessory(m,item,p,anchors,parts,surfaces);
    groups.push(parts);
    for(const part of parts){
      const solid=place(part.solid);
      view.push({...part,solid});
      exploded.push({...part,solid:m.move(solid,explode)});
    }
  }
  const note='Цоколь, панели и накладки печатаются плашмя. Закрепите рассеиватели изнутри, установите боковые детали отдельно.';
  return withSpindle(m,p,{groups,view,exploded,lightArea,note},lightDeck,lightDeck+h-2,
    p.wire?[0,baseOuter,plinth*.33]:null);
}
const widthSafe=x=>x*.72;
