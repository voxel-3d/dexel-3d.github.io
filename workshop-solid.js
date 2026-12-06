import {context,readMesh} from './mesh-solid.js';
import {vectorText} from './vector-text.js';

export const tau=2*Math.PI;
export const rect=(w,h,x=0,y=0)=>[
  [x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]
];
export const circle=(r,x=0,y=0,n=64)=>Array.from({length:n},(_,i)=>[
  x+r*Math.cos(i*tau/n),y+r*Math.sin(i*tau/n)
]);
export const lattice=(nx,ny,dx,dy)=>Array.from({length:nx*ny},(_,i)=>[
  (i%nx-(nx-1)/2)*dx,(Math.floor(i/nx)-(ny-1)/2)*dy
]);
export const sizeOf=({min,max})=>max.map((v,i)=>v-min[i]);

function signed(poly){
  return poly.reduce((sum,[x,y],i)=>{
    const [u,v]=poly[(i+1)%poly.length];
    return sum+x*v-y*u;
  },0);
}

export function helpers(wasm){
  const m=context(wasm);
  const section=poly=>m.make([signed(poly)<0?[...poly].reverse():poly]);
  const offset=(shape,d)=>m.keep(shape.offset(d,'Round',2,48));
  const move=(solid,delta)=>m.keep(solid.translate(delta));
  const rotate=(solid,angle)=>m.keep(solid.rotate(angle));
  const round=(w,h,r=2,x=0,y=0)=>{
    r=Math.min(r,(Math.min(w,h)-.05)/2);
    return r>0?offset(section(rect(w-2*r,h-2*r,x,y)),r):section(rect(w,h,x,y));
  };
  const disk=(r,x=0,y=0,n)=>section(circle(r,x,y,n));
  const box=(w,h,d,x=0,y=0,z=0)=>m.slice(section(rect(w,h,x,y)),d,z);
  const cylinder=(r,h,z=0,top=r)=>move(m.keep(wasm.Manifold.cylinder(h,r,top,64)),[0,0,z]);
  const profile=(points,length)=>move(rotate(m.slice(section(points),length),[90,0,90]),[-length/2,0,0]);
  const loft=(shape,height,scale,z=0)=>move(m.keep(shape.extrude(height,0,0,scale)),[0,0,z]);
  const revolve=(points,degrees=360)=>m.keep(section(points).revolve(96,degrees));
  const clipped=(part,cuts)=>cuts.length?m.keep(wasm.Manifold.difference([part,...cuts])):part;
  const text=(value,w,h,x=0,y=0,aspect=1)=>m.make(vectorText(value,w,h,x,y,false,{aspect,tracking:.25}));
  const tint=(body,decoration,name,color,ink,z,depth=.6)=>{
    if(decoration.isEmpty()) return [{solid:body,name,color}];
    return [{solid:body,name,color},{solid:m.slice(decoration,depth,z),name:'Рельеф',color:ink}];
  };
  return {...m,section,offset,move,rotate,round,disk,box,cylinder,profile,loft,revolve,clipped,text,tint};
}

export const single=(solid,name,color)=>[{solid,name,color}];

export function layout(wasm,builder,p,svg){
  const m=helpers(wasm);
  try{
    const {groups,note='',view}=builder(m,p,svg,wasm);
    const entries=groups.filter(group=>group.length).map(group=>{
      const solid=m.keep(m.combine(group.map(part=>part.solid)).simplify(.0015));
      if(solid.isEmpty()||solid.status()!=='NoError') throw new Error('Проверьте размеры: не удалось построить замкнутую деталь.');
      return {group,solid,bounds:solid.boundingBox()};
    });
    let cursorX=0,cursorY=0,rowHeight=0,extentX=0;
    for(const entry of entries){
      const [w,h]=sizeOf(entry.bounds);
      if(cursorX&&cursorX+w>250){cursorX=0;cursorY+=rowHeight+6;rowHeight=0;}
      entry.origin=[cursorX,cursorY];
      cursorX+=w+6;
      rowHeight=Math.max(rowHeight,h);
      extentX=Math.max(extentX,cursorX-6);
    }
    const parts=[], stl=[], exportGroups=[];
    const extentY=cursorY+rowHeight;
    for(const {group,solid,bounds,origin} of entries){
      const delta=[origin[0]-extentX/2-bounds.min[0],origin[1]-extentY/2-bounds.min[1],-bounds.min[2]];
      const read=(part,color,name)=>{
        const mesh=readMesh(m.move(part,delta),color), pos=mesh.positions;
        const key=i=>[0,1,2].map(j=>Math.round(pos[i+j]*1e5)).join(',');
        let length=0;
        for(let i=0;i<pos.length;i+=9){
          const a=key(i), b=key(i+3), c=key(i+6);
          if(a===b||b===c||c===a) continue;
          if(length!==i) pos.copyWithin(length,i,i+9);
          length+=9;
        }
        if(!length) throw new Error('Деталь слишком мала для экспорта.');
        return {...mesh,positions:pos.subarray(0,length),name};
      };
      stl.push(read(solid,p.body,group[0].name));
      exportGroups.push(group.length);
      for(const {solid,color,name} of group) parts.push(read(solid,color,name));
    }
    const steep=overhangArea(stl);
    return {parts,stl,exportGroups,note,view:view?.map(part=>({...readMesh(part.solid,part.color),name:part.name,opacity:part.opacity})),supportFree:steep<.12,tooLarge:Math.max(extentX,extentY)>260};
  }finally{m.dispose();}
}

// Inspect the exported orientation, excluding the build plate and 45° faces.
function overhangArea(parts){
  let area=0;
  for(const {positions:p} of parts) for(let i=0;i<p.length;i+=9){
    const [x,y,z,ax,ay,az,bx,by,bz]=p.subarray(i,i+9);
    if(Math.max(z,az,bz)<.008) continue;
    const u=[ax-x,ay-y,az-z],v=[bx-x,by-y,bz-z];
    const nz=u[0]*v[1]-u[1]*v[0];
    if(nz>=0) continue;
    const n=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],nz);
    if(nz<-.716*n) area-=nz/2;
  }
  return area;
}
