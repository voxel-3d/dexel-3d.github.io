import {Path} from 'three';
import {context,readMesh} from './cad-geometry.js?v=keychain-vector';
import {glyphs} from './keychain-glyphs.js';

export const platePalettes = {
  white:['#f4f3eb','#161719','#161719'],
  black:['#17181b','#e9e9e5','#f6f5eb'],
  yellow:['#edb820','#1e2022','#1e2022'],
  blue:['#224f9a','#f7f7f6','#f7f7f6']
};

const segments=24;
const glyphCache=new Map();
const bounds=polygons=>{
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for (const polygon of polygons) for (const [x,y] of polygon) {
    x0=Math.min(x,x0);x1=Math.max(x,x1);
    y0=Math.min(y,y0);y1=Math.max(y,y1);
  }
  return {x0,y0,x1,y1};
};
const circle=(x,y,r)=>Array.from({length:segments*4},(_,i)=>{
  const t=i*Math.PI*2/(segments*4);
  return [x+r*Math.cos(t),y+r*Math.sin(t)];
});
const rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];

function roundRect(w,h,r) {
  const x=w/2-r,y=h/2-r;
  return [[x,y],[-x,y],[-x,-y],[x,-y]].flatMap(([cx,cy],corner)=>
    Array.from({length:segments+1},(_,i)=>{
      const t=(corner+i/segments)*Math.PI/2;
      return [cx+Math.cos(t)*r,cy+Math.sin(t)*r];
    }));
}

function tabContour(w,h,radius,r,top) {
  const edge=(top?h:w)/2;
  const span=Math.min(r+2,(top?w:h)/2-radius-.05);
  const mid=r+.35;
  const outer=r+1.45;
  // The cubic shoulders meet the flat edge and the circular head tangentially.
  const path=new Path();
  path.moveTo(-1,-span);
  path.lineTo(0,-span);
  path.bezierCurveTo(0,-span+.62,mid*.58,-outer,mid,-outer);
  path.absarc(mid,0,outer,-Math.PI/2,Math.PI/2,false);
  path.bezierCurveTo(mid*.58,outer,0,span-.62,0,span);
  path.lineTo(-1,span);
  path.closePath();
  return path.getPoints(segments).map(({x,y})=>top?[y,edge+x]:[-edge-x,y]);
}

function glyph(char) {
  const key=Object.hasOwn(glyphs,char)?char:'?';
  if (!glyphCache.has(key)) {
    const [advance,commands]=glyphs[key];
    const contours=[];
    let path;
    for (const [command,...coordinates] of commands) {
      if (command==='M') {
        path=new Path();
        path.moveTo(...coordinates);
      } else if (command==='L') path.lineTo(...coordinates);
      else if (command==='Q') path.quadraticCurveTo(...coordinates);
      else if (command==='C') path.bezierCurveTo(...coordinates);
      else {
        const points=path.getPoints(segments);
        if (points.length>1&&points.at(-1).equals(points[0])) points.pop();
        if (points.length>=3) contours.push(points.map(point=>point.toArray()));
      }
    }
    glyphCache.set(key,{advance,contours});
  }
  return glyphCache.get(key);
}

function vectorText(value, width, height, x, y, reversed=false) {
  let pen=0;
  const contours=[];
  for (const char of value.trim()) {
    const {advance,contours:letters}=glyph(char);
    for (const letter of letters) contours.push(letter.map(([lx,ly])=>[lx+pen,ly]));
    pen+=advance*.99;
  }
  if (!contours.length) return [];
  const {x0,y0,x1,y1}=bounds(contours);
  const sx=Math.min(height/(y1-y0),width/(x1-x0));
  return contours.map(polygon=>polygon.map(([px,py])=>[
    (x+(px-(x0+x1)/2)*sx)*(reversed?-1:1),
    y+(py-(y0+y1)/2)*sx
  ]));
}

const letterSet='АВЕКМНОРСТУХ';
const latinSet='ABEKMHOPCTYX';
function normalizeNumber(value) {
  return value.toUpperCase().replace(/\s/g,'').replace(/[ABEKMHOPCTYX]/g,char=>letterSet[latinSet.indexOf(char)]);
}

