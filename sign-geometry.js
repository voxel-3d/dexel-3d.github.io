import {SVGLoader} from 'three/addons/loaders/SVGLoader.js';
import {context,readMesh} from './mesh-solid.js';

const fonts=new Map();
const loader=new SVGLoader();
const rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
const circle=(x,y,r)=>Array.from({length:48},(_,i)=>[
  x+r*Math.cos(i*Math.PI/24),y+r*Math.sin(i*Math.PI/24)
]);
const offset=(m,section,r)=>m.keep(section.offset(r,'Round',2,48));
const bounds=loops=>loops.flat().reduce(([x0,y0,x1,y1],[x,y])=>[
  Math.min(x0,x),Math.min(y0,y),Math.max(x1,x),Math.max(y1,y)
],[Infinity,Infinity,-Infinity,-Infinity]);

async function getFont(name){
  if(!fonts.has(name)){
    const response=await fetch('assets/cad/'+name+'-Outlines.json');
    if(!response.ok) throw new Error('Не удалось загрузить контуры шрифта.');
    fonts.set(name,{...await response.json(),paths:new Map()});
  }
  return fonts.get(name);
}

export async function makeLetterLayout(p){
  const font=await getFont(p.font);
  const items=[];
  let widest=0,minY=0,maxY=font.cap;
  for(const char of p.text.trim().normalize('NFC')){
    if(/\s/u.test(char)){items.push(null);continue;}
    const source=font.glyphs[char];
    if(!source) throw new Error('В выбранном шрифте нет символа «'+char+'». Используйте кириллицу, латиницу или цифры.');
    if(!font.paths.has(char)){
      const {paths}=loader.parse('<svg xmlns="http://www.w3.org/2000/svg"><path d="'+source+'"/></svg>');
      const loops=paths.flatMap(path=>path.subPaths.map(contour=>contour.getPoints(12)
        .map(point=>point.toArray()).filter((point,i,arr)=>!i||point[0]!==arr[i-1][0]||point[1]!==arr[i-1][1])));
      font.paths.set(char,{loops,box:bounds(loops)});
    }
    const {loops,box}=font.paths.get(char);
    const [x0,y0,x1,y1]=box;
    const shift=p.baseline==='level'&&y0<-font.cap*.04?-y0:0;
    widest=Math.max(widest,x1-x0);
    minY=Math.min(minY,y0+shift);
    maxY=Math.max(maxY,y1+shift);
    items.push({loops,x0,width:x1-x0,shift});
  }
  if(!widest) throw new Error('Введите надпись.');
  const fit=Math.min(p.height/font.cap,p.height/(maxY-minY),p.cell?p.cell/widest:Infinity);
  const flange=p.product==='letters'&&p.cap==='overlap'&&(p.wall!=='solid'||p.led==='strip')?p.fit+p.wallWidth:0;
  let pen=0;
  const letters=[];
  for(const glyph of items){
    if(!glyph){pen+=p.height*.29+p.spacing;continue;}
    letters.push(glyph.loops.map(loop=>loop.map(([x,y])=>[
      (x-glyph.x0)*fit+pen,(y+glyph.shift)*fit
    ])));
    pen+=glyph.width*fit+p.spacing+2*flange;
  }
  const [x0,y0,x1,y1]=bounds(letters.flat());
  for(const glyph of letters) for(const loop of glyph) for(const point of loop){
    point[0]-=(x0+x1)/2;
    point[1]-=(y0+y1)/2;
  }
  return {letters,ratio:fit/(p.height/font.cap),height:y1-y0};
}

function pointsInside(m,section,r,count){
  const inside=m.inner(section,r+.6);
  if(inside.isEmpty()) return [];
  const {min,max}=inside.bounds();
  const candidates=[];
  for(const fraction of [.15,.3,.5,.7,.85]){
    const x=min[0]+(max[0]-min[0])*fraction;
    for(const f of [.30,.50,.70,.12,.88]){
      const y=min[1]+(max[1]-min[1])*f;
      if(candidates.every(([a,b])=>Math.hypot(x-a,y-b)>r*2+2)&&
         m.intersect(inside,m.make([rect(x-.04,y-.04,x+.04,y+.04)])).area()>.003){
        candidates.push([x,y]);
        break;
      }
    }
  }
  if(candidates.length<=count) return candidates;
  return count===1?[candidates[Math.floor(candidates.length/2)]]:[candidates[0],candidates.at(-1)];
}

