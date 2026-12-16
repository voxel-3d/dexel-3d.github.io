import {rect,single} from './workshop-solid.js';
import {cableY,spindleSeat,withSpindle} from './lamp-spindle.js';
import {accessoryParts,mountAccessory} from './lamp-accessories.js?v=annex-1';
import {grilleSection} from './lamp-grilles.js';
function referencePagoda(m,p) {
  const r=Math.min(105,Math.max(28,p.bottom/2));
  const h=Math.min(230,Math.max(58,p.height));
  const gray='#797d84',dark='#202125',frost='#f5f4ed';
  const baseH=Math.min(20,r*.46), cap=baseH+h, t=1.6;
  const ap=.8660254037844386, half=r/2, post=Math.max(2.8,r*.116), open=half-post;
  const groups=[],view=[],exploded=[];
  const section=(w,h=w,x=0,y=0)=>m.section(rect(w,h,x,y));
  const square=r=>m.section(Array.from({length:6},(_,i)=>[r*Math.cos(i*Math.PI/3),r*Math.sin(i*Math.PI/3)]));
  const ring=(r,inset)=>m.subtract(square(r),square(r-inset));
  const flat=(r,z,height)=>m.slice(square(r),height,z);
  const band=(r,z,height,inset)=>m.slice(ring(r,inset),height,z);
  const slope=(a,b,z,h)=>m.loft(square(a),h,[b/a,b/a],z);
  const face=(side,r,z)=>s=>m.rotate(m.move(m.rotate(s,[90,0,0]),[0,-r,z]),[0,0,side*60]);
  function add(solid,name,color,pose=s=>s,offset=[0,0,0],glow=false){
    groups.push(single(solid,name,color));
    const part={solid:pose(solid),name,color,glow};
    view.push(part);exploded.push({...part,solid:m.move(part.solid,offset)});
  }
  const plinth=r+Math.min(11,r*.25);
  const lower=2.2, mid=baseH-3.1,rim=r+2.6;
  const rear=m.box(8,plinth*ap+2-cableY,baseH+1,0,(plinth*ap+cableY)/2+.4,-.4);
  const blackBase=m.clipped(band(plinth,lower,.8,4.2),p.wire?[rear]:[]);
  add(blackBase,'Цоколь · чёрная опора',dark,s=>s,[0,0,-13]);
  for(let n=0;n<6;n++){
    const f=plinth-3.8,theta=n*Math.PI/3;
    const foot=m.rotate(m.slice(m.round(7.5,8.3,1,f,0),lower),[0,0,n*60]);
    add(foot,'Ножка цоколя · '+(n+1),dark,s=>s,[Math.cos(theta)*4,Math.sin(theta)*4,-16]);
  }
  const skirt=m.subtract(slope(plinth,rim,lower+.8,mid-lower-.8),slope(plinth-2.55,rim-2.55,lower+.5,mid-lower-.21));
  const ventCuts=[];
  const vr=(plinth+rim)*ap/2;
  for(let side=0;side<6;side++){
    for(let i=-2;i<=2;i++){
      const x=i*r*.108,zh=(mid-lower)*.56,cz=(mid+lower)/2+.45;
      const shape=m.section([[x-1.05,cz-zh/2],[x+1.05,cz-zh/2],[x+1.7,cz+zh/2],[x-.4,cz+zh/2]]);
      ventCuts.push(face(side,vr+5,0)(m.slice(shape,11,-11)));
    }
  }
  if(p.wire)ventCuts.push(rear);
  add(m.clipped(skirt,ventCuts),'Цоколь · серая панель с вентиляцией',gray,s=>s,[0,0,-8]);
  const ventLiner=band((vr-5)/ap,lower+1.6,(mid-lower)*.73,1.3);
  const linerCuts=[];
  for(let n=0;n<6;n++) for(let i=-2;i<=2;i++){
    const slot=section(Math.max(1.2,r*.051),(mid-lower)*.52,i*r*.108,(mid+lower)/2+.2);
    linerCuts.push(face(n,vr,0)(m.slice(slot,8,-8)));
  }
  if(p.wire)linerCuts.push(rear);
  add(m.clipped(ventLiner,linerCuts),'Цоколь · утопленные решётки',dark,s=>s,[0,0,-6]);
  const deck=m.combine([m.slice(square(rim),t),band(rim,mid-(baseH-t),baseH-t-mid+.12,2.7)]);
  const port=m.box(6.7,4.6,t+.6,0,cableY,-.25);
  add(spindleSeat(m,m.clipped(deck,p.wire?[port]:[]),t),'Основание · ввод кабеля',dark,s=>m.move(s,[0,0,baseH-t]),[0,0,-5]);
  // One permanent set of thick uprights and black rails, with optional patterns in the window opening.
  for(let side=0;side<6;side++){
    const wid=2*half-.3;
    const frame=[m.subtract(section(wid,h,0,h/2),section(2*open,h-2*post,0,h/2))];
    const splits=[.20,.275,.327,.4,.47,.69,.78,.88,.945];
    if(p.lattice!==false){
      if(!p.screen||p.screen==='auto'||p.screen==='classic'||p.screen==='pagoda-grid'){
        for(const x of [-open*.37,open*.37])frame.push(section(Math.max(1.3,p.grilleBar||0),h,x,h/2));
        for(const f of splits){
          if(f===.47||f===.69){
            for(const sign of [-1,1])frame.push(section(open*.66,1.7,sign*open*.68,h*f));
          }else frame.push(section(wid,f===.327?2.9:1.72,0,h*f));
        }
      }else if(p.screen!=='clean'){
        const decor=grilleSection(m,p.screen,2*open+.5,h-2*post+.5,p.grilleDensity||5,Math.max(1.2,p.grilleBar||0),.1,h/2);
        frame.push(m.intersect(decor,section(2*open+.8,h-2*post+.8,0,h/2)));
      }
    }
    const a=side*Math.PI/3,offset=[Math.sin(a)*24,-Math.cos(a)*24,12];
    add(m.slice(m.sectionUnion(frame),t+1.05),'Каркас · '+(side+1),dark,face(side,r*ap,baseH),offset);
    add(m.slice(section(2*open+1,h-2*post+1,0,h/2),p.wall),'Рассеиватель · '+(side+1),frost,
      face(side,r*ap-.18-p.wall,baseH),[offset[0]*1.55,offset[1]*1.55,22],true);
  }
  const skins=[['нижняя',baseH+.5,1.15],['средняя',baseH+h*.327,1],['верхняя',cap-h*.095,1.22]];
  for(const [name,z,f] of skins){
    const tall=h*.064*f,len=post*1.72;
    const bandAt=(r*ap+t+1.09)/ap;
    add(band(bandAt+1.35,z+1.1,tall*.34,1.35),'Обвязка · '+name,gray,s=>s,[0,0,9]);
    for(let side=0;side<6;side++){
      const x=half-post*.39;
      const outline=m.section([[x-len,0],[half+.25,0],[half+.25,tall],[x-post*.58,tall],[x-len,tall*.61]]);
      const shell=m.slice(outline,1.68);
      const recess=m.slice(m.round(.95,1.75,.39,x-post*.62,tall*.51),.64,1.06);
      const brace=m.clipped(shell,[recess]);
      const shift=[Math.sin(side*Math.PI/3)*10,-Math.cos(side*Math.PI/3)*10,12];
      add(brace,'Скоба · '+name+' · '+(side+1),gray,face(side,bandAt*ap+1.2,z),shift);
    }
  }
  add(band(r-.15,cap-1.8,1.8,3.7),'Верхний фиксатор стенок',dark,s=>s,[0,0,38]);
  const eave=r+Math.min(12,r*.27), topBand=Math.max(14,r*.59), upperEave=topBand+Math.min(7,r*.16);
  const span=Math.min(15,Math.max(8,r*.31)),neck=Math.min(9,Math.max(5,r*.18)), upper=span*.67;
  function roofShell(a,b,height,z){
    // Piecewise square hip: almost flat at the eave, steeper inward toward the lantern neck.
    const breaks=[[a,0],[a-(a-b)*.47,height*.24],[a-(a-b)*.76,height*.58],[b,height]];
    const shells=[];
    for(let i=1;i<breaks.length;i++){
      const [x,y]=breaks[i-1],[u,v]=breaks[i],dz=v-y;
      const d=(x-u)/dz;
      shells.push(m.subtract(slope(x,u,z+y,dz),slope(x-2+d*.08,u-2-d*.08,z+y-.08,dz+.16)));
    }
    const skirt=band(a,z-.45,1.22,2.1);
    return m.combine([skirt,...shells]);
  }
  function corners(a,b,height,z){
    const ribs=[];
    for(let n=0;n<6;n++){
      const pts=[[a+1,3.15],[a-2,1.6],[a-(a-b)*.44,height*.25],[b+.92,height+.45],[b+.92,height-1],[a-(a-b)*.46,height*.14],[a-3,-.17],[a+.15,.25]];
      const ribbon=m.slice(m.section(pts),2.05,-1.025);
      ribs.push(m.move(m.rotate(m.rotate(ribbon,[90,0,0]),[0,0,n*60]),[0,0,z]));
    }
    return ribs;
  }
  function addRoof(a,b,height,z,name,dz){
    add(m.combine([roofShell(a,b,height,z),...corners(a,b,height,z)]),'Крыша · '+name,gray,s=>s,[0,0,dz]);
  }
  const clerestory=Math.max(5.6,h*.056);
  const arcade=(radius,z,height,name,explode)=>{
    const layers=[band(radius,z,.98,2),band(radius,z+height-.85,.85,2)];
    for(let side=0;side<6;side++){
      const f=radius/2;
      const solids=section(2*f,height,0,height/2);
      const slots=Array.from({length:5},(_,i)=>section(f*.19,height*.56,(i-2)*f*.29,height*.53));
      layers.push(face(side,radius*ap-1.56,z)(m.slice(m.subtract(solids,m.sectionUnion(slots)),1.6)));
    }
    add(m.combine(layers),'Карниз · '+name,dark,s=>s,[0,0,explode]);
    add(band(radius-2.65,z+.98,height-1.83,1.02),'Рассеиватель · '+name,frost,s=>s,[0,0,explode+2],true);
  };
  arcade(r+2.9,cap,clerestory,'нижние световые окна',42);
  addRoof(eave,topBand,span,cap+clerestory+.45,'широкий карниз',48);
  const neckZ=cap+clerestory+span+.45;
  arcade(topBand,neckZ,neck,'верхние световые окна',54);
  const second=neckZ+neck+.45,finial=Math.max(4,r*.2);
  addRoof(upperEave,finial,upper,second,'верхний карниз',62);
  const peak=second+upper+.57;
  add(m.combine([flat(finial,peak-.57,2.17),slope(finial,finial*.76,peak+1.34,1.65)]),'Крыша · навершие',gray,s=>s,[0,0,70]);
  return withSpindle(m,{...p,body:dark},{groups,view,exploded,lightArea:12*open*(h-2*post),
    note:'Чёрный PETG для каркаса, серый для крыши и накладок, натуральный полупрозрачный для рассеивателей. Накладки и ножки приклейте после примерки.'},
    baseH,cap-2,p.wire?[0,plinth*ap,2.5]:null);
}

