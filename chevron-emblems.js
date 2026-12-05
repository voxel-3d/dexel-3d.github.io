import {SVGLoader} from 'three/addons/loaders/SVGLoader.js';

// Original silhouettes, all built from closed SVG paths and Bézier curves.
const icons={
  skull:'M13 44C13 20 29 10 50 10s37 10 37 34c0 12-6 21-16 26v14H29V70C19 65 13 56 13 44ZM25 45a10 10 0 1 0 20 0 10 10 0 1 0-20 0ZM55 45a10 10 0 1 0 20 0 10 10 0 1 0-20 0ZM44 66h12l-6-10ZM35 74v7h6v-7Zm12 0v7h6v-7Zm12 0v7h6v-7Z',
  shield:'M13 16 50 5l37 11-2 42C80 75 69 84 50 96 31 84 20 75 15 58ZM47 30l-1 24H32v7h14v14h8V61h14v-7H54l-1-24-3-7Z',
  wings:'M4 23q18 5 38 25l8 13 8-13q20-20 38-25l-6 15-24 13 20-5-7 14-18 8 11-1-7 10-15 6-15-6-7-10 11 1-18-8-7-14 20 5-24-13Z',
  star:'M50 4 64 34 97 38 73 60 79 94 50 77 21 94 27 60 3 38 36 34Z',
  aim:'M50 16A34 34 0 1 0 50 84 34 34 0 1 0 50 16ZM50 23a27 27 0 1 1 0 54 27 27 0 1 1 0-54ZM47 3h6v29h-6Zm0 65h6v29h-6ZM3 47h29v6H3Zm65 0h29v6H68ZM50 43a7 7 0 1 0 0 14 7 7 0 1 0 0-14Z',
  bear:'M12 38C2 18 19 6 33 22q17-8 34 0C81 6 98 18 88 38q9 12 2 32L72 86H28L10 70q-7-20 2-32Zm13 8 7 7 9-5-9-5Zm50 0-7-3-9 5 9 5ZM36 66q14 17 28 0L50 57Z',
  wolf:'M10 8 38 29h24L90 8l-6 48 10 10-25 9-19 20-19-20-25-9 10-10Zm17 43 6 10 11-2Zm46 0-17 8 11 2ZM39 75l11 9 11-9Z',
  bolt:'M58 2 17 58h30L39 98l44-60H52Z',
  gear:'M42 4h16l3 13 10 5 12-5 10 13-9 10 2 12 12 7-5 15-14-1-8 9v14H55l-5-12-11-3-11 8-12-10 5-13-5-10L2 52l2-16 14-2 8-9-1-14 15-6Zm8 29a17 17 0 1 0 0 34 17 17 0 1 0 0-34Z',
  crown:'M5 26l23 18L50 9l22 35 23-18-12 47H17ZM18 78h64v9H18Z',
  paw:'M50 46c13 0 15 13 28 20 9 5 9 22-4 23-8 1-15-5-24-5s-16 6-24 5C13 88 13 71 22 66c13-7 15-20 28-20ZM6 34a10 13 0 1 0 20 0 10 13 0 1 0-20 0ZM25 20a11 14 0 1 0 22 0 11 14 0 1 0-22 0ZM53 20a11 14 0 1 0 22 0 11 14 0 1 0-22 0ZM74 34a10 13 0 1 0 20 0 10 13 0 1 0-20 0Z',
  cross:'M36 8h28v28h28v28H64v28H36V64H8V36h28Z'
};

function area(points) {
  return points.reduce((total,[x,y],i)=>{
    const [nx,ny]=points[(i+1)%points.length];
    return total+x*ny-y*nx;
  },0)/2;
}

