import {single,rect,lattice} from './workshop-solid.js';

function moduleShell(m,p,w,h,d){
  const t=p.wall;
  const frame=m.round(w,h,1.4);
  const hollow=m.round(p.width+2*p.fit,p.height+2*p.fit+1,1.15);
  const dovetail=m.section([[-4.8,-.25],[-6.2,1.35],[6.2,1.35],[4.8,-.25]]);
  const key=m.slice(dovetail,d);
  const female=m.slice(m.offset(dovetail,p.fit*.8),d+.4,-.2);
  const orient=(solid,angle,x,y)=>m.move(m.rotate(solid,[0,0,angle]),[x,y,0]);
  return m.clipped(m.combine([m.slice(frame,d),
    orient(key,0,0,h/2),orient(key,-90,w/2,0)]),[
    m.slice(hollow,d,t),
    orient(female,0,0,-h/2),orient(female,-90,-w/2,0)
  ]);
}

function tray(m,p){
  const {width:w,depth:d,height:h,wall:t}=p;
  const wall=m.round(w,d,1.6);
  const basin=m.clipped(m.slice(wall,h),[m.slice(m.inner(wall,t),h,t)]);
  const d0=-d/2;
  const onFront=(solid,x=0,z=0)=>m.move(m.rotate(solid,[0,0,90]),[x,d0,z]);
  if(p.handle==='notch'){
    const a=13;
    const notch=onFront(m.profile([[-a,h+1],[-a,h-4],[-a*.55,h-9],[a*.55,h-9],[a,h-4],[a,h+1]],t*3));
    return m.clipped(basin,[notch]);
  }
  if(p.handle==='pull'){
    const grip=m.profile([[.24,2.4],[-7.1,10.2],[-7.1,13.8],[-4.6,13.8],
      [-4.6,11.1],[.24,6.1]],20);
    return m.combine([basin,m.move(grip,[0,d0,0])]);
  }
  const face=m.profile([[.2,2.5],[-5,8],[-5,18],[-3.3,18],[-3.3,8],
    [-1.6,6.2],[.24,6.2]],w*.62);
  const ends=[-1,1].map(s=>m.move(m.profile([[.22,2.5],[-4.9,8],[-4.9,18],[.22,18]],2.2),
    [s*(w*.31-.5),d0,0]));
  return m.combine([basin,m.move(face,[0,d0,0]),...ends]);
}

function partitions(m,p){
  const {width:w,depth:d,height:h,wall:t}=p;
  const sections=[];
  const innerW=w-2*t-.38,innerD=d-2*t-.38,high=h-t-4;
  const gap=t+.36;
  const dividers=(along,count,across,up,length,span)=>Array.from({length:count},(_,i)=>{
    const pitch=span*(i+1)/(count+1)-span/2;
    const outline=m.round(length,high,.7);
    const cuts=Array.from({length:across},(_,j)=>{
      const x=length*((j+1)/(across+1)-.5);
      return rect(gap,high*.54,x,up?high*.29:-high*.29);
    });
    const plate=m.slice(m.subtract(outline,m.make(cuts)),t);
    const stand=m.rotate(plate,[90,0,along?90:0]);
    return {plate,placed:m.move(stand,[along?pitch:0,along?0:pitch,t+high/2]), name:along?'Продольная перегородка':'Поперечная перегородка'};
  });
  sections.push(...dividers(true,p.divX,p.divY,true,innerD,innerW),
    ...dividers(false,p.divY,p.divX,false,innerW,innerD));
  return sections;
}

export function cabinet(m,p){
  const {width:w,depth:d,height:h,wall:t,fit}=p;
  const pitchX=w+2*(t+fit),pitchZ=h+2*(t+fit)+1;
  const totalDepth=d+t+2, drawer=tray(m,p);
  let frame=moduleShell(m,p,pitchX,pitchZ,totalDepth);
  const splitters=partitions(m,p);
  let stop;
  if(p.stop){
    const roof=p.height/2+p.fit+.5;
    const tip=m.profile([[roof+.6,totalDepth-8.3],[roof-2.9,totalDepth-4.4],
      [roof-2.9,totalDepth],[roof+.6,totalDepth]],6.6);
    frame=m.combine([frame,tip]);
    // The U-retainer slips down over the rear edge after the drawer is inserted.
    stop=m.profile([[-t-.8,-3.6],[-t-.23,-3.6],[-t-.23,0],[.24,0],
      [.24,-3.6],[.81,-3.6],[.81,.62],[-t-.8,.62]],6.2);
  }
  const groups=[],view=[];
  const travel=d*.73;
  for(const [x,z] of lattice(p.columns,p.rows,pitchX,pitchZ)){
    const row=z+pitchZ*p.rows/2;
    const caseFront=totalDepth/2;
    const box=m.move(m.rotate(frame,[90,0,0]),[x,caseFront,row]);
    const placement=[x,totalDepth/2-t-d/2-.65,row-h/2];
    groups.push(single(frame,'Корпус модуля',p.body),single(drawer,'Ящик',p.accent));
    view.push(...single(box,'Корпус модуля',p.body),
      {solid:m.move(drawer,placement),name:'Ящик',color:p.accent,travel});
    for(const {plate,placed,name} of splitters){
      groups.push(single(plate,name,p.body));
      view.push({solid:m.move(placed,placement),color:p.body,name,travel});
    }
    if(stop){
      groups.push(single(m.rotate(stop,[0,90,0]),'Ограничитель',p.body));
      view.push({solid:m.move(stop,[placement[0],placement[1]+d/2,placement[2]+h]),
        name:'Ограничитель',color:p.body,travel});
    }
  }
  return {groups,view,note:'Соединяйте модули вдоль направляющих. Допечатанные модули можно добавить справа или сверху.'};
}
