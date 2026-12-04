import {Shape} from 'three';
import {rounded} from './qr-layout.js';

const radians=degrees=>degrees*Math.PI/180;
const standAngle=78;
const slotDepth=9;
const sole=3;
const tabLength=11;

export const isFixedStand=p=>['l','tent','car'].includes(p.mount);

function blend(point,next,distance){
  const n=Math.hypot(next[0]-point[0],next[1]-point[1]);
  const t=Math.min(distance,n*.35)/n;
  return [point[0]+(next[0]-point[0])*t,point[1]+(next[1]-point[1])*t];
}

function section(m,points,fillets={}){
  const corners=points.map((mid,i)=>{
    const r=fillets[i];
    return r?[blend(mid,points.at(i-1),r),mid,blend(mid,points[(i+1)%points.length],r)]:[mid,mid,mid];
  });
  const outline=new Shape().moveTo(...corners[0][0]);
  for(const [a,mid,b] of corners){
    outline.lineTo(...a);
    if(a!==b) outline.quadraticCurveTo(...mid,...b);
  }
  outline.closePath();
  const values=outline.getPoints(24).map(v=>v.toArray());
  if(values[0].every((v,i)=>v===values.at(-1)[i])) values.pop();
  return m.make([values]);
}

// Extrude the continuous Y/Z profile along the X axis.
function profileSolid(m,profile,width){
  return m.keep(m.keep(m.slice(profile,width).rotate([90,0,90])).translate([-width/2,0,0]));
}

function rotatePlaque(m,solid,h,angle,y,z,offset=0){
  const origin=m.keep(solid.translate([0,h/2,offset]));
  return m.keep(m.keep(origin.rotate([angle,0,0])).translate([0,y,z]));
}

export function removableStand(m,p,w,h){
  const a=radians(standAngle), slope=1/Math.tan(a);
  const height=sole+slotDepth;
  const front=z=>(z-sole)*slope-(p.base+.15)/Math.sin(a);
  const rear=z=>(z-sole)*slope+.15/Math.sin(a);
  const profile=section(m,[
    [-18,0],[18,0],[18,height],[rear(height),height],[rear(sole),sole],
    [front(sole),sole],[front(height),height],[-18,height]
  ],{0:.8,1:.8,2:2,7:2});
  const width=Math.min(w*.82,155);
  const support=profileSolid(m,profile,width);
  const insertion=rounded(m,0,-h/2-tabLength/2+4,Math.min(w*.68,width),tabLength+8,2.4);
  const print=m.keep(support.translate([0,-h/2-tabLength-24,0]));
  const assembled=solid=>{
    const lead=m.keep(solid.translate([0,tabLength,0]));
    return rotatePlaque(m,lead,h,standAngle,0,sole);
  };
  return {support,print,insertion,assembled};
}

export function fixedStand(m,p,w,h){
  const car=p.mount==='car',tent=p.mount==='tent';
  const angle=car?70:75;
  const a=radians(angle), sine=Math.sin(a),cosine=Math.cos(a), slope=cosine/sine;
  if(tent){
    const allowance=4;
    const run=(h+2*allowance)*cosine, rise=(h+2*allowance)*sine;
    const outside=section(m,[[-run,0],[run,0],[0,rise]],{0:.7,1:.7,2:2});
    const core=m.inner(outside,p.base);
    if(core.isEmpty()) throw new Error('Для домика нужна табличка большего размера.');
    const body=profileSolid(m,m.subtract(outside,core),w);
    const dress=solid=>{
      const face=rotatePlaque(m,solid,h,angle,-run+allowance*cosine,allowance*sine,-p.base);
      const back=m.keep(face.rotate([0,0,180]));
      return m.combine([face,back]);
    };
    const printable=solid=>m.keep(m.keep(solid.rotate([0,90,0])).translate([0,0,w/2]));
    return {body,dress,printable,tent};
  }
  const pad=car?3:3.5, start=1.05, knee=car?12:15;
  const back=z=>(z-start)*slope;
  const front=z=>back(z)-p.base/sine;
  const rear=car?27:34;
  // The foot loops into the wall along both faces of the bend. Its lower edge stays at Z=0.
  const profile=section(m,[[-3.8,0],[rear,0],[rear,pad],[back(pad)+1.2,pad],
    [back(knee)-.14,knee],[front(knee)+.14,knee],[front(1.3)+.16,1.3]],
  {0:.55,1:1,2:1,3:2.9,6:1.15});
  const shoe=profileSolid(m,profile,w*(car?.55:.88));
  const gussetHeight=Math.min(car?14:23,h*sine*.45);
  const gusset=section(m,[[back(gussetHeight)-.6,gussetHeight],[rear-1.6,pad-.15],
    [back(pad)-.65,pad-.15]],{0:1,1:.9,2:.85});
  const brace=profileSolid(m,gusset,car?Math.min(w*.22,12):Math.min(w*.16,10));
  const body=m.combine([shoe,brace]);
  const dress=solid=>rotatePlaque(m,solid,h,angle,0,start);
  return {body,dress,printable:solid=>solid,tent};
}
