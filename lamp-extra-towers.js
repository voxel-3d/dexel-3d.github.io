import {rect,single} from './workshop-solid.js';
import {cableY,spindleSeat,withSpindle} from './lamp-spindle.js';
import {accessoryParts,mountAccessory} from './lamp-accessories.js?v=annex-1';
import {grilleSection} from './lamp-grilles.js';
function referencePagoda(m,p) {
  const r=Math.min(105,Math.max(28,p.bottom/2));
  const h=Math.min(230,Math.max(58,p.height));
  const gray='#797d84',dark='#202125',frost='#f5f4ed';
  const baseH=Math.min(20,r*.46), cap=baseH+h, t=1.6;
  const post=Math.max(3,r*.13), open=r-post;
  const groups=[],view=[],exploded=[];
  const section=(w,h=w,x=0,y=0)=>m.section(rect(w,h,x,y));
  const square=r=>section(2*r);
  const ring=(r,inset)=>m.subtract(square(r),square(r-inset));
  const flat=(r,z,height)=>m.slice(square(r),height,z);
  const band=(r,z,height,inset)=>m.slice(ring(r,inset),height,z);
  const slope=(a,b,z,h)=>m.loft(square(a),h,[b/a,b/a],z);
  const face=(side,r,z)=>s=>m.rotate(m.move(m.rotate(s,[90,0,0]),[0,-r,z]),[0,0,side*90]);
  function add(solid,name,color,pose=s=>s,offset=[0,0,0],glow=false){
    groups.push(single(solid,name,color));
    const part={solid:pose(solid),name,color,glow};
    view.push(part);exploded.push({...part,solid:m.move(part.solid,offset)});
  }
  const plinth=r+Math.min(11,r*.25);
  const lower=2.2, mid=baseH-3.1,rim=r+2.6;
  const rear=m.box(8,plinth+2-cableY,baseH+1,0,(plinth+cableY)/2+.4,-.4);
  const blackBase=m.clipped(band(plinth,lower,.8,4.2),p.wire?[rear]:[]);
  add(blackBase,'Цоколь · чёрная опора',dark,s=>s,[0,0,-13]);
  for(const x of [-1,1]) for(const y of [-1,1]){
    const f=plinth-.7;
    const foot=m.slice(m.round(7.7,7.7,1,x*(f-3),y*(f-3)),lower);
    add(foot,'Ножка цоколя · '+(x===y?'диагональ ':'боковая ')+(x>0?'1':'2'),dark,s=>s,[x*3,y*3,-16]);
  }
  const skirt=m.subtract(slope(plinth,rim,lower+.8,mid-lower-.8),slope(plinth-2.55,rim-2.55,lower+.5,mid-lower-.21));
  const ventCuts=[];
  const vr=(plinth+rim)/2;
  for(let side=0;side<4;side++){
    for(let i=-3;i<=3;i++){
      const x=i*r*.115,zh=(mid-lower)*.56,cz=(mid+lower)/2+.45;
      const shape=m.section([[x-1.05,cz-zh/2],[x+1.05,cz-zh/2],[x+1.7,cz+zh/2],[x-.4,cz+zh/2]]);
      ventCuts.push(face(side,vr+5,0)(m.slice(shape,11,-11)));
    }
  }
  if(p.wire)ventCuts.push(rear);
  add(m.clipped(skirt,ventCuts),'Цоколь · серая панель с вентиляцией',gray,s=>s,[0,0,-8]);
  const deck=m.combine([m.slice(square(rim),t),band(rim,mid-(baseH-t),baseH-t-mid+.12,2.7)]);
  const port=m.box(6.7,4.6,t+.6,0,cableY,-.25);
  add(spindleSeat(m,m.clipped(deck,p.wire?[port]:[]),t),'Основание · ввод кабеля',dark,s=>m.move(s,[0,0,baseH-t]),[0,0,-5]);
  // One permanent set of thick uprights and black rails, with optional patterns in the window opening.
  for(let side=0;side<4;side++){
    const half=r-(side%2?t+.08:0), wid=2*half;
    const frame=[m.subtract(section(wid,h,0,h/2),section(2*open,h-2*post,0,h/2))];
    const splits=[.29,.34,.81,.94];
    if(p.lattice!==false){
      if(!p.screen||p.screen==='auto'||p.screen==='classic'||p.screen==='pagoda-grid'){
        for(const x of [-open*.37,open*.37])frame.push(section(Math.max(1.3,p.grilleBar||0),h,x,h/2));
        for(const f of splits)frame.push(section(wid,f===.29?2.45:1.55,0,h*f));
      }else if(p.screen!=='clean'){
        const decor=grilleSection(m,p.screen,2*open+.5,h-2*post+.5,p.grilleDensity||5,Math.max(1.2,p.grilleBar||0),.1,h/2);
        frame.push(m.intersect(decor,section(2*open+.8,h-2*post+.8,0,h/2)));
      }
    }
    const a=side*Math.PI/2,offset=[Math.sin(a)*24,-Math.cos(a)*24,12];
    add(m.slice(m.sectionUnion(frame),t+1.05),'Каркас · '+(side+1),dark,face(side,r,baseH),offset);
    add(m.slice(section(2*open+1,h-2*post+1,0,h/2),p.wall),'Рассеиватель · '+(side+1),frost,
      face(side,r-.18-p.wall,baseH),[offset[0]*1.55,offset[1]*1.55,22],true);
  }
  for(const [name,z,f] of [['нижние',baseH+.5,1.05],['средние',baseH+h*.29,.9],['верхние',cap-h*.085,1.1]]){
    const tall=h*.055*f,len=post*2;
    for(let side=0;side<4;side++){
      const x=r-post*.5;
      const outline=m.section([[x-len,0],[r,0],[r,tall],[x-post*.55,tall],[x-len,tall*.6]]);
      const shell=m.slice(outline,1.55);
      // Blind recesses evoke the fastener dimples while retaining solid panels.
      const recess=m.slice(m.disk(.63,x-post*.58,tall*.51,16),.58,-.02);
      const brace=m.clipped(shell,[recess]);
      const shift=[Math.sin(side*Math.PI/2)*10,-Math.cos(side*Math.PI/2)*10,12];
      add(brace,'Скоба · '+name+' · '+(side+1),gray,face(side,r+t+1.05,z),shift);
    }
  }
  add(band(r-.08,cap-1.8,1.8,3.7),'Верхний фиксатор стенок',dark,s=>s,[0,0,38]);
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
    for(let n=0;n<4;n++){
      const signX=n<2?-1:1,signY=n%2?-1:1;
      const pts=[[a+1,2.9],[a-2,1.6],[a-(a-b)*.44,height*.25],[b+.92,height+.45],[b+.92,height-1],[a-(a-b)*.46,height*.14],[a-3,-.17],[a+.15,.25]];
      const ribbon=m.slice(m.section(pts.map(([radius,h])=>[radius*Math.SQRT2,h])),1.75);
      const angle=Math.atan2(signY,signX)*180/Math.PI;
      ribs.push(m.move(m.rotate(m.rotate(ribbon,[90,0,0]),[0,0,angle]),[0,0,z]));
    }
    return ribs;
  }
  function addRoof(a,b,height,z,name,dz){
    add(m.combine([roofShell(a,b,height,z),...corners(a,b,height,z)]),'Крыша · '+name,gray,s=>s,[0,0,dz]);
  }
  add(band(r+3,cap,2.1,3),'Карниз · нижняя обвязка',dark,s=>s,[0,0,42]);
  addRoof(eave,topBand,span,cap+1.3,'широкий карниз',48);
  const neckZ=cap+span+1.3;
  const neckSides=[band(topBand-.15,neckZ,1.05,2),band(topBand-.15,neckZ+neck-.85,.95,2)];
  for(let side=0;side<4;side++){
    const radius=topBand-.35,wall=section(2*radius,neck,0,neck/2);
    const slots=Array.from({length:7},(_,i)=>section(radius*.14,neck*.53,(i-3)*radius*.22,neck*.51));
    neckSides.push(face(side,radius,neckZ)(m.slice(m.subtract(wall,m.sectionUnion(slots)),1.6)));
  }
  add(m.combine(neckSides),'Карниз · чёрная вентиляционная шейка',dark,s=>s,[0,0,54]);
  const second=neckZ+neck+.45,finial=Math.max(4,r*.2);
  addRoof(upperEave,finial,upper,second,'верхний карниз',62);
  const peak=second+upper+.57;
  add(m.combine([flat(finial,peak-.57,2.17),slope(finial,finial*.76,peak+1.34,1.65)]),'Крыша · навершие',gray,s=>s,[0,0,70]);
  return withSpindle(m,{...p,body:dark},{groups,view,exploded,lightArea:8*open*(h-2*post),
    note:'Чёрный PETG для каркаса, серый для крыши и накладок, натуральный полупрозрачный для четырёх рассеивателей. Накладки и ножки приклейте после примерки.'},
    baseH,cap-2,p.wire?[0,plinth,2.5]:null);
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
  const plinth=r+10,z=6.8,capZ=z+h;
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
    {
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
  const roofTop=capZ+3.5;
  add(m.combine([m.slice(sq(r+6),1.2),m.slice(sq(r+3),1.2,1.15),m.slice(sq(r),1.2,2.3)]),'Ступенчатое навершие',raise(capZ),[0,0,48]);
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
