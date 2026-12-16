import {needsJoint} from './lamp-plates.js';
import {single} from './workshop-solid.js';
import {lineRoute,tiltedTrack} from './lamp-routing.js?v=aim-1';

// Shape-preserving cubic Hermite interpolation. Flat tangents at each
// turning point keep the crater and the low foothills free of overshoot.
function ridge(knots){
  const slopes=knots.slice(1).map(([x,y],i)=>(y-knots[i][1])/(x-knots[i][0]));
  const tangent=knots.map((_,i)=>{
    const a=slopes[i-1]??slopes[0],b=slopes[i]??a;
    return a*b>0?2*a*b/(a+b):0;
  });
  return x=>{
    let i=0;
    while(i<knots.length-2&&knots[i+1][0]<x)i++;
    const [u,a]=knots[i],[v,b]=knots[i+1],t=(x-u)/(v-u);
    return a+(b-a)*t*t*(3-2*t)+(v-u)*t*(1-t)*((1-t)*tangent[i]-t*tangent[i+1]);
  };
}

const summit=ridge([[0,.035],[.08,.14],[.17,.264],[.21,.25],[.28,.306],[.32,.34],
  [.37,.413],[.402,.403],[.46,.502],[.48,.5],[.55,.65],[.606,.826],[.653,1],
  [.668,.982],[.682,.997],[.695,.98],[.71,.988],[.748,.868],[.835,.595],[.93,.32],[.99,.209],[1,.111]]);
const distant=ridge([[0,.018],[.16,.085],[.30,.122],[.37,.185],[.424,.253],[.475,.374],
  [.514,.402],[.545,.449],[.612,.375],[.66,.431],[.726,.493],[.807,.31],[.885,.224],[.952,.109],[1,.042]]);
const near=ridge([[0,.012],[.07,.024],[.196,.158],[.263,.224],[.34,.116],[.406,.056],
  [.477,.091],[.566,.233],[.621,.285],[.708,.165],[.777,.064],[.821,.026],[.87,.054],[.964,.014],[1,.009]]);

const stations=Array.from({length:321},(_,i)=>i/320);
const sections=['левая','центр','правая'];

// All three layers share one world-space height map in the preview.
export function fujiRelief(layer,x){
  return layer==='summit'?[distant(x),summit(x)]:[near(x),distant(x)];
}

