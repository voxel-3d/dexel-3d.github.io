import {carrier} from './lamp-led.js';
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

// Facades print on their backs, including all tracery and the splayed corner joints.
function panel(m,p,r){
  const slope=Math.tan(Math.PI/p.sides);
  const a=r*slope-.12,h=p.height,t=3.1;
  const rail=Math.min(a*.28,p.architecture==='cyber'?10:p.architecture==='gothic'?7:5.5);
  const w=a-rail;
  const blank=m.loft(m.section(rect(2*a,h,0,h/2)),t,[(a+t*slope*.96)/a,1]);
  const openings=[],bars=[],plates=[];
  function line(x,y,u,v,width=1.5){
    const scale=width/2/Math.hypot(u-x,v-y);
    const dx=(v-y)*scale,dy=(x-u)*scale;
    bars.push(m.section([[x+dx,y+dy],[u+dx,v+dy],[u-dx,v-dy],[x-dx,y-dy]]));
  }
  function arch(x,y,b,top){
    const rise=Math.min(b*1.6,(top-y)*.6);
    const edge=Array.from({length:13},(_,i)=>{
      const f=i/12;
      return [x+b*(1-f*f),top-rise+rise*f];
    });
    openings.push(m.section([[x-b,y],[x+b,y],...edge,...edge.reverse().slice(1).map(([u,v])=>[2*x-u,v])]));
  }
  const tiers=p.tiers;
  for(let j=0;j<tiers;j++){
    const y=h*j/tiers+2,z=h*(j+1)/tiers-2,d=z-y;
    const c=Math.min(5,d*.18,w*.36);
    if(p.architecture==='gothic'){
      const mid=y+d*.31;
      for(const s of [-1,1]) arch(s*w*.51,y,w*.46,mid);
      arch(0,mid+1.6,w,z);
      if(p.lattice&&d>30){
        const radius=Math.min(w*.23,d*.048);
        const center=z-Math.min(w*.95,d*.22);
        for(const [x,v] of [[0,1],[-.87,-.5],[.87,-.5]]){
          const ring=m.disk(radius,x*radius,center+v*radius,24);
          bars.push(m.subtract(ring,m.inner(ring,1.1)));
        }
        for(const s of [-1,1]){
          line(s*w*.31,mid,s*w*.31,center-radius*1.6);
          line(s*w*.31,center-radius*1.6,s*radius,center-radius);
          line(s*radius,center,s*w,center+radius);
        }
      }
    }else{
      const k=['deco','pagoda'].includes(p.architecture)?1:c;
      openings.push(m.section([[-w+k,y],[w-k,y],[w,y+k],[w,z-k],[w-k,z],[-w+k,z],[-w,z-k],[-w,y+k]]));
      if(!p.lattice)continue;
      if(p.architecture==='pagoda'&&p.screen==='wave'){
        const step=w/2;
        for(let v=y;v<z;v+=step*.5){
          for(let col=-2;col<=2;col++){
            const arc=m.subtract(m.disk(step*.55,col*step,v,32),m.disk(step*.55-1.6,col*step,v,32));
            bars.push(m.intersect(arc,m.section(rect(step*1.1,step*.55,col*step,v+step*.275))));
          }
        }
      }else if(p.architecture==='pagoda'&&p.screen==='diamond'){
        const count=Math.ceil(d/w);
        for(let j=0;j<count;j++){
          const start=y+j*d/count,end=start+d/count;
          for(const s of [-1,1]){
            line(0,start-.4,s*(w+1),(start+end)/2);
            line(s*(w+1),(start+end)/2,0,end+.4);
          }
        }
      }else if(p.architecture==='pagoda'){
        for(const s of [-1,1])line(s*w*.55,y-1,s*w*.55,z+1,2);
        for(const f of [.15,.28,.72,.85])line(-w-1,y+d*f,w+1,y+d*f);
      }else if(p.architecture==='deco'){
        for(const s of [-1,1])line(s*w*.76,y-1,s*w*.76,z+1);
        for(const s of [-1,1]){
          const edge=s===1?y:z;
          const size=Math.min(d*.34,w*1.25);
          for(let i=-3;i<=3;i++){
            const angle=i*.31;
            line(0,edge-s,size*Math.sin(angle),edge+s*size*Math.cos(angle),1.7);
          }
          line(-w,edge+s*size*.45,0,edge+s*size*.18);
          line(w,edge+s*size*.45,0,edge+s*size*.18);
        }
      }else if(p.architecture==='cyber'){
        line(-w*.45,y-1,-w*.45,z+1,3);
        for(let i=1;i<=Math.floor(d/7);i++){
          line(-w-1,y+i*6,-w*.42,y+i*6-3,2.4);
        }
        line(w*.8,y,w*.8,z,1.8);
      }else{
        for(const s of [-1,1]){
          const x=s*w*.68;
          line(x,y-1,x,z+1);
          for(const dir of [-1,1]){
            const edge=dir>0?y:z;
            const size=Math.min(w*.55,d*.22);
            line(x,edge+dir*size,s*w*.21,edge+dir*size*.33);
            line(s*w*.21,edge+dir*size*.33,0,edge+dir*size*.71);
            line(x,edge+dir*size,s*w,edge+dir*size*1.3);
          }
        }
      }
    }
  }
  const voids=m.sectionUnion(openings);
  const frame=m.subtract(blank,m.slice(voids,t+1,-.5));
  const solids=[frame];
  if(bars.length)solids.push(m.slice(m.intersect(m.sectionUnion(bars),m.section(rect(2*w+1,h,0,h/2))),2));
  for(const s of [-1,1]){
    const x=s*(w+rail*.5);
    solids.push(m.slice(m.round(rail*.84,h-8,.05,x,h/2),p.architecture==='gothic'?5:2,t-.1));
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
  if(plates.length)parts.push(...single(m.slice(m.sectionUnion(plates),1.3,t+(p.architecture==='gothic'?4.9:1.9)),'Щитки',titanium));
  return parts;
}

// Vertical helical ribbons with open diamond perforations, printed from the lower hoop.
export function petalOffset(p,z){
  const t=Math.max(0,Math.min(1,(z-7)/(p.height-11)));
  return Math.min(10,(p.height-11)*.057)*Math.sin(t*Math.PI*p.tiers)**2*2/p.tiers;
}

function organic(m,p,r){
  const n=p.sides,h=p.height;
  const band=m.subtract(m.disk(r+2),m.disk(r));
  const hoop=m.slice(band,2);
  const turn=Math.min(85,24*h/r);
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
  return single(body,'Спиральный каркас',p.trim?titanium:p.body);
}

function crown(m,wasm,p,r){
  const n=p.sides,kind=p.roof;
  const pagoda=kind==='pagoda',spire=kind==='spire';
  if(p.architecture==='bio'&&kind==='flat'){
    const ring=m.subtract(m.disk(r+2),m.disk(r+.25));
    const top=m.combine([m.cylinder(r+2,1.8),m.cylinder(r+2,2,1.8,r-.1)]);
    return {roof:single(m.slice(ring,3.8),'Корона',p.body),top,z:3.8};
  }
  const rim=r+3;
  const rows=[[0,rim,r+.3],[3,rim,r+.3],[5,rim,r-1.4]];
  let z=5,b=rim;
  const levels=pagoda?2:kind==='terrace'?3:1;
  for(let i=0;i<levels;i++){
    const run=spire?b*.86:kind==='flat'?1:b*(pagoda?.32:.18);
    if(pagoda){
      for(let j=1;j<=10;j++){
        const f=j/10;
        const span=b-run*f;
        rows.push([z+run*(f+.48*f*f),span,span-3]);
      }
      z+=run*1.48;
      b-=run;
    }else{
      z+=run*(spire?1.85:1.16);
      b-=run;
      rows.push([z,b,Math.max(1,b-3)]);
    }
    z+=pagoda?7:4;
    rows.push([z,b,Math.max(1,b-3)]);
    if(pagoda&&i===0){
      b+=5;
      z+=6;
      rows.push([z,b,b-3]);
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
  const shell=m.clipped(m.combine([hollowCrown(m,wasm,rows,n),...fins]),slots);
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
  const top=m.combine([m.slice(polygon(m,b,n),2),m.loft(polygon(m,b*.64,n),spire?10:3,[.38,.38],1.98)]);
  return {roof,top,z};
}

export function lampArchitecture(m,wasm,p,clearance,foot,shade,base,seat){
  const n=p.sides,h=p.height,bio=p.architecture==='bio';
  const r=clearance+(bio?2.35:3.1);
  const lift=p.feet?6:0;
  const groups=[],view=[],exploded=[];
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
    const shoe=m.loft(m.round(19,22,3),lift,[.77,.82]);
    add(single(shoe,'Опора',titanium),s=>m.move(m.rotate(s,[0,0,angle*180/Math.PI]),
      [corner*Math.cos(angle),corner*Math.sin(angle),0]),[0,0,-13]);
  }
  add(single(base,'Основание',p.body),raise(lift),[0,0,0]);
  const bottom=lift+seat;
  if(p.winding&&p.winding!=='base'){
    const [ring,...posts]=carrier(m,p);
    const floor=bottom-.95;
    add(ring,raise(floor),[0,0,9]);
    posts.forEach((post,i)=>{
      const angle=i*tau/4;
      const place=s=>m.rotate(m.move(s,[12,0,floor+2]),[0,0,90*i]);
      add(post,place,[5*Math.cos(angle),5*Math.sin(angle),14]);
    });
  }
  if(bio){
    add(organic(m,p,clearance),raise(bottom),[-r*1.4,0,26]);
  }else{
    const face=panel(m,p,clearance);
    const pane=m.box(2*(clearance-2.1)*Math.tan(Math.PI/n)-.4,h-.4,2,0,h/2);
    for(let i=0;i<n;i++){
      const angle=i*360/n;
      const place=s=>m.rotate(m.move(m.rotate(s,[90,0,90]),[clearance,0,bottom]),[0,0,angle]);
      const insert=s=>place(m.move(s,[0,0,-2]));
      add([{solid:pane,name:'Матовая панель',color:p.accent,glow:true}],insert,
        [r*.37*Math.cos(i*tau/n),r*.37*Math.sin(i*tau/n),18]);
      add(face,place,[r*.78*Math.cos(i*tau/n),r*.78*Math.sin(i*tau/n),24]);
    }
  }
  add([{solid:foot,name:'Рассеиватель',color:p.accent,glow:true}],()=>m.move(shade,[0,0,lift]),[r*2.7,0,25]);
  const {roof,top,z}=crown(m,wasm,p,r);
  const inset=bio&&p.roof==='flat'?3.8:3+2*(bio?.65:.3)/1.7;
  const cap=bottom+h-inset;
  add(roof,raise(cap),[0,0,48]);
  add(single(top,'Навершие',p.trim?titanium:p.body),raise(cap+z),[0,0,62]);
  return {groups,view,exploded,note:(p.winding!=='base'?'Вклейте четыре стойки на кольцо LED. Для спирали используйте ленту шириной 8 мм с шагом 12 мм. ':'')+'Рассеиватель на байонете. Опоры и навершие приклейте. Секции каркаса установите в бортик и зафиксируйте короной.'};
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
