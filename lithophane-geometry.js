import {context,readMesh} from './mesh-solid.js';

const white='#f6f1e4';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const rect=(w,h,x=0,y=0)=>[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]];
const circle=(r,x=0,y=0)=>Array.from({length:96},(_,i)=>[x+r*Math.cos(i*Math.PI/48),y+r*Math.sin(i*Math.PI/48)]);

function sampleTones(p,image) {
  const {width:w,height:h,pixels,alpha}=image;
  let tones=Float32Array.from(pixels,(value,i)=>{
    const a=alpha?alpha[i]/255:1;
    const light=1-a*(1-value/255);
    const contrast=clamp(.5+(light-.5)*p.contrast/100,0,1);
    return p.invert ? contrast : 1-contrast;
  });
  const tmp=new Float32Array(tones.length);
  for (let pass=0;pass<p.smoothing;pass++) {
    for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
      const i=y*w+x;
      tmp[i]=(tones[y*w+Math.max(0,x-1)]+2*tones[i]+tones[y*w+Math.min(w-1,x+1)])*.25;
    }
    for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
      const i=y*w+x;
      tones[i]=(tmp[Math.max(0,y-1)*w+x]+2*tmp[i]+tmp[Math.min(h-1,y+1)*w+x])*.25;
    }
  }
  return tones;
}

function panel(p,image,w,h,angle) {
  if (p.maxThickness<p.minThickness) throw new Error('Максимальная толщина должна быть не меньше минимальной.');
  const tones=sampleTones(p,image);
  const border=Math.min(p.frame,w/4,h/4);
  const fit=w-2*border;
  const thicknessRange=p.maxThickness-p.minThickness;
  const rad=angle*Math.PI/180;
  const radius=rad?w/rad:0;
  if (rad&&p.maxThickness>=radius-.2) throw new Error('Для этой дуги уменьшите толщину или увеличьте ширину.');
  const extra=border?2:0;
  const cols=image.width+extra, rows=image.height+extra;
  const layerSize=cols*rows;
  const vertices=new Float32Array(layerSize*6);
  const light=new Float32Array(layerSize*2);
  const indices=new Uint32Array(12*((cols-1)*(rows-1)+(cols-1)+(rows-1)));
  const axis=(i,n,length)=>{
    if (border&&(i===0||i===n-1)) return i===0 ? -length/2 : length/2;
    return (i-(border?1:0))/(n-extra-1)*(length-2*border)-(length-2*border)/2;
  };

  let volume=0;
  for (let y=0;y<rows;y++) for (let x=0;x<cols;x++) {
    const idx=y*cols+x;
    const u=axis(x,cols,w), v=axis(y,rows,h);
    const inner=!border||(x>0&&x<cols-1&&y>0&&y<rows-1);
    const rx=x-(border?1:0), ry=image.height-1-(y-(border?1:0));
    const thickness=inner?p.minThickness+tones[ry*image.width+rx]*thicknessRange:p.maxThickness;
    const a=rad?u/radius:0;
    for (let layer=0;layer<=1;layer++) {
      const t=layer*thickness;
      const i=idx+layer*layerSize;
      // A curved panel stands on the printer bed on its bottom arc rather than on its back.
      if (radius) vertices.set([(radius-t)*Math.sin(a),(radius-t)*Math.cos(a)-radius,v+h/2],i*3);
      else vertices.set([u,v,t],i*3);
      light[i]=thickness;
    }
  }
  let offset=0;
  const triangle=(a,b,c)=>{
    indices[offset++]=a;indices[offset++]=b;indices[offset++]=c;
    const i=a*3,j=b*3,k=c*3;
    volume+=(vertices[i]*(vertices[j+1]*vertices[k+2]-vertices[j+2]*vertices[k+1])+
      vertices[i+1]*(vertices[j+2]*vertices[k]-vertices[j]*vertices[k+2])+
      vertices[i+2]*(vertices[j]*vertices[k+1]-vertices[j+1]*vertices[k]))/6;
  };
  const quad=(a,b,c,d)=>{triangle(a,b,c);triangle(a,c,d);};
  for (let y=0;y<rows-1;y++) for (let x=0;x<cols-1;x++) {
    const i=y*cols+x;
    quad(i,i+cols,i+cols+1,i+1);
    const t=i+layerSize;
    quad(t,t+1,t+cols+1,t+cols);
  }
  for (let x=0;x<cols-1;x++) {
    const i=(rows-1)*cols+x;
    quad(x,x+1,x+1+layerSize,x+layerSize);
    quad(i+1,i,i+layerSize,i+1+layerSize);
  }
  for (let y=0;y<rows-1;y++) {
    const i=y*cols,j=i+cols-1;
    quad(i+cols,i,i+layerSize,i+cols+layerSize);
    quad(j,j+cols,j+cols+layerSize,j+layerSize);
  }
  const metrics={width:image.width,height:image.height,pitch:Math.max(fit/(image.width-1),(h-border*2)/(image.height-1))};
  return {positions:vertices,indices,light,color:white,name:'Литофания',volume:Math.abs(volume),metrics};
}

function rowsOfRuns(cols,rows,w,h,active) {
  const dx=w/cols,dy=h/rows;
  const polygons=[];
  for (let y=0;y<rows;y++) for (let x=0;x<cols;x++) {
    if (!active(y*cols+x)) continue;
    const start=x;
    while (x+1<cols&&active(y*cols+x+1)) x++;
    polygons.push(rect((x-start+1)*dx,dy,(start+x+1)*dx/2-w/2,h/2-(y+.5)*dy));
  }
  return polygons;
}

