import {rect,single} from './workshop-solid.js';
import {cableY,spindleSeat,withSpindle} from './lamp-spindle.js';
import {accessoryParts,mountAccessory} from './lamp-accessories.js?v=annex-1';

const metal='#777875',edge='#a29f96',graphite='#3c3b39',dark='#252523',bronze='#79634f';
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));

// The four frame/diffuser stacks, the vent faces and the crown ribs are
// individual flat prints. Only assembly transforms put them on edge.
export function modularReferenceTower(m,p){
  const w=Math.max(52,p.bottom),r=w*.407,h=p.height,t=2,d=p.wall;
  const B=r+w*.131,heel=p.feet?w*.075:0,foot=p.feet?Math.max(15,w*.265):6;
  const deck=foot+5.25,top=deck+h,A=r+w*.096;
  const roofLow=w*.245,roofHigh=w*.159,crownTop=top+roofLow+roofHigh;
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
  // Colour-separated, broad eight-sided corner feet. The centre of each
  // face is an actual arched opening and remains clear above the tabletop.
  const cropped=(a,k)=>poly([-a+k,-a],[a-k,-a],[a,-a+k],[a,a-k],[a-k,a],[-a+k,a],[-a,a-k],[-a,-a+k]);
  if(p.feet)for(const x of [-1,1])for(const y of [-1,1]){
    const a=B-heel*.89;
    const profile=m.intersect(oct(a*x,a*y,heel*2.35,heel*2.35,1.12),cropped(B+1,3.8));
    add(m.slice(profile,heel+.75),'Основание · широкий угловой башмак '+x+' '+y,body,raise(0),0,0,-12);
  }
  const plinth=foot-heel,lean=B-r-2.8,L=Math.hypot(plinth,lean);
  const skew=Math.atan2(plinth,lean)*180/Math.PI;
  const left= -B*.70,revealTop=B*.47;
  const mouth=poly([left,-.5],[-left,-.5],[-left,L*.13],[revealTop,L*.845],[-revealTop,L*.845],[left,L*.13]);
  const insetVent=poly([-B*.59,L*.11],[B*.59,L*.11],[B*.44,L*.755],[-B*.44,L*.755]);
  const bars=repeat(8,j=>{
    const f=(j-3.5)/4.3,Y=L*.24,U=L*.66,x=f*B*.512,X=f*B*.398,half=B*.028;
    return poly([x-half,Y],[x+half,Y],[X+half,U],[X-half,U]);
  });
  const valance=poly([-B,0],[B,0],[r+2.8,L],[-r-2.8,L]);
  const lowerTie=m.slice(ring(r+2.0,2.4),1.9);
  const feed=p.wire?[m.move(m.cylinder(2.3,6.1,-.3),[0,cableY,0])]:[];
  if(p.feet)add(m.clipped(lowerTie,p.wire?[m.box(5.3,B-cableY+5,3.2,0,(B+cableY)/2+.7,-.3)]:[]),
    'Основание · внутренняя перемычка',body,raise(heel-.15),0,0,-10);
  for(let i=0;i<4;i++){
    const pose=face(i,B,heel,skew),rear=p.wire&&i===2,suffix=' '+(i+1);
    const wireSlot=oct(0,L*.31,5.25,4.75,.65);
    const corners=p.trim&&p.feet?[-1,1].map(side=>oct(side*B*.81,L*.454,B*.121,L*.461,.62)):[];
    const front=m.slice(cut(valance,p.feet?[mouth,...corners]:rear?[wireSlot]:[]),1.25,1.95);
    const back=m.slice(cut(valance,p.feet?[mouth]:rear?[wireSlot]:[]),2.02);
    add(m.combine([front,back]),'Основание · широкая скошенная рама'+suffix,p.feet?metal:graphite,pose,i,19,-9);
    if(p.feet){
      const grill=m.offset(insetVent,.6),ventHoles=rear?[wireSlot,...bars.filter((_,k)=>k<3||k>4)]:bars;
      // The grille is a second trapezoid recessed inside the structural arch.
      const slab=m.slice(cut(grill,ventHoles),2.3);
      add(slab,'Основание · глубокая решётка'+suffix,graphite,
        q=>pose(m.move(q,[0,-.8,-1.7])),i,13,-8);
      // A low dark sill spans between the gray boots, but is above the floor.
      const beam=poly([-B*.80,L*.03],[B*.80,L*.03],[B*.77,L*.15],[-B*.77,L*.15]);
      add(m.slice(beam,1.5),'Основание · тёмная нижняя кромка'+suffix,body,
        q=>pose(m.move(q,[0,0,-.63])),i,16,-11);
    }
    const ledge=oct(0,2.64,(r+3.4)*1.98,5.26,.32);
    const groove=oct(0,2.59,r*1.29,1.7,.34);
    const lip=m.combine([m.slice(ledge,1.25),m.slice(cut(ledge,[groove]),1.2,1.20)]);
    add(lip,'Основание · пояс с продольным пазом'+suffix,graphite,face(i,r+1.41,foot),i,17,-4);
  }
  const deckProfile=square(r+1.55);
  const deckSolid=m.combine([m.slice(deckProfile,5.25),m.slice(ring(r+1.50,1.15),1.25,5.1)]);
  add(spindleSeat(m,m.clipped(deckSolid,feed),5.25),'Основание · посадка стойки LED',body,raise(foot));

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
    const ribs=[],clamps=[],inlays=[];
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
      // Architectural cheek: three distinct shoulders, tapered to a vertical
      // run, and a real open triangle at the bottom of each side of the foot.
      const sketch=[[.765,.008],[1.095,.008],[1.095,.067],[1.018,.092],[1.018,.143],
        [.942,.173],[.942,.302],[.887,.326],[.865,.326],[.865,.154],[.796,.118],[.765,.066]];
      for(const flip of [false,true]){
        const outline=poly(...sketch.map(([x,y])=>P(sign*x,flip?1-y:y)));
        const portal=poly(...[[.83,.026],[1.002,.026],[1.002,.057],[.861,.085]].map(([x,y])=>P(sign*x,flip?1-y:y)));
        const armor=flip?outline:cut(outline,[portal]);
        const raised=m.inner(armor,.66);
        const outer=m.combine([m.slice(armor,3.05),m.slice(raised,1.05,3.01)]);
        add(outer,'Накладки · ступенчатый угловой выступ'+suffix+(sign<0?' Л':' П')+(flip?' верх':' низ'),
          metal,q=>pose(m.move(q,[0,0,t-.11])),i,34,flip?18:8);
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
    add(m.slice(m.sectionUnion(clamps),1.51,t-.05),'Накладки · угловые плечи и замки'+suffix,metal,pose,i,37,18);
    add(m.slice(m.sectionUnion(inlays),.63,t+1.4),'Накладки · ступени рельефа'+suffix,graphite,pose,i,40,19);
  }

  // The actual corner is clad in a saddle. Its dark channel is recessed,
  // while a silver raised pilaster fills each of the two ends of the corner.
  if(p.trim)for(let i=0;i<4;i++){
    const pos=(r+t)*Math.SQRT2-2.15,lap=face(i+.5,pos,deck);
    const profile=oct(0,h*.50,5.8,h,.55),channel=oct(0,h*.50,2.25,h*.255,.48);
    const back=m.slice(profile,1.45),front=m.slice(cut(profile,[channel]),1.78,1.41);
    add(m.combine([back,front]),'Стойка угла · утопленный средний канал '+(i+1),graphite,lap,i+.5,21,11);
    for(const flip of [false,true]){
      const points=[[-3.4,0],[3.4,0],[3.4,h*.060],[2.65,h*.082],[2.65,h*.322],
        [1.85,h*.346],[-1.85,h*.346],[-2.65,h*.322],[-2.65,h*.082],[-3.4,h*.060]];
      const form=poly(...points.map(([x,y])=>[x,flip?h-y:y]));
      const foot=oct(0,flip?h*.948:h*.052,6.46,h*.095,.7);
      const stripe=m.inner(form,.63);
      const crest=m.combine([m.slice(form,1.74),m.slice(stripe,.85,1.70),m.slice(m.intersect(foot,form),1.07,1.45)]);
      add(crest,'Накладки · объёмная угловая стойка '+(i+1)+(flip?' верх':' низ'),metal,
        q=>lap(m.move(q,[0,0,3.12])),i+.5,28,flip?23:9);
    }
  }

  // The reference has a small square pyramidal finial above a nearly
  // vertical upper grille, a pronounced step, then the broad lower slope.
  const lowerFoot=A-.76,lowerShoulder=r*.724,upperFoot=r*.623,upperHead=r*.522;
  add(m.slice(ring(A,4.0),3.7),'Крыша · чёрная обвязка карниза',body,raise(top),0,0,22);
  for(let i=0;i<4;i++){
    const shelf=oct(0,2.0,A*1.58,3.52,.38),recess=oct(0,1.94,A*1.35,1.12,.24);
    const fascia=m.combine([m.slice(shelf,.85),m.slice(cut(shelf,[recess]),.88,.82)]);
    add(fascia,'Крыша · карниз с углублённым пазом '+(i+1),metal,face(i,A-.23,top),i,19,24);
  }
  function tier(j,bottom,upper,rise,z){
    const amount=bottom-upper,length=Math.hypot(rise,amount),angle=Math.atan2(rise,amount)*180/Math.PI;
    const shell=poly([-bottom,0],[bottom,0],[upper,length],[-upper,length]);
    const lo=length*(j?.135:.145),hi=length*(j?.81:.86);
    const bCut=(bottom+(upper-bottom)*lo/length)*(j?.82:.74);
    const tCut=(bottom+(upper-bottom)*hi/length)*(j?.80:.73);
    const aperture=poly([-bCut,lo],[bCut,lo],[tCut,hi],[-tCut,hi]);
    const N=j?8:7;
    const slats=repeat(N,k=>{
      const f=(k-(N-1)/2)/(N*.51),Y=lo+.68,U=hi-.66;
      const x=f*bCut*.9-(j?0:1.75),X=f*tCut*.90+(j?0:1.5);
      const half=Math.max(.68,tCut*.58/N);
      return poly([x-half,Y],[x+half,Y],[X+half,U],[X-half,U]);
    });
    for(let i=0;i<4;i++){
      const cap=face(i,bottom,z,angle),suffix=' '+(j+1)+' · '+(i+1);
      const cutout=cut(shell,[aperture]);
      // Deeply set dark inserts, with the slits spread across the full width.
      add(m.slice(cutout,2.28),'Крыша · рама яруса'+suffix,metal,cap,i,24,30+j*13);
      add(m.slice(cut(m.offset(aperture,1.42),slats),1.55),'Крыша · глубокая вентиляционная вставка'+suffix,graphite,
        q=>cap(m.move(q,[0,0,-1.31])),i,13,28+j*13);
      if(p.trim){
        const border=m.subtract(m.offset(aperture,1.88),m.offset(aperture,.18));
        add(m.slice(border,.77,2.25),'Крыша · фаска окна'+suffix,edge,cap,i,27,31+j*13);
        const shoulder=[-1,1].map(sign=>poly([sign*(bottom+.12),0],[sign*(bottom-3.76),0],
          [sign*(upper-3.72),length],[sign*(upper+.18),length]));
        const shoulderUnion=m.sectionUnion(shoulder);
        add(m.combine([m.slice(shoulderUnion,1.34,2.16),m.slice(m.inner(shoulderUnion,.55),1.14,3.45)]),
          'Крыша · поднятые рёбра скатов'+suffix,metal,cap,i,31,33+j*13);
      }
    }
  }
  tier(0,lowerFoot,lowerShoulder,roofLow-4.1,top+3.62);
  // Broad horizontal setback of the shoulder is distinct from the upper tier.
  add(m.slice(ring(lowerShoulder+.30,4.7),2.02),'Крыша · ступень между ярусами',metal,raise(top+roofLow-.58),0,0,40);
  tier(1,upperFoot,upperHead,roofHigh-1.42,top+roofLow+1.42);
  add(m.slice(ring(upperHead+.76,2.3),1.48),'Крыша · рамка навершия',metal,raise(crownTop-.68),0,0,49);
  const peak=r*.290,finial=w*.070;
  const topCap=m.combine([m.slice(square(upperHead+.13),1.25),m.slice(square(peak),1.85,1.21),
    m.loft(square(peak),finial,[.13,.13],2.96)]);
  add(topCap,'Крыша · отдельное пирамидальное навершие',metal,raise(crownTop+.56),0,0,54);

  const surfaces=view.slice(),roofZ=crownTop+3.52+finial;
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
