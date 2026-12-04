import {rect,circle,rounded} from './qr-layout.js?v=qr-kit-1';

export const usesInsert = p=>['stand','tent','l','car'].includes(p.mount);
export const inkDepth=.4;

function profile(m,points,width){
  return m.keep(m.keep(m.slice(m.make([points]),width).rotate([90,0,90])).translate([-width/2,0,0]));
}

function translate(m,solid,xyz){
  return m.keep(solid.translate(xyz));
}

export function makeKit(m,p,w,h,plate,art,mesh){
  const two=p.mount==='tent', car=p.mount==='car';
  const angle=two?65:car?70:p.mount==='l'?75:78;
  const radians=angle*Math.PI/180, sin=Math.sin(radians), cos=Math.cos(radians);
  const rail=2.2, lip=1.15, wall=2.1, stop=2.8;
  const width=w+2*(p.fit+rail), half=width/2;
  const height=h+stop, rise=height*sin, run=height*cos;
  const floor=3;
  const depth=car?28:36;
  const crown=5;
  const origin=two?-run-crown:-4;
  const holderMaterial={name:'Корпус',color:p.body};
  const turn=(solid,front=true,offset=0)=>{
    const blank=translate(m,solid,[0,h/2+stop+offset,0]);
    const frontSolid=translate(m,m.keep(blank.rotate([angle,0,0])),[0,origin,floor]);
    return front ? frontSolid : m.keep(frontSolid.rotate([0,0,180]));
  };
  const block=(x,y,w,h,t,z=0)=>m.slice(m.make([rect(x,y,w,h)]),t,z);
  const channel=p.base+p.fit;
  const side=w/2+p.fit;
  const back=block(0,-stop/2,width,height,wall-.02,-wall);
  const guides=[back,block(0,-h/2-stop/2-.02,width,stop,channel+.32,-.05)];
  for(const sign of [-1,1]){
    guides.push(
      block(sign*(side+rail/2),0,rail,h+.35,channel+1.15,-.06),
      block(sign*(side+(rail-lip-p.fit)/2),0,rail+lip+p.fit,h+.35,1.15,channel)
    );
  }
  const face=m.combine(guides);
  let holder;
  if(two){
    const edge=-origin+.8;
    const base=profile(m,[[-edge,0],[edge,0],[edge,floor+.15],[-edge,floor+.15]],width);
    const cap=profile(m,[[-crown+.18,floor+rise-1.65],[crown-.18,floor+rise-1.65],
      [crown-.18,floor+rise-.35],[-crown+.18,floor+rise-.35]],width);
    holder=m.combine([base,cap,turn(face),turn(face,false)]);
  }else{
    const rear=depth-4;
    const foot=profile(m,[[-9,0],[rear,0],[rear,floor+.55],[-9,floor+.55]],width);
    const braceHeight=Math.min(32,rise*.52);
    const brace=profile(m,[[-3,floor-.2],[rear-.55,floor-.2],[origin+braceHeight*cos/sin+.9,floor+braceHeight]],Math.min(w*.42,36));
    holder=m.combine([foot,brace,turn(face)]);
  }
  holder=m.keep(holder.simplify(.001));
  const bodies=holder.decompose();
  bodies.forEach(m.keep);
  if(holder.status()!=='NoError'||bodies.length!==1) throw new Error('Не удалось соединить стенки корпуса.');
  // Round plate corners clear the channel entrance. Rails cover only the blank margin.
  let panelBase=m.slice(plate,p.base);
  let pocket;
  if(p.pocket!=='none'){
    const section=m.make([circle(Number(p.pocket)/2)]);
    pocket=m.slice(section,1.24,-.04);
    panelBase=m.subtract(panelBase,pocket);
  }
  const frontArt=m.slice(art,inkDepth,p.base);
  const panel=m.keep(m.combine([panelBase,frontArt]).simplify(.0003));
  const fronts=two?[true,false]:[true];
  for(const front of fronts){
    if(m.intersect(holder,turn(panel,front)).volume()>.002){
      throw new Error('Вставка пересекается с корпусом. Проверьте зазор и размеры.');
    }
  }
  const support=two?translate(m,m.keep(holder.rotate([0,90,0])),[0,0,half]):holder;
  const supportBounds=support.boundingBox();
  const gap=8;
  const panelCenters=two?[-w/2-gap/2,w/2+gap/2]:[0];
  const printY=supportBounds.max[1]+gap+h/2;
  // Center the print layout as a whole; the individual STL files stay centered on their own.
  const shiftY=-(supportBounds.min[1]+printY+h/2)/2;
  const printParts=[mesh(translate(m,support,[0,shiftY,0]),holderMaterial)];
  const printStl=[printParts[0]], insertPrintParts=[];
  const panelParts=(base,ink,index)=>[
    mesh(base,{name:'Вставка '+(index+1)+' · основа',color:p.body}),
    mesh(ink,{name:'Вставка '+(index+1)+' · графика',color:p.ink})
  ];
  const parts=[mesh(holder,holderMaterial)], explodedParts=[parts[0]];
  const componentParts=[[mesh(support,holderMaterial)]];
  const cavities={};
  panelCenters.forEach((x,index)=>{
    const front=index===0;
    const lift=h*.53+12;
    const printPos=[x,printY+shiftY,0];
    const onBed=solid=>translate(m,solid,printPos);
    parts.push(...panelParts(turn(panelBase,front),turn(frontArt,front),index));
    explodedParts.push(...panelParts(turn(panelBase,front,lift),turn(frontArt,front,lift),index));
    printParts.push(...panelParts(onBed(panelBase),onBed(frontArt),index));
    insertPrintParts.push(...panelParts(translate(m,panelBase,[x,0,0]),translate(m,frontArt,[x,0,0]),index));
    printStl.push(mesh(onBed(panel),{name:'Вставка '+(index+1),color:p.body}));
    if(front){
      if(pocket){
        cavities.assembly=mesh(turn(pocket,true),{name:'NFC',color:'#f59f38'});
        cavities.exploded=mesh(turn(pocket,true,lift),{name:'NFC',color:'#f59f38'});
        cavities.print=mesh(onBed(pocket),{name:'NFC',color:'#f59f38'});
      }
    }
  });
  const tolerance=1e-4;
  const modelSpan=printStl.reduce((outer,part)=>{
    for(let i=0;i<part.positions.length;i+=3){
      outer[0]=Math.max(outer[0],Math.abs(part.positions[i]));
      outer[1]=Math.max(outer[1],Math.abs(part.positions[i+1]));
    }
    return outer;
  },[tolerance,tolerance]);
  return {parts,explodedParts,exportParts:printParts,stl:printStl,orderStl:printStl,
    componentParts,exportGroups:[1,...panelCenters.map(()=>2)],insertPrintParts,cavities,cavity:cavities.assembly,printCavity:cavities.print,zip:true,
    kit:{holderVolume:holder.volume(),insertVolume:panel.volume(),count:panelCenters.length,
      separateBed:Math.max(...modelSpan)*2>260, changes:p.body===p.ink?0:1}};
}

export const insertOutline=(m,w,h)=>rounded(m,0,0,w,h,1.6);
