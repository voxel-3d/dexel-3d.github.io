import {context,readMesh} from './mesh-solid.js';
const rect=(x,y,w,d)=>[[x-w/2,y-d/2],[x+w/2,y-d/2],[x+w/2,y+d/2],[x-w/2,y+d/2]];

export function buildPackaging(wasm,p){
  if(p.wall<.8||p.wall>1.2) throw new Error('Для развёртки PETG задайте стенку от 0,8 до 1,2 мм.');
  const m=context(wasm);
  const {width:w,depth:d,height:h,wall:t}=p;
  const halfW=w/2, halfD=d/2, seam=.9, tongue=Math.min(9,h*.46);
  const section=(x,y,width,depth)=>m.make([rect(x,y,width,depth)]);
  const fold=(shape)=>m.slice(shape,.42);
  try{
    const west=halfW+h/2+seam,east=west;
    const south=halfD+h/2+seam,north=south;
    const lidY=halfD+h+2*seam+halfD;
    const tabY=lidY+halfD+tongue/2-.16;
    const sides=[section(-west,0,h,d),section(east,0,h,d)];
    const front=section(0,-south,w,h);
    const rear=section(0,north,w,h);
    const lid=section(0,lidY,w,d);
    const lockX=w*.26;
    const lockTab=x=>m.make([[
      [x-2.8,tabY-tongue/2],[x+2.8,tabY-tongue/2],
      [x+3.45,tabY+tongue*.27],[x,tabY+tongue/2],[x-3.45,tabY+tongue*.27]
    ]]);
    const frontSlots=[-lockX,lockX].map(x=>section(x,-(halfD+seam+h-tongue*.62),7.25,t+.35));
    const lockFace=m.subtract(front,m.sectionUnion(frontSlots));
    const boxBottom=section(0,0,w,d);
    const cornerFlaps=[];
    const cornerSlots=[];
    for(const sign of [-1,1]) for(const dir of [-1,1]){
      const x=sign*(halfW+seam+h*.48);
      const y=dir*(halfD+tongue/2-.16);
      cornerFlaps.push(m.make([[
        [x-2.7,y-dir*tongue/2],[x+2.7,y-dir*tongue/2],[x+3.15,y+dir*tongue*.22],
        [x,y+dir*tongue/2],[x-3.15,y+dir*tongue*.22]
      ].map((point,i,pts)=>dir===1?point:pts[pts.length-1-i])]));
      cornerSlots.push({dir,shape:section(sign*(halfW-3.7),dir*(halfD+seam+h*.54),t+.35,6.7)});
    }
    const panels=m.sectionUnion([boxBottom,...sides,lockFace,rear,lid,lockTab(-lockX),lockTab(lockX),...cornerFlaps]);
    const solidPanels=m.subtract(panels,m.sectionUnion(cornerSlots.map(x=>x.shape)));
    const hinges=[
      section(-halfW-seam/2,0,seam+.32,d-1),
      section(halfW+seam/2,0,seam+.32,d-1),
      section(0,-halfD-seam/2,w-1,seam+.32),
      section(0,halfD+seam/2,w-1,seam+.32),
      section(0,halfD+h+1.5*seam,w-1,seam+.32)
    ];
    const net=m.keep(m.combine([m.slice(solidPanels,t),...hinges.map(fold)]).simplify(.001));
    const shells=net.decompose();
    shells.forEach(m.keep);
    if(net.status()!=='NoError'||shells.length!==1) throw new Error('Развёртка разъединена. Проверьте габариты.');
    const mesh=(solid,name)=>({...readMesh(solid),bounds:solid.boundingBox(),name,seat:0});
    const body=mesh(net,'packaging.stl');
    const move=(solid,angle,position)=>m.keep(m.keep(solid.rotate(angle)).translate(position));
    const floor=m.slice(boxBottom,t);
    const flap=shape=>m.slice(shape,t);
    // Folded preview projects each printable panel around its own fold line.
    const shaped=[
      floor,
      move(flap(sides[0]),[0,90,0],[-halfW,0,t-halfW-seam]),
      move(flap(sides[1]),[0,-90,0],[halfW,0,t-halfW-seam]),
      move(flap(lockFace),[-90,0,0],[0,-halfD,t-halfD-seam]),
      move(flap(rear),[90,0,0],[0,halfD,t-halfD-seam]),
      move(flap(lid),[0,0,0],[0,-lidY,t+h])
    ];
    return {parts:[body],assembledParts:shaped.map((part,index)=>mesh(part,'fold-'+index)),
      inner:[w,d,h],outlinePolygons:[rect(0,0,w,d)]};
  }finally{m.dispose();}
}
