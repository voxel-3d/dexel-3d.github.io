import {single} from './workshop-solid.js';
import {straightTrack,lineRoute} from './lamp-routing.js';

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
  const w=p.bottom,h=p.height,foot=p.feet?7:0,deck=foot+13;
  const groups=[],view=[],exploded=[];
  const X=t=>w*(t-.5);
  const contour=f=>m.section([[-w/2,-5],...stations.map(t=>[X(t),h*f(t)]),[w/2,-5]]);
  const body=contour(summit);
  // Cut six tapering tongues out of the opaque slope, leaving a continuous rim.
  const snowLine=[[.513,.522],[.606,.726],[.581,.618],[.65,.852],[.615,.58],
    [.666,.79],[.643,.563],[.681,.724],[.715,.586],[.696,.788],[.749,.546],
    [.72,.774],[.789,.648],[.754,.862]];
  const cap=m.section([...snowLine.map(([x,z])=>[X(x),h*z]),[X(.754),h+2],[X(.513),h+2]]);
  const window=m.intersect(cap,m.inner(body,Math.min(2.8,w*.017,h*.041)));

  // In print space the panel tenons sit entirely within the buried 5 mm
  // edge. On the deck the keys run underneath the continuous strip seats.
  function keys(base){
    return [.29,.80].map(t=>{
      const x=X(t),edge=w+20;
      const path=[[-edge,-50],[x,-50]];
      for(const y of base?[-18,1,21]:[-2.55]){
        const r=base?2.45:.88,d=base?4:2.6;
        path.push([x,y-r],[x+d,y-r-.55],[x+d,y+r+.55],[x,y+r]);
      }
      const left=m.section([...path,[x,h+50],[-edge,h+50]]);
      return [left,m.offset(left,.2)].map(s=>m.slice(s,17,-1));
    });
  }
  const plinthKeys=keys(true),panelKeys=keys(false);
  function split(solid,name,color,pose,shift,base=false,appearance={}){
    const [[a,b],[c,d]]=base?plinthKeys:panelKeys;
    const thirds=[m.intersect(solid,a),m.intersect(m.subtract(solid,b),c),m.subtract(solid,d)];
    thirds.forEach((piece,i)=>{
      const label=name+' · '+sections[i];
      groups.push(single(piece,label,color));
      const mounted={solid:pose(piece),name:label,color,...appearance};
      view.push(mounted);
      exploded.push({...mounted,solid:m.move(mounted.solid,[(i-1)*25,...shift])});
    });
  }

  const tracks=[-18,1,21],length=w-8;
  const cuts=tracks.map(y=>straightTrack(m,length,y,13));
  const panel=(shape,y,thickness,name,shift,appearance={})=>{
    split(m.slice(shape,thickness),name,appearance.glow?p.accent:p.body,
      s=>m.move(m.rotate(s,[90,0,0]),[0,y+thickness,deck]),shift,false,appearance);
  };
  for(const [y,thickness] of [[-29,3],[-10,3],[9,3+p.wall]]){
    cuts.push(m.box(w+.4,thickness+.4,5.4,0,y+thickness/2,7.8));
  }
  panel(contour(near),-29,3,'Ближние холмы',[-39,14]);
  panel(contour(distant),-10,3,'Дальние холмы',[-12,35],{ridge:'middle',deck});
  panel(m.subtract(body,window),9,3,'Склон Фудзи',[17,55],{ridge:'summit',deck});
  panel(m.inner(body,Math.min(.6,w*.006)),12,p.wall,'Рассеиватель Фудзи',[50,72],{glow:true});

  // V-grooves open towards the front; both facets print at 45 degrees.
  for(const z of [4.6,8.2]){
    cuts.push(m.profile([[-34.2,z-1],[-33.2,z],[-34.2,z+1]],w-13));
  }
  const portX=X(.42);
  const exit=p.wire?[portX,34,foot+1.5]:null;
  const led=lineRoute(length,tracks[0],deck-1.2,exit,'по трём прямым каналам'+(exit?'. Соедините отрезки через нижний кабельный паз':''));
  led.runs=tracks.map(y=>lineRoute(length,y,deck-1.2).points);
  if(exit){
    const run=35-tracks[0];
    const tunnel=m.profile([[-2,-.2],[2,-.2],[2,3],[0,5],[-2,3]],run);
    cuts.push(m.move(m.rotate(tunnel,[0,0,90]),[portX,tracks[0]+run/2,0]));
    led.cable=[];
    for(const y of tracks){
      cuts.push(m.move(m.cylinder(2.25,14,-.5),[portX,y,0]));
      led.cable.push([portX,y,foot+1.5],[portX,y,deck-1.2],[portX,y,foot+1.5]);
    }
    led.cable.push(exit);
  }
  if(foot){
    // Through-slots alongside the LEDs let reflected light reach the table.
    for(const t of [.165,.545,.89]){
      cuts.push(m.slice(m.round(w*.12,1.45,.65,X(t),-11.65),14,-.5));
    }
  }
  const bridge=m.clipped(m.slice(m.round(w+8,68,3),13),cuts);
  split(bridge,'Основание-мост',p.body,s=>m.move(s,[0,0,foot]),[0,-8],true);
  if(foot)for(const side of [-1,1]){
    const shoe=m.slice(m.round(Math.min(w*.12,11),64,2),foot);
    const name=side<0?'Опора слева':'Опора справа';
    groups.push(single(shoe,name,p.body));
    const solid=m.move(shoe,[side*(w/2+2-Math.min(w*.12,11)/2),0,0]);
    view.push({solid,name,color:p.body});
    exploded.push({solid:m.move(solid,[side*25,0,-23]),name,color:p.body});
  }
  return {groups,view,exploded,led,note:'Соедините три секции моста и каждого хребта по шипам с зазором 0,2 мм. Уложите ленту. Вставьте в пазы рассеиватель за вершиной, затем склон и оба ряда холмов. Панели печатайте плашмя.'};
}