function ray(m,x,z,u,v,t=.95){
  const n=Math.hypot(u-x,v-z),dx=(v-z)*t/(2*n),dz=(x-u)*t/(2*n);
  return m.section([[x+dx,z+dz],[u+dx,v+dz],[u-dx,v-dz],[x-dx,z-dz]]);
}
export function extraTower(m,p){
  if(p.architecture==='pagodaLantern')return referencePagoda(m,p);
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
  const plinth=r+15,z=11,transom=Math.max(7,Math.min(11,.12*w)),capZ=z+h+transom;
  const inside=r-2.1,step=outer=>m.subtract(sq(outer),sq(inside));
  const foot=m.combine([m.slice(step(plinth),3),m.slice(step(plinth-3.1),2.72,2.95),
    m.slice(step(plinth-6.2),2.72,5.62),m.slice(step(plinth-9.2),2.71,8.29)]);
  const rear=m.box(9,plinth-cableY+1,7.2,0,(plinth+cableY)/2+.2,-.25);
  add(m.clipped(foot,p.wire?[rear]:[]),'Четырёхступенчатый цоколь',raise(0),[0,0,-12]);
  // The deck nests inside the hollow steps instead of occupying the same rim.
  const seat=m.slice(sq(r+4),t),register=m.slice(ring(r-t-d-.3,1.2),1.8,1.16);
  const port=m.box(7,4.5,2,0,cableY,-.25);
  add(spindleSeat(m,m.combine([m.clipped(seat,p.wire?[port]:[]),register]),t),'Основание · ввод кабеля',raise(z));
  for(let side=0;side<4;side++){
    const s=r-(side%2?t+.08:0),edge=Math.max(2.7,w*.047),open=s-edge,length=2*s,frameH=h+transom;
    const grille=[m.subtract(bar(length,frameH,0,frameH/2),
      m.sectionUnion([bar(2*open,h-2*edge,0,h/2),bar(2*open,transom-edge*.78,0,h+transom/2)]))];
    const stroke=Math.max(1.05,w*.017);
    const line=(u,v,a,b,th=stroke)=>ray(m,u,v,a,b,th);
    // Mirrored stepped fans at each end of the tall opening. The outside V,
    // double apex and three bent rays remain actual extrusions.
    for(const upper of [false,true]){
      const root=upper?h*.765:h*.18,dy=upper?h*.20:h*.165,dir=upper?1:-1;
      const at=t=>root+dir*dy*t;
      for(const sign of [-1,1]){
        const v=(x,t)=>[x*open*sign,at(t)];
        const out=[v(0,0),v(.99,.88)],inner=[v(0,.27),v(.62,.85)];
        grille.push(line(...out[0],...out[1]),line(...inner[0],...inner[1]));
        const chains=[
          [v(.12,.25),v(.30,.90),v(.50,.83),v(.43,.62)],
          [v(.05,.28),v(.10,.99),v(.28,.99),v(.25,.68)],
          [v(.26,.35),v(.50,.69),v(.68,.63),v(.57,.48)]
        ];
        for(const chain of chains)for(let k=1;k<chain.length;k++)grille.push(line(...chain[k-1],...chain[k],stroke*.86));
      }
      grille.push(m.section([[0,at(.2)],[open*.245,at(.46)],[0,at(.65)],[-open*.245,at(.46)]]));
    }
    for(const x of [-open*.69,-open*.44,open*.44,open*.69])grille.push(bar(stroke*.85,h,x,h/2));
    for(const sign of [-1,1])for(const f of [.465,.502]){
      grille.push(bar(open*.52,stroke*.76,sign*open*.765,h*f));
    }
    const front=m.slice(m.sectionUnion(grille),t);
    // Buttressed black jambs with raised, inset vertical accents, as on the
    // reference, printed together with each side instead of loose trim.
    const relief=[];
    for(const sign of [-1,1])for(const [mid,span] of [[h*.097,h*.163],[h*.902,h*.178]]){
      const x=sign*(s-edge*.63),width=edge*1.29;
      relief.push(m.slice(bar(width,span,x,mid),.95,t-.12));
      relief.push(m.slice(bar(width*.31,span*.80,x-sign*width*.09,mid),.48,t+.72));
    }
    const a=side*Math.PI/2,offset=[Math.sin(a)*22,-Math.cos(a)*22,12];
    add(m.combine([front,...relief]),'Каркас · '+(side+1),face(side,r,z+t),offset);
    add(m.slice(bar(2*open+.85,h-2*edge+.7,0,h/2),d),'Рассеиватель · '+(side+1),face(side,r-d,z+t),[offset[0]*1.55,offset[1]*1.55,24],true);
    add(m.slice(bar(2*open+.65,transom-edge*.77,0,h+transom/2),d),
      'Рассеиватель · верхняя фрамуга '+(side+1),face(side,r-d,z+t),[offset[0]*1.55,offset[1]*1.55,38],true);
  }
  add(m.slice(ring(r-t-d-.35,1.2),1.8),'Верхний фиксатор стенок',raise(capZ+t-1.8),[0,0,36]);
  const roofTop=capZ+t+8.8;
  add(m.combine([m.slice(sq(r+1.6),2.35),m.slice(sq(r-2.3),2.28,2.30),
    m.slice(sq(r-6.2),2.23,4.53),m.slice(sq(r-9.7),2.17,6.70)]),
    'Крыша · четыре ступени',raise(capZ+t),[0,0,48]);
  const original=view.slice(),anchors={bottom:z,cap:capZ,roofRadius:r+3,roofTop,roofX:0,baseTop:z,baseRadius:plinth,face:r};
  for(const item of p.accessories??[])if(item.enabled){
    const parts=accessoryParts(m,item).map(part=>item.material==='same'?part:{...part,material:item.material});
    const {place,explode}=mountAccessory(m,item,{...p,sides:4},anchors,parts,original);
    groups.push(parts);
    for(const part of parts){
      const solid=place(part.solid); view.push({...part,solid});exploded.push({...part,solid:m.move(solid,explode)});
    }
  }
  const tower=withSpindle(m,p,{groups,view,exploded,lightArea:4*w*h,note:
    'Вставьте четыре больших и четыре верхних рассеивателя за рамами. Закрепите рамы между цоколем и верхним фиксатором, затем установите крышу.'},z+t,capZ-1,p.wire?[0,plinth,2.25]:null);
  if(tower.led)tower.led.enclosed=true;
  return tower;
}