function relief(wasm,p,image,w,h) {
  const {width,height,alpha,pixels}=image;
  const tones=sampleTones(p,{width,height,pixels});
  const m=context(wasm);
  try {
    let backing;
    if (p.outline==='alpha') {
      const silhouette=rowsOfRuns(width,height,w,h,i=>!alpha||alpha[i]>=128);
      if (!silhouette.length) throw new Error('В изображении нет непрозрачных участков.');
      backing=m.make(silhouette);
      // A subpixel inward offset disconnects corners joined by a single point.
      if (alpha?.some(a=>a<128)) backing=m.inner(backing,Math.min(w/width,h/height)*.09);
    } else if (p.outline==='circle') {
      backing=m.make([circle(Math.min(w,h)/2)]);
    } else if (p.outline==='shield') {
      backing=m.make([[[0,-h/2],[w*.32,-h*.30],[w/2,-h*.08],[w/2,h*.43],[w*.39,h/2],[-w*.39,h/2],[-w/2,h*.43],[-w/2,-h*.08],[-w*.32,-h*.30]]]);
    } else {
      const r=Math.min(w,h,12)*.17;
      backing=m.keep(m.make([rect(w-2*r,h-2*r)]).offset(r,'Round',2,96));
    }
    if (backing.isEmpty()) throw new Error('Контур изображения слишком тонкий.');
    let body=backing;
    if (p.ear!=='none') {
      const top=p.ear==='top';
      const polygons=backing.toPolygons();
      const direction=top?[0,1]:[-1,0];
      const outward=([x,y])=>x*direction[0]+y*direction[1];
      const tip=polygons.flat().reduce((best,point)=>outward(point)>outward(best)?point:best,polygons[0][0]);
      const {min,max}=backing.bounds();
      const nearCenter=top
        ? Math.abs(tip[0]-(min[0]+max[0])/2)<3
        : Math.abs(tip[1]-(min[1]+max[1])/2)<3;
      const anchor=p.outline==='alpha'&&!nearCenter?tip:top?[(min[0]+max[0])/2,max[1]]:[min[0],(min[1]+max[1])/2];
      const center=anchor.map((value,i)=>value+direction[i]*3);
      const loop=m.make([circle(4.5,...center)]);
      const stem=m.make([rect(top?4.6:6,top?6:4.6,...anchor)]);
      body=m.subtract(m.sectionUnion([backing,loop,stem]),m.make([circle(2.2,...center)]));
    }
    const parts=[];
    const append=(section,height,z,color,name)=>{
      if (!section.isEmpty()) parts.push({shape:m.slice(section,height,z),color,name});
    };
    append(body,p.base,0,p.body,'Подложка');
    const rim=p.rim?m.inner(backing,Math.min(1.3,Math.min(w,h)*.13)):backing;
    if (p.rim) append(m.subtract(backing,rim),p.layerHeight,p.base,p.body,'Бортик');
    const total=Number(p.layers), inset=Math.min(.035,Math.min(w/width,h/height)*.12);
    const artwork=m.inner(rim,inset);
    for (let level=1;level<total;level++) {
      const regions=rowsOfRuns(width,height,w,h,i=>
        (!alpha||alpha[i]>=128)&&Math.min(total-1,Math.floor(tones[i]*total))===level);
      if (regions.length) {
        const colorSection=m.inner(m.make(regions),inset);
        append(m.intersect(colorSection,artwork),p.layerHeight*level,p.base,p['color'+level],'Цветовой слой '+level);
      }
    }
    const meshes=parts.map(({shape,color,name})=>({...readMesh(shape,color),name}));
    const combined=m.combine(parts.map(part=>part.shape));
    if (combined.status()!=='NoError') throw new Error('Не удалось соединить слои рельефа.');
    return {parts:meshes,stl:[readMesh(combined,p.body)],metrics:{width,height,pitch:Math.max(w/width,h/height)}};
  } finally { m.dispose(); }
}

function holder(wasm,w,h,thickness) {
  const m=context(wasm);
  try {
    const y=h/2+14;
    const grip=Math.min(w*.8,104);
    const channel=thickness+.55;
    const railWall=2.4;
    const foot=m.slice(m.make([rect(grip,Math.max(21,channel+2*railWall+6),0,y)]),3);
    const rails=m.slice(m.make([rect(grip,railWall,0,y-(channel+railWall)/2),
      rect(grip,railWall,0,y+(channel+railWall)/2)]),7,3);
    return {...readMesh(m.combine([foot,rails]),white),name:'Подставка'};
  } finally { m.dispose(); }
}

export function buildLithophane(wasm,p,image) {
  const circular=p.style==='relief'&&p.outline==='circle';
  const w=p.size;
  const h=circular?w:clamp(w*image.height/image.width,4,250);
  if (p.style==='relief') return relief(wasm,p,image,w,h);
  const sheet=panel(p,image,w,h,p.panel==='arc'?Number(p.curve):0);
  const parts=[sheet];
  if(p.panel!=='stand') return {parts,stl:parts,metrics:sheet.metrics};
  const base=holder(wasm,w,h,p.maxThickness);
  parts.push(base);
  const channelY=h/2+14;
  const raised=sheet.positions.map((value,i,array)=>{
    if(i%3===0) return value;
    if(i%3===1) return channelY+p.maxThickness/2-array[i+1];
    return 3+h/2+array[i-1];
  });
  return {parts,stl:parts,assembly:[{...sheet,positions:raised},base],metrics:sheet.metrics};
}
