import {grilleSection,grillePaths} from './lamp-grilles.js';
import {rect} from './workshop-solid.js';

export const wallCells={
  template:['Импортированный узор',''],window:['Световое окно','·'],solid:['Сплошная панель','■'],grid:['Решётка','#'],
  vertical:['Вертикальная перемычка','│'],horizontal:['Горизонтальная перемычка','─'],
  diagonal:['Диагональ','╱'],arch:['Арка','∩']
};

export function wallDesign(m,wall,face,w,h){
  const index=wall.symmetric?0:face;
  const cells=wall.faces[index]||wall.faces[0]||[];
  const band=wall.strips?.[index]||wall.strips?.[0]||[];
  const template=wall.templates?.[index]||wall.templates?.[0];
  const tiles=[];
  const dx=2*w/wall.cols,dy=(h-4)/wall.rows;
  const bars=[];
  const thickness=Math.min(wall.bar,dx*.38,dy*.38);
  function line(x,y,u,v){
    const len=Math.hypot(u-x,v-y);
    const a=(v-y)*thickness/2/len,b=(x-u)*thickness/2/len;
    bars.push(m.section([[x+a,y+b],[u+a,v+b],[u-a,v-b],[x-a,y-b]]));
    bars.push(m.disk(thickness/2,u,v,12));
  }
  for(let row=0;row<wall.rows;row++)for(let col=0;col<wall.cols;col++){
    const type=cells[row*wall.cols+col];
    const x=-w+(col+.5)*dx,y=h-2-(row+.5)*dy;
    if(type==='template')tiles.push(m.section(rect(dx+.002,dy+.002,x,y)));
    if(type==='solid')bars.push(m.section(rect(dx+.04,dy+.04,x,y)));
    if(type==='grid'||type==='vertical')bars.push(m.section(rect(thickness,dy+.04,x,y)));
    if(type==='grid'||type==='horizontal')bars.push(m.section(rect(dx+.04,thickness,x,y)));
    if(type==='diagonal')line(x-dx/2,y-dy/2,x+dx/2,y+dy/2);
    if(type==='arch'){
      const half=(dx-thickness)/2,bottom=y-dy/2;
      const rise=Math.min(half,(dy-thickness)/2);
      const points=[[x-half,bottom],...Array.from({length:13},(_,i)=>{
        const angle=Math.PI-i*Math.PI/12;
        return [x+half*Math.cos(angle),y+rise*Math.sin(angle)];
      }),[x+half,bottom]];
      for(let i=1;i<points.length;i++)line(...points[i-1],...points[i]);
    }
  }
  for(const {axis,position,width} of band){
    const t=Math.max(1.2,width);
    bars.push(m.section(axis==='vertical'
      ?rect(t,h,2*w*(position/100-.5),h/2)
      :rect(2*w+.02,t,0,2+(h-4)*position/100)));
  }
  if(template&&tiles.length){
    const mask=m.sectionUnion(tiles);
    const tracery=[];
    for(let i=0;i<template.tiers;i++){
      const lo=h*i/template.tiers+2,hi=h*(i+1)/template.tiers-2;
      tracery.push(grilleSection(m,template.pattern,2*w,hi-lo,template.density,template.thickness,template.corner,(hi+lo)/2));
    }
    let pattern=m.sectionUnion(tracery);
    if(template.mirrorX){
      const half=m.intersect(pattern,m.section(rect(w,h,-w/2,h/2)));
      pattern=m.sectionUnion([half,m.keep(half.mirror([0,1]))]);
    }
    if(template.mirrorY){
      const half=m.intersect(pattern,m.section(rect(2*w,h/2,0,h*.75)));
      const reflected=m.keep(m.keep(half.mirror([1,0])).translate([0,h]));
      pattern=m.sectionUnion([half,reflected]);
    }
    bars.push(m.intersect(pattern,mask));
  }
  return bars.length?m.sectionUnion(bars):null;
}


// One shared drawing, viewed through the cells that still contain the preset.
export function wallTemplateImage(template,w,h){
  const paths=[];
  for(let i=0;i<template.tiers;i++){
    const step=h/template.tiers;
    const center=step*(i+.5);
    const count=Math.max(2,Math.min(template.density,Math.floor(w/(template.thickness*2.7))));
    for(const points of grillePaths(template.pattern,w,Math.max(3,step-4),count,template.thickness)){
      paths.push('M'+points.map(([x,y])=>(x+w/2).toFixed(2)+','+(center-y).toFixed(2)).join('L'));
    }
  }
  let artwork='<path fill="none" stroke="#ffc783" stroke-width="'+template.thickness+'" d="'+paths.join('')+'"/>';
  if(template.mirrorX){
    const half='<g id="wallHalfX" clip-path="url(#left)">'+artwork+'</g>';
    artwork='<clipPath id="left"><rect width="'+w/2+'" height="'+h+'"/></clipPath>'+
      half+'<use href="#wallHalfX" transform="translate('+w+' 0) scale(-1 1)"/>';
  }
  if(template.mirrorY){
    const half='<g id="wallHalfY" clip-path="url(#top)">'+artwork+'</g>';
    artwork='<clipPath id="top"><rect width="'+w+'" height="'+h/2+'"/></clipPath>'+
      half+'<use href="#wallHalfY" transform="translate(0 '+h+') scale(1 -1)"/>';
  }
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+
    '" preserveAspectRatio="none">'+artwork+'</svg>';
  return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
}
