import {rect,single} from './workshop-solid.js';
import {cableY,spindleSeat,withSpindle} from './lamp-spindle.js';
import {accessoryParts,mountAccessory} from './lamp-accessories.js?v=annex-1';

const metal='#777875',edge='#a29f96',graphite='#3c3b39',dark='#252523',bronze='#79634f';
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));

// The four frame/diffuser stacks, the vent faces and the crown ribs are
// individual flat prints. Only assembly transforms put them on edge.
export function modularReferenceTower(m,p){
  const w=Math.max(52,p.bottom),r=w*.407,h=p.height,t=2,d=p.wall;
  const B=r+w*.112,heel=p.feet?w*.066:0,foot=p.feet?Math.max(14,w*.255):6;
  const deck=foot+3.1,top=deck+h,A=r+w*.071;
  const roofLow=w*.278,roofHigh=w*.130,crownTop=top+roofLow+roofHigh;
  const body=p.body,groups=[],view=[],exploded=[];
  const raise=z=>s=>m.move(s,[0,0,z]);
  const face=(i,y,z,angle=90)=>s=>m.rotate(m.move(m.rotate(s,[angle,0,0]),[0,-y,z]),[0,0,i*90]);
  const square=r=>m.section(rect(2*r,2*r));
  const ring=(r,k)=>m.subtract(square(r),square(r-k));
  const cut=(s,holes)=>holes.length?m.subtract(s,m.sectionUnion(holes)):s;
  const poly=(...points)=>m.section(points);
  const oct=(x,y,W,H,C)=>{
    C=Math.min(C,W*.39,H*.34);
    const a=x-W/2,b=x+W/2,j=y-H/2,k=y+H/2;
    return poly([a+C,j],[b-C,j],[b,j+C],[b,k-C],[b-C,k],[a+C,k],[a,k-C],[a,j+C]);
  };
  const border=(s,width)=>m.subtract(s,m.inner(s,width));
  const beam=(x,y,u,v,s)=>{
    const k=s/(2*Math.hypot(u-x,v-y)),a=(v-y)*k,b=(x-u)*k;
    return poly([x+a,y+b],[u+a,v+b],[u-a,v-b],[x-a,y-b]);
  };
  function add(solid,name,color,pose=raise(0),i=0,pull=0,lift=0,glow=false){
    const part=single(solid,name,color)[0],mounted={...part,solid:pose(solid),glow};
    groups.push([part]);view.push(mounted);
    const a=i*Math.PI/2;
    exploded.push({...mounted,solid:m.move(mounted.solid,[pull*Math.sin(a),-pull*Math.cos(a),lift])});
  }
  let lightArea=0;
  // Four solid corner boots with air clearance under the plinth. The
  // central valance stays raised, as in the reference.
  const cropped=(a,k)=>poly([-a+k,-a],[a-k,-a],[a,-a+k],[a,a-k],[a-k,a],[-a+k,a],[-a,a-k],[-a,-a+k]);
  if(p.feet)for(const x of [-1,1])for(const y of [-1,1]){
    const a=B-heel*.79;
    const profile=m.intersect(oct(a*x,a*y,heel*1.72,heel*1.72,.8),cropped(B+1,1.9));
    const ribs=repeat(3,j=>m.slice(oct(a*x,a*y+(j-1)*1.58,heel*.9,.61,.18),.58,heel-.46));
    const sole=m.clipped(m.slice(profile,heel),ribs);
    add(sole,'Основание · угловая пятка '+x+' '+y,body,s=>m.move(m.rotate(s,[180,0,0]),[0,0,heel]),0,0,-12);
  }
  const plinth=foot-heel,lean=B-r-1.6,L=Math.hypot(plinth,lean);
  const skew=Math.atan2(plinth,lean)*180/Math.PI;
  // Solid tapered corner substrate with a deeper, dark recessed vent on each face.
  const mouth=poly([-B*.59,L*.13],[B*.59,L*.13],[B*.45,L*.79],[-B*.45,L*.79]);
  const bars=repeat(8,j=>{
    const x=(j-3.5)*B*.11,Y=L*.24,U=L*.69,a=(U-Y)*.20;
    return poly([x-.85,Y],[x+.70,Y],[x+a+.70,U],[x+a-.85,U]);
  });
  const valance=poly([-B,0],[B,0],[r+1.6,L],[-r-1.6,L]);
  const wireSlot=oct(0,L*.29,5.1,5.2,.65);
  for(let i=0;i<4;i++){
    const pose=face(i,B,heel,skew),rear=p.wire&&i===2,suffix=' '+(i+1);
    add(m.slice(cut(valance,p.feet?[mouth]:rear?[wireSlot]:[]),t),'Основание · скошенный цоколь'+suffix,p.feet?metal:graphite,pose,i,19,-9);
    if(p.feet){
      const grill=m.offset(mouth,.57);
      add(m.slice(cut(grill,[...bars,...(rear?[wireSlot]:[])]),1.6),'Основание · утопленная решётка'+suffix,graphite,face(i,B-1.75,heel,skew),i,13,-8);
      // Louvres are black behind the real vent slots, not a second lamp.
      if(p.trim){
        const trim=m.subtract(m.offset(mouth,1.77),m.offset(mouth,.30));
        add(m.slice(trim,.75,t-.15),'Основание · обод вентиляции'+suffix,edge,pose,i,24,-10);
        const inserts=[-1,1].map(s=>oct(s*B*.79,L*.49,B*.105,L*.62,.58));
        add(m.slice(m.sectionUnion(inserts),.86,t-.15),'Основание · вставки на углах'+suffix,dark,pose,i,25,-11);
      }
    }
  }
  const bottomRing=m.slice(ring(B-.99,3.8),2.1);
  add(m.clipped(bottomRing,p.wire?[m.box(5.3,B-cableY+5,3.2,0,(B+cableY)/2+.7,-.3)]:[]),
    'Основание · нижняя обвязка',body,raise(Math.max(heel-.13,0)),0,0,-13);
  const deckProfile=square(r+3.05);
  const deckSolid=m.combine([m.slice(deckProfile,3.1),m.slice(ring(r+2.6,1.15),1.25,2.96)]);
  const feed=p.wire?[m.move(m.cylinder(2.3,4,-.3),[0,cableY,0])]:[];
  add(spindleSeat(m,m.clipped(deckSolid,feed),3.1),'Основание · посадка стойки LED',body,raise(foot));

  for(let i=0;i<4;i++){
    const suffix=' '+(i+1),f=r-(i%2?t:.10),pose=face(i,r,deck);
    const P=(x,y)=>[x*r,y*h];
    const pane=poly(P(-.28,.177),P(.28,.177),P(.555,.232),P(.555,.756),P(.26,.819),P(-.26,.819),P(-.555,.756),P(-.555,.232));
    // The side lighting channels are slim, and the four X wedges continue
    // around a dark central clasp without crossing the long diffuser.
    const windows=[pane];
    for(const s of [-1,1]){
      const cp=(...pts)=>poly(...pts.map(([x,y])=>P(x*s,y)));
      windows.push(cp([.63,.285],[.71,.283],[.71,.706],[.63,.704]));
      for(const flip of [false,true]){
        const end=(...pts)=>cp(...pts.map(([x,y])=>[x,flip?1-y:y]));
        windows.push(end([.15,.048],[.64,.048],[.35,.116]),end([.69,.062],[.70,.199],[.43,.132]));
      }
    }
    const silhouette=poly([-f,0],[f,0],[f,h],[-f,h]);
    lightArea+=m.sectionUnion(windows).area();
    add(m.slice(cut(silhouette,windows),t),'Каркас · панель'+suffix,body,pose,i,24,13);
    const inset=oct(0,h/2,r*1.56,h-.95,1.15);
    add(m.slice(inset,d),'Рассеиватель · матовая вставка'+suffix,p.accent,face(i,r-d-.2,deck),i,12,10,true);
    if(!p.trim)continue;
    const trace=m.subtract(m.offset(pane,1.46),m.offset(pane,.20));
    const hair=m.subtract(m.offset(pane,2.11),m.offset(pane,1.48));
    const ribs=[],details=[],clamps=[],inlays=[];
    for(const sign of [-1,1]){
      const line=(x,y,u,v,s)=>beam(...P(sign*x,y),...P(sign*u,v),s);
      ribs.push(line(.756,.026,.756,.974,2.27));
      for(const y of [.329,.487,.650]){
        ribs.push(line(.54,y,.76,y,1.40),line(.54,y+.016,.76,y+.016,1.1));
      }
      for(const flip of [false,true]){
        const Y=v=>flip?1-v:v;
        ribs.push(line(.12,Y(.078),.73,Y(.210),2.04),
          line(.70,Y(.035),.25,Y(.174),2.16));
      }
      // Stepped extruded shoulder rails interrupt the straight corner posts.
      const rail=(x,y)=>P(sign*x,y);
      const points=[[.75,0],[1.045,0],[1.045,.076],[.961,.104],[.961,.169],
        [.849,.211],[.849,.265],[.790,.265],[.790,.204],[.907,.155],[.907,.087],[.789,.049]];
      for(const flip of [false,true]){
        const plate=poly(...points.map(([x,y])=>rail(x,flip?1-y:y)));
        details.push(plate);
        inlays.push(m.inner(plate,.55));
      }
    }
    for(const flip of [false,true]){
      const points=[[-.26,.012],[.26,.012],[.205,.068],[.108,.091],[.098,.159],[-.098,.159],[-.108,.091],[-.205,.068]];
      const clasp=poly(...points.map(([x,y])=>P(x,flip?1-y:y)));
      clamps.push(clasp);
      const spine=[[-.163,.015],[.163,.015],[.132,.061],[.057,.083],[.055,.140],[-.055,.140],[-.057,.083],[-.132,.061]];
      inlays.push(poly(...spine.map(([x,y])=>P(x,flip?1-y:y))));
    }
    add(m.slice(m.sectionUnion([hair,...ribs]),1.2,t-.04),'Накладки · рёбра и крестовины'+suffix,metal,pose,i,31,16);
    add(m.slice(trace,1.44,t+.12),'Накладки · тонкий кант окна'+suffix,bronze,pose,i,34,17);
    add(m.slice(m.sectionUnion([...details,...clamps]),1.51,t-.05),'Накладки · угловые плечи и замки'+suffix,metal,pose,i,37,18);
    add(m.slice(m.sectionUnion(inlays),.63,t+1.4),'Накладки · ступени рельефа'+suffix,graphite,pose,i,40,19);
  }

  // A true 45-degree overlap rail wraps the seam between the two panels.
  if(p.trim)for(let i=0;i<4;i++){
    const profile=poly([-2.8,0],[2.8,0],[3.3,h*.17],[2.1,h*.239],[2.1,h*.77],
      [3.3,h*.836],[2.8,h],[-2.8,h],[-3.3,h*.836],[-2.1,h*.77],[-2.1,h*.239],[-3.3,h*.17]);
    const lap=face(i+.5,(r+t)*Math.SQRT2-2.2,deck);
    add(m.slice(profile,2.12),'Стойка угла '+(i+1),graphite,lap,i+.5,21,11);
    for(const k of [0,1]){
      const yy=k?h*.875:h*.125;
      add(m.slice(oct(0,yy,5.02,h*.179,1.6),.84,2.08),'Накладки · ребро угла '+(i+1)+' · '+(k+1),metal,lap,i+.5,27,13);
    }
  }

  const cornice=m.combine([m.slice(ring(A,4.2),2.55),m.slice(ring(A-.65,2.68),1.85,2.48)]);
  add(cornice,'Крыша · карниз',body,raise(top),0,0,23);
  const tier=function(j,bottom,upper,rise,z){
    const amount=bottom-upper,length=Math.hypot(rise,amount),angle=Math.atan2(rise,amount)*180/Math.PI;
    const shell=poly([-bottom,0],[bottom,0],[upper,length],[-upper,length]);
    const aperture=poly([-bottom*.75,length*.17],[bottom*.75,length*.17],[upper*.74,length*.82],[-upper*.74,length*.82]);
    const N=j?6:8,side=upper*.58;
    const slats=repeat(N,k=>{
      const x=(k-(N-1)/2)*side*2/N,lean=j?0:length*.18,W=side*1.13/N;
      return poly([x-W/2,length*.23],[x+W/2,length*.23],[x+W/2+lean,length*.77],[x-W/2+lean,length*.77]);
    });
    for(let i=0;i<4;i++){
      const cap=face(i,bottom,z,angle),suffix=' '+(j+1)+' · '+(i+1);
      add(m.slice(cut(shell,[aperture]),1.8),'Крыша · рама яруса'+suffix,metal,cap,i,24,30+j*13);
      add(m.slice(cut(m.offset(aperture,.56),slats),1.55),'Крыша · вентиляционная вставка'+suffix,graphite,face(i,bottom-1.5,z,angle),i,13,28+j*13);
      if(p.trim){
        add(m.slice(m.subtract(m.offset(aperture,1.48),m.offset(aperture,.30)),.88,1.75),'Крыша · обод решётки'+suffix,edge,cap,i,27,31+j*13);
        const shoulder=[-1,1].map(sign=>poly([sign*(bottom-1),.01],
          [sign*(bottom-3.55),.01],[sign*(upper-2.68),length-.01],[sign*(upper-.5),length-.01]));
        add(m.slice(m.sectionUnion(shoulder),1.25,1.77),'Крыша · ребро ската'+suffix,edge,cap,i,31,33+j*13);
      }
    }
  };
  tier(0,A-.6,r*.67,roofLow-3.62,top+3.62);
  add(m.slice(ring(r*.71,2.1),1.72),'Крыша · пояс второго яруса',metal,raise(top+roofLow-.2),0,0,40);
  tier(1,r*.676,r*.57,roofHigh-1.24,top+roofLow+1.24);
  // Last tier meets the cap at a raised square shoulder; a flat ring
  // prints face-down and keeps all four faces aligned during assembly.
  if(p.trim)add(m.slice(ring(r*.622,1.92),1.47),'Крыша · рамка навершия',edge,raise(crownTop-.95),0,0,49);
  const topCap=m.combine([m.slice(square(r*.59),1.8),m.loft(square(r*.55),w*.079,[.48,.48],1.7)]);
  add(topCap,'Крыша · скошенная верхушка',metal,raise(crownTop-.05),0,0,54);

  const surfaces=view.slice(),roofZ=crownTop+1.65+w*.079;
  const anchors={bottom:deck,cap:top,roofRadius:A,roofTop:roofZ,roofX:0,baseTop:deck,baseRadius:B,face:r+2};
  for(const item of p.accessories??[])if(item.enabled){
    const parts=accessoryParts(m,item).map(part=>item.material==='same'?part:{...part,material:item.material});
    const {place,explode}=mountAccessory(m,item,p,anchors,parts,surfaces);
    groups.push(parts);
    for(const part of parts){
      const solid=place(part.solid);
      view.push({...part,solid});exploded.push({...part,solid:m.move(solid,explode)});
    }
  }
  const model=withSpindle(m,p,{groups,view,exploded,lightArea,printBed:250,
    note:'Печатайте панели и накладки плашмя. Вклейте рассеиватели изнутри; крышу соберите отдельно и посадите на карниз.'},
    deck,top-4,p.wire?[0,B,heel+plinth*.32]:null);
  model.led.reference='modular';model.led.enclosed=true;
  return model;
}
