import {crownMesh,customRoofRows} from './lamp-custom-roof.js';
import {accessoryParts,mountAccessory} from './lamp-accessories.js?v=annex-1';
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
function towerBars(m,style,w,y,z,t,faceIndex=0,tier=0){
  const sections=[],h=z-y;
  function line(a,b,c,d,thickness=t){
    const r=thickness/(2*Math.hypot(c-a,d-b)),u=(d-b)*r,v=(a-c)*r;
    sections.push(m.section([[a+u,b+v],[c+u,d+v],[c-u,d-v],[a-u,b-v]]));
  }
  if(style==='cyber'){
    const flip=faceIndex%2?-1:1;
    const brace=(a,b,c,d,t)=>line(flip*a*w,y+b*h,flip*c*w,y+d*h,t);
    if(tier){
      brace(-.13,0,-.13,1,t*1.9);
      brace(.57,0,.57,1,t*1.45);
    }else{
      brace(-.12,0,-.12,1,t*2.4);
      brace(-.76,.22,-.76,.78,t*1.8);
      for(const f of [.22,.36,.5,.66,.78])brace(-1,f,-.12,f,t*(f===.22||f===.78?2:1.5));
      brace(.12,0,.95,.18,t*2);
      brace(.12,1,.92,.86,t*2);
      brace(.73,.16,.73,.85,t*.88);
    }
    return m.sectionUnion(sections);
  }
  if(style==='gothic'){
    const spring=y+h*.68,center=y+h*.92;
    for(const x of [-.61,-.205,.205,.61]){
      const a=x*w;
      line(a,y,a,spring,t*.72);
      line(a,spring,(a+(x<0?-w*.21:w*.21))/2,center,t*.68);
    }
    line(-w,y+h*.23,w,y+h*.23,t*.7);
    line(0,y,0,y+h*.99,t*.91);
    const rosetteY=y+h*.80,petal=Math.min(w*.095,h*.055);
    if(petal*1.2>t*.34){
      const petals=[[0,petal],[petal,0],[0,-petal],[-petal,0]];
      const quatrefoil=r=>m.sectionUnion(petals.map(([x,b])=>m.disk(r,x,rosetteY+b,24)));
      sections.push(m.subtract(quatrefoil(petal*1.2),quatrefoil(petal*1.2-t*.34)));
    }
    return m.sectionUnion(sections);
  }
  for(const side of [-1,1]){
    const x=side*w,lower=y+h*.12,upper=z-h*.12;
    line(x*.62,lower,x*.62,upper,t*1.35);
    for(const [end,dir] of [[y,1],[z,-1]]){
      line(x*.62,end+dir*h*.12,x*.17,end+dir*h*.043,t*1.5);
      line(x*.17,end+dir*h*.043,x*.17,end,t*1.5);
      line(x*.62,end+dir*h*.12,x,end+dir*h*.035,t*.8);
      line(x,end+dir*h*.12,x*.62,end+dir*h*.043,t*.8);
      for(const f of [.24,.34,.42])line(x*.62,end+dir*h*f,x,end+dir*h*f,t*.65);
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
  const tiers=p.tiers,referenceFrame=p.screen==='auto'&&!p.manualWall;
  const pattern=resolveGrille(p);
  let covered=0;
  const manual=p.manualWall?wallDesign(m,p.manualWall,faceIndex,w,h):null;
  const mode=p.grilleMode||'frame';
  const thickness=p.grilleBar??1.6;
  const depth=p.grilleDepth??2;
  for(let j=0;j<tiers;j++){
    const level=i=>tiers===2&&i===1&&p.architecture==='gothic'?h*.33:
      referenceFrame&&tiers===2&&i===1&&p.architecture==='cyber'?h*.81:h*i/tiers;
    const y=level(j)+2,z=level(j+1)-2,d=z-y;
    const c=Math.min(5,d*.18,w*.36);
    const k=['deco','pagoda'].includes(p.architecture)?1:c;
    let contour=[[-w+k,y],[w-k,y],[w,y+k],[w,z-k],[w-k,z],[-w+k,z],[-w,z-k],[-w,y+k]];
    if(p.architecture==='gothic'){
      const spring=y+d*.63,radius=w*1.8,offset=w*.8;
      const scale=(z-spring)/Math.sqrt(radius*radius-offset*offset);
      const arch=Array.from({length:19},(_,i)=>{
        const x=w*(1-i/18);
        return [x,spring+scale*Math.sqrt(Math.max(0,radius*radius-(x+offset)**2))];
      });
      contour=[[-w,y],[w,y],...arch,...arch.slice(0,-1).reverse().map(([x,height])=>[-x,height])];
    }
    const opening=m.section(contour);
    openings.push(opening);
    if(p.manualWall||!p.lattice||pattern==='clean')continue;
    const automatic=referenceFrame&&['modular','gothic','cyber'].includes(p.architecture);
    const bars=automatic?towerBars(m,p.architecture,w,y,z,thickness,faceIndex,j):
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
  const swell=referenceBio(p)?Math.min(12.8,(p.height-11)*.088):Math.min(10,(p.height-11)*.057);
  return swell*Math.sin(t*Math.PI*p.tiers)**2*2/p.tiers;
}

export const referenceBio=p=>p.architecture==='bio'&&p.profile==='cylinder'&&p.pattern==='twist';
export function bioRibbonPhase(p,t){
  const twist=(p.twist??60)*Math.PI/180*.16;
  const max=.52*(p.height-6)/(2*Math.PI*(Math.max(p.bottom,p.waist,p.top)/2+14));
  return Math.sign(twist)*Math.min(Math.abs(twist),max)*Math.sin(2*Math.PI*t);
}
function bioOrganic(m,p){
  const n=p.sides,h=p.height,flat=6;
  const tAt=z=>Math.max(0,Math.min(1,(z-flat)/(h-flat)));
  const radius=z=>{
    const t=tAt(z),f=t<.5?t*2:(t-.5)*2;
    const r=t<.5?p.bottom+(p.waist-p.bottom)*f:p.waist+(p.top-p.waist)*f;
    return Math.max(18,r/2)+petalOffset(p,z)+p.relief+.32;
  };
  const r=radius(0),band=m.subtract(m.disk(r+1.2),m.disk(r));
  const sectors=Array.from({length:n},(_,i)=>{
    const angle=i*tau/n,edge=a=>[2*r*Math.cos(a),2*r*Math.sin(a)];
    return m.section([[0,0],edge(angle-.86/n),edge(angle+.86/n)]);
  });
  const ribbons=m.keep(m.intersect(band,m.sectionUnion(sectors)).extrude(h,Math.ceil(h/1.25)));
  const vents=[];
  if(p.lattice)for(let i=0;i<n;i++)for(let row=0;row<Math.floor((h-12)/4.1);row++){
    const z=6+row*4.1;
    for(const shift of [-1,0,1]){
      const x=shift*Math.min(2.2,r*.065)+(row%2?.32:-.32);
      vents.push(facade(m,[[x,z-1.35],[x+.48,z],[x,z+1.35],[x-.48,z]],i*360/n,r-1,4));
    }
  }
  const ruled=m.keep(m.clipped(ribbons,vents).warp(v=>{
    const initial=Math.hypot(v[0],v[1]),r2=radius(v[2])+initial-r;
    const a=Math.atan2(v[1],v[0])+bioRibbonPhase(p,tAt(v[2]));
    v[0]=r2*Math.cos(a);v[1]=r2*Math.sin(a);
  }));
  return single(m.combine([m.slice(band,1.9),ruled]),'Волнистые перфорированные рёбра',p.body);
}
function organic(m,p,r){
  if(referenceBio(p))return bioOrganic(m,p);
  const n=p.sides,h=p.height;
  const band=m.subtract(m.disk(r+1.2),m.disk(r));
  const hoop=m.slice(band,2);
  const turn=Math.min(105,27*h/r);
  const sectors=[];
  for(let i=0;i<n;i++){
    const angle=i*tau/n;
    const point=a=>[2*r*Math.cos(a),2*r*Math.sin(a)];
    sectors.push(m.section([[0,0],point(angle-.86/n),point(angle+.86/n)]));
  }
  const strips=m.intersect(band,m.sectionUnion(sectors));
  const helix=m.keep(strips.extrude(h,Math.ceil(h/1.5),turn));
  const holes=[];
  if(p.lattice)for(let i=0;i<n;i++){
    const spread=Math.min(r*.065,2.5);
    for(let z=7;z<h-6;z+=5){
      for(const side of [-1,1]){
        const at=z+(side>0?2.5:0),x=side*spread;
        const angle=i*360/n+turn*at/h;
        holes.push(facade(m,[[x,at-1.6],[x+.94,at],[x,at+1.6],[x-.94,at]],angle,r-1,4));
      }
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
  const levels=pagoda?2:kind==='terrace'?(p.architecture==='cyber'?1:p.architecture==='modular'?2:3):1;
  for(let i=0;i<levels;i++){
    const run=spire?b*.86:kind==='flat'?1:b*(pagoda?.32:p.architecture==='cyber'?.115:p.architecture==='modular'?.22:.18);
    if(pagoda){
      for(let j=1;j<=10;j++){
        const f=j/10;
        const span=b-run*f;
        rows.push([z+run*(f+.48*f*f),span,span-1.2]);
      }
      z+=run*1.48;
      b-=run;
    }else if(spire&&p.architecture==='gothic'){
      const height=run*1.85;
      for(let j=1;j<=7;j++){
        const f=j/8,level=z+height*f,span=b-run*f;
        rows.push([level-.5,span+.85,span-.8],[level+.25,span+.60,span-1.3],[level+1.1,span-.6,span-1.8]);
      }
      z+=height;b-=run;rows.push([z,b,Math.max(1,b-1.2)]);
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

function bioFootRing(m,p,footprint,base,lift){
  // Use the actual underside of the pedestal, not the corner radius of the shade.
  const outer=m.inner(footprint,1.25);
  const ring=m.subtract(outer,m.inner(footprint,9.5));
  const top=m.slice(ring,2.4,lift-2.4);
  const pads=[];
  for(const [x,y] of [[1,1],[-1,1],[-1,-1],[1,-1]]){
    const n=Math.SQRT1_2,dx=x*n,dy=y*n;
    const edge=base.rayCast([400*dx,400*dy,.6],[0,0,.6])[0];
    const radius=edge ? Math.hypot(edge.position[0],edge.position[1])-5 : 17;
    const pad=m.loft(m.disk(3.2),lift-1.6,[1.22,1.22]);
    pads.push(m.move(pad,[radius*dx,radius*dy,0]));
  }
  const stand=m.intersect(m.combine([top,...pads]),m.slice(outer,lift+.04,-.02));
  if(!p.wire)return stand;
  const rear=footprint.bounds().max[1];
  return m.subtract(stand,m.box(5.5,13,lift+.10,0,rear-4,-.05));
}

export function lampArchitecture(m,wasm,p,clearance,foot,shade,base,seat,baseFootprint){
  const n=p.sides,h=p.height,bio=p.architecture==='bio';
  const r=clearance+(bio?2.35:1.2);
  const industrial=['modular','cyber'].includes(p.architecture)&&p.socket==='strip';
  const lift=p.feet?(industrial?12:6):0;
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
  if(lift&&p.architecture==='gothic'){
    const top=clearance+7,bottom=top+6;
    const stone=(outer,inside,z,d)=>m.slice(m.subtract(polygon(m,outer,n),polygon(m,inside,n)),d,z);
    const plinth=m.combine([stone(bottom,top-2,0,1.9),stone(bottom-2.3,top-2,1.85,2.1),stone(top+1.1,top-2,3.9,2.14)]);
    const cable=m.profile([[-2.8,-.1],[2.8,-.1],[2.8,2.2],[0,5.1],[-2.8,2.2]],20);
    const slot=m.move(m.rotate(cable,[0,0,90]),[0,bottom-3,0]);
    add(single(p.wire?m.subtract(plinth,slot):plinth,'Ступенчатый каменный цоколь',p.body),raise(0),[0,0,-16]);
  }else if(lift&&industrial){
    const top=r+5.8,bottom=top+5.2;
    const lower=polygon(m,bottom,n),inner=polygon(m,bottom-1.6,n);
    const shell=m.subtract(m.loft(lower,lift,[top/bottom,top/bottom]),m.loft(inner,lift+.1,
      [(top-1.6)/(bottom-1.6),(top-1.6)/(bottom-1.6)],-.05));
    const vents=lampVentCuts(m,p,bottom+1,top-3.5);
    if(p.wire){
      const port=m.profile([[-2.6,-.15],[2.6,-.15],[2.6,3],[0,5.9],[-2.6,3]],14);
      vents.push(m.move(m.rotate(port,[0,0,90]),[0,bottom-3,0]));
    }
    add(single(m.clipped(shell,vents),'Расширенный цоколь с прорезями',p.body),raise(0),[0,0,-15]);
  }else if(lift&&bio&&baseFootprint){
    const stand=bioFootRing(m,p,baseFootprint,base,lift);
    // Print the flat contact face on the bed so the short feet need no bridge.
    const flip=s=>m.move(m.rotate(s,[180,0,0]),[0,0,lift]);
    add(single(flip(stand),'Опорное кольцо с четырьмя ножками',p.body),flip,[0,0,-13]);
  }else if(lift)for(let i=0;i<n;i++){
    const angle=tau*(i+.5)/n;
    const pad=m.round(15,16,2);
    const shoe=m.slice(m.subtract(pad,m.inner(pad,1.2)),lift);
    add(single(shoe,'Опора',titanium),s=>m.move(m.rotate(s,[0,0,angle*180/Math.PI]),
      [corner*Math.cos(angle),corner*Math.sin(angle),0]),[0,0,-13]);
  }
  add(single(base,'Основание',p.body),raise(lift),[0,0,0]);
  const bottom=lift+seat;
  if(p.architecture==='gothic'){
    const neck=h*.58,spire=h*.70,outer=Math.min(13,clearance*.32);
    const post=m.section([[outer-4,0],[outer+3.4,0],[outer+3.4,h*.12],[outer+2,h*.15],
      [outer+2,neck],[outer+2.7,neck],[outer-.25,spire],[outer-3.1,neck],[outer-2.1,neck],
      [outer-2.1,h*.15],[outer-4,h*.12]]);
    const inner=m.section(rect(2.1,neck+4,-1.15,(neck+4)/2));
    const beam=(x,y,u,v,t)=>{
      const r=t/(2*Math.hypot(u-x,v-y)),dx=(v-y)*r,dy=(x-u)*r;
      return m.section([[x+dx,y+dy],[u+dx,v+dy],[u-dx,v-dy],[x-dx,y-dy]]);
    };
    const brace=m.sectionUnion([post,inner,beam(-2,h*.635,outer,h*.465,2.35),beam(-2,h*.42,outer,h*.255,2.15),
      m.section(rect(outer+3,3.9,(outer-2)/2,1.95))]);
    const trim=m.slice(brace,4.2);
    for(let i=0;i<n;i++){
      const angle=(i+.5)*360/n;
      const root=(clearance+1.15)/Math.cos(Math.PI/n);
      const place=solid=>m.rotate(m.move(m.rotate(solid,[90,0,0]),[root,2.1,bottom-1]),[0,0,angle]);
      add(single(trim,'Готическая башенка с двумя аркбутанами '+(i+1),p.body),place,
        [22*Math.cos(angle*Math.PI/180),22*Math.sin(angle*Math.PI/180),17]);
    }
  }
  if(bio){
    add(organic(m,p,clearance),raise(bottom),[-r*1.4,0,26]);
  }else{
    const shared=panel(m,p,clearance);
    const pane=m.box(2*(clearance-p.wall-.1)*Math.tan(Math.PI/n)-.4,h-.4,p.wall,0,h/2);
    for(let i=0;i<n;i++){
      const {parts:face,tracery,mode,wall,lightArea:area}=i&&(p.manualWall&&!p.manualWall.symmetric||p.architecture==='cyber'&&p.screen==='auto'&&i%2)?panel(m,p,clearance,i):shared;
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
  const roofR=referenceBio(p)?Math.max(18,p.top/2)+p.relief+1.1:r;
  const {roof,top,z,tiers=[]}=crown(m,wasm,p,roofR);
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
  return {groups,view,exploded,lightArea,note:customNote+(p.manualWall?'':grilleNote)+(foot?'Рассеиватель на байонете. ':'')+(bio&&lift?'Приклейте опорное кольцо к нижней стороне основания. Выемку кольца совместите с выходом провода. Навершие приклейте. ':'Опоры и навершие приклейте. ')+'Секции каркаса установите в бортик и зафиксируйте короной.'+(p.socket==='strip'?'':' Используйте выбранную посадку в основании.')};
}
export function lampFootprint(m,p,apothem){
  return p.plinth==='round'?m.disk(p.architecture==='bio'?apothem:apothem/Math.cos(Math.PI/p.sides)):polygon(m,apothem,p.sides);
}

export function lampRegister(m,p,apothem,z){
  const outline=r=>p.architecture==='bio'&&p.plinth==='round'?m.disk(r):polygon(m,r,p.sides);
  const outside=outline(apothem+2.35),seat=outline(apothem+.28);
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
