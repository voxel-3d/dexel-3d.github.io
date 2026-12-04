import {removableStand,fixedStand,isFixedStand} from './qr-stands.js';
import {context,readMesh} from './mesh-solid.js';
import {rect,circle,rounded,plaqueOutline,designLayout} from './qr-layout.js';
import {nfcMount} from './qr-fields.js';

function mounting(wasm,m,p,outline,w,h){
  const {Manifold:M}=wasm;
  const drill=(radius,depth,z,x,y,top=radius)=>
    m.keep(m.keep(M.cylinder(depth,radius,top,96)).translate([x,y,z]));
  const pockets=[];
  let profile=outline;
  let frontCut=m.subtract(outline,outline);
  const addCut=section=>{frontCut=m.sectionUnion([frontCut,section]);};
  const getPositions=(count,r,mode)=>{
    const safe=m.inner(outline,r+1.35);
    const targets=count===4?[[-1,-1],[1,-1],[-1,1],[1,1]]:[[-1,0],[1,0]];
    const choices=targets.map(([sx,sy])=>{
      for(const ratio of [.43,.39,.35,.30,.24]){
        const x=sx*w*ratio,y=mode==='upper'?h*.28:sy*h*ratio;
        if(!m.intersect(safe,m.make([rect(x,y,.4,.4)])).isEmpty()) return [x,y];
      }
      return null;
    });
    if(choices.some(p=>!p)) throw new Error('Крепление не помещается. Увеличьте табличку.');
    return choices;
  };
  if(p.mount==='screws'){
    for(const [x,y] of getPositions(Number(p.screws),3,'edge')){
      pockets.push(drill(1.7,p.base+.5,-.2,x,y),drill(1.7,1.52,p.base-1.47,x,y,3.15));
      addCut(m.make([circle(3.12,x,y)]));
    }
  }
  if(p.mount==='magnet'){
    if(p.base<2.6) throw new Error('Для магнитов увеличьте толщину основы до 2,6 мм.');
    for(const [x,y] of getPositions(4,Number(p.magnet)/2,'edge')) pockets.push(drill(Number(p.magnet)/2+.14,2.1,-.04,x,y));
  }
  if(p.mount==='keyhole'){
    if(p.base<2.8) throw new Error('Для скрытых пазов увеличьте толщину основы до 2,8 мм.');
    for(const [x,y] of getPositions(2,5,'upper')){
      const stem=m.make([rect(x,y+3.1,3.6,6.2),circle(1.8,x,y+6.2)]);
      const head=m.make([circle(3.6,x,y)]);
      const channel=m.sectionUnion([stem,head]);
      const undercut=m.sectionUnion([head,m.make([rect(x,y+3.3,6.8,6.6),circle(3.4,x,y+6.6)])]);
      const safe=m.inner(outline,.85);
      if(m.subtract(undercut,safe).area()>.02) throw new Error('Пазы Keyhole не помещаются у края. Увеличьте размеры.');
      pockets.push(m.slice(channel,p.base-1.0,-.05),m.slice(undercut,1.19,.66));
    }
  }
  if(p.mount==='hang'||p.mount==='tag'){
    const left=p.mount==='tag'&&p.ear==='left';
    const bounds=outline.bounds();
    let centers=left?[[bounds.min[0]-2,0]]:[[0,bounds.max[1]+2]];
    if(p.mount==='hang'){
      centers=[-.24,.24].map(ratio=>{
        const x=w*ratio;
        const vertical=m.intersect(outline,m.make([rect(x,0,.3,h+1)]));
        return [x,vertical.bounds().max[1]+2];
      });
    }
    const ears=[];
    for(const [x,y] of centers){
      ears.push(m.make([circle(5.1,x,y),rect(x+(left?4:0),y-(left?0:4),6.2,6.2)]));
      addCut(m.make([circle(2.4,x,y)]));
    }
    profile=m.sectionUnion([outline,...ears]);
    pockets.push(m.slice(frontCut,p.base+.25,-.1));
  }
  let cavity;
  if(p.pocket!=='none'&&nfcMount(p)){
    if(p.base<2.6) throw new Error('Для NFC увеличьте толщину основы до 2,6 мм.');
    const radius=Number(p.pocket)/2;
    const footprint=m.make([circle(radius)]);
    if(m.subtract(footprint,m.inner(outline,1)).area()>.005) throw new Error('Карман NFC не помещается. Увеличьте табличку.');
    if(p.mount==='magnet'&&pockets.some(s=>!m.intersect(s,drill(radius,1.2,.7,0,0)).isEmpty())){
      throw new Error('Карман NFC пересекается с магнитами. Увеличьте табличку.');
    }
    cavity=drill(radius,1.2,.8,0,0);
    pockets.push(cavity);
  }
  const plate=m.slice(profile,p.base);
  const solid=pockets.length?m.keep(M.difference([plate,...pockets])):plate;
  return {solid,graphic:m.subtract(profile,frontCut),frontCut,cavity};
}

