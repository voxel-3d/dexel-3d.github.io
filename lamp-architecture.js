import {single,tau} from './workshop-solid.js';

function polygon(m,apothem,sides){
  const half=tau/(2*sides);
  const radius=apothem/Math.cos(half);
  return m.section(Array.from({length:sides},(_,i)=>{
    const angle=i*tau/sides+half;
    return [radius*Math.cos(angle),radius*Math.sin(angle)];
  }));
}

// Make a through-cut normal to one facade. The input contour is in facade coordinates.
function facade(m,points,angle,depth,thickness){
  const cut=m.move(m.rotate(m.slice(m.section(points),thickness),[90,0,90]),[depth,0,0]);
  return m.rotate(cut,[0,0,angle]);
}

function lancet(x,from,to,w,shoulder=.16){
  const eave=to-w*(1.12+shoulder);
  return [[x-w,from+w*.34],[x-w*.72,from],[x+w*.72,from],[x+w,from+w*.34],
    [x+w,eave],[x+w*.66,eave+w*.42],[x,to],[x-w*.66,eave+w*.42],[x-w,eave]];
}

function windows(style,half,height){
  const w=Math.min(half,height*.26);
  if(style==='modular'){
    return [
      lancet(0,5,height*.49,w*.92,.05),lancet(0,height*.54,height-3,w*.92,.05)
    ];
  }
  if(style==='pagoda'){
    const opening=w*.44;
    return [-1,1].flatMap(side=>[
      lancet(side*w*.49,5,height*.33,opening,.06),
      lancet(side*w*.49,height*.37,height*.81,opening,.06),
      lancet(side*w*.49,height*.85,height-3,opening*.48,.06)
    ]);
  }
  if(style==='deco'){
    return [
      lancet(-w*.68,height*.17,height*.79,w*.27),lancet(0,5,height-3,w*.31),
      lancet(w*.68,height*.17,height*.79,w*.27)
    ];
  }
  if(style==='cyber'){
    return [lancet(-w*.32,7,height-4,w*.61,.04),
      lancet(w*.69,height*.14,height*.49,w*.16),lancet(w*.69,height*.55,height*.82,w*.16)];
  }
  if(style==='bio'){
    const v=w*.9,top=height-3,eave=top-v*1.27,base=5;
    const edge=Array.from({length:11},(_,i)=>{
      const f=i/10;
      return [v*(1-.23*Math.sin(f*Math.PI)**2),base+v*.34+(eave-base-v*.34)*f];
    });
    return [[[-v*.7,base],[v*.7,base],...edge,[v*.53,eave+v*.59],[0,top],
      [-v*.53,eave+v*.59],...edge.slice().reverse().map(([x,z])=>[-x,z])]];
  }

  return [
    lancet(0,5,height-3,w*.44,.4),
    lancet(-w*.74,height*.16,height*.73,w*.205,.23),
    lancet(w*.74,height*.16,height*.73,w*.205,.23)
  ];
}

