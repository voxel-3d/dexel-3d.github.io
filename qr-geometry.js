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
    const add=(section,color,name)=>{
      if(!section.isEmpty()) art.push({section,color,name,solid:m.slice(section,p.relief,p.base)});
    };
    if(rim) add(m.subtract(m.inner(m.sectionUnion([rim]),.04),m.keep(mount.frontCut.offset(.6))),p.border,'Кант');
    for(const part of design.parts) add(part.section,part.color,part.name);
    const graphic=svgGraphic(art);
    const mesh=(solid,part)=>({...readMesh(solid,part.color),name:part.name});
    const rigid=(solid,angle,y,z)=>m.keep(m.keep(m.keep(solid.translate([0,h/2,0])).rotate([angle,0,0])).translate([0,y,z]));
    const movable=p.mount==='stand',fixed=['l','tent','car'].includes(p.mount);
    let detached,base, transform=solid=>solid;
    const merge=pieces=>m.combine(pieces);
    if(movable){
      const size=Math.min(w*.82,142);
      const slot=m.slice(rounded(m,0,0,size+1,19,0),p.base+.50,-.25);
      const place=solid=>rigid(solid,75,-6,5);
      const insert=m.keep(slot.translate([0,-h/2,0]));
      const support=m.slice(rounded(m,0,0,size,35,5),12);
      base={name:'Подставка 75°',color:p.border,solid:m.subtract(support,place(insert))};
      detached={...base,solid:m.keep(base.solid.translate([0,-h/2-26,0]))};
      transform=place;
      if(p.shape==='round'||p.shape==='shield'||p.shape==='bubble'){
        // Keep the curved tip from sliding through a slot wider than its contact patch.
        const tab=rounded(m,0,-h/2+2,Math.min(w*.23,18),12,2);
        art[0].solid=merge([art[0].solid,m.slice(tab,p.base)]);
      }
    }
    if(fixed){
      const angle=p.mount==='car'?59:75;
      const sine=Math.sin(angle*Math.PI/180),cosine=Math.cos(angle*Math.PI/180);
      if(p.mount==='tent'){
        const y=-h*cosine-1.5;
        transform=solid=>{const a=rigid(solid,angle,y,0);return merge([a,m.keep(a.rotate([0,0,180]))]);};
        const connector=m.slice(rounded(m,0,0,Math.min(w*.45,52),9,2),5,h*sine-6);
        const deck=m.slice(rounded(m,0,0,w*.85,h*cosine*2+10,4),2);
        base={name:'Перемычка и основание',color:p.body,solid:merge([connector,deck])};
      }else{
        transform=solid=>rigid(solid,angle,-5,0);
        const foot=m.slice(rounded(m,0,7,w*.83,p.mount==='car'?48:38,5),4);
        const r0=8, rise=Math.min(24,h*sine*.42), back=-5+rise*cosine/sine;
        const rib=(x)=>m.keep(m.keep(m.slice(m.make([[[back-1,rise],[24,3],[r0,3]]]),4).rotate([90,0,90])).translate([x,0,0]));
        base={name:'Интегрированная ножка',color:p.body,solid:merge([foot,rib(-w*.26),rib(w*.26)])};
      }
    }
    const arranged=art.map(part=>transform(part.solid));
    if(fixed) arranged[0]=merge([arranged[0],base.solid]);
    const preview=art.map((part,i)=>mesh(arranged[i],part));
    if(movable) preview.push(mesh(base.solid,base));
    const printable=movable?art.map(part=>mesh(part.solid,part)):preview;
    if(detached) printable.push(mesh(detached.solid,detached));
    let stl;
    if(fixed){
      stl=[mesh(merge([transform(merge(art.map(part=>part.solid))),base.solid]),art[0])];
    }else{
      stl=[mesh(merge(art.map(part=>part.solid)),art[0])];
      if(detached) stl.push(mesh(base.solid,base));
    }
    return {parts:preview,exportParts:printable,stl,orderStl:detached?[stl[0],printable.at(-1)]:stl,zip:movable,cavity:mount.cavity?mesh(transform(mount.cavity),{name:'Карман NFC',color:'#f59f38'}):null,
      graphic,pitch:design.pitch,ecc:design.ecc};
  }finally{m.dispose();}
}
