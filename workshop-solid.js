import {cutLampHoles} from './lamp-holes-solid.js?v=rigid-1';
import {packLamp} from './lamp-plates.js?v=bed250-1';
import {overhangArea} from './cad-print-check.js';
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

export function layout(wasm,builder,p,svg,holes=[]){
  const m=helpers(wasm);
  try{
    const built=builder(m,p,svg,wasm);
    const {groups,note='',view,exploded,massVolume,lightArea,spacing=6,led,printBed}=built;
    const packArea=printBed?printBed-6:250;
    const edits=holes.length?cutLampHoles(m,built,holes):{messages:[],volume:0};
    let entries=groups.filter(group=>group.length).map(group=>{
      const solid=m.keep((group.printSolid??m.combine(group.map(part=>part.solid))).simplify(.0015));
      if(solid.isEmpty()||solid.status()!=='NoError') throw new Error('Проверьте размеры: не удалось построить замкнутую деталь.');
      return {group,solid,bounds:solid.boundingBox()};
    });
    let cursorX=0,cursorY=0,rowHeight=0,extentX=0;
    if(p.architecture)entries=packLamp(m,entries,packArea);
    else for(const entry of entries){
      const [w,h]=sizeOf(entry.bounds);
      if(cursorX&&cursorX+w>250){cursorX=0;cursorY+=rowHeight+spacing;rowHeight=0;}
      entry.origin=[cursorX,cursorY];
      cursorX+=w+spacing;
      rowHeight=Math.max(rowHeight,h);
      extentX=Math.max(extentX,cursorX-spacing);
    }
    const parts=[], stl=[], exportGroups=[];
    const extentY=p.architecture?packArea:cursorY+rowHeight;
    if(p.architecture)extentX=packArea;
    const plateCount=(entries.at(-1)?.plate??0)+1;
    const split=entries.length>groups.length;
    for(const {group,solid,bounds,origin,plate=0,angle=0} of entries){
      const delta=[origin[0]-extentX/2-bounds.min[0],origin[1]-extentY/2-bounds.min[1],-bounds.min[2]];
      const read=(part,color,name)=>{
        const mesh=readMesh(m.move(part,delta),color), pos=mesh.positions;
        // Snap to the same precision used to reject collapsed triangles.
        // Otherwise removing a sliver can leave two nearly identical open edges.
        for(let i=0;i<pos.length;i++) pos[i]=Math.round(pos[i]*1e5)/1e5;
        const key=i=>[pos[i],pos[i+1],pos[i+2]].join(',');
        let length=0;
        for(let i=0;i<pos.length;i+=9){
          const a=key(i), b=key(i+3), c=key(i+6);
          if(a===b||b===c||c===a) continue;
          if(length!==i) pos.copyWithin(length,i,i+9);
          length+=9;
        }
        if(!length) throw new Error('Деталь слишком мала для экспорта.');
        return {...mesh,positions:pos.subarray(0,length),name,plate,angle,groupIndex:exportGroups.length};
      };
      stl.push({...read(solid,p.architecture?group[0].color:p.body,group[0].name),material:group[0].material});
      for(const {solid,color,name} of group) parts.push(read(solid,color,name));
      exportGroups.push(group.length);
    }
    const steep=overhangArea(stl);
    const display=items=>items?.map(({solid,...appearance})=>({...readMesh(solid,appearance.color),...appearance}));
    const oversized=entries.filter(({bounds})=>sizeOf(bounds).some(size=>size>(printBed??260))).map(({group})=>group[0].name);
    return {parts,stl,exportGroups,plateCount,split,led,note:[note,...edits.messages].filter(Boolean).join(" "),massVolume:massVolume==null?massVolume:massVolume-edits.volume,lightArea,oversized,view:display(view),exploded:display(exploded),
      printBed,supportFree:steep<.12,tooLarge:Math.max(extentX,extentY)>(printBed??260)};
  }finally{m.dispose();}
}
