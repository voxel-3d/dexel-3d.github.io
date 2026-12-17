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
  const skirt=p.feet?Math.max(4.5,w*.072):3;
  const bottomRing=m.subtract(clipped(baseR,baseR*.16),clipped(baseR-3,baseR*.13));
  const circuit=p.wire?[m.box(5.4,baseR-cableY+5,4.6,0,(baseR+cableY)/2+.7,-.15)]:[];
  add(m.clipped(m.slice(bottomRing,skirt),circuit),'Основание · нижний цоколь',shell);
  const rise=foot-skirt,lean=baseR-r-1.6,slope=Math.hypot(rise,lean),tilt=Math.atan2(rise,lean)*180/Math.PI;
  const a=baseR*.88,b=(r+1.6)*.92;
  const baseFace=m.section([[-a,0],[a,0],[b,slope],[-b,slope]]);
  const mouth=oct(0,slope*.46,a*1.35,slope*.61,2.1);
  const slots=Array.from({length:7},(_,j)=>oct((j-3)*a*.157,slope*.48,a*.078,slope*.42,.4));
  for(let i=0;i<4;i++){
    const name=String(i+1),mount=face(i,baseR,skirt,tilt);
    // Stiff outer face and recessed black grid are made as one print.
    add(p.feet?m.combine([frame(baseFace,[mouth],2),frame(m.offset(mouth,.74),slots,1.5,.45)]):m.slice(baseFace,2),
      'Основание · скошенная вентиляционная панель '+name,shell,mount,i,18,-8);
    if(p.feet){
      const visor=oct(0,slope*.47,a*1.14,slope*.47,1.6);
      add(m.slice(visor,d),'Рассеиватель · вентиляция '+name,p.accent,face(i,baseR-2.7-d,skirt,tilt),i,10,-6,true);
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
  const openings=p.feet?Array.from({length:4},(_,i)=>m.rotate(m.box(r*.73,5.4,5,0,-r*.73,-1),[0,0,i*90])):[];
  if(p.wire)openings.push(m.move(m.cylinder(2.3,4,-.3),[0,cableY,0]));
  const deck=m.clipped(m.slice(clipped(r+1.54,2.6),2.5),openings);
  add(spindleSeat(m,deck,2.5),'Основание · монтажная палуба LED',shell,raise(foot));
  add(m.slice(m.subtract(clipped(r+3.45,1.9),square(r+1.76)),2.9),'Основание · страховочный пояс',gunmetal,raise(deckZ),0,0,-3);

  // The asymmetrical large lens wraps visually around the front corner;
  // the neighboring port column is deeply inset behind a metal frame.
  for(let i=0;i<4;i++){
    const sign=i%2?-1:1,name=String(i+1),e=r-(i%2?t+.08:.06);
    const major=m.section([[.12,.15],[.59,.135],[.82,.20],[.82,.82],[.64,.92],[.13,.92],[.035,.85],[.035,.23]]
      .map(([x,z])=>[x*r*sign,z*main]));
    const auxX=-sign*r*.48,small=main*.059;
    const slitTop=oct(auxX,main*.827,r*.49,small,.58);
    const slotsLow=[oct(auxX,main*.257,r*.43,main*.177,1),
      oct(auxX,main*.441,r*.43,main*.093,.72),oct(auxX,main*.565,r*.43,main*.079,.72),
      oct(auxX,main*.699,r*.46,main*.144,1)];
    const holes=[major,slitTop,...slotsLow];
    const whole=oct(0,main*.5,2*e,main,Math.min(1.65,e*.065));
    lightArea+=m.sectionUnion(holes).area();
    add(frame(whole,holes,t),'Каркас · открытая панель '+name,shell,face(i,r,deckZ),i,19,10);
    const lens=m.offset(major,Math.min(1.07,r*.026));
    add(m.slice(lens,d),'Рассеиватель · вертикальная призма '+name,p.accent,face(i,r-t-.19,deckZ),i,10,7,true);
    // The small column is a service cassette, not four extra lamps.
    // Its back is graphite with depth behind the grille, and only the
    // status slit above the cassette transmits the main strip light.
    add(m.slice(m.offset(slitTop,.65),d),'Рассеиватель · индикатор питания '+name,p.accent,face(i,r-t-.22,deckZ),i,12,7,true);
    const liner=oct(auxX,main*.47,r*.61,main*.645,1.35);
    const lined=m.combine([m.slice(liner,1.1),m.slice(frameRibs(auxX,main,r),1.25,1.07)]);
    add(lined,'Каркас · тёмный вкладыш кассеты '+name,shell,face(i,r-t-1.6,deckZ),i,10,7);
    function frameRibs(x,H,radius){
      return m.sectionUnion([-.18,0,.18].map(f=>m.section(rect(.99,H*.592,x+f*radius,H*.46))));
    }
    const deepOutline=m.offset(major,Math.min(2.3,r*.077)),rimClearance=m.offset(deepOutline,.10);
    const faceFront=r+t+.02;
    add(frame(deepOutline,[m.offset(major,.13)],1.75),
      'Рамка · утопленное световое окно '+name,shadow,face(i,faceFront,deckZ),i,23,11);
    if(p.trim){
      const ports=oct(auxX,main*.47,r*.71,main*.64,2.2);
      const highlight=oct(auxX,main*.47,r*.59,main*.615,1.65);
      const bolts=[screw(auxX-sign*r*.274,main*.205,.58),screw(auxX+sign*r*.275,main*.737,.58)];
      add(frame(ports,[...slotsLow.map(shape=>m.offset(shape,.47)),...bolts],2.65),
        'Броня · кассета индикаторов '+name,steel,face(i,faceFront,deckZ),i,28,13);
      const trim=m.subtract(highlight,m.offset(highlight,-1.0));
      add(m.slice(trim,.87),'Накладка · кассета индикаторов '+name,orange,face(i,faceFront+2.69,deckZ),i,33,15);
      const shoulder=m.section([[-.95,1],[.96,1],[.94,.923],[.83,.878],[.64,.882],[.58,.974],
        [.10,.983],[-.07,.919],[-.23,.89],[-.93,.878]].map(([x,z])=>[x*e*sign,z*main]));
      const gap=m.section([[-.78,.975],[-.35,.975],[-.48,.93],[-.81,.924]].map(([x,z])=>[x*e*sign,z*main]));
      add(frame(m.subtract(shoulder,rimClearance),[gap,screw(-e*sign*.81,main*.982,.54),screw(e*sign*.83,main*.972,.57)],2.58),
        'Броня · плечевой воротник '+name,steel,face(i,faceFront,deckZ),i,22,18);
      const brace=m.section([[.14,.043],[.88,.043],[.87,.145],[.73,.178],[.59,.139],
        [.14,.068]].map(([x,z])=>[x*e*sign,z*main]));
      const inner=m.section([[.42,.064],[.76,.068],[.76,.127],[.66,.135]].map(([x,z])=>[x*e*sign,z*main]));
      add(frame(brace,[inner],3.05),'Броня · оранжевый подкос '+name,orange,face(i,faceFront+1.79,deckZ),i,26,10);
      for(const side of [-1,1]){
        const post=m.subtract(oct(side*e*.85,main*.084,e*.19,main*.099,1.2),rimClearance);
        add(frame(post,[oct(side*e*.85,main*.084,e*.058,main*.056,.5)],1.66),
          'Накладка · нижний упор '+name+(side<0?' Л':' П'),gunmetal,face(i,faceFront,deckZ),i,24,7);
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
    const name=String(i+1),s=i%2?-1:1;
    const body=oct(0,(band*.978+1.89)/2,2*(r-(i%2?1.9:0)),band*.978-1.89,1.23);
    const windows=[-.239,.239].map(f=>oct(f*podW,band*.51,podW*.432,band*.56,1.65));
    const marker=oct(s*r*.864,band*.49,Math.min(2.1,r*.07),band*.70,.56);
    lightArea+=m.sectionUnion(windows).area()+marker.area();
    add(frame(body,[...windows.map(w=>m.offset(w,.52)),marker],1.7),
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
    add(m.slice(m.offset(marker,.48),d),'Рассеиватель · угловой индикатор '+name,p.accent,face(i,r-1.85,podZ),i,12,29,true);
    if(p.trim){
      const handleH=Math.max(6,r*.27),handleW=podW*.67;
      const shape=m.section([[-handleW*.58,0],[handleW*.58,0],[handleW*.46,handleH],[-handleW*.46,handleH]]);
      add(frame(shape,[oct(0,handleH*.53,handleW*.61,handleH*.39,.63)],2.47),
        'Крыша · наклонная скоба '+name,steel,face(i,r+3.25,top-.10,74),i,22,44);
    }
  }
  add(m.combine([m.slice(clipped(crownR,3.1),2.35),m.slice(clipped(crownR-2.8,2.6),1.3,2.31)]),
    'Крыша · ступенчатая крышка',shell,raise(top),0,0,42);
  const anchors={bottom:deckZ,cap:top,roofRadius:crownR,roofTop:top+3.61,roofX:0,baseTop:deckZ,baseRadius:baseR,face:r+1.2};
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
    'Закрепите рассеиватели изнутри. Соберите нижний пояс, каркас и верхние световые блоки; накладки установите после примерки.'},
    deckZ,top-1.1,p.wire?[0,baseR-1,2.3]:null);
  lamp.led.enclosed=true;
  lamp.led.reference='cyber';
  return lamp;
}
