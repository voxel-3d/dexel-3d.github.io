import {tiltedTrack} from './lamp-routing.js?v=aim-1';
import {single} from './workshop-solid.js';
const dark='#202129',red='#982f29',teal='#214e50';
export function japaneseLamp(m,p){
 const wave=p.architecture==='wave',w=Math.min(210,p.bottom),h=p.height,d=wave?39:55,deck=wave?13:7;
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
   // X/Z outlines traced in front elevation. The two lower crests are rounded
   // arches; only the tallest crest curls forward into an overhanging tip.
   const profiles=[
     [[.00,0],[[.038,.155,.091,.300,.195,.329],[.324,.367,.437,.242,.475,0]]],
     [[.162,0],[[.203,.277,.289,.570,.450,.596],[.615,.626,.735,.389,.775,0]]],
     [[.427,0],[[.459,.343,.538,.820,.730,.965],[.890,1.076,1.040,.955,1.113,.770],
                [.962,.840,.854,.719,.821,.503],[.791,.327,.790,.166,.833,0]]]
   ];
   const span=w*.90,baseW=w+12,left=-span*.53;
   const xy=(x,z)=>[left+x*span,z*h];
   const shapes=profiles.map(([start,curves])=>{
     const pts=[xy(...start)];let [x,z]=start;
     for(const [a,b,c,e,u,v] of curves){
       for(let j=1;j<=28;j++){
         const t=j/28,s=1-t;pts.push(xy(s*s*s*x+3*s*s*t*a+3*s*t*t*c+t*t*t*u,s*s*s*z+3*s*s*t*b+3*s*t*t*e+t*t*t*v));
       }
       [x,z]=[u,v];
     }
     return m.section(pts);
   });
   const step=Math.min(span*.26,h*.39),rx=step*.482,rz=step*.435,rowStep=rz*.60;
   const ink=p.body||teal,cream=p.accent||'#fff3d4',rib=Math.max(.68,Math.min(1.65,w*.008));
   const frame=Math.max(1.8,Math.min(4.5,w*.022)), lines=[];
   const caps=[];
   for(let j=0;j<=Math.ceil(h/rowStep)+2;j++){
     const [row,disks]=[[],[]],z=(j-1)*rowStep;
     for(let i=-1;i<Math.ceil(span*1.14/step)+2;i++){
       const x=left+(i+(j%2)*.5)*step;
       for(const rr of [.36,.67,1]){
         row.push(stroke(Array.from({length:25},(_,k)=>{
           const a=k*Math.PI/24;return [x+rx*rr*Math.cos(a),z+rz*rr*Math.sin(a)];
         }),rib));
       }
       disks.push(m.section([[x-rx-rib*.35,z],...Array.from({length:25},(_,k)=>{
         const a=(24-k)*Math.PI/24;return [x+(rx+rib*.35)*Math.cos(a),z+(rz+rib*.35)*Math.sin(a)];
       })]));
     }
     const art=m.sectionUnion(row);
     lines.push(j?m.subtract(art,caps[j-1]):art);
     caps.push(m.sectionUnion(disks));
   }
   const pattern=m.sectionUnion(lines);
   for(const [i,shape] of shapes.entries()){
     const prior=i?m.sectionUnion(shapes.slice(0,i)):null;
     const opening=m.inner(shape,frame);
     const visible=prior?m.subtract(shape,m.offset(prior,.16)):shape;
     const face=m.intersect(visible,m.sectionUnion([m.subtract(shape,opening),m.intersect(pattern,shape)]));
     const rim=m.intersect(visible,m.subtract(shape,opening));
     const y=-14+i*1.6;
     const tabs=(i===0?[.10,.35]:i===1?[.55,.67]:[.795,.82]).map(tx=>{
       const [x]=xy(tx,0),tw=Math.max(1.15,Math.min(3,w*(i===2?.014:.022)));
       cuts.push(m.box(tw+.28,7.8,3.8,x,y+3.6,deck-3.8));return m.round(tw,6,.22,x,0);
     });
     const shell=m.combine([m.slice(m.sectionUnion([rim,...tabs]),7.5),m.slice(face,2.2)]);
     add(shell,'Рама и решётка волны '+(i+1),ink,s=>m.move(m.rotate(s,[90,0,0]),[0,y+7.5,deck]),false,[0,-14,20]);
     const diffuser=m.intersect(m.offset(opening,.5),visible);
     if(!diffuser.isEmpty())panel(diffuser,p.wall,'Рассеиватель волны '+(i+1),cream,y+7.6,true);
   }
   const recess=(x,breadth)=>{
     const arch=m.section([[x-breadth/2,1.55],[x+breadth/2,1.55],...Array.from({length:23},(_,j)=>{
       const a=Math.PI*j/22;return [x+breadth/2*Math.cos(a),1.55+(deck-3.0)*Math.sin(a)**.53];
     })]);
     cuts.push(m.move(m.rotate(m.slice(arch,d+2),[90,0,0]),[0,d/2+1,0]));
     add(m.slice(m.inner(arch,.16),.95),'Рассеиватель прорези',cream,s=>m.move(m.rotate(s,[90,0,0]),[0,-d*.20,0]),true,[0,-15,0]);
   };
   recess(-baseW*.245,baseW*.45);recess(baseW*.245,baseW*.45);
   const fromX=-w*.435,toX=w*.435,length=toX-fromX,y=4.5,windowEnd=w*.23;
   const wedge=tiltedTrack(m,length,y,1.55,24);
   add(wedge.solid,'Держатель LED · наклон к волнам',ink,undefined,false,[0,0,-6]);
   // The PCB bonds to the lower lid. A continuous recess above the lid
   // clears the PCB even under the bridges between the two light slots.
   cuts.push(m.box(length+3,10.6,6,(fromX+toX)/2,y,1.52));
   cuts.push(m.box(windowEnd-fromX+2,10.6,deck-3,(fromX+windowEnd)/2,y,3.15));
   led={points:[[fromX,wedge.y,wedge.z],[toX,wedge.y,wedge.z]],direction:wedge.direction,width:10.6,depth:6,stripWidth:7,stripThickness:1,
     mountView:'wavePlinth',location:'на наклонном держателе внутри основания, диодами к волнам'};
   note='Закрепите наклонный держатель на нижней крышке и наклейте ленту диодами к волнам. Вставьте рамы и рассеиватели, затем установите нижнюю крышку.';
   if(p.wire){
     led.exit=[fromX,d/2,3.25];
     led.cable=[led.points[0],[fromX,y+2,3.25],led.exit];
     cuts.push(m.box(4.5,d/2-y+1,4,fromX,(d/2+y)/2+.2,1.53),wireNotch(fromX,y));
   }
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
   const length=w*.48,Z=deck+h*.745,y=1;
   const tray=m.box(length+8,13,3,0,0,0),channel=m.box(length,9.2,1.2,0,1,2);
   const angle=36,turn=angle*Math.PI/180,pivot=[0,y,Z-.24],rearSetback=5.8;
   const trayAt=m.move(m.rotate(m.subtract(tray,channel),[180,0,0]),[0,2,Z+2]);
   const sloped=m.move(m.rotate(m.move(trayAt,pivot.map(v=>-v)),[-angle,0,0]),pivot);
   const bridgeBottom=deck+h*.754,drop=Math.max(0,sloped.boundingBox().max[2]-bridgeBottom+.45);
   const trayBelow=m.move(sloped,[0,rearSetback,-drop]);
   const ears=[-1,1].map(side=>m.box(3.2,5.1,bridgeBottom-(Z-drop-1.6)-.04,side*(length/2+2),4.2,Z-drop-1.6));
   const carrier=m.combine([trayBelow,...ears]);
   add(m.rotate(carrier,[180+angle,0,0]),'Держатель LED под крышей',dark,s=>m.rotate(s,[180-angle,0,0]),false,[0,18,22]);
   const panelWidth=w*.58,panelH=h*.42,top=h*.752;
   panel(m.round(panelWidth,panelH,.7,0,top-panelH/2),p.wall,'Подвесной рассеиватель',p.accent,-3,true);
   const frame=m.round(panelWidth+1.8,panelH+1.8,.6,0,top-panelH/2);
   panel(m.subtract(frame,m.inner(frame,1.65)),1.25,'Оправа подвесного рассеивателя',dark,-4.25);
   led={points:[[-length/2,y+rearSetback,Z-.24-drop],[length/2,y+rearSetback,Z-.24-drop]],direction:[0,-Math.sin(turn),-Math.cos(turn)],location:'под верхней балкой, диодами к подвесному рассеивателю'};
   note='Закрепите стойки и балки в пазах, установите одну ленту диодами вперёд и вниз и подвесьте рассеиватель под балкой.';
   if(p.wire){led.exit=[-w*.408,d/2,3];led.cable=[led.points[0],[-w*.33,6,Z-drop],[-w*.405,6,deck],[-w*.408,6,3],led.exit];cuts.push(m.move(m.cylinder(2,8,-.5),[-w*.408,6,0]),wireNotch(-w*.408,6));}
 }
 if(wave){
   const footprint=m.round(w+13,d,d*.47),ink=p.body||teal,lip=1.55;
   add(m.slice(footprint,lip),'Нижняя крышка основания',ink,undefined,false,[0,0,-12]);
   const shell=m.clipped(m.slice(footprint,deck-lip,lip),cuts);
   // Print the crown on its flat top; the arch legs rise without a bridge.
   add(m.move(m.rotate(shell,[180,0,0]),[0,0,deck]),'Основание с арочными прорезями',ink,s=>m.move(m.rotate(s,[180,0,0]),[0,0,deck]));
 }else add(m.clipped(m.slice(m.round(w+13,d,3),deck),cuts),'Основание',p.body||dark);
 groups.unshift(groups.pop());view.unshift(view.pop());exploded.unshift(exploded.pop());
 return {groups,view,exploded,led,note};
}
