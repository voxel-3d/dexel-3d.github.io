import {single,tau} from './workshop-solid.js';

export const accessoryKinds={
  annex:['Пристройки к основанию',{buttress:'Контрфорс',turret:'Малая башенка',bay:'Боковой корпус'}],
  spire:['Шпили и навершия',{peak:'Пика',pinnacle:'Готический пинакль',mast:'Антенна'}],
  figure:['Статуэтки',{guard:'Страж',gargoyle:'Горгулья',totem:'Тотем',bust:'Бюст'}],
  block:['Инженерные блоки',{ac:'Кондиционер',duct:'Кабельный короб',sensor:'Датчик'}],
  lamp:['Мини-фонари',{lantern:'Фонарь',bulb:'Колба',spot:'Спот'}],
  grille:['Решётки и экраны',{louver:'Жалюзи',guard:'Защитный экран'}],
  trim:['Накладки и молдинги',{plate:'Гранёная накладка',molding:'Карниз',rib:'Ребро'}]
};

export function accessoryParts(m,item){
  const {kind,variant,width:w,height:h,depth:d,color}=item;
  const title=accessoryKinds[kind][1][variant];
  const base=(shape,t=d)=>m.slice(shape,t);
  const contour=points=>m.section(points.map(([x,y])=>[x*w,y*h]));
  const box=(x,y,a,b,z,t)=>m.box(a,b,t,x,y,z);
  if(kind==='annex'){
    const footprint=(x,y)=>m.round(x,y,Math.min(1.3,x*.15,y*.15));
    const foot=m.slice(footprint(w,d),Math.min(3,h*.18));
    const taper=(width,depth,z,height,topW,topD)=>m.loft(footprint(width,depth),height,[topW/width,topD/depth],z);
    const z0=Math.min(3,h*.18)-.04;
    const solids=[foot];
    if(variant==='buttress'){
      const shoulder=h*.27;
      solids.push(taper(w*.82,d*.82,z0,shoulder,w*.62,d*.64));
      solids.push(taper(w*.62,d*.64,z0+shoulder-.04,h*.50,w*.37,d*.38));
      solids.push(taper(w*.39,d*.40,z0+shoulder+h*.50-.08,h*.12,w*.09,d*.11));
    }else if(variant==='turret'){
      solids.push(taper(w*.79,d*.82,z0,h*.52,w*.65,d*.66));
      const top=z0+h*.52-.04;
      solids.push(taper(w*.65,d*.66,top,h*.31,w*.11,d*.12));
      solids.push(taper(w*.14,d*.14,top+h*.30,h*.12,w*.045,d*.047));
    }else{
      solids.push(taper(w*.88,d*.87,z0,h*.63,w*.88,d*.87));
      solids.push(taper(w*.88,d*.87,z0+h*.63-.04,h*.21,w*.57,d*.50));
    }
    return single(m.combine(solids),title,color);
  }
  if(kind==='spire'){
    const tall=h-2;
    const r=w/2;
    const pedestal=m.cylinder(r,2);
    const pin=m.cylinder(variant==='mast'?r*.27:r*.72,tall,1.98,variant==='mast'?r*.19:r*.07);
    const parts=[pedestal,pin];
    if(variant==='pinnacle'){
      parts.push(m.cylinder(r*.75,2,1.98,r*.55));
      parts.push(m.cylinder(r*.45,tall*.24,1.98,r*.3));
    }
    const solid=m.keep(m.combine(parts).warp(v=>{
      v[0]+=v[2]*Math.tan(item.lean*Math.PI/180);
    }));
    return single(solid,title,color);
  }
  if(kind==='figure'){
    const figures={
      guard:[[-.4,-.46],[.4,-.46],[.37,-.15],[.48,.13],[.3,.24],[.24,.47],[-.24,.47],[-.3,.24],[-.48,.13],[-.37,-.15]],
      gargoyle:[[-.44,-.45],[.44,-.45],[.32,-.24],[.49,.41],[.19,.25],[.13,.48],[-.13,.48],[-.19,.25],[-.49,.41],[-.32,-.24]],
      totem:[[-.47,-.46],[.47,-.46],[.31,.27],[.18,.5],[-.18,.5],[-.31,.27]],
      bust:[[-.49,-.46],[.49,-.46],[.37,-.17],[.15,-.08],[.23,.14],[.2,.42],[.07,.5],[-.15,.42],[-.22,.19],[-.15,-.08],[-.37,-.17]]
    };
    const solid=contour(figures[variant]);
    const front=m.loft(solid,d,[.71,.82]);
    const detail=m.slice(m.round(w*.28,h*.10,.6,0,h*.12),1,d-.02);
    return single(m.combine([front,detail]),title,color);
  }
  if(kind==='grille'){
    const frame=m.subtract(m.round(w,h,1),m.round(w-3,h-3,.6));
    const ribs=[base(frame)];
    const count=Math.max(1,Math.floor((h-2)/item.pitch));
    for(let i=0;i<count;i++)ribs.push(box(0,h*((i+.5)/count-.5),w-1.6,1.2,0,d));
    if(variant==='guard')ribs.push(box(0,0,1.6,h-1.3,0,d));
    return single(m.combine(ribs),title,color);
  }
  if(kind==='trim'){
    const c=variant==='rib'?.29:.12;
    const plate=contour([[-.5+c,-.5],[.5-c,-.5],[.5,-.5+c],[.5,.5-c],[.5-c,.5],[-.5+c,.5],[-.5,.5-c],[-.5,-.5+c]]);
    return single(m.loft(plate,d,[variant==='molding'?.94:.72,.8]),title,color);
  }
  if(kind==='block'){
    const backing=m.loft(m.round(w,h,1.4),d,[.87,.87]);
    const details=[backing];
    if(variant==='ac'){
      const outer=m.disk(Math.min(w,h)*.3,-w*.06,0,32);
      details.push(m.slice(m.subtract(outer,m.inner(outer,1.1)),1.25,d-.02));
      for(let j=-2;j<=2;j++) details.push(box(-w*.06,h*j*.084,w*.32,1,d-.02,.72));
      details.push(box(w*.34,0,w*.08,h*.61,d-.02,1.2));
    }else if(variant==='duct'){
      details.push(box(0,0,w*.4,h*.8,d-.02,1.5));
    }else details.push(m.cylinder(Math.min(w,h)*.19,1.8,d-.02));
    return single(m.combine(details),title,color);
  }
  const lensColor=item.light;
  const mount=m.loft(m.round(w,h,1.4),d*.48,[.91,.91]);
  const lens=variant==='bulb'?m.disk(Math.min(w,h)*.34,0,0,36)
    :variant==='spot'?m.disk(Math.min(w,h)*.27,0,0,24):m.round(w*.57,h*.65,1);
  const light=m.loft(lens,d*.52,[.65,.65],d*.48);
  return [...single(mount,title,color),{solid:light,name:'Вставка фонаря',color:lensColor,emission:lensColor}];
}