function svgGraphic(art){
  const path=section=>section.toPolygons().map(loop=>
    loop.map(([x,y],i)=>(i?'L':'M')+x.toFixed(3)+' '+(-y).toFixed(3)).join('')+'Z').join('');
  const bounds=art[0].section.bounds();
  const margin=1.5;
  const w=bounds.max[0]-bounds.min[0]+2*margin,h=bounds.max[1]-bounds.min[1]+2*margin;
  const colors=art.map(part=>'<path fill="'+part.color+'" fill-rule="nonzero" d="'+path(part.section)+'"/>').join('');
  const point=[bounds.min[0]-margin,-bounds.max[1]-margin];
  return {width:w,height:h,svg:(background='')=>
    '<svg xmlns="http://www.w3.org/2000/svg" width="'+w.toFixed(3)+'mm" height="'+h.toFixed(3)+'mm" viewBox="'+point.join(' ')+' '+w+' '+h+'">'+
    (background?'<rect x="'+point[0]+'" y="'+point[1]+'" width="'+w+'" height="'+h+'" fill="'+background+'"/>':'')+colors+'</svg>'};
}

export function buildQR(wasm,p,logo){
  const {Manifold:M}=wasm,m=context(wasm);
  try{
    const w=p.width,h=['round','square'].includes(p.shape)?w:p.height;
    const shape=plaqueOutline(m,p,w,h);
    const mount=mounting(wasm,m,p,shape,w,h);
    const rim=p.rim?m.subtract(shape,m.inner(shape,p.rim)):null;
    const safe=m.subtract(m.inner(shape,p.rim+.6),m.keep(mount.frontCut.offset(1)));
    const design=designLayout(m,p,w,h,safe,logo);
    const art=[{color:p.body,name:'Основа',section:mount.graphic,solid:mount.solid}];
    const removable=p.mount==='stand'?removableStand(m,p,w,h):null;
    const fixed=isFixedStand(p)?fixedStand(m,p,w,h):null;
    const mesh=(solid,part)=>({...readMesh(solid,part.color),name:part.name});
    const combine=pieces=>m.combine(pieces);
    if(removable){
      art[0].section=m.sectionUnion([art[0].section,removable.insertion]);
      art[0].solid=combine([art[0].solid,m.slice(removable.insertion,p.base)]);
    }
    const add=(section,color,name)=>{
      const overlap=fixed?.tent ? .04 : 0;
      if(!section.isEmpty()) art.push({section,color,name,solid:m.slice(section,p.relief+overlap,p.base-overlap)});
    };
    if(rim) add(m.subtract(m.inner(rim,.04),m.keep(mount.frontCut.offset(.6))),p.border,'Кант');
    for(const part of design.parts) add(part.section,part.color,part.name);
    const graphic=svgGraphic(art);
    let structure,preview,printable,stl,orderStl;
    const onePiece=solid=>{
      if(solid.status()!=='NoError'||solid.isEmpty()) throw new Error('Не удалось построить цельную 3D-деталь.');
      const shells=solid.decompose();
      shells.forEach(m.keep);
      if(shells.length!==1) throw new Error('Опора и табличка не соприкасаются. Проверьте габариты.');
    };
    const assembledCavity=mount.cavity&&(removable?removable.assembled(mount.cavity):mount.cavity);
    if(fixed){
      const decorated=art.slice(1).map(part=>({...part,solid:fixed.dress(part.solid)}));
      structure=fixed.tent?fixed.body:combine([fixed.body,fixed.dress(art[0].solid)]);
      const raw=fixed.tent?combine([fixed.body,fixed.dress(combine(art.slice(1).map(part=>part.solid)))]):
        combine([fixed.body,fixed.dress(combine(art.map(part=>part.solid)))]);
      const combined=m.keep(raw.simplify(.0003));
      onePiece(combined);
      const base=fixed.tent?m.keep(M.difference([structure,...decorated.map(part=>part.solid)])):structure;
      const arrangement=[{...art[0],solid:base},...decorated];
      preview=arrangement.map(part=>mesh(part.solid,part));
      printable=fixed.tent?arrangement.map(part=>mesh(fixed.printable(part.solid),part)):preview;
      stl=[mesh(fixed.printable(combined),art[0])];
    }else{
      const plaque=combine(art.map(part=>part.solid));
      printable=art.map(part=>mesh(part.solid,part));
      preview=removable?art.map(part=>mesh(removable.assembled(part.solid),part)):printable;
      stl=[mesh(plaque,art[0])];
      if(removable){
        const stand={name:'Подставка, паз 78°',color:p.border};
        onePiece(removable.support);
        preview.push(mesh(removable.support,stand));
        printable.push(mesh(removable.print,stand));
        stl.push(mesh(removable.print,stand));
        orderStl=stl;
      }
    }
    const cavity=solid=>solid?mesh(solid,{name:'Карман NFC',color:'#f59f38'}):null;
    return {parts:preview,exportParts:printable,stl,orderStl,zip:Boolean(removable),
      cavity:cavity(assembledCavity),printCavity:cavity(mount.cavity),graphic,pitch:design.pitch,ecc:design.ecc};

  }finally{m.dispose();}
}