export function lampArchitecture(m,wasm,p,clearance,foot,shade,base,seat){
  const n=p.sides;
  const h=p.height;
  const st=p.architecture;
  const t=st==='bio'?2.35:3.1;
  const r=clearance+t;
  const outer=polygon(m,r,n), inner=polygon(m,r-t,n);
  const wall=m.subtract(outer,inner);
  const faceHalf=r*Math.tan(Math.PI/n);
  const cuts=[], ribs=[];
  for(let i=0;i<n;i++){
    const angle=i*360/n;
    for(const opening of windows(st,faceHalf-3.1,h)){
      cuts.push(facade(m,opening,angle,r-t-1,t+3.8));
    }
    if(p.trim){
      const ext=st==='cyber'?2.1:1.55;
      const bottom=[[faceHalf-4,0],[faceHalf-2.5,0],[faceHalf-2.5,h-4.1],
        [faceHalf-4,h-4.1]];
      ribs.push(facade(m,bottom,angle,r-.16,ext));

    }
  }
  const skeleton=m.clipped(m.combine([m.slice(wall,h),...ribs]),cuts);

  const pagoda=p.roof==='pagoda';
  const rim=r+(pagoda?4.8:p.trim?2.45:1.55);
  const lipRadius=r+.26;
  const depth=p.roof==='spire'?Math.min(27,r*.33):p.roof==='terrace'?12:6;
  const shelves=[[0,rim,lipRadius],[3,rim,lipRadius],[4.4,rim,lipRadius-.96]];
  if(pagoda){
    // Flared eaves and two pitched tiers. The offsets stay below the rise of each step.
    const inset=Math.min(11,r*.21);
    shelves.push(
      [7,rim+1.6,lipRadius-.96-.9],
      [7+inset*1.6,rim-inset,lipRadius-.96-inset],
      [12+inset*1.6,rim-inset,lipRadius-.96-inset],
      [16+inset*1.6,rim-inset+2.2,lipRadius-.96-inset+.55],
      [16+inset*2.7,rim-inset*1.55,lipRadius-.96-inset*1.55]
    );
  }else{
    const levels=p.roof==='terrace'?3:1;
    let height=4.4, inset=0;
    for(let i=0;i<levels;i++){
      const step=depth/levels;
      inset+=Math.min(step*.64,r*.09);
      height+=step;
      shelves.push([height,rim-inset,lipRadius-.96-inset]);
      if(i<levels-1){
        height+=1.2;
        shelves.push([height,rim-inset,lipRadius-.96-inset]);
      }
    }
  }
  const roof=hollowCrown(m,wasm,shelves,n);
  const alignedRoof=m.move(roof,[0,0,seat+h-(3+1.4*.26/.96)]);
  const frame=m.move(skeleton,[0,0,seat]);
  const highlight={solid:shade,name:'Рассеиватель',color:p.accent,glow:true};
  const parts=[...single(base,'Основание',p.body),...single(frame,'Каркас с окнами',p.body),
    highlight,...single(alignedRoof,'Крышка',p.body)];
  return {
    groups:[single(base,'Основание',p.body),single(skeleton,'Каркас с окнами',p.body),
      single(foot,'Рассеиватель',p.accent),single(roof,'Крышка',p.body)],
    view:parts,
    exploded:parts.map((part,index)=>({...part,solid:m.move(part.solid,
      [[0,0,0],[-r*1.35,0,18],[r*1.18,0,24],[0,0,h*.29+32]][index])})),
    note:'Рассеиватель фиксируется байонетом. Каркас ставится на полку основания, крышка надевается сверху. Зазор байонета 0,25 мм.'
  };
}

function hollowCrown(m,wasm,shelves,sides){
  const vertices=[], triangles=[];
  for(const [z,outer,inner] of shelves){
    for(const apothem of [outer,inner]){
      const radius=apothem/Math.cos(Math.PI/sides);
      for(let i=0;i<sides;i++){
        const angle=(i+.5)*tau/sides;
        vertices.push(radius*Math.cos(angle),radius*Math.sin(angle),z);
      }
    }
  }
  const ring=sides*2;
  for(let j=0;j<shelves.length;j++){
    for(let i=0;i<sides;i++){
      const a=j*ring+i,b=j*ring+(i+1)%sides,c=a+sides,d=b+sides;
      if(j<shelves.length-1)triangles.push(a,b,b+ring,a,b+ring,a+ring,c,d+ring,d,c,c+ring,d+ring);
      if(j===0)triangles.push(a,c,d,a,d,b);
      if(j===shelves.length-1)triangles.push(a,b,d,a,d,c);
    }
  }
  return m.keep(new wasm.Manifold(new wasm.Mesh({
    numProp:3,vertProperties:new Float32Array(vertices),triVerts:new Uint32Array(triangles)
  })));
}

export function lampFootprint(m,p,apothem){
  return p.plinth==='round'?m.disk(apothem/Math.cos(Math.PI/p.sides)):polygon(m,apothem,p.sides);
}

export function lampRegister(m,p,apothem,z){
  const outside=polygon(m,apothem+2.35,p.sides);
  const seat=polygon(m,apothem+.28,p.sides);
  return m.slice(m.subtract(outside,seat),1.4,z-.04);
}

export function lampVentCuts(m,outer,depth){
  return Array.from({length:6},(_,i)=>facade(m,
    [[-4,-.14],[4,-.14],[4,.3],[0,4.55],[-4,.3]],i*60+30,depth,outer-depth+2));
}