function buildUnit(wasm,m,p,outline,art,notes){
  const hollow=p.wall!=='solid'||p.led==='strip';
  const rim=hollow?m.inner(outline,p.wallWidth):null;
  const edge=hollow?m.subtract(outline,rim):outline;
  const z=p.base+(hollow?p.rise:0);
  const capOn=p.cap!=='none';
  const skirt=p.cap==='overlap'&&hollow;
  const front=skirt?offset(m,outline,p.fit+p.wallWidth):outline;
  const rear=[m.slice(outline,p.base)];
  if(hollow) rear.push(m.slice(edge,p.rise,p.base));
  if(hollow&&p.wall==='step'&&!rim.isEmpty()){
    rear.push(m.slice(m.subtract(offset(m,rim,.14),m.inner(rim,.75)),.8,z-.8));
  }

  const holes=[];
  const cylinder=(x,y,r,h,at,top=r)=>m.keep(m.keep(wasm.Manifold.cylinder(h,r,top,48)).translate([x,y,at]));
  if(p.mount==='screws'){
    const positions=pointsInside(m,outline,p.screw/2,2);
    if(!positions.length) notes.add('Для части букв нет места под монтажный винт.');
    for(const [x,y] of positions) holes.push(cylinder(x,y,p.screw/2,p.base+.2,-.1));
  }
  if(p.led==='strip'){
    const {min,max}=outline.bounds();
    let wired=false;
    for(const fraction of [.5,.32,.68,.2,.8]){
      const y=min[1]+(max[1]-min[1])*fraction;
      const lane=m.intersect(rim,m.make([rect(min[0]-1,y-4.3,max[0]+1,y+4.3)]));
      if(lane.area()<110) continue;
      const {min:a,max:b}=lane.bounds();
      const cx=(a[0]+b[0])/2;
      const test=m.make([rect(cx-5,y-4.3,cx+5,y+4.3)]);
      if(m.subtract(test,rim).area()>.005) continue;
      for(const sign of [-1,1]){
        const cy=y+sign*5;
        const guide=m.intersect(rim,m.make([rect(a[0],cy-.65,b[0],cy+.65)]));
        if(!guide.isEmpty()) rear.push(m.slice(guide,1.1,p.base-.03));
      }
      const slot=offset(m,m.make([rect(cx-2,y-.5,cx+2,y+.5)]),1.2);
      holes.push(m.slice(slot,p.base+.2,-.1));
      wired=true;
      break;
    }
    if(!wired) notes.add('В узких элементах не помещается лента 8 мм. Увеличьте буквы или выберите общую подложку.');
  }

  const sockets=[];
  const pegs=capOn&&hollow&&['clips','guides'].includes(p.mount);
  if(pegs){
    const pin=p.mount==='clips'?1.5:1.75;
    const positions=pointsInside(m,rim,pin,2);
    if(!positions.length) notes.add('В узких элементах не поместились ответные штифты.');
    const tip=z+Math.min(p.top-.12,1.1);
    for(const [x,y] of positions){
      rear.push(cylinder(x,y,pin,tip-p.base-.49,p.base-.05));
      rear.push(cylinder(x,y,pin,.6,tip-.6,pin*.63));
      const radius=p.mount==='clips'?pin-.025:pin+p.fit;
      sockets.push(cylinder(x,y,radius,p.top+p.relief+.4,z-.15));
    }
  }
  let bottom=m.combine(rear);
  if(holes.length) bottom=m.keep(wasm.Manifold.difference([bottom,...holes]));
  const unit=[{name:'Основа',items:[{solid:bottom,color:p.body}],flip:false}];
  if(!capOn) return unit;

  // Make a flush material inset for flush faces and upside-down covers so the
  // whole print starts on the bed, including the lettering.
  const flush=['flush','overlap','diffuser'].includes(p.cap)||p.wall==='step';
  const ink=p.product==='letters'?front:m.intersect(art,m.inner(front,.35));
  const twoColors=p.product==='plaque'&&!ink.isEmpty();
  const cut=(solid,extra=[])=>sockets.length||extra.length?m.keep(wasm.Manifold.difference([solid,...sockets,...extra])):solid;
  const layer=Math.min(p.relief,p.top*.62);
  const face=m.slice(front,p.top,z);
  const faceDepth=flush?layer:p.relief;
  const faceZ=flush?z+p.top-layer:z+p.top;
  const colored=twoColors?cut(m.slice(ink,faceDepth,faceZ)) : null;
  const shell=[
    cut(face,flush&&twoColors?[m.slice(ink,layer+.1,faceZ)]:[])
  ];
  if(skirt){
    const ring=m.subtract(front,offset(m,outline,p.fit));
    const overlap=Math.min(p.rise,3);
    shell.push(m.slice(ring,overlap+.04,z-overlap));
  }
  if(hollow&&p.wall==='step'&&!rim.isEmpty()&&!skirt){
    const lip=offset(m,rim,-(.75+p.fit));
    const ring=m.subtract(lip,m.inner(lip,1.2));
    if(!ring.isEmpty()) shell.push(cut(m.slice(ring,1.18,z-1.10)));
  }
  const top=m.combine(shell);
  const lid={name:p.cap==='diffuser'?'Рассеиватель':'Крышка',
    items:[{solid:top,color:twoColors?p.body:p.face}],flip:skirt||p.wall==='step'};
  if(colored&&!colored.isEmpty()) lid.items.push({solid:colored,color:p.face});
  unit.push(lid);
  return unit;
}

