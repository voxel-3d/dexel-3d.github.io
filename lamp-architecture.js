import {crownMesh,customRoofRows} from './lamp-custom-roof.js';
import {accessoryParts,mountAccessory} from './lamp-accessories.js';
import {wallDesign} from './lamp-wall-editor.js';
import {grilleSection,resolveGrille} from './lamp-grilles.js';
import {single,tau,rect} from './workshop-solid.js';

const titanium='#9aa2b1';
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

// Chamfered lights and diagonal corner braces are cut into a flat grille.
function towerBars(m,style,w,y,z,t){
  const sections=[],h=z-y;
  function line(a,b,c,d,thickness=t){
    const r=thickness/(2*Math.hypot(c-a,d-b)),u=(d-b)*r,v=(a-c)*r;
    sections.push(m.section([[a+u,b+v],[c+u,d+v],[c-u,d-v],[a-u,b-v]]));
  }
  for(const side of [-1,1]){
    const x=side*w;
    if(style==='cyber'){
      line(x*.68,y,x*.68,z,t*2);
      for(const [end,dir] of [[y,1],[z,-1]]){
        line(x*.68,end+dir*h*.28,x*.25,end,t*2.6);
        for(let j=1;j<=3;j++)line(x*.68,end+dir*j*h*.1,x,end+dir*j*h*.1);
      }
    }else{
      line(x*.62,y,x*.62,z);
      for(const [end,dir] of [[y,1],[z,-1]]){
        line(x*.62,end+dir*h*.27,x*.15,end+dir*h*.105,t*1.5);
        line(x*.15,end+dir*h*.105,x*.15,end,t*1.5);
        line(x,end+dir*h*.25,x*.62,end+dir*h*.12);
        line(x,end+dir*h*.12,x*.62,end+dir*h*.25);
        line(x*.62,end+dir*h*.45,x,end+dir*h*.45);
      }
    }
  }
  return m.sectionUnion(sections);
}