export function mountAccessory(m,item,p,anchors,parts,surfaces){
  const index=Math.max(0,Math.min(p.sides-1,item.side-1));
  if(item.kind==='annex'){
    // Sample the actual pedestal, not just the nominal body width.
    const a=(index+(item.anchor==='corner'?.5:0))*tau/p.sides;
    const normal=[Math.cos(a),Math.sin(a)],tangent=[-normal[1],normal[0]];
    const hits=[];
    for(const z of [1.1,3.2,5.7,Math.min(10,anchors.bottom)]){
      const foot=surfaces.filter(s=>/основан|цокол|поднож|опор/i.test(s.name));
      for(const part of foot){
        const from=[normal[0]*200+tangent[0]*item.offsetX,normal[1]*200+tangent[1]*item.offsetX,z];
        const into=[tangent[0]*item.offsetX,tangent[1]*item.offsetX,z];
        for(const hit of part.solid.rayCast(from,into))hits.push(hit.position[0]*normal[0]+hit.position[1]*normal[1]);
      }
    }
    const dock=hits.length?Math.max(...hits):anchors.baseRadius/(item.anchor==='corner'?Math.cos(Math.PI/p.sides):1);
    const rotate=solid=>m.rotate(solid,[0,0,90+item.turn]);
    const back=rotate(parts[0].solid).boundingBox().min[0];
    const at=dock-back+item.radial-.12;
    return {place:solid=>m.move(m.rotate(rotate(solid),[0,0,a*180/Math.PI]),
      [normal[0]*at+tangent[0]*item.offsetX,normal[1]*at+tangent[1]*item.offsetX,item.offsetZ]),
      explode:[normal[0]*24,normal[1]*24,8]};
  }

  const angle=(index+(item.anchor==='corner'?.5:0))*tau/p.sides;
  const u=[Math.cos(angle),Math.sin(angle)];
  const v=[-u[1],u[0]];
  const roof=item.zone==='roof';
  const base=item.zone==='base';
  const centered=roof&&item.anchor==='center';
  const figure=item.kind==='figure';
  const upright=centered||item.kind==='spire'||figure&&(roof||base);
  const tier=Math.min(p.tiers,item.tier);
  const level=anchors.bottom+p.height*(tier-.5)/p.tiers;
  const surface=base?anchors.baseRadius:roof?anchors.roofRadius:anchors.face;
  const radius=centered?0:surface/(item.anchor==='corner'?Math.cos(Math.PI/p.sides):1);
  const height=roof?(centered?anchors.roofTop:anchors.cap+1.5):base?(upright?anchors.baseTop:anchors.bottom-5):level;
  const x=(centered?anchors.roofX:radius*u[0])+item.offsetX*v[0];
  const y=radius*u[1]+item.offsetX*v[1];
  const angleDegrees=centered?0:angle*180/Math.PI;
  const orient=solid=>{
    if(upright&&figure)return m.rotate(m.rotate(solid,[90,0,90]),[0,0,item.turn]);
    const turned=m.rotate(solid,[0,0,item.turn]);
    return upright?turned:m.rotate(turned,[90,0,90]);
  };
  const bounds=orient(parts[0].solid).boundingBox();
  let mountRadius=radius,mountHeight=height;
  const exterior=surfaces.filter(part=>base?part.name==='Основание':
    roof?/^(Корона|Рёбра короны|Ярус крыши|Посадочный карниз|Навершие)/.test(part.name):true);
  // Sample the contact footprint so a change of window or grille does not
  // leave the stock backing plate hovering in front of the diffuser.
  if(!upright){
    const hits=[];
    for(const sy of [.15,.5,.85])for(const sz of [.15,.5,.85]){
      const tangent=item.offsetX+bounds.min[1]+(bounds.max[1]-bounds.min[1])*sy;
      const z=height+item.offsetZ+bounds.min[2]+(bounds.max[2]-bounds.min[2])*sz;
      const origin=[u[0]*(radius+120)+v[0]*tangent,u[1]*(radius+120)+v[1]*tangent,z];
      const end=[v[0]*tangent,v[1]*tangent,z];
      for(const {solid} of exterior){
        for(const hit of solid.rayCast(origin,end)){
          hits.push(hit.position[0]*u[0]+hit.position[1]*u[1]);
        }
      }
    }
    if(hits.length)mountRadius=Math.max(...hits);
  }else if(!centered&&(roof||base)){
    const hits=[];
    for(const dist of [-item.width*.2,0,item.width*.2]){
      const px=x+u[0]*item.radial+v[0]*dist,py=y+u[1]*item.radial+v[1]*dist;
      for(const {solid} of exterior)for(const hit of solid.rayCast([px,py,anchors.roofTop+10],[px,py,0])){
        hits.push(hit.position[2]);
      }
    }
    if(hits.length)mountHeight=Math.max(...hits);
  }
  const fittedRadius=mountRadius-radius+item.radial;
  const position=[x+u[0]*fittedRadius,y+u[1]*fittedRadius,mountHeight+item.offsetZ-(upright?bounds.min[2]:0)];
  const place=s=>m.move(m.rotate(orient(s),[0,0,angleDegrees]),position);
  return {place,explode:[u[0]*22,u[1]*22,roof?58:base?8:27]};
}