export function parseSVG(svg) {
  const doc=new DOMParser().parseFromString(svg,'image/svg+xml');
  if (doc.documentElement.localName!=='svg'||doc.querySelector('parsererror')) throw new Error('Файл SVG не удалось прочитать.');
  // Parse only local vector geometry. No fonts, embedded images or linked resources.
  for(const node of doc.querySelectorAll('script,style,foreignObject,image,use,text,filter,mask,clipPath')) node.remove();
  for(const node of doc.querySelectorAll('*')) for(const attr of [...node.attributes]) {
    if (/^on/i.test(attr.name)||/href$/i.test(attr.name)||/url\(/i.test(attr.value)) node.removeAttribute(attr.name);
  }
  const parsed=new SVGLoader().parse(new XMLSerializer().serializeToString(doc));
  const groups=[];
  for(const path of parsed.paths) {
    if (path.userData.style.fill==='none') continue;
    const merged=[];
    for(const shape of SVGLoader.createShapes(path)) {
      const {shape:outer,holes}=shape.extractPoints(24);
      [outer,...holes].forEach((loop,i)=>{
        const poly=loop.map(point=>[point.x,-point.y]);
        if (poly.length>2 && poly[0][0]===poly.at(-1)[0] && poly[0][1]===poly.at(-1)[1]) poly.pop();
        if (poly.length<3||Math.abs(area(poly))<1e-8) return;
        if ((area(poly)>0)!==(i===0)) poly.reverse();
        merged.push(poly);
      });
    }
    if (merged.length) groups.push(merged);
  }
  if (!groups.length) throw new Error('В SVG нет замкнутых фигур с заливкой.');
  return normalize(groups);
}

export function emblemContours(name) {
  if (name==='flag') return [0,1,2].map((i)=>({color:['#ffffff','#1250a5','#d42e2e'][i],groups:[[[[-.5,1/3-i*2/9],[.5,1/3-i*2/9],[.5,1/9-i*2/9],[-.5,1/9-i*2/9]]]]}));
  if (!Object.hasOwn(icons,name)) return [];
  return [{groups:parseSVG('<svg xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="'+icons[name]+'"/></svg>')}];
}

export function normalize(groups) {
  const coords=groups.flat(2);
  if (!coords.length||coords.length>18000) throw new Error('Логотип слишком сложный. Упростите векторные контуры.');
  const xs=coords.map(p=>p[0]), ys=coords.map(p=>p[1]);
  const left=Math.min(...xs),right=Math.max(...xs),bottom=Math.min(...ys),top=Math.max(...ys);
  const scale=Math.max(right-left,top-bottom);
  if (!Number.isFinite(scale)||!scale) throw new Error('Логотип не содержит пригодных контуров.');
  const cx=(left+right)/2,cy=(bottom+top)/2;
  return groups.map(group=>group.map(loop=>loop.map(([x,y])=>[(x-cx)/scale,(y-cy)/scale])));
}

function tracePNG(image,{threshold=.5,detail=172,invert=false}={}) {
  const scale=detail/Math.max(image.width,image.height);
  const w=Math.max(2,Math.round(image.width*scale)),h=Math.max(2,Math.round(image.height*scale));
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0,w,h);
  const rgba=ctx.getImageData(0,0,w,h).data;
  const stride=w+2, values=new Float32Array(stride*(h+2));
  const transparent=rgba.some((v,i)=>i%4===3&&v<80);
  const at=(x,y)=>(y*w+x)*4;
  const lum=i=>rgba[i]*.2126+rgba[i+1]*.7152+rgba[i+2]*.0722;
  const lightBackground=[at(0,0),at(w-1,0),at(0,h-1),at(w-1,h-1)].reduce((a,i)=>a+lum(i),0)>510;
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const i=at(x,y);
    const alpha=rgba[i+3]/255;
    const strength=transparent?alpha:(lightBackground?255-lum(i):lum(i))/255;
    values[(y+1)*stride+x+1]=invert?1-strength:strength;
  }
  // Marching squares finds interpolated edges. Only simplified, smoothed closed paths are extruded.
  const table=[[],[[3,0]],[[0,1]],[[3,1]],[[1,2]],[[3,0],[1,2]],[[0,2]],[[3,2]],
    [[2,3]],[[2,0]],[[0,1],[2,3]],[[2,1]],[[1,3]],[[1,0]],[[0,3]],[]];
  const edges=new Map(), locations=new Map();
  const connect=(a,b)=>{
    if (!edges.has(a)) edges.set(a,[]);
    if (!edges.has(b)) edges.set(b,[]);
    edges.get(a).push(b);edges.get(b).push(a);
  };
  for(let y=0;y<=h;y++) for(let x=0;x<=w;x++){
    const i=y*stride+x;
    const corners=[i,i+1,i+stride+1,i+stride];
    const samples=corners.map(j=>values[j]);
    const bits=samples.reduce((n,value,j)=>n+(value>=threshold?1<<j:0),0);
    const edge=(side)=>{
      const next=(side+1)%4;
      const key=[corners[side],corners[next]].sort((a,b)=>a-b).join(':');
      if(!locations.has(key)){
        const t=(threshold-samples[side])/(samples[next]-samples[side]);
        const [ax,ay]=[[0,0],[1,0],[1,1],[0,1]][side], [bx,by]=[[0,0],[1,0],[1,1],[0,1]][next];
        locations.set(key,[x+ax+(bx-ax)*t,-(y+ay+(by-ay)*t)]);
      }
      return key;
    };
    for(const [a,b] of table[bits]) connect(edge(a),edge(b));
  }
  const loops=[];
  for(const first of edges.keys()) {
    const loop=[];
    let current=first,previous;
    while(edges.has(current)){
      loop.push(locations.get(current));
      const next=edges.get(current).find(n=>n!==previous);
      edges.delete(current);
      previous=current;
      current=next;
    }
    if(current!==first||loop.length<7||Math.abs(area(loop))<4) continue;
    const contour=loop.filter((point,i)=>{
      const a=loop[(i+loop.length-1)%loop.length], b=loop[(i+1)%loop.length];
      return Math.abs((point[0]-a[0])*(b[1]-point[1])-(point[1]-a[1])*(b[0]-point[0]))>.06;
    });
    if(contour.length<3) continue;
    loops.push(contour.flatMap(([x,y],i)=>{
      const [u,v]=contour[(i+1)%contour.length];
      return [[.8*x+.2*u,.8*y+.2*v],[.2*x+.8*u,.2*y+.8*v]];
    }));
  }
  if(!loops.length) throw new Error('В изображении не найден контрастный замкнутый силуэт.');
  return normalize([loops]);
}