// Facades print on their backs, including all tracery and the splayed corner joints.
function panel(m,p,r,faceIndex=0){
  const slope=Math.tan(Math.PI/p.sides);
  const a=r*slope-.12,h=p.height,t=1.2;
  const rail=Math.min(a*.28,p.architecture==='cyber'?10:p.architecture==='gothic'?7:5.5);
  const w=a-rail;
  const blank=m.loft(m.section(rect(2*a,h,0,h/2)),t,[(a+t*slope*.96)/a,1]);
  const openings=[],tracery=[],plates=[];
  const tiers=p.tiers;
  const pattern=resolveGrille(p);
  let covered=0;
  const manual=p.manualWall?wallDesign(m,p.manualWall,faceIndex,w,h):null;
  const mode=p.grilleMode||'frame';
  const thickness=p.grilleBar??1.6;
  const depth=p.grilleDepth??2;
  for(let j=0;j<tiers;j++){
    const level=i=>p.architecture==='gothic'&&tiers===2&&i===1?h*.34:h*i/tiers;
    const y=level(j)+2,z=level(j+1)-2,d=z-y;
    const c=Math.min(5,d*.18,w*.36);
    const k=['deco','pagoda'].includes(p.architecture)?1:c;
    const opening=m.section([[-w+k,y],[w-k,y],[w,y+k],[w,z-k],[w-k,z],[-w+k,z],[-w,z-k],[-w,y+k]]);
    openings.push(opening);
    if(p.manualWall||!p.lattice||pattern==='clean')continue;
    const automatic=p.screen==='auto'&&['modular','cyber'].includes(p.architecture);
    const bars=automatic?towerBars(m,p.architecture,w,y,z,thickness):
      grilleSection(m,pattern,2*w,d,p.grilleDensity??4,thickness,p.grilleCorner??.2,(y+z)/2);
    // The crown overlaps the top of the facade. Keep tall ornament out
    // of that seating area, even when the relief projects past the frame.
    const clearTop=m.section(rect(2*a,h-4,0,(h-4)/2));
    const seatedOpening=mode==='frame'?opening:m.intersect(opening,clearTop);
    const inset=mode==='frame'?m.offset(seatedOpening,.55):m.offset(seatedOpening,-.25);
    let design=m.intersect(bars,inset);
    if(mode!=='relief'){
      // Anchor every motif to the perimeter. The insert keeps its own rim;
      // the integrated version fuses the rim into the surrounding frame.
      const rim=m.subtract(inset,m.offset(seatedOpening,mode==='frame'?-1:-thickness-.25));
      design=m.sectionUnion([rim,design]);
      const components=design.decompose().map(part=>m.keep(part));
      if(components.length)design=components.reduce((largest,part)=>part.area()>largest.area()?part:largest);
    }
    if(!design.isEmpty()){
      covered+=m.intersect(opening,design).area();
      const relief=mode==='relief';
      const face=m.slice(design,relief?depth+.04:mode==='frame'?Math.min(t,depth):depth,relief?-.04:0);
      if(mode==='frame'&&depth>t){
        const raised=m.intersect(design,clearTop);
        tracery.push(m.combine([face,m.slice(raised,depth-t+.02,t-.02)]));
      }else tracery.push(face);
    }
  }
  const voids=m.sectionUnion(openings);
  const frame=m.subtract(blank,m.slice(voids,t+1,-.5));
  const solids=mode==='frame'?[frame,...tracery]:[frame];
  for(const s of [-1,1]){
    const x=s*(w+rail*.5);
    solids.push(m.slice(m.round(rail*.84,h-8,.05,x,h/2),1.3,t-.1));
    if(!p.trim)continue;
    for(let i=0;i<=tiers;i++){
      const length=Math.min(h/tiers*.36,p.architecture==='cyber'?32:15);
      const start=Math.max(4,Math.min(h-4-length,i*h/tiers-length/2));
      const b=rail*.41;
      let shield=m.section([[x-b,start],[x+b,start],[x+b,start+length-1],[x,start+length],[x-b,start+length-1]]);
      if(p.architecture==='cyber'){
        for(let j=3;j<length-2;j+=4){
          const v=start+j;
          shield=m.subtract(shield,m.section([[x-2,v],[x+2,v+1],[x+2,v+2.6],[x-2,v+1.6]]));
        }
      }
      plates.push(shield);
    }
  }
  const parts=single(m.combine(solids),'Переплёт',p.body);
  if(plates.length)parts.push(...single(m.slice(m.sectionUnion(plates),1.1,t+1.2),'Щитки',titanium));
  const wall=manual&&m.intersect(manual,m.offset(voids,-.28));
  return {parts,tracery,mode,lightArea:Math.max(0,voids.area()-(wall?wall.area():covered)),wall:wall&&!wall.isEmpty()?m.slice(wall,Math.min(p.grilleDepth??2,2)):null};
}

// Vertical helical ribbons with open diamond perforations, printed from the lower hoop.
export function petalOffset(p,z){
  const t=Math.max(0,Math.min(1,(z-7)/(p.height-11)));
  return Math.min(10,(p.height-11)*.057)*Math.sin(t*Math.PI*p.tiers)**2*2/p.tiers;
}

function organic(m,p,r){
  const n=p.sides,h=p.height;
  const band=m.subtract(m.disk(r+1.2),m.disk(r));
  const hoop=m.slice(band,2);
  const turn=Math.min(105,27*h/r);
  const sectors=[];
  for(let i=0;i<n;i++){
    const angle=i*tau/n;
    const point=a=>[2*r*Math.cos(a),2*r*Math.sin(a)];
    sectors.push(m.section([[0,0],point(angle-.65/n),point(angle+.65/n)]));
  }
  const strips=m.intersect(band,m.sectionUnion(sectors));
  const helix=m.keep(strips.extrude(h,Math.ceil(h/1.5),turn));
  const holes=[];
  if(p.lattice)for(let i=0;i<n;i++){
    for(let z=6;z<h-4;z+=6){
      const angle=i*360/n+turn*z/h;
      holes.push(facade(m,[[0,z-2.4],[1.3,z],[0,z+2.4],[-1.3,z]],angle,r-1,4));
    }
  }
  const ribbons=m.keep(m.clipped(helix,holes).warp(v=>{
    const scale=1+petalOffset(p,v[2])/Math.hypot(v[0],v[1]);
    v[0]*=scale;
    v[1]*=scale;
  }));
  const body=m.combine([hoop,ribbons]);
  return single(body,'Спиральный каркас',p.body);
}