function segments(m,outline,bed,enabled){
  const {min,max}=outline.bounds();
  const dx=max[0]-min[0], dy=max[1]-min[1];
  if(!enabled||(dx<=bed&&dy<=bed)) return [{outline,clip:null}];
  const nx=Math.ceil(dx/bed),ny=Math.ceil(dy/bed);
  const out=[];
  for(let x=0;x<nx;x++) for(let y=0;y<ny;y++){
    const clip=m.make([rect(min[0]+dx*x/nx,min[1]+dy*y/ny,min[0]+dx*(x+1)/nx,min[1]+dy*(y+1)/ny)]);
    const tile=m.intersect(outline,clip);
    if(!tile.isEmpty()) out.push({outline:tile,clip});
  }
  return out;
}

function printableMesh(m,solid,color,name){
  const mesh=readMesh(m.keep(solid.simplify(.002)),color);
  const points=mesh.positions;
  // Boolean operations can leave edges shorter than the precision of STL.
  // Remove triangles that collapse onto the same vertex at print precision.
  const key=i=>[0,1,2].map(j=>Math.round(points[i+j]*1e5)).join(',');
  let length=0;
  for(let i=0;i<points.length;i+=9){
    const a=key(i), b=key(i+3), c=key(i+6);
    if(a===b||b===c||c===a) continue;
    if(length!==i) points.copyWithin(length,i,i+9);
    length+=9;
  }
  if(!length) throw new Error('В макете есть слишком мелкая деталь. Увеличьте размер.');
  return {...mesh,positions:points.subarray(0,length),name};
}

export function buildSign(wasm,p,layout){
  const m=context(wasm);
  try{
    const notes=new Set(), art=m.make(layout.letters.flat());
    const {min,max}=art.bounds();
    const padding=8;
    const plaque=offset(m,m.make([rect(min[0]-padding+3,min[1]-padding+3,max[0]+padding-3,max[1]+padding-3)]),3);
    const sources=p.product==='letters'?layout.letters.map(loops=>m.make(loops)):[plaque];
    const bed=p.bed-8;
    const clearance=p.cap==='overlap'&&(p.wall!=='solid'||p.led==='strip')?(p.fit+p.wallWidth)*2:0;
    const printable=[], assembly=[];
    let segmentCount=0, volume=0;
    if(p.led==='strip'&&p.cap!=='diffuser') notes.add('Для подсветки доступна крышка-светорассеиватель.');
    for(const outline of sources){
      const shape=buildUnit(wasm,m,p,outline,art,notes);
      const envelope=clearance?offset(m,outline,clearance/2):outline;
      const tiles=segments(m,envelope,bed,p.split==='auto');
      for(const {clip} of tiles){
        segmentCount++;
        const mask=clip?m.slice(clip,120,-1):null;
        let partNumber=0;
        for(const piece of shape){
          partNumber++;
          const materials=piece.items.map(({solid,color})=>({solid:mask?m.intersect(solid,mask):solid,color}))
            .filter(({solid})=>!solid.isEmpty()&&solid.volume()>.0001);
          if(!materials.length) continue;
          const union=m.combine(materials.map(({solid})=>solid));
          if(union.status()!=='NoError') throw new Error('Не удалось построить замкнутую деталь. Проверьте толщины.');
          const mesh=(solid,color)=>printableMesh(m,solid,color,piece.name);
          for(const {solid,color} of materials){assembly.push(mesh(solid,color));volume+=solid.volume();}
          const rotate=solid=>piece.flip?m.keep(solid.rotate([180,0,0])):solid;
          const box=rotate(union).boundingBox();
          const translation=[-(box.min[0]+box.max[0])/2,-(box.min[1]+box.max[1])/2,-box.min[2]];
          const arrange=solid=>m.keep(rotate(solid).translate(translation));
          const width=box.max[0]-box.min[0], height=box.max[1]-box.min[1];
          if(Math.max(width,height)>p.bed-.01) notes.add('Есть деталь крупнее выбранного стола. Включите сегментацию или уменьшите размер.');
          const stl=mesh(arrange(union),materials[0].color);
          printable.push({name:piece.name+' '+segmentCount,slug:'part-'+segmentCount+'-'+partNumber,
            stl,materials:materials.map(({solid,color})=>mesh(arrange(solid),color)),width,height});
        }
      }
    }
    const min3=[Infinity,Infinity,Infinity], max3=[-Infinity,-Infinity,-Infinity];
    for(const {positions} of assembly) for(let i=0;i<positions.length;i++){
      const axis=i%3, value=positions[i];
      min3[axis]=Math.min(min3[axis],value);
      max3[axis]=Math.max(max3[axis],value);
    }
    const size=max3.map((value,axis)=>value-min3[axis]);
    return {assembly,printable,segmentCount,volume,size,notes:[...notes]};
  }finally{m.dispose();}
}
