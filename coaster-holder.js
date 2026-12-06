import {circle,rounded} from './coaster-patterns.js';

const radians=degrees=>degrees*Math.PI/180;
const fingerOpenings=(m,p,width,height)=>{
  const length=Math.min(34,width*.34);
  const front=rounded(m,0,-height*.51,length,26,Math.min(8,length*.33));
  if(p.grip==='front') return front;
  if(p.grip==='both') return m.sectionUnion([front,m.keep(front.translate([0,height*1.02]))]);
  return null;
};

function slotRack(m,w,p,coasterHeight){
  const count=Number(p.holderCount),thickness=p.holderWall;
  const clearance=Number(p.holderGap), angle=12;
  const seat=coasterHeight+clearance*2;
  const seatHeight=Math.max(seat*.88,8);
  const tooth=thickness+seatHeight*Math.tan(radians(angle));
  const pitch=seat+tooth;
  const depth=count*pitch+2*thickness+3;
  const width=Math.max(42,w*.72);
  const section=rounded(m,0,0,width,depth,Math.min(6,depth*.13));
  let solid=m.slice(section,seatHeight+thickness);
  for(let i=0;i<count;i++){
    const y=(i-(count-1)/2)*pitch;
    const profile=rounded(m,0,0,width+2,seat,0);
    const raw=m.slice(profile,(seatHeight+3)/Math.cos(radians(angle)));
    const cutter=m.keep(m.keep(raw.rotate([angle,0,0])).translate([0,y,thickness+seat*Math.sin(radians(angle))/2]));
    solid=m.subtract(solid,cutter);
  }
  return {solid,floor:section,top:section};
}

function anchor(loop,angle){
  const x=Math.cos(angle),y=Math.sin(angle);
  const projections=[];
  for(let i=0;i<loop.length;i++){
    const a=loop[i],b=loop[(i+1)%loop.length];
    const c=a[0]*y-a[1]*x,d=b[0]*y-b[1]*x;
    if((c>0)===(d>0)) continue;
    const ratio=c/(c-d);
    projections.push((a[0]+(b[0]-a[0])*ratio)*x+(a[1]+(b[1]-a[1])*ratio)*y);
  }
  return Math.max(...projections);
}

function pylons(m,inside,outside,p){
  const contour=inside.toPolygons()[0], n=Number(p.pylonCount);
  return m.sectionUnion(Array.from({length:n},(_,i)=>{
    const angle=Math.PI/4+i*2*Math.PI/n;
    const c=Math.cos(angle),s=Math.sin(angle), r=anchor(contour,angle), t=p.holderWall;
    const post=circle(1,0,0,48).map(([x,y])=>[(r+x*t*2)*c-y*7*s,(r+x*t*2)*s+y*7*c]);
    return m.subtract(m.intersect(m.make([post]),outside),inside);
  }));
}

export function buildHolder(m,base,p,coasterHeight){
  const {min,max}=base.bounds(), w=max[0]-min[0], h=max[1]-min[1];
  if(p.holderType==='rack') return slotRack(m,w,p,coasterHeight);
  const t=p.holderWall, fit=Number(p.holderGap), count=Number(p.holderCount);
  const wallHeight=count*coasterHeight+1.5;
  const inside=m.keep(base.offset(fit,'Round',2,96));
  const outside=m.keep(inside.offset(t,'Round',2,96));
  const notch=p.holderType==='frame'?null:fingerOpenings(m,p,w,h);
  let profile=p.holderType==='frame'?pylons(m,inside,outside,p):m.subtract(outside,inside);
  if(notch) profile=m.subtract(profile,notch);
  profile=m.keep(profile.simplify(.006));
  const floor=m.keep(outside.simplify(.006));
  let wall=m.slice(profile,wallHeight+.02,t-.02);
  if(p.holderType==='airy'){
    // Two rounded windows go through the side walls while preserving the upper rail and floor.
    const zSize=Math.max(4,wallHeight-5);
    const zMid=t+wallHeight/2;
    const half=Math.min(h*.295,24,zSize*.72), bottom=zMid-zSize/2, roof=zMid+zSize/2;
    const window=m.make([[[-half,bottom],[half,bottom],[half,roof-half],
      [0,roof],[-half,roof-half]]]);
    const axis=m.keep(m.slice(window,w+2*t+10).rotate([90,0,90]));
    const centered=m.keep(axis.translate([-(w+2*t+10)/2,0,0]));
    wall=m.subtract(wall,centered);
  }
  const combined=m.combine([m.slice(floor,t),wall]);
  return {solid:m.keep(combined.simplify(.003)),floor,top:profile};
}