export function crown(m,wasm,p,r){
  const n=p.sides,kind=p.roof;
  const pagoda=kind==='pagoda',spire=kind==='spire';
  if(!p.customRoof&&p.architecture==='bio'&&kind==='flat'){
    const ring=m.subtract(m.disk(r+2),m.disk(r+.25));
    const top=m.combine([m.cylinder(r+2,1.2),m.slice(m.subtract(m.disk(r+2),m.disk(r+.8)),1.4,1.18)]);
    return {roof:single(m.slice(ring,3.8),'Корона',p.body),top,z:3.8};
  }
  const rim=r+3;
  if(p.customRoof){
    const {sections,last}=customRoofRows(p,rim);
    const [z,b,,angle,shift]=last;
    const foot=m.slice(polygon(m,b,n),2);
    const knob=m.loft(polygon(m,b*.64,n),3,[.38,.38],1.98);
    const top=m.move(m.rotate(m.combine([foot,knob]),[0,0,angle]),[shift,0,0]);
    const sections3d=sections.map((rows,i)=>single(crownMesh(m,wasm,rows,n),
      i?'Ярус крыши '+i:'Посадочный карниз',i%2===0&&p.trim?titanium:p.body));
    return {roof:sections3d[0],tiers:sections3d.slice(1),top,z};
  }
  const rows=[[0,rim,r+.3],[3,rim,r+.3],[5,rim,r-1.4]];
  let z=5,b=rim;
  const levels=pagoda?2:kind==='terrace'?3:1;
  for(let i=0;i<levels;i++){
    const run=spire?b*.86:kind==='flat'?1:b*(pagoda?.32:.18);
    if(pagoda){
      for(let j=1;j<=10;j++){
        const f=j/10;
        const span=b-run*f;
        rows.push([z+run*(f+.48*f*f),span,span-1.2]);
      }
      z+=run*1.48;
      b-=run;
    }else{
      z+=run*(spire?1.85:1.16);
      b-=run;
      rows.push([z,b,Math.max(1,b-1.2)]);
    }
    z+=pagoda?7:4;
    rows.push([z,b,Math.max(1,b-1.2)]);
    if(pagoda&&i===0){
      b+=5;
      z+=6;
      rows.push([z,b,b-1.2]);
    }
  }
  const slots=[],fins=[];
  for(let i=0;i<n;i++){
    const angle=i*360/n;
    for(let j=-2;j<=2;j++){
      const x=j*2.7;
      slots.push(facade(m,[[x-.75,-.1],[x+.75,-.1],[x+.75,2],[x,3],[x-.75,2]],angle,r-2,7));
    }
    if(kind!=='flat'&&!spire){
      const depth=Math.min(6,r*.22);
      for(let j=-3;j<=3;j++){
        const x=j*3.6;
        slots.push(facade(m,[[x-1,5],[x+1,5],[x+1,8],[x,9.3],[x-1,8]],angle,r-depth,depth+5));
      }
    }
    const corner=angle+180/n;
    const radius=rim/Math.cos(Math.PI/n);
    if(pagoda||spire){
      const fin=pagoda?[[radius-2,0],[radius,0],[radius+6,7],[radius+8,12],[radius-2,6]]:
        [[radius-2,0],[radius+3,0],[radius+3,18],[radius+.5,32],[radius-2,18]];
      fins.push(m.rotate(m.rotate(m.profile(fin,spire?5:3),[0,0,-90]),[0,0,corner]));
    }
  }
  const shell=m.clipped(m.combine([crownMesh(m,wasm,rows,n),...fins]),slots);
  const roof=single(shell,'Корона',p.body);
  if(p.trim&&kind!=='flat'){
    // Radial inlays run up the hips and share their exact boundary with the shell.
    const wedges=Array.from({length:n},(_,i)=>{
      const angle=(i+.5)*360/n;
      return m.rotate(m.box(rim*2,spire?2:4,z+1,rim,0,-.5),[0,0,angle]);
    });
    const mask=m.combine(wedges);
    roof[0].solid=m.subtract(shell,mask);
    roof.push(...single(m.intersect(shell,mask),'Рёбра короны',titanium));
  }
  const top=m.combine([m.slice(polygon(m,b,n),1.2),m.loft(polygon(m,b*.64,n),spire?10:2,[.38,.38],1.18)]);
  return {roof,top,z};
}