export function fujiLamp(m,p){
  const w=p.bottom,h=p.height,foot=p.feet?5.5:0;
  const thickness=6.4,deck=foot+thickness,halfDepth=23;
  const groups=[],view=[],exploded=[];
  const X=t=>w*(t-.5);
  const contour=f=>m.section([[-w/2,-5],...stations.map(t=>[X(t),h*f(t)]),[w/2,-5]]);
  const body=contour(summit);
  // Cut six tapering tongues out of the opaque slope, leaving a continuous rim.
  const snowLine=[[.513,.522],[.606,.726],[.581,.618],[.65,.852],[.615,.58],
    [.666,.79],[.643,.563],[.681,.724],[.715,.586],[.696,.788],[.749,.546],
    [.72,.774],[.789,.648],[.754,.862]];
  const cap=m.section([...snowLine.map(([x,z])=>[X(x),h*z]),[X(.754),h+2],[X(.513),h+2]]);
  const window=m.intersect(cap,m.inner(body,2.8));

  // In print space the panel tenons sit entirely within the buried 5 mm
  // edge. The two deck keys flank the light well and leave its floor flat.
  function keys(base,sealed=false){
    return [.29,.80].map(t=>{
      const x=X(t),edge=w+20;
      const path=[[-edge,-50],[x,-50]];
      for(const y of base?[-14,17]:[-2.55]){
        const r=base?2.45:.88,d=base?4:2.6;
        path.push([x,y-r],[x+d,y-r-.55],[x+d,y+r+.55],[x,y+r]);
      }
      const left=m.section([...path,[x,h+50],[-edge,h+50]]);
      // Keep clearance on the buried tenon, butt the optical surfaces flush.
      const clearance=m.offset(left,.2);
      const socket=sealed?m.sectionUnion([left,m.intersect(clearance,m.section([
        [-edge,-10],[edge,-10],[edge,-.5],[-edge,-.5]]))]):clearance;
      return [left,socket].map(s=>m.slice(s,34,-1));
    });
  }
  let plinthKeys,panelKeys;
  function split(solid,name,color,pose,shift,base=false,appearance={}){
    // Keep an intact sheet whenever the shared packer can lay it flat
    // or diagonally. Only oversized sheets need the keyed modules.
    let pieces=[solid];
    if(needsJoint(solid)){
      const [[a,b],[c,d]]=base?(plinthKeys??=keys(true)):(panelKeys??=keys(false,true));
      pieces=[m.intersect(solid,a),m.intersect(m.subtract(solid,b),c),m.subtract(solid,d)];
    }
    // Remove coincident end faces at closed optical seams in assembly
    // only. Keep the actual socket clearance and the separate print meshes.
    if(!base) view.push({solid:pose(m.combine(pieces)),name,color,...appearance});
    pieces.forEach((piece,i)=>{
      const label=pieces.length===1?name:name+' · '+sections[i];
      groups.push(single(piece,label,color));
      const mounted={solid:pose(piece),name:label,color,...appearance};
      if(base) view.push(mounted);
      exploded.push({...mounted,solid:m.move(mounted.solid,[(i-(pieces.length-1)/2)*25,...shift])});
    });
  }

  // Cut the raceway in the full deck before sectioning. The two mating
  // edges therefore share the same 12 x 5 mm unobstructed cross-section.
  const length=w-10,channel=12,recess=5,floor=thickness-recess;
  const cuts=[m.box(length,channel,recess+.2,0,0,floor)];
  // Stack the masks directly against the opal sheet. Only the closed
  // cavity behind that sheet communicates with the strip.
  const face=-10,back=12,skin=1;
  for(const [y,width] of [[face-3*skin,3*skin+p.wall],[back,skin]]){
    cuts.push(m.box(w+.4,width+.4,5.4,0,y+width/2,thickness-5.2));
  }
  const stand=y=>s=>m.move(m.rotate(s,[90,0,0]),[0,y,deck]);
  const panel=(shape,y,name,shift,appearance={})=>{
    split(m.slice(shape,skin),name,p.body,stand(y+skin),shift,false,appearance);
  };
  // Follow each foreground ridge with a narrow illuminated slit. Leave
  // solid webs at the three module boundaries so no islands detach.
  const spans=[[0,.29],[.29,.80],[.80,1]];
  function slit(f,divided){
    // Ease the aperture into each structural web without thinning the
    // web itself. Unsplit masks need no interruption at the module lines.
    const runs=divided?spans:[[0,1]];
    return m.sectionUnion(runs.map(([a,b])=>{
      const start=a+2/w,end=b-2/w;
      const samples=[start,...stations.filter(t=>t>start&&t<end),end];
      const edges=samples.map(t=>{
        const u=Math.min(1,w*Math.min(t-start,end-t)/6);
        const width=.85+(Math.min(3,h*.032)-.85)*u*u*(3-2*u);
        return [X(t),h*f(t),width];
      });
      return m.section([...edges.map(([x,z])=>[x,z]),
        ...edges.reverse().map(([x,z,width])=>[x,z+width])]);
    }));
  }
  const hills=contour(distant);
  const divided=needsJoint(m.slice(body,skin));
  const low=m.intersect(slit(near,divided),m.inner(hills,1.3));
  const high=slit(distant,divided);
  const apertures=m.intersect(m.sectionUnion([low,high]),m.inner(body,2.4));
  panel(contour(near),face-3*skin,'Ближние холмы',[-45,14]);
  panel(m.subtract(hills,low),face-2*skin,
    'Дальние холмы',[-23,35],{ridge:'middle',deck});
  panel(m.subtract(body,m.sectionUnion([window,apertures])),face-skin,
    'Склон Фудзи',[0,55],{ridge:'summit',deck});

  // Print the opaque back flat, with the continuous top and side return
  // growing upwards. The diffuser nests under the return with 0.2 mm play.
  const above=m.round(w+2,h+2,0,0,h/2+1);
  const rim=m.intersect(above,m.subtract(body,m.inner(body,1.2)));
  const cover=m.combine([m.slice(body,skin),m.slice(rim,back-face+.1,skin-.1)]);
  const glass=m.subtract(body,m.offset(rim,.2));
  split(m.slice(glass,p.wall),'Матовый рассеиватель',p.accent,stand(face+p.wall),
    [25,72],false,{glow:true});
  split(cover,'Светозащитный кожух',p.body,stand(back+skin),[62,88]);

  // Keep the cable alongside the left end of the panels. Only the supply
  // lead changes direction; the adhesive LED strip stays straight.
  const portX=-w/2-3;
  const exit=p.wire?[portX,halfDepth,foot+floor+1.5]:null;
  const sectionsCount=Math.ceil(length/123),sectionLength=length/sectionsCount;
  let led;
  for(let i=0;i<sectionsCount;i++){
    const wedge=tiltedTrack(m,sectionLength-.12,0,foot+floor,35);
    const x=-length/2+sectionLength*(i+.5),name='Держатель LED · наклон к склону '+(i+1);
    groups.push(single(wedge.solid,name,p.body));
    const mounted={solid:m.move(wedge.solid,[x,0,0]),name,color:p.body};
    view.push(mounted);exploded.push({...mounted,solid:m.move(mounted.solid,[0,0,10])});
    if(i===0){
      led=lineRoute(length,wedge.y,wedge.z,exit,'по наклонной площадке, диодами к склону');
      led.direction=wedge.direction;
    }
  }
  led.width=channel;
  led.depth=recess;
  if(exit){
    cuts.push(m.box(10,4.6,recess+.2,portX+3,0,floor),
      m.box(4.6,halfDepth+3,recess+.2,portX,halfDepth/2-1,floor));
    led.cable=[led.points[0],[portX,0,exit[2]],exit];
    // Close the only remaining upward opening outside the hood after wiring.
    const lid=m.slice(m.round(6,halfDepth+4,.6,portX,(halfDepth-4)/2),1.2);
    const name='Крышка кабельного канала';
    groups.push(single(lid,name,p.body));
    view.push({solid:m.move(lid,[0,0,deck]),name,color:p.body});
    exploded.push({solid:m.move(lid,[-36,0,deck+18]),name,color:p.body});
  }

  for(const z of [2,4.4]){
    cuts.push(m.profile([[-halfDepth-.2,z-.85],[-halfDepth+.65,z],[-halfDepth-.2,z+.85]],w-13));
  }
  if(foot){
    for(const t of [.165,.545,.89]){
      cuts.push(m.slice(m.round(w*.12,1.3,.55,X(t),-5.8),thickness+1,-.5));
    }
  }
  // Keep the 1.2 mm floor, channel lips and vertical seam lands.
  for(const [y,span] of [[-18,5],[9,3.4],[17.9,6.6]]){
    cuts.push(m.slice(m.round(w-10,span,.7,0,y),thickness,1.2));
  }
  const bridge=m.clipped(m.slice(m.round(w+13,halfDepth*2,2),thickness),cuts);
  split(bridge,'Основание-мост',p.body,s=>m.move(s,[0,0,foot]),[0,-8],true);
  if(foot)for(const side of [-1,1]){
    const shoe=m.slice(m.round(Math.min(w*.12,11),halfDepth*2-4,2),foot);
    const name=side<0?'Опора слева':'Опора справа';
    groups.push(single(shoe,name,p.body));
    const solid=m.move(shoe,[side*(w/2+5-Math.min(w*.12,11)/2),0,0]);
    view.push({solid,name,color:p.body});
    exploded.push({solid:m.move(solid,[side*25,0,-23]),name,color:p.body});
  }
  return {groups,view,exploded,led,note:'Печатайте панели плашмя. '+(plinthKeys||panelKeys?'Состыкуйте разрезанные детали по шипам с зазором 0,2 мм. ':'')+'Проклейте швы кожуха изнутри и оклейте заднюю стенку белой матовой светоотражающей плёнкой до вершины. Состыкуйте наклонные площадки, уложите ленту диодами к склону, вставьте кожух, матовый рассеиватель под кромку, склон и оба ряда холмов.'+(exit?' Выведите провод назад и приклейте крышку канала.':'')};
}
