import {rect,single} from './workshop-solid.js';
import {cableY,spindleSeat,withSpindle} from './lamp-spindle.js';
import {accessoryParts,mountAccessory} from './lamp-accessories.js?v=annex-1';

const gunmetal='#56595c',steel='#919296',shadow='#343537',orange='#d96d29';

// Four serviceable panel stacks, horizontally printable; only their assembly
// transforms tilt the base armor. Apertures and seating steps are real CAD.
export function cyberReferenceTower(m,p){
  const w=Math.max(52,p.bottom),r=Math.max(25,w*.405),h=p.height,d=p.wall;
  const t=1.65,flare=Math.max(7,w*.124),baseR=r+flare,foot=p.feet?Math.max(22,w*.33):8;
  const deckZ=foot+2.5,band=h*.163,main=h-band,top=deckZ+h;
  const shell=p.body,groups=[],view=[],exploded=[];
  const raise=z=>s=>m.move(s,[0,0,z]);
  const face=(i,y,z,angle=90)=>s=>m.rotate(m.move(m.rotate(s,[angle,0,0]),[0,-y,z]),[0,0,i*90]);
  const square=a=>m.section(rect(2*a,2*a));
  const clipped=(a,c)=>m.section([[-a+c,-a],[a-c,-a],[a,-a+c],[a,a-c],[a-c,a],[-a+c,a],[-a,a-c],[-a,-a+c]]);
  const oct=(x,y,W,H,C)=>{
    C=Math.min(C,W*.31,H*.34);
    const a=x-W/2,b=x+W/2,j=y-H/2,k=y+H/2;
    return m.section([[a+C,j],[b-C,j],[b,j+C],[b,k-C],[b-C,k],[a+C,k],[a,k-C],[a,j+C]]);
  };
  const beam=(a,b,width)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],f=width/(2*Math.hypot(dx,dy)),x=dy*f,y=-dx*f;
    return m.section([[a[0]+x,a[1]+y],[b[0]+x,b[1]+y],[b[0]-x,b[1]-y],[a[0]-x,a[1]-y]]);
  };
  const screw=(x,y,rad=.68)=>m.disk(rad,x,y,12);
  const cut=(outline,holes)=>m.subtract(outline,m.sectionUnion(holes));
  const frame=(outline,holes,depth,z=0)=>m.slice(holes.length?cut(outline,holes):outline,depth,z);
  function add(solid,name,color,pose=raise(0),i=0,pull=0,lift=0,glow=false){
    const printable=single(solid,name,color),part={...printable[0],solid:pose(solid),glow};
    groups.push(printable);view.push(part);
    const angle=i*Math.PI/2;
    exploded.push({...part,solid:m.move(part.solid,[pull*Math.sin(angle),-pull*Math.cos(angle),lift])});
  }
  let lightArea=0;
  // Broad black floor rail and a tapered plinth with open grille slats.
  const skirt=p.feet?Math.max(4.5,w*.072):3,soleH=2.15;
  const accessRadius=r*.72;
  const bottomRing=m.subtract(clipped(baseR,baseR*.16),clipped(accessRadius+.16,3.8));
  const circuit=p.wire?[m.box(5.4,baseR-cableY+5,skirt+1,0,(baseR+cableY)/2+.7,-.15)]:[];
  // A full-height cable notch has no horizontal ceiling to bridge.
  add(m.clipped(m.slice(bottomRing,skirt-soleH),circuit),'Основание · нижний цоколь',shell,raise(soleH));
  const flipFloor=s=>m.move(m.rotate(s,[180,0,0]),[0,0,soleH]);
  if(p.feet)for(const x of [-1,1])for(const y of [-1,1]){
    const center=baseR-6.5;
    const profile=m.intersect(oct(x*center,y*center,13.3,13.3,2.1),clipped(baseR-.12,baseR*.16));
    const ribs=Array.from({length:5},(_,i)=>m.slice(oct(x*center,y*center+(i-2)*1.59,8.2,.69,.18),.62,soleH-.46));
    const pad=m.clipped(m.slice(profile,soleH),ribs);
    add(pad,'Основание · рифлёная пятка '+(x===1?'П':'Л')+(y===1?'З':'Ф'),shadow,flipFloor,0,0,-12);
  }
  const accessProfile=clipped(accessRadius,3.8);
  const countersinks=[-1,1].flatMap(x=>[-1,1].map(y=>m.slice(screw(x*accessRadius*.77,y*accessRadius*.77,1.08),1.25,2.16)));
  const access=m.clipped(m.combine([m.slice(accessProfile,2.35),m.slice(m.inner(accessProfile,1.4),.84,2.32)]),countersinks);
  // Raised about the foot plane; isolated from the strip and accessible underneath.
  add(access,'Основание · нижняя сервисная крышка',shadow,
    s=>m.move(m.rotate(s,[180,0,0]),[0,0,soleH+2.03]),0,0,-18);
  const rise=foot-skirt,lean=baseR-r-1.6,slope=Math.hypot(rise,lean),tilt=Math.atan2(rise,lean)*180/Math.PI;
  const a=baseR*.88,b=(r+1.6)*.92;
  const baseFace=m.section([[-a,0],[a,0],[b,slope],[-b,slope]]);
  const mouth=oct(0,slope*.46,a*1.35,slope*.61,2.1);
  const vertical=Array.from({length:7},(_,j)=>oct((j-3)*a*.157,slope*.48,a*.078,slope*.42,.4));
  const horizontal=Array.from({length:3},(_,j)=>oct(0,slope*(.32+j*.145),a*(1.12-.10*j),slope*.073,.29));
  for(let i=0;i<4;i++){
    const name=String(i+1),mount=face(i,baseR,skirt,tilt),lit=i%2===0;
    // Stiff outer face and recessed black grid are made as one print.
    add(p.feet?m.combine([frame(baseFace,[mouth],2),frame(m.offset(mouth,.74),lit?vertical:horizontal,1.5)]):m.slice(baseFace,2),
      'Основание · скошенная вентиляционная панель '+name,shell,mount,i,18,-8);
    if(p.feet){
      const visor=oct(0,slope*.47,a*1.14,slope*.47,1.6);
      add(m.slice(visor,lit?d:1.15),lit?'Рассеиватель · вентиляция '+name:'Основание · тёмная вставка решётки '+name,
        lit?p.accent:shadow,face(i,baseR-2.7-(lit?d:1.15),skirt,tilt),i,10,-6,lit);
      if(p.trim){
        const trim=frame(m.offset(mouth,1.13),[m.offset(mouth,.1)],1.26,2.06);
        add(trim,'Броня · обвод вентиляции '+name,gunmetal,mount,i,24,-10);
      }
    }
    if(p.trim)for(const side of [-1,1]){
      const poly=m.section([[side*(a*.62),0],[side*(a*.98),0],[side*(b*.97),slope*.98],
        [side*(b*.60),slope],[side*(b*.66),slope*.72],[side*(a*.73),slope*.38]]);
      const recess=oct(side*a*.818,slope*.37,a*.103,slope*.35,.7);
      const shape=p.feet?m.subtract(poly,m.offset(mouth,1.22)):poly;
      const boot=m.clipped(m.slice(shape,2.65),[m.slice(recess,1.35,1.60),m.slice(screw(side*a*.86,slope*.15),1.2,1.8)]);
      add(m.move(boot,[0,0,2.08]),'Броня · угловой башмак '+name+(side<0?' Л':' П'),steel,mount,i,26,-11);
    }
  }
  // Four opaque laps fill the truncated corners of the vent panels.
  // Their outside faces bridge the front edges; the wider inside faces
  // block light without occupying a grille opening or the rear cable slot.
  const lowHalf=(baseR-a)*Math.SQRT1_2,highHalf=(r+1.6-b)*Math.SQRT1_2;
  const lowDepth=(baseR+a)*Math.SQRT1_2-.16,highDepth=(r+1.6+b)*Math.SQRT1_2-.16;
  const depth=2.15,lap=p.feet?1.48:.32;
  const lapShape=m.section([[-lowHalf+.065,-lowDepth],[lowHalf-.065,-lowDepth],
    [lowHalf+lap,-lowDepth+depth],[-lowHalf-lap,-lowDepth+depth]]);
  const corner=m.loft(lapShape,rise,[highHalf/lowHalf,highDepth/lowDepth]);
  const lay=180-Math.atan2(rise,lowDepth-highDepth)*180/Math.PI;
  const printed=m.rotate(m.move(corner,[0,lowDepth,0]),[lay,0,0]);
  const cornerLength=Math.hypot(rise,lowDepth-highDepth);
  // On the shortened plinth, chamfer the inner lip at the high edge so that
  // it expands at 45° at most when lying flat in the exported orientation.
  const clip=m.profile([[-cornerLength+.02,-.01],[1,-.01],[1,8],[-cornerLength-3.1,8]],2*(lowHalf+lap+5));
  const flat=p.feet?printed:m.intersect(printed,clip);
  for(let i=0;i<4;i++){
    const pose=s=>m.rotate(m.move(m.rotate(s,[-lay,0,0]),[0,-lowDepth,skirt]),[0,0,i*90+45]);
    add(flat,'Основание · закрытый угол '+(i+1),shadow,pose,i,21,-9);
  }
  const openings=p.feet?Array.from({length:4},(_,i)=>m.rotate(m.box(r*.73,5.4,5,0,-r*.73,-1),[0,0,i*90])):[];
  if(p.wire)openings.push(m.move(m.cylinder(2.3,4,-.3),[0,cableY,0]));
  const deck=m.clipped(m.slice(clipped(r+1.54,2.6),2.5),openings);
  add(spindleSeat(m,deck,2.5),'Основание · монтажная палуба LED',shell,raise(foot));
  add(m.slice(m.subtract(clipped(r+3.45,1.9),square(r+1.76)),2.9),'Основание · страховочный пояс',gunmetal,raise(deckZ),0,0,-3);

  // The front and rear elevations have two narrow sidelights. Adjacent
  // elevations instead pair a full-height window with a sloping inner pane.
  for(let i=0;i<4;i++){
    const front=i===0,rear=i===2,endFace=front||rear,mirror=i===3?-1:1;
    const name=String(i+1),e=r-(i%2?t+.08:.06),faceFront=r+t+.02;
    const lensOutline=endFace?[-1,1].map(side=>oct(side*e*.758,main*.527,e*.276,main*.748,2.15)):[
      oct(-.516*e*mirror,main*.535,e*.36,main*.746,2.2),
      m.section([[.12,.166],[.65,.166],[.74,.225],[.74,.707],[.12,.862]].map(([x,z])=>[x*e*mirror,z*main]))
    ];
    const slitTop=[.818,.857].map(f=>oct(0,f*main,e*.74,main*.024,.35));
    const ports=[[.297,.195],[.456,.09],[.555,.088],[.686,.164]].map(([f,v])=>oct(0,f*main,e*.60,v*main,.92));
    const holes=[...lensOutline,...(front?[...slitTop,...ports]:[])];
    const whole=oct(0,main*.5,2*e,main,Math.min(1.65,e*.065));
    lightArea+=m.sectionUnion(holes).area();
    add(frame(whole,holes,t),'Каркас · '+(front?'фасад':rear?'задник':'боковина')+' '+name,shell,face(i,r,deckZ),i,19,10);
    const rimProfiles=lensOutline.map(o=>m.offset(o,Math.min(1.65,r*.056)));
    const clearance=m.sectionUnion(rimProfiles.map(o=>m.offset(o,.11)));
    for(const [j,lens] of lensOutline.entries()){
      add(m.slice(m.offset(lens,.45),d),'Рассеиватель · вертикальное окно '+name+' / '+(j+1),p.accent,
        face(i,r-t-.19,deckZ),i,10,7,true);
      add(frame(rimProfiles[j],[m.offset(lens,.08)],1.8),'Рамка · утопленное окно '+name+' / '+(j+1),
        shadow,face(i,faceFront,deckZ),i,23,11);
    }
    if(front){
      const optical=m.sectionUnion([m.section(rect(e*.32,main*.081,0,main*.8375)),...slitTop.map(o=>m.offset(o,.56))]);
      add(m.slice(optical,d),'Рассеиватель · две статусные полосы',p.accent,face(i,r-t-.22,deckZ),i,12,7,true);
      const liner=oct(0,main*.489,e*.79,main*.574,1.6);
      const grille=m.sectionUnion([-.20,-.10,0,.10,.20].map(f=>m.section(rect(.93,main*.557,f*e,main*.49))));
      add(m.combine([m.slice(liner,1.1),m.slice(grille,1.38,1.07)]),'Каркас · глубокая решётка кассеты',
        shell,face(i,r-t-1.6,deckZ),i,10,7);
    }
    if(p.trim){
      if(front){
        const cassette=oct(0,main*.499,e*.89,main*.602,2.1);
        const boltHoles=[-1,1].flatMap(x=>[.239,.773].map(z=>screw(x*e*.333,z*main,.6)));
        add(frame(cassette,[...ports.map(o=>m.offset(o,.25))],2.42),'Броня · кассета фасада',steel,face(i,faceFront,deckZ),i,28,13);
        const orangeShape=oct(0,main*.499,e*.855,main*.584,2);
        add(frame(orangeShape,[oct(0,main*.499,e*.690,main*.507,1.65),...boltHoles],.94),
          'Накладка · оранжевый контур кассеты',orange,face(i,faceFront+2.45,deckZ),i,32,14);
      }else if(rear){
        const panel=oct(0,main*.517,e*.925,main*.641,2.25),cover=oct(0,main*.517,e*.74,main*.586,1.6);
        const ribs=[.278,.311,.344,.682,.715,.748].map(f=>oct(0,main*f,e*.46,main*.015,.49));
        const boltHoles=[-1,1].flatMap(x=>[.242,.79].map(z=>m.slice(screw(x*e*.301,z*main,.64),.8,2.72)));
        const hatch=m.clipped(m.combine([m.slice(panel,1.65),m.slice(cover,1.3,1.62)]),[...boltHoles,...ribs.map(o=>m.slice(o,1.11,2.08))]);
        add(hatch,'Каркас · задний сервисный люк',shadow,face(i,faceFront,deckZ),i,20,11);
        for(const s of [-1,1])add(m.slice(oct(s*e*.408,main*.516,e*.072,main*.526,.56),1.2),
          'Накладка · оранжевая рейка задника '+(s<0?'Л':'П'),orange,face(i,faceFront+1.68,deckZ),i,27,13);
      }
      const shoulder=m.section([[-.95,1],[.95,1],[.95,.918],[.73,.918],[.59,.881],
        [.33,.874],[.16,.906],[-.16,.906],[-.33,.874],[-.59,.881],[-.73,.918],[-.95,.918]]
        .map(([x,z])=>[x*e,z*main]));
      const gap=m.section([[-.44,.977],[.44,.977],[.25,.931],[-.25,.931]].map(([x,z])=>[x*e,z*main]));
      const bevelHoles=[-1,1].map(s=>m.section([[s*.49,.975],[s*.76,.975],[s*.61,.918]].map(([x,z])=>[x*e,z*main])));
      add(frame(m.subtract(shoulder,clearance),[gap,...bevelHoles,screw(-e*.82,main*.983,.61),screw(e*.82,main*.983,.61)],2.58),
        'Броня · воротник с треугольниками '+name,steel,face(i,faceFront,deckZ),i,22,18);
      for(const s of [-1,1]){
        const brace=m.section([[s*.33,.039],[s*.88,.039],[s*.88,.145],[s*.77,.183],[s*.65,.142],[s*.33,.068]]
          .map(([x,z])=>[x*e,z*main]));
        const inner=m.section([[s*.51,.061],[s*.80,.061],[s*.80,.131],[s*.71,.143]].map(([x,z])=>[x*e,z*main]));
        add(frame(brace,[inner],2.69),'Броня · оранжевый подкос '+name+(s<0?' Л':' П'),orange,face(i,faceFront+1.84,deckZ),i,26,10);
        const upright=oct(s*e*.894,main*.124,e*.175,main*.161,1.47);
        const inset=oct(s*e*.894,main*.123,e*.073,main*.104,.54);
        const guard=frame(m.subtract(upright,clearance),[inset],1.68);
        add(guard,'Броня · нижняя стойка '+name+(s<0?' Л':' П'),steel,face(i,faceFront,deckZ),i,24,7);
      }
    }
  }
  for(const i of [0,2])for(const side of [-1,1]){
    const post=m.box(t-.04,main-.11,t+.03,side*(r+t/2),main/2,0);
    add(post,'Каркас · угловой шов '+(i+1)+(side<0?' Л':' П'),shell,face(i,r-t-.05,deckZ),i,16,10);
  }
  // The crown is a shallow central chassis with four proud twin-window pods.
  const podZ=deckZ+main,crownR=r+1.05,podW=1.69*r;
  const ring=m.subtract(clipped(crownR,2.2),clipped(crownR-2.1,1.4));
  add(m.slice(ring,1.8),'Каркас · нижнее кольцо верхнего блока',shell,raise(podZ),0,0,24);
  for(let i=0;i<4;i++){
    const name=String(i+1);
    const body=oct(0,(band*.978+1.89)/2,2*(r-(i%2?1.9:0)),band*.978-1.89,1.23);
    const windows=[-.239,.239].map(f=>oct(f*podW,band*.51,podW*.432,band*.56,1.65));
    const markers=[-1,1].map(s=>oct(s*r*.863,band*.49,Math.min(2.1,r*.07),band*.70,.56));
    lightArea+=m.sectionUnion(windows).area()+markers[0].area()*2;
    add(frame(body,[...windows.map(w=>m.offset(w,.52)),...markers],1.7),
      'Каркас · стенка верхнего блока '+name,shell,face(i,r,podZ),i,17,26);
    const cover=oct(0,band*.5,podW,band*.93,2.4);
    const mainFrame=frame(cover,windows,6.06);
    const visor=frame(m.offset(cover,-.61),[...windows.map(w=>m.offset(w,.23)),...[-1,1].flatMap(x=>
      [.17,.82].map(z=>screw(x*podW*.455,band*z,.53)))],.92,6.02);
    // The thin face cap stops just short of the apertures: a daylight reveal
    // separates the steel bezel, the shadow wells and the front lenses.
    add(m.combine([mainFrame,visor]),'Броня · верхний световой блок '+name,gunmetal,face(i,r+1.74,podZ),i,27,34);
    for(const [j,lens] of windows.entries()){
      add(m.slice(m.offset(lens,-.095),d),'Рассеиватель · двойное окно '+name+' / '+(j+1),p.accent,
        face(i,r+7.44,podZ),i,17,29,true);
    }
    for(const [j,lens] of markers.entries())add(m.slice(m.offset(lens,.36),d),
      'Рассеиватель · угловой индикатор '+name+' / '+(j+1),p.accent,face(i,r-1.85,podZ),i,12,29,true);
    if(p.trim){
      const handleH=Math.max(6,r*.27),handleW=podW*.67;
      const shape=m.section([[-handleW*.58,0],[handleW*.58,0],[handleW*.46,handleH],[-handleW*.46,handleH]]);
      add(frame(shape,[oct(0,handleH*.53,handleW*.61,handleH*.39,.63)],2.47),
        'Крыша · наклонная скоба '+name,steel,face(i,r+3.25,top-.10,74),i,22,44);
    }
  }
  const lidPanel=clipped(crownR,3.1),hub=oct(0,0,r*.86,r*.86,3.05);
  const diagonal=[-1,1].flatMap(i=>[-1,1].map(j=>beam([i*r*.218,j*r*.218],[i*r*.715,j*r*.715],r*.25)));
  const xPlate=m.sectionUnion([hub,...diagonal]);
  const roofGrooves=[-1,1].flatMap(i=>[-1,1].map(j=>m.slice(beam([i*r*.48,j*r*.48],[i*r*.66,j*r*.66],1.08),1.18,.76)));
  const roofBolts=[-1,1].flatMap(i=>[-1,1].map(j=>m.slice(screw(i*r*.278,j*r*.278,.95),1.07,.75)));
  add(m.slice(lidPanel,2.4),'Крыша · плита',shell,raise(top),0,0,42);
  add(m.clipped(m.slice(xPlate,1.79),[...roofGrooves,...roofBolts]),'Крыша · Х-образная накладка',gunmetal,raise(top+2.42),0,0,45);
  const anchors={bottom:deckZ,cap:top,roofRadius:crownR,roofTop:top+4.16,roofX:0,baseTop:deckZ,baseRadius:baseR,face:r+1.2};
  const supports=view.slice();
  for(const item of p.accessories??[])if(item.enabled){
    const parts=accessoryParts(m,item).map(part=>item.material==='same'?part:{...part,material:item.material});
    const {place,explode}=mountAccessory(m,item,p,anchors,parts,supports);
    groups.push(parts);
    for(const part of parts){
      const solid=place(part.solid);
      view.push({...part,solid});exploded.push({...part,solid:m.move(solid,explode)});
    }
  }
  const lamp=withSpindle(m,p,{groups,view,exploded,lightArea,note:
    'Закрепите рассеиватели изнутри. Установите четыре угловые вставки между панелями цоколя. Соберите нижний пояс, каркас и верхние световые блоки; накладки установите после примерки.'},
    deckZ,top-1.1,p.wire?[0,baseR-1,2.3]:null);
  lamp.printBed=250;
  lamp.led.enclosed=true;
  lamp.led.reference='cyber';
  return lamp;
}