export function lampArchitecture(m,wasm,p,clearance,foot,shade,base,seat){
  const n=p.sides,h=p.height,bio=p.architecture==='bio';
  const r=clearance+(bio?2.35:1.2);
  const lift=p.feet?6:0;
  const groups=[],view=[],exploded=[];
  let lightArea=bio?null:0;
  function add(parts,place,offset){
    groups.push(parts);
    for(const part of parts){
      const solid=place(part.solid);
      view.push({...part,solid});
      exploded.push({...part,solid:m.move(solid,offset)});
    }
  }
  const raise=z=>s=>m.move(s,[0,0,z]);
  const corner=(r+1)/Math.cos(Math.PI/n);
  if(lift)for(let i=0;i<n;i++){
    const angle=tau*(i+.5)/n;
    const pad=m.round(15,16,2);
    const shoe=m.slice(m.subtract(pad,m.inner(pad,1.2)),lift);
    add(single(shoe,'Опора',titanium),s=>m.move(m.rotate(s,[0,0,angle*180/Math.PI]),
      [corner*Math.cos(angle),corner*Math.sin(angle),0]),[0,0,-13]);
  }
  add(single(base,'Основание',p.body),raise(lift),[0,0,0]);
  const bottom=lift+seat;
  if(bio){
    add(organic(m,p,clearance),raise(bottom),[-r*1.4,0,26]);
  }else{
    const shared=panel(m,p,clearance);
    const pane=m.box(2*(clearance-p.wall-.1)*Math.tan(Math.PI/n)-.4,h-.4,p.wall,0,h/2);
    for(let i=0;i<n;i++){
      const {parts:face,tracery,mode,wall,lightArea:area}=i&&p.manualWall&&!p.manualWall.symmetric?panel(m,p,clearance,i):shared;
      lightArea+=area;
      const angle=i*360/n;
      const place=s=>m.rotate(m.move(m.rotate(s,[90,0,90]),[clearance,0,bottom]),[0,0,angle]);
      const insert=s=>place(m.move(s,[0,0,-p.wall]));
      const diffuser=mode==='relief'&&tracery.length
        ? m.combine([pane,...tracery.map(s=>m.move(s,[0,0,p.wall]))])
        : pane;
      const layers=[{solid:diffuser,name:'Матовая панель',color:p.accent,glow:true}];
      if(wall)layers.push(...single(m.move(wall,[0,0,p.wall]),'Ручной рисунок стены',p.body));
      add(layers,insert,
        [r*.37*Math.cos(i*tau/n),r*.37*Math.sin(i*tau/n),18]);
      add(face,place,[r*.78*Math.cos(i*tau/n),r*.78*Math.sin(i*tau/n),24]);
      if(mode==='overlay')for(const [index,solid] of tracery.entries()){
        add(single(solid,'Накладная решётка '+(index+1),p.grilleColor||'#d4af37'),place,
          [r*1.17*Math.cos(i*tau/n),r*1.17*Math.sin(i*tau/n),24]);
      }
    }
  }
  if(foot)add([{solid:foot,name:'Рассеиватель',color:p.accent,glow:true}],()=>m.move(shade,[0,0,lift]),[r*2.7,0,25]);
  const {roof,top,z,tiers=[]}=crown(m,wasm,p,r);
  const inset=!p.customRoof&&bio&&p.roof==='flat'?3.8:3+2*(bio?.65:.3)/1.7;
  const cap=bottom+h-inset;
  add(roof,raise(cap),[0,0,48]);
  tiers.forEach((parts,i)=>add(parts,raise(cap),[0,0,58+12*i]));
  add(single(top,'Навершие',p.trim?titanium:p.body),raise(cap+z),[0,0,62+12*tiers.length]);
  const topBounds=top.boundingBox();
  const anchors={
    bottom,cap,roofRadius:r+3,roofTop:cap+z+topBounds.max[2],roofX:(topBounds.min[0]+topBounds.max[0])/2,
    baseTop:bottom,baseRadius:r+(p.trim?5:3),face:bio?r:clearance+1.2+(p.lattice&&!p.manualWall&&p.screen!=='clean'?Math.max(0,(p.grilleDepth??2)-1.2):0)
  };
  const surfaces=view.slice();
  for(const item of p.accessories||[]){
    if(!item.enabled)continue;
    const material=item.material==='same'?null:item.material;
    const parts=accessoryParts(m,item).map(part=>material?{
      ...part,material,name:part.name+' · '+material
    }:part);
    const {place,explode}=mountAccessory(m,item,p,anchors,parts,surfaces);
    add(parts,place,explode);
  }
  const grilleNote=p.architecture==='bio'||!p.lattice||p.screen==='clean'?'':{
    frame:'Рамки с переплётом печатайте плашмя. ',
    overlay:'Печатайте накладки плашмя. Посадка с зазором 0,25 мм на сторону. Закрепите накладки на матовых панелях. ',
    relief:'Уложите матовые панели гладкой стороной на стол, рельефом вверх. '
  }[p.grilleMode||'frame'];
  const customNote=(p.manualWall?'Ручной рисунок печатайте вместе с матовой панелью, гладкой стороной вниз. ':'')+
    (p.customRoof?'Ярусы разложены отдельно. Шаг увеличивается автоматически при крутом скате, повороте или сдвиге. Соберите ярусы снизу вверх и склейте по плоским торцам. ':'')+
    (p.accessories?.some(item=>item.enabled)?'Обвес печатается отдельно. Примерьте детали в выбранных точках и приклейте плоскими площадками. ':'');
  return {groups,view,exploded,lightArea,note:customNote+(p.manualWall?'':grilleNote)+(foot?'Рассеиватель на байонете. ':'')+'Опоры и навершие приклейте. Секции каркаса установите в бортик и зафиксируйте короной.'+(p.socket==='strip'?'':' Используйте выбранную посадку в основании.')};
}
export function lampFootprint(m,p,apothem){
  return p.plinth==='round'?m.disk(apothem/Math.cos(Math.PI/p.sides)):polygon(m,apothem,p.sides);
}

export function lampRegister(m,p,apothem,z){
  const outside=polygon(m,apothem+2.35,p.sides);
  const seat=polygon(m,apothem+.28,p.sides);
  return m.slice(m.subtract(outside,seat),1.4,z-.04);
}

export function lampVentCuts(m,p,outer,depth){
  const cuts=[];
  const pitch=Math.min(5,depth*Math.tan(Math.PI/p.sides)/4);
  for(let i=0;i<p.sides;i++){
    for(let j=-2;j<=2;j++){
      const x=j*pitch,w=pitch*.28;
      cuts.push(facade(m,[[x-w,-.1],[x+w,-.1],[x+w,5],[x,5+w*1.1],[x-w,5]],
        i*360/p.sides,depth,outer-depth+2));
    }
  }
  return cuts;
}