export function buildKeychain(wasm,p) {
  const m=context(wasm);
  const pet=p.style==='pet', moto=p.style==='moto';
  const carSize=p.size==='large'?[65,14]:[52,11.2];
  const sizes=pet?(p.size==='large'?[65,32]:[55,27]):moto?(p.size==='large'?[48,37]:[40,31]):carSize;
  const [w,h]=p.size==='custom'?[p.width,p.height]:sizes;
  const colors=p.theme==='custom'||pet?[p.body,p.border,p.ink]:platePalettes[p.theme];
  const [body,border,ink]=colors;
  const radius=Math.min(h*.125,2.4);
  const r=p.diameter/2;
  const top=(pet?p.relief:0)+p.base;
  const lines=p.backLines==='2';
  const parts=[];
  const solid=(section,height,z,color,name)=>{
    if (!section.isEmpty()) parts.push({shape:m.slice(section,height,z),color,name});
  };
  const lettering=(areas,color,name,z=top)=>{
    const contours=areas.flatMap(args=>vectorText(...args));
    if (contours.length) solid(m.make(contours),p.relief,z,color,name);
  };
  try {
    const face=m.make([roundRect(w,h,radius)]);
    let base=face, hole;
    const corner=p.ear==='corner';
    const center=corner?[-w/2+r+1.35,h/2-r-1.35]:
      p.ear==='top'?[0,h/2+r+.35]:[-w/2-r-.35,0];
    if (p.ear!=='none') {
      hole=m.make([circle(...center,r)]);
      if (!corner) {
        const tab=m.make([tabContour(w,h,radius,r,p.ear==='top')]);
        base=m.sectionUnion([face,tab]);
      }
      base=m.subtract(base,hole);
    }
    solid(base,p.base,pet?p.relief:0,body,'Основа');
    const rimThickness=Math.max(.55,Math.min(.83,h*.057));
    let rim=m.subtract(face,m.inner(face,rimThickness));
    if (corner) rim=m.subtract(rim,m.make([circle(...center,r+.65)]));
    if (pet) solid(rim,p.relief,0,border,'Кант оборотной стороны');

    const left=-w/2+rimThickness+1+(corner?p.diameter+.85:0);
    const right=w/2-rimThickness-1;
    if (pet) {
      if (!p.petName.trim()) throw new Error('Введите имя, марку автомобиля или позывной.');
      if (!p.phone.trim()) throw new Error('Введите телефон для оборотной стороны.');
      solid(rim,p.relief,top,border,'Кант');
      const available=right-left,x=(right+left)/2;
      lettering([[p.petName,available,h*.56,x,0]],ink,'Лицевая надпись');
      const back=[[p.phone,available,h*(lines?.28:.49),x,lines?h*.18:0,true]];
      if (lines&&p.phone2.trim()) back.push([p.phone2,available,h*.28,x,-h*.18,true]);
      lettering(back,ink,'Телефон',0);
    } else {
      const region=p.region.trim();
      if (!/^\d{2,3}$/.test(region)) throw new Error('Укажите код региона из двух или трёх цифр.');
      const number=normalizeNumber(moto?p.motoNumber:p.text);
      if (!(moto?/^\d{4}[АВЕКМНОРСТУХ]{2}$/:/^[АВЕКМНОРСТУХ]\d{3}[АВЕКМНОРСТУХ]{2}$/).test(number)) {
        throw new Error(moto?'Формат мотономера: 1234 АВ.':'Формат автономера: А123ВС.');
      }
      const divider=moto?w*.105:w*.23;
      const dividerWidth=Math.min(.57,rimThickness);
      const dividerY=moto?0:h/2;
      const bar=m.make([rect(divider-dividerWidth/2,-h/2,divider+dividerWidth/2,dividerY)]);
      solid(m.sectionUnion([rim,bar]),p.relief,top,border,'Кант и перегородка');

      const coreRight=divider-dividerWidth/2-.6;
      const coreWidth=coreRight-left;
      const main=(fraction)=>left+coreWidth*fraction;
      const regionLeft=divider+dividerWidth/2+.5;
      const regionWidth=right-regionLeft;
      const regionX=regionLeft+regionWidth/2;
      let areas;
      if (moto) {
        areas=[[number.slice(0,4),right-left,h*.34,(left+right)/2,h*.235],
          [number.slice(4),coreWidth,h*.31,main(.5),-h*.21],
          [region,regionWidth,h*.19,regionX,-h*.15]];
      } else {
        areas=[[number[0],coreWidth*.14,h*.43,main(.09),-.025*h],
          [number.slice(1,4),coreWidth*.49,h*.64,main(.405),0],
          [number.slice(4),coreWidth*.28,h*.43,main(.82),-.025*h],
          [region,regionWidth,h*.39,regionX,h*.177]];
      }

      const tagY=moto?-h*.365:-h*.272;
      const tagHeight=h*(moto?.093:.143);
      const showFlag=p.mark==='flag';
      const tagX=showFlag?regionLeft+regionWidth*.24:regionX;
      areas.push(['RUS',regionWidth*(showFlag?.46:1),tagHeight,tagX,tagY]);
      lettering(areas,ink,'Символы номера');
      if (showFlag) {
        const flagX=regionLeft+regionWidth*.74, stripeH=h*(moto?.046:.059);
        const flagWidth=regionWidth*.46;
        // A shared height and a single contiguous tricolor, with one body per material.
        [['#ffffff','Белая полоса'],['#1958b3','Синяя полоса'],['#d52b1e','Красная полоса']].forEach(([color,name],i)=>{
          const y=tagY+stripeH*(1-i);
          solid(m.make([rect(flagX-flagWidth/2,y-stripeH/2,flagX+flagWidth/2,y+stripeH/2)]),p.relief,top,color,name);
        });
      }
    }
    const surfaces=parts.map(({shape,color,name})=>({...readMesh(shape,color),name}));
    const union=m.combine(parts.map(part=>part.shape));
    if (union.status()!=='NoError') throw new Error('Не удалось построить замкнутую модель.');
    return {parts:surfaces,stl:[readMesh(union,body)]};
  } finally { m.dispose(); }
}
