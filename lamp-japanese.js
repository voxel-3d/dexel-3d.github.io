import {single} from './workshop-solid.js';
const dark='#202129',red='#982f29',teal='#214e50';
export function japaneseLamp(m,p){
 const wave=p.architecture==='wave',w=Math.min(210,p.bottom),h=p.height,d=wave?48:55,deck=7;
 const groups=[],view=[],exploded=[],cuts=[];
 function add(solid,name,color,pose,glow=false,offset=[0,0,0]){
   const part={...single(solid,name,color)[0],solid:pose?pose(solid):solid,glow};
   groups.push(single(solid,name,color));view.push(part);exploded.push({...part,solid:m.move(part.solid,offset)});
 }
 function panel(section,thick,name,color,y,glow=false){
   add(m.slice(section,thick),name,color,s=>m.move(m.rotate(s,[90,0,0]),[0,y+thick,deck]),glow,[0,y<0?-11:11,20]);
 }
 function pinSlot(width,x,y,depth){cuts.push(m.box(width+.3,depth+.3,3.2,x,y+depth/2,4));}
 const polygon=a=>m.section(a.map(([x,z])=>[x*w,z*h]));
 function stroke(points,t){
   const shapes=[];
   for(let i=1;i<points.length;i++){
     const [x,y]=points[i-1],[a,b]=points[i],n=Math.hypot(b-y,a-x);
     if(n<.0001)continue;
     const dx=(b-y)*t/(2*n),dy=(x-a)*t/(2*n);
     shapes.push(m.section([[x+dx,y+dy],[a+dx,b+dy],[a-dx,b-dy],[x-dx,y-dy]]),m.disk(t*.51,a,b,10));
   }
   return m.sectionUnion(shapes);
 }
 const wireNotch=(x,y)=>m.move(m.rotate(m.profile([[-2,-.2],[2,-.2],[2,2],[0,4],[-2,2]],d/2-y+2),[0,0,90]),[x,(d/2+y)/2,0]);
 let led,note;
 if(wave){
   const curve=[[0,0],[.96,0],[1,.1],[.94,.25],[.78,.32],[.69,.36],[.62,.44],[.57,.59],[.6,.76],[.72,.84],[.83,.82],[.76,.94],[.64,.99],[.47,.99],[.32,.9],[.23,.76],[.17,.58],[.10,.36],[.03,.18]];
   const outlines=[[-.31,.35,.57,8,1],[.15,.68,1,2,1],[.32,.35,.47,-8,-1]];
   for(const [i,[x,span,rise,y,dir]] of outlines.entries()){
     const W=w*span,H=h*rise,cx=x*w-dir*W/2;
     const shape=m.section(curve.map(([u,v])=>[cx+dir*u*W,v*H]));
     const th=Math.max(1,Math.min(2.2,W*.045)),open=m.inner(shape,th),ornaments=[];
     for(const [u,v,r] of [[.27,.14,.38],[.76,.14,.4],[.51,.33,.23]]){
       for(const scale of [.48,.7,.92])ornaments.push(stroke(Array.from({length:19},(_,j)=>{
         const a=Math.PI*j/18;return [cx+dir*W*(u+r*scale*Math.cos(a)),H*(v+r*.9*scale*Math.sin(a))];
       }),.86));
       ornaments.push(stroke([[cx+dir*W*(u-r),H*v],[cx+dir*W*(u+r),H*v]],.82));
     }
     const rim=m.subtract(shape,open),tabs=[.26,.71].map(j=>{
       const tx=cx+dir*j*W,tw=Math.max(3,W*.09);pinSlot(tw,tx,y,1.2);return m.round(tw,6,.15,tx,0);
     });
     panel(m.sectionUnion([rim,...tabs]),1.2,'Рама волны '+(i+1),p.body||teal,y);
     panel(m.intersect(shape,m.sectionUnion(ornaments)),.86,'Узор сэйгайха '+(i+1),'#34767a',y-.86);
     panel(m.offset(open,.55),p.wall,'Рассеиватель волны '+(i+1),p.accent,y+1.2,true);
   }
   const length=w*.84,y=15,z=deck-1.1;
   cuts.push(m.box(length,10.5,1.35,0,y,deck-1.15));
   led={points:[[-length/2,y,z],[length/2,y,z]],direction:[0,0,1],location:'в общем пазу основания'};
   note='Уложите цельную ленту в паз основания. Закрепите узоры на рассеивателях и установите рамы в пазы.';
   if(p.wire){led.exit=[-length/2,d/2,3];led.cable=[led.points[0],[-length/2,y,3],led.exit];cuts.push(m.move(m.cylinder(2,8,-.5),[-length/2,y,0]),wireNotch(-length/2,y));}
 }else{
   const u=3/h,gate=polygon([[-.455,-u],[-.365,-u],[-.29,.89],[-.35,.89]]),mirror=polygon([[.455,-u],[.365,-u],[.29,.89],[.35,.89]]);
   for(const side of [-1,1]){
     const col=side<0?gate:mirror,x=side*w*.408;
     panel(col,7,side<0?'Левая стойка тории':'Правая стойка тории',red,-2);pinSlot(w*.09,x,-2,7);
     panel(m.round(w*.085,h*.10,.2,x,h*.035),7.5,'Тёмный башмак '+(side<0?'левый':'правый'),dark,-2.2);
   }
   panel(polygon([[-.49,.754],[.49,.754],[.49,.81],[-.49,.81]]),12,'Красная перекладина тории',red,-5);
   panel(polygon([[-.52,.85],[.52,.85],[.52,.91],[-.52,.91]]),19,'Верхняя перекладина тории',red,-8);
   const swept=polygon([[-.56,.87],[-.446,.894],[-.30,.909],[0,.908],[.30,.909],[.446,.894],[.56,.87],[.56,.982],[.53,.968],[.41,.956],[.27,.947],[0,.941],[-.27,.947],[-.41,.956],[-.53,.968],[-.56,.982]]);
   panel(swept,26,'Тёмная изогнутая крыша',dark,-13);
   const length=w*.60,Z=deck+h*.745,y=1;
   const tray=m.box(length+8,13,3,0,0,0),channel=m.box(length,9.2,1.2,0,1,2);
   add(m.subtract(tray,channel),'Держатель ленты под крышей',dark,s=>m.move(m.rotate(s,[180,0,0]),[0,2,Z+2]),false,[0,18,22]);
   const panelWidth=w*.58,panelH=h*.42,top=h*.752;
   panel(m.round(panelWidth,panelH,.7,0,top-panelH/2),p.wall,'Подвесной рассеиватель',p.accent,-3,true);
   const frame=m.round(panelWidth+1.8,panelH+1.8,.6,0,top-panelH/2);
   panel(m.subtract(frame,m.inner(frame,1.65)),1.25,'Оправа подвесного рассеивателя',dark,-4.25);
   led={points:[[-length/2,y,Z-.24],[length/2,y,Z-.24]],direction:[0,0,-1],location:'под верхней балкой, диодами вниз'};
   note='Закрепите стойки и балки в пазах, установите одну ленту диодами вниз и подвесьте рассеиватель под балкой.';
   if(p.wire){led.exit=[-w*.408,d/2,3];led.cable=[led.points[0],[-w*.33,6,Z],[-w*.405,6,deck],[-w*.408,6,3],led.exit];cuts.push(m.move(m.cylinder(2,8,-.5),[-w*.408,6,0]),wireNotch(-w*.408,6));}
 }
 add(m.clipped(m.slice(m.round(w+13,d,3),deck),cuts),'Основание',p.body||(wave?teal:dark));
 groups.unshift(groups.pop());view.unshift(view.pop());exploded.unshift(exploded.pop());
 return {groups,view,exploded,led,note};
}
