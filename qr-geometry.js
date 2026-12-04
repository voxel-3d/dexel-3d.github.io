import {usesInsert,insertOutline,makeKit} from './qr-kit.js?v=qr-assembly-1';
import {context,readMesh} from './mesh-solid.js';
import {rect,circle,rounded,plaqueOutline,designLayout} from './qr-layout.js?v=qr-assembly-1';

function mounting(wasm,m,p,outline,w,h){
  const {Manifold:M}=wasm;
  const drill=(radius,depth,z,x,y,top=radius)=>
    m.keep(m.keep(M.cylinder(depth,radius,top,96)).translate([x,y,z]));
  const pockets=[], seams=[];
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
    seams.push(2.06);
    for(const [x,y] of getPositions(4,Number(p.magnet)/2,'edge')) pockets.push(drill(Number(p.magnet)/2+.14,2.1,-.04,x,y));
  }
  if(p.mount==='keyhole'){
    if(p.base<2.8) throw new Error('Для скрытых пазов увеличьте толщину основы до 2,8 мм.');
    seams.push(1.85,p.base-1.05);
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
  if(p.pocket!=='none'){
    if(p.base<2.6) throw new Error('Для NFC увеличьте толщину основы до 2,6 мм.');
    const radius=Number(p.pocket)/2;
    const footprint=m.make([circle(radius)]);
    if(m.subtract(footprint,m.inner(outline,1)).area()>.005) throw new Error('Карман NFC не помещается. Увеличьте табличку.');
    if(p.mount==='magnet'&&pockets.some(s=>!m.intersect(s,drill(radius,1.3,-.05,0,0)).isEmpty())){
      throw new Error('Карман NFC пересекается с магнитами. Увеличьте табличку.');
    }
    cavity=drill(radius,1.24,-.04,0,0);
    pockets.push(cavity);
    seams.push(1.2);
  }
  const plate=m.slice(profile,p.base);
  const solid=pockets.length?m.keep(m.keep(M.difference([plate,...pockets])).simplify(.0003)):plate;
  return {solid,graphic:m.subtract(profile,frontCut),frontCut,cavity,seams};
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

function qrMesh(solid,part){
  const mesh=readMesh(solid,part.color), points=mesh.positions;
  // A double-precision CSG edge can collapse when converted to STL floats.
  // Remove coincident-vertex triangles at the actual mesh precision.
  const key=i=>[0,1,2].map(j=>Math.round(points[i+j]*1e5)).join(',');
  let length=0;
  for(let i=0;i<points.length;i+=9){
    const a=key(i), b=key(i+3), c=key(i+6);
    if(a===b||b===c||c===a) continue;
    if(length!==i) points.copyWithin(length,i,i+9);
    length+=9;
  }
  return {...mesh,positions:points.subarray(0,length),name:part.name};
}

export function buildQR(wasm,settings,logo){
  const scale=settings.scale/100;
  const kit=usesInsert(settings);
  const p={...settings,
    width:settings.width*scale,height:settings.height*scale,radius:settings.radius*scale,
    rim:settings.rim*scale,relief:Math.max(.4,settings.relief*scale),
    base:Math.max(settings.mount==='magnet'?2.6:settings.mount==='keyhole'?3.65:settings.pocket==='none'?1.2:2.6,settings.base*scale),
    insertThickness:Math.max(settings.pocket==='none'?1.2:2,settings.insertThickness*scale),
    holderWall:Math.max(1.6,settings.holderWall*scale),
    holderFloor:Math.max(2,settings.holderFloor*scale),
    holderDepth:settings.holderDepth*scale,tentDepth:settings.tentDepth*scale
  };
  const {Manifold:M}=wasm,m=context(wasm);
  try{
    const w=p.width,h=!kit&&['round','square'].includes(p.shape)?w:p.height;
    const shape=kit?insertOutline(m,w,h):plaqueOutline(m,p,w,h);
    const mount=kit?{graphic:shape,frontCut:m.subtract(shape,shape)}:mounting(wasm,m,p,shape,w,h);
    const rimEdge=kit?m.inner(shape,1.85):shape;
    const rim=p.rim?m.subtract(rimEdge,m.inner(rimEdge,p.rim)):null;
    const safe=m.subtract(m.inner(rimEdge,p.rim+.6),m.keep(mount.frontCut.offset(1)));
    const design=designLayout(m,p,w,h,safe,logo);
    const art=[{color:p.body,name:'Основа',section:mount.graphic,solid:mount.solid}];
    const add=(section,color,name)=>{
      if(!section.isEmpty()) art.push({section,color:kit?p.ink:color,name});
    };
    if(rim) add(m.subtract(m.inner(rim,.04),m.keep(mount.frontCut.offset(.6))),p.border,'Кант');
    for(const part of design.parts) add(part.section,part.color,part.name);
    const graphic=svgGraphic(art);
    const mesh=qrMesh;
    const details={graphic,pitch:design.pitch,ecc:design.ecc,captionWarning:design.captionWarning, qrWarning:design.warning};
    if(kit) return withPrintCheck({...details,...makeKit(m,{...p,base:p.insertThickness},w,h,shape,m.sectionUnion(art.slice(1).map(part=>part.section)),mesh)});
    for(const part of art.slice(1)) part.solid=m.slice(part.section,p.relief,p.base);
    const printable=art.map(part=>mesh(part.solid,part));
    const cavity=mount.cavity?mesh(mount.cavity,{name:'Карман NFC',color:'#f59f38'}):null;
    const result={...details,parts:printable,cavity,printCavity:cavity};
    if(!mount.seams.length){
      return withPrintCheck({...result,exportParts:printable,stl:[mesh(m.combine(art.map(part=>part.solid)),art[0])]});
    }
    // Print every backing layer flat, with its pockets open. Join the flat
    // layers around the insert after printing instead of bridging a blind hole.
    const levels=[0,...mount.seams.sort((a,b)=>a-b),p.base];
    const exportParts=[], stl=[], componentStl=[], printNames=[], exportGroups=[];
    let printCavity=null;
    for(let i=0;i<levels.length-1;i++){
      const face=i===levels.length-2;
      // Avoid coincident CSG planes at the pocket roofs. The nominal joint
      // loses at most 0.008 mm, less than one hundredth of a layer.
      const z=levels[i]+(i?.004:0), top=levels[i+1]+(face?.05:-.004);
      const slice=m.slice(m.make([rect(0,0,w+30,h+30)]),top-z,z);
      const base=m.intersect(mount.solid,slice);
      if(base.isEmpty()) continue;
      const body={name:face?'Табличка':'Проставка '+(i+1),color:p.body};
      const items=[{...body,solid:base},...(face?art.slice(1):[])];
      const y=(i-(levels.length-2)/2)*(h+18);
      const merged=m.combine(items.map(part=>part.solid));
      for(const part of items) exportParts.push(mesh(m.keep(part.solid.translate([0,y,-z])),part));
      exportGroups.push(items.length);
      stl.push(mesh(m.keep(merged.translate([0,y,-z])),body));
      componentStl.push(mesh(m.keep(merged.translate([0,0,-z])),body));
      printNames.push(face?'plaque.stl':'spacer-'+(i+1)+'.stl');
      if(cavity&&i===0) printCavity=mesh(m.keep(mount.cavity.translate([0,y,0])),{name:'Карман NFC',color:'#f59f38'});
    }
    return withPrintCheck({...result,stl,componentStl,exportParts,exportGroups,printNames,printCavity,zip:true,backing:true});

  }finally{m.dispose();}
}


// A downward facet past 45° is printable only at the bed. The test works on
// precisely the closed meshes the user downloads, after print orientation.
function withPrintCheck(result){
  let steepArea=0, grounded=true;
  const min=[Infinity,Infinity], max=[-Infinity,-Infinity];
  for(const {positions} of result.stl){
    let contact=0;
    for(let i=0;i<positions.length;i+=9){
      const [x,y,z,ax,ay,az,bx,by,bz]=positions.subarray(i,i+9);
      const u=[ax-x,ay-y,az-z],v=[bx-x,by-y,bz-z];
      const nz=u[0]*v[1]-u[1]*v[0];
      min[0]=Math.min(min[0],x,ax,bx);min[1]=Math.min(min[1],y,ay,by);
      max[0]=Math.max(max[0],x,ax,bx);max[1]=Math.max(max[1],y,ay,by);
      if(Math.max(Math.abs(z),Math.abs(az),Math.abs(bz))<.012){ contact+=Math.abs(nz)/2; continue; }
      if(nz>=0) continue;
      const cross=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],nz);
      if(nz < -.713*cross) steepArea-=nz/2;
    }
    grounded&&=contact>.05;
  }
  return {...result, supports:grounded&&steepArea<.08, printSpan:Math.max(max[0]-min[0],max[1]-min[1])};
}