export async function readEmblem(file, allowJpeg=false, options) {
  if(file.size>2*1024*1024) throw new Error('Выберите изображение размером до 2 МБ.');
  if(/\.svg$/i.test(file.name)) return {groups:parseSVG(await file.text()),evenOdd:false};
  if(!/\.png$/i.test(file.name)&&!(allowJpeg&&/\.jpe?g$/i.test(file.name))) throw new Error(allowJpeg?'Поддерживаются SVG, PNG и JPG.':'Поддерживаются SVG и PNG.');
  const bitmap=await createImageBitmap(file);
  try {return {groups:tracePNG(bitmap,options),evenOdd:true};}
  finally {bitmap.close();}
}

export function linkEmblem(art) {
  if(!art) return undefined;
  return {evenOdd:art.evenOdd,groups:art.groups.map(g=>g.map(loop=>loop.map(p=>p.map(x=>Math.round(x*4096)))))};
}

export function restoreEmblem(raw) {
  if(!Array.isArray(raw?.groups)) return null;
  let points=0;
  if(!raw.groups.every(g=>Array.isArray(g)&&g.every(loop=>Array.isArray(loop)&&loop.length>=3&&loop.every(p=>
    ++points<=18000&&Array.isArray(p)&&p.length===2&&p.every(v=>Number.isInteger(v)&&Math.abs(v)<=2048))))) return null;
  if(!points) return null;
  return {evenOdd:raw.evenOdd===true,groups:raw.groups.map(g=>g.map(loop=>loop.map(p=>p.map(x=>x/4096))))};
}
