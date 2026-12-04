import {rect,circle,rounded} from './qr-layout.js?v=qr-assembly-1';

export const usesInsert = p=>['stand','tent','l','car'].includes(p.mount);


function profile(m,points,width){
  return m.keep(m.keep(m.slice(m.make([points]),width).rotate([90,0,90])).translate([-width/2,0,0]));
}

function translate(m,solid,xyz){
  return m.keep(solid.translate(xyz));
}

export function makeKit(m,p,w,h,plate,art,mesh){
  const two=p.mount==='tent', car=p.mount==='car';
  const rail=Math.max(2,p.holderWall), lip=1.15, wall=p.holderWall, stop=2.8;
  const depth=two?p.tentDepth:p.holderDepth;
  const height=h+stop, crown=5;
  const tentAngle=depth?Math.acos(Math.min(.64,Math.max(.22,(depth/2-crown-.8)/height)))*180/Math.PI:65;
  const angle=two?tentAngle:car?70:p.mount==='l'?75:78;
  const radians=angle*Math.PI/180, sin=Math.sin(radians), cos=Math.cos(radians);
  const width=w+2*(p.fit+rail);
  const rise=height*sin, run=height*cos;
  const floor=p.holderFloor;
  const origin=two?-run-crown:-4;
  const motion=[];
  const holderMaterial={name:'Корпус',color:p.body};
  const turn=(solid,front=true,offset=0)=>{
    const blank=translate(m,solid,[0,h/2+stop+offset,0]);
    const frontSolid=translate(m,m.keep(blank.rotate([angle,0,0])),[0,origin,floor]);
    return front ? frontSolid : m.keep(frontSolid.rotate([0,0,180]));
  };
  // Every face section has material directly under its lower end. The long
  // surfaces rise at 50–77° to the bed; the channel stays open at the top.
  function groundedSection(x,width,y0,y1,z0,z1){
    const point=(y,z)=>[origin+(y+h/2+stop)*cos-z*sin,floor+(y+h/2+stop)*sin+z*cos];
    const a=point(y0,z0),b=point(y1,z0),c=point(y1,z1),d=point(y0,z1);
    const section=[a,b,c,d,[d[0],0],[a[0],0]];
    const solid=profile(m,section,width);
    return x?translate(m,solid,[x,0,0]):solid;
  }
  const channel=p.base+p.fit;
  const side=w/2+p.fit;
  const guides=[
    groundedSection(0,width-.08,-h/2-stop,h/2,-wall,-.02),
    groundedSection(0,width-.16,-h/2-stop-.04,-h/2, -.05,channel+.32)
  ];
  for(const sign of [-1,1]){
    guides.push(
      groundedSection(sign*(side+rail/2),rail,-h/2-stop,h/2+.18,-.06,channel+1.15),
      groundedSection(sign*(side+(rail-lip-p.fit)/2),rail+lip+p.fit,-h/2-stop,h/2+.18,channel,channel+1.15)
    );
  }
  const face=m.combine(guides);
  let holder;
  const rear=two?-origin+.8:Math.max(12,depth-9);
  const frontEdge=two?-rear:-9;
  const foot=profile(m,[[frontEdge,0],[rear,0],[rear,floor+.12],[frontEdge,floor+.12]],width+.24);
  if(two){
    holder=m.combine([foot,face,m.keep(face.rotate([0,0,180]))]);
  }else{
    const braceHeight=Math.min(32,rise*.52);
    const brace=profile(m,[[-3,floor-.2],[rear-.55,floor-.2],[origin+braceHeight*cos/sin+.9,floor+braceHeight]],Math.min(w*.42,36));
    holder=m.combine([foot,brace,face]);
  }
  holder=m.keep(holder.simplify(.003));
  const bodies=holder.decompose();
  bodies.forEach(m.keep);
  if(holder.status()!=='NoError'||bodies.length!==1) throw new Error('Не удалось соединить стенки корпуса.');
  // Round plate corners clear the channel entrance. Rails cover only the blank margin.
  const spacerHeight=1.24;
  const seam=p.pocket==='none'?0:spacerHeight;
  const panelBase=m.slice(plate,p.base-seam,seam);
  let spacer;
  let pocket;
  if(p.pocket!=='none'){
    const section=m.make([circle(Number(p.pocket)/2)]);
    if(m.subtract(section,m.inner(plate,1.2)).area()>.005){
      throw new Error('Карман NFC не помещается во вставке. Увеличьте размеры или выберите меньший диаметр.');
    }
    pocket=m.slice(section,1.24,-.04);
    spacer=m.slice(m.subtract(plate,section),spacerHeight);
  }
  const frontArt=m.slice(art,p.relief,p.base);
  const panel=m.keep(m.combine([panelBase,frontArt]).simplify(.0003));
  const fronts=two?[true,false]:[true];
  for(const front of fronts){
    if([panel,spacer].filter(Boolean).some(part=>m.intersect(holder,turn(part,front)).volume()>.002)){
      throw new Error('Вставка пересекается с корпусом. Проверьте зазор и размеры.');
    }
  }
  const support=holder;
  const supportBounds=support.boundingBox();
  const gap=8;
  const panelCenters=two?[-w/2-gap/2,w/2+gap/2]:[0];
  const printY=supportBounds.max[1]+gap+h/2;
  // Center the print layout as a whole; the individual STL files stay centered on their own.
  const spacerY=printY+h+gap;
  const shiftY=-(supportBounds.min[1]+(spacer?spacerY:printY)+h/2)/2;
  const printParts=[mesh(translate(m,support,[0,shiftY,0]),holderMaterial)];
  const printStl=[printParts[0]], insertPrintParts=[];
  const insertGroups=[], exportGroups=[1];
  const printNames=['holder.stl'];
  const panelParts=(base,ink,index)=>[
    mesh(base,{name:'Вставка '+(index+1)+' · основа',color:p.body}),
    mesh(ink,{name:'Вставка '+(index+1)+' · графика',color:p.ink})
  ];
  const parts=[mesh(holder,holderMaterial)];
  const componentStl=[mesh(support,holderMaterial)];
  const cavities={};
  panelCenters.forEach((x,index)=>{
    const front=index===0;
    const lift=h+stop+6;
    const direction=front?1:-1;
    const slide=[0,direction*cos*lift,sin*lift];
    const printPos=[x,printY+shiftY,-seam];
    const onBed=solid=>translate(m,solid,printPos);
    parts.push(...panelParts(turn(panelBase,front),turn(frontArt,front),index));
    motion.push({first:parts.length-2,count:spacer?3:2,slide,park:two?direction*(w+12):0});
    printParts.push(...panelParts(onBed(panelBase),onBed(frontArt),index));
    insertPrintParts.push(...panelParts(translate(m,panelBase,[x,0,-seam]),translate(m,frontArt,[x,0,-seam]),index));
    insertGroups.push(2);
    exportGroups.push(2);
    printStl.push(mesh(onBed(panel),{name:'Вставка '+(index+1),color:p.body}));
    componentStl.push(mesh(translate(m,panel,[0,0,-seam]),{name:'Вставка '+(index+1),color:p.body}));
    printNames.push('insert-'+(index+1)+'.stl');
    if(spacer){
      const name={name:'Проставка NFC '+(index+1),color:p.body};
      parts.push(mesh(turn(spacer,front),name));
      const printed=mesh(translate(m,spacer,[x,spacerY+shiftY,0]),name);
      printParts.push(printed);
      printStl.push(printed);
      componentStl.push(mesh(spacer,name));
      printNames.push('nfc-spacer-'+(index+1)+'.stl');
      insertPrintParts.push(mesh(translate(m,spacer,[x,h+gap,0]),name));
      insertGroups.push(1);
      exportGroups.push(1);
      if(front){
        cavities.assembly=mesh(turn(pocket,true),{name:'NFC',color:'#f59f38'});
        cavities.print=mesh(translate(m,pocket,[x,spacerY+shiftY,0]),{name:'NFC',color:'#f59f38'});
      }
    }
  });
  return {parts,motion,exportParts:printParts,stl:printStl,orderStl:printStl,
    componentStl,printNames,exportGroups,insertGroups,insertPrintParts,cavities,cavity:cavities.assembly,printCavity:cavities.print,zip:true,
    kit:{holderVolume:holder.volume(),insertVolume:panel.volume()+(spacer?.volume()??0),count:panelCenters.length,
      colorHeight:p.base-seam,depth:holder.boundingBox().max[1]-holder.boundingBox().min[1],
      changes:p.body===p.ink?0:1}};
}

export const insertOutline=(m,w,h)=>rounded(m,0,0,w,h,1.6);
