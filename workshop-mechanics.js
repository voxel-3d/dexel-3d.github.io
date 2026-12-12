import {circle,rect,single,tau} from './workshop-solid.js';

// Seeded depth-first search creates a spanning tree on the cylindrical grid.
export function mazeGraph(columns,rows,seed){
  let state=seed>>>0;
  const random=()=>{
    state^=state<<13;state^=state>>>17;state^=state<<5;
    return (state>>>0)/4294967296;
  };
  const id=(x,y)=>y*columns+(x+columns)%columns;
  const marked=new Set([0]), stack=[0], edges=[], distance=[0];
  while(stack.length){
    const from=stack.at(-1),x=from%columns,y=Math.floor(from/columns);
    const adjacent=[id(x-1,y),id(x+1,y),...(y?[id(x,y-1)]:[]),...(y+1<rows?[id(x,y+1)]:[])]
      .filter(node=>!marked.has(node));
    if(!adjacent.length){stack.pop();continue;}
    const to=adjacent[Math.floor(random()*adjacent.length)];
    edges.push([from,to]);
    marked.add(to);
    distance[to]=distance[from]+1;
    stack.push(to);
  }
  const bottom=Array.from({length:columns},(_,i)=>id(i,rows-1));
  const finish=bottom.reduce((best,node)=>distance[node]>distance[best]?node:best);
  return {edges,finish,distance:distance[finish]};
}

export function maze(m,p){
  const r=p.diameter/2,h=p.height, rows=p.complexity;
  const columns=Math.max(9,Math.floor(tau*r/10.5));
  const pitch=Math.min(6.6,(h-12)/rows);
  if(pitch<5.35) throw new Error('Для этой сложности увеличьте высоту минимум до '+Math.ceil(rows*5.35+12)+' мм.');
  const d=1.44+p.fit,half=1.14+p.fit, wall=2.8;
  const angle=i=>(i%columns)*360/columns;
  const level=i=>h-3.1-Math.floor(i/columns)*pitch;
  const graph=mazeGraph(columns,rows,p.seed);
  const cuts=[];
  const gate=(a,from,to,span=half)=>{
    const inner=r-d,outer=r+.95;
    const slot=m.profile([[inner,from],[outer,from],[outer,to+outer-inner],[inner,to]],span*2);
    cuts.push(m.rotate(slot,[0,0,a-90]));
  };
  for(const [a,b] of graph.edges){
    const z=level(a);
    if(z!==level(b)){
      gate(angle(a),Math.min(z,level(b))-half,Math.max(z,level(b))+half);
    }else{
      const width=360/columns,first=(b-a+columns)%columns===1?angle(a):angle(b);
      const slice=m.revolve([[r-d,z-half],[r+.7,z-half],[r+.7,z+half+d+.7],[r-d,z+half]],width+2.4);
      cuts.push(m.rotate(slice,[0,0,first-1.2]));
    }
  }
  gate(0,level(0)-half,h+.15);
  gate(angle(graph.finish),level(graph.finish)-2.5,level(graph.finish)+half,half+.15);
  const vessel=m.clipped(m.cylinder(r,h),[m.cylinder(r-wall,h,2.1),...cuts]);

  // The sleeve prints closed-side down. Its 45° ramp supports the integral pin.
  const clearance=r+p.fit,capHeight=(rows-1)*pitch+11.2,pinZ=capHeight-2.6;
  const shell=m.clipped(m.cylinder(clearance+1.9,capHeight),[m.cylinder(clearance,capHeight,2)]);
  const pin=m.profile([[clearance+.42,pinZ-2.1],[clearance+.42,pinZ+.78],
    [clearance-1.26,pinZ+.78],[clearance-1.26,pinZ-.42]],1.95);
  const cap=m.combine([shell,pin]);
  const inPlace=solid=>m.move(m.rotate(m.rotate(solid,[180,0,0]),[0,0,90]),[0,0,level(0)+pinZ]);
  const view=[...single(vessel,'Контейнер',p.body),
    {solid:inPlace(shell),name:'Прозрачная крышка',color:p.accent,opacity:.23},
    ...single(inPlace(pin),'Пин-ползунок',p.accent)];
  return {groups:[single(vessel,'Контейнер с лабиринтом',p.body),single(cap,'Крышка с пином',p.accent)],view,
    note:'Seed '+p.seed+' · '+columns+' × '+rows+' · путь до нижнего тупика: '+graph.distance+' переходов.'};
}

const section=(m,d,square)=>square?m.round(d,d,Math.min(1,d*.12)):m.disk(d/2);

export function tube(m,p){
  const d=p.diameter,bore=p.bore,t=p.wall, fit=p.fit, len=p.reach, square=p.section==='square';
  if(bore>=d-.7) throw new Error('Внутренний диаметр должен быть меньше наружного минимум на 0,7 мм.');
  const insert=bore-fit*2;
  if(insert<=t*2+2) throw new Error('Для этого прохода уменьшите толщину стенки или увеличьте диаметр.');
  if(p.style==='plug'){
    const face=m.slice(section(m,d+.8,square),t);
    const cap=p.cap==='flat'?face:p.cap==='bevel'?
      m.combine([face,m.loft(section(m,d+.8,square),1.2,[1-2/(d+.8),1-2/(d+.8)],t-.05)]):
      m.combine([face,square?m.loft(section(m,d+.4,true),1.8,[.8,.8],t-.05):
        m.revolve([[0,t-.05],...Array.from({length:25},(_,i)=>{
          const a=i*Math.PI/48;
          return [(d+.35)/2*Math.cos(a),t-.05+2.55*Math.sin(a)];
        }),[0,t+2.5]])]);
    const barrel=section(m,insert,square);
    const hollow=m.subtract(barrel,m.inner(barrel,t));
    const sleeve=m.slice(hollow,len,t-.04);
    const ribs=Array.from({length:p.ribs},(_,i)=>{
      const r=insert/2, z=t+len;
      const shape=[[r-.25,t],[r+.03,t+.6],[r+Math.min(.48,fit+.10),t+1.65],
        [r+Math.min(.48,fit+.10),z-2],[r-.25,z-.15]];
      const fin=m.profile(shape,1.35);
      if(!square) return m.rotate(fin,[0,0,i*360/p.ribs]);
      const side=i%4,count=Math.ceil((p.ribs-side)/4);
      const shift=((Math.floor(i/4)+.5)/count-.5)*insert*.61;
      return m.rotate(m.move(fin,[shift,0,0]),[0,0,side*90]);
    });
    const body=m.combine([cap,sleeve,...ribs]);
    return {groups:[single(body,'Полая заглушка',p.body)],
      note:'Посадочные рёбра выступают в зазор; испытайте короткий образец на своей трубе.'};
  }
  if(p.style==='clip'){
    const outside=section(m,d+2*t,square), inside=section(m,d+2*fit,square);
    const mouth=m.section(rect(d*.65,d,0,d*.5));
    const clip=m.subtract(outside,m.sectionUnion([inside,mouth]));
    const wings=m.round(d+19,7,2,0,-d*.43);
    const mounting=m.sectionUnion([-1,1].map(s=>m.disk(2,s*(d/2+5.9),-d*.43)));
    const shape=m.subtract(m.sectionUnion([clip,m.subtract(wings,inside)]),mounting);
    return {groups:[single(m.slice(shape,Math.max(6,t*3)),'Монтажная клипса',p.body)]};
  }

  // Upright full-section spigots and an open two-piece junction.
  // Square flanges slide into captive side slots before the lid is screwed on.
  const ports=p.style==='elbow'?[0,90]:p.style==='tee'?[0,90,180]:[0,90,180,270];
  const flange=insert+2*t, span=flange+2.6+t, depth=flange+t*2+.6;
  const bodySide=m.round(span,span,1.3);
  const throat=section(m,insert,square);
  const hole=m.inner(throat,t);
  const frontPort=m.clipped(m.combine([m.slice(m.round(flange,flange,1.2),t),m.slice(throat,len,t-.04)]),
    [m.slice(hole,len+t+.5,-.15)]);
  const shell=m.clipped(m.slice(bodySide,depth),[m.slice(m.inner(bodySide,t),depth,t)]);
  const z=t+flange/2+.24, clearance=flange+fit*2;
  const localCuts=[
    m.box(t*3,insert+.35,depth,span/2,0,z-(insert+.35)/2),
    m.box(t+fit,clearance,depth,span/2-t*.66,0,z-clearance/2)
  ];
  const rotate=(solid,deg)=>m.rotate(solid,[0,0,deg]);
  const openings=ports.flatMap(deg=>localCuts.map(cut=>rotate(cut,deg)));
  const screws=latticeCorners(span).map(([x,y])=>m.move(m.cylinder(1.35,depth+.2,-.08),[x,y,0]));
  const bosses=latticeCorners(span).map(([x,y])=>m.move(m.cylinder(2.55,depth),[x,y,0]));
  const half=m.clipped(m.combine([shell,...bosses]),[...openings,...screws]);
  const lid=m.clipped(m.slice(bodySide,t),screws);
  const position=(solid,deg)=>m.rotate(m.move(m.rotate(solid,[0,90,0]),[span/2-t*1.16,0,z]),[0,0,deg]);
  const view=[...single(half,'Открытая камера',p.body),...single(m.move(lid,[0,0,depth]),'Крышка',p.body),
    ...ports.flatMap((deg,i)=>single(position(frontPort,deg),'Патрубок '+(i+1),p.accent))];
  return {groups:[single(half,'Открытая камера',p.body),single(lid,'Крышка камеры',p.body),
    ...ports.map((deg,i)=>single(frontPort,'Посадка '+(i+1),p.accent))],view,
    note:'Вставьте полые патрубки в пазы корпуса и закрепите крышку четырьмя винтами Ø2,5 мм.'};
}

function latticeCorners(span){
  const edge=span/2-2.5;
  return [[-edge,-edge],[edge,-edge],[-edge,edge],[edge,edge]];
}

export function adapter(m,p){
  // The narrower end goes on the build plate. Positive draft limits
  // radial growth to one millimetre per millimetre of height.
  const swapped=p.d1<p.d2,narrow=Math.min(p.d1,p.d2)/2,wide=Math.max(p.d1,p.d2)/2;
  const a=swapped?p.seat1:p.seat2,b=swapped?p.seat2:p.seat1,t=p.wall, taper=p.taper;
  if(narrow-t-taper<1) throw new Error('Увеличьте меньший диаметр или уменьшите толщину стенки и конусность.');
  const cone=Math.max(p.cone,wide-narrow+taper+.12);
  const top=a+cone+b,q=wide-taper;
  const outer=[[narrow-taper,0],[narrow,a],[q,a+cone],[wide,top]];
  const profile=[...outer,...outer.slice().reverse().map(([r,z])=>[r-t,z])];
  const part=m.revolve(profile);
  if(p.style==='funnel') return funnel(m,p,narrow,wide,a,b,cone);
  const collar=p.stop?m.revolve([[q-.14,a+cone],[q+.85,a+cone+1],
    [q+.85,a+cone+1.8],[q-.02,a+cone+2.65],[q-.3,a+cone+2.5]]):null;
  const body=collar?m.combine([part,collar]):part;
  return {groups:[single(body,'Полый переходник',p.body)],
    note:'Фактическая длина конуса '+cone.toFixed(1)+' мм; уклон меньше 45°.'};
}

function funnel(m,p,narrow,wide,nozzle,mouth,cone){
  const t=p.wall, neck=narrow+p.taper, tip=mouth+cone+nozzle;
  const outer=[[wide,0],[wide,mouth],[neck,mouth+cone],[narrow,tip]];
  const shell=m.revolve([...outer,...outer.slice().reverse().map(([r,z])=>[r-t,z])]);
  const additions=[];
  if(p.handle){
    const ear=m.round(25,13,4,wide+8);
    const eye=m.round(12.5,6.7,3,wide+11.5);
    // Keep the eye outside the mouth and weld the ear to the full wall.
    const handle=m.subtract(ear,m.sectionUnion([eye,m.disk(wide-t)]));
    additions.push(m.slice(handle,Math.min(mouth,3.2)));
  }
  if(p.stop) additions.push(m.revolve([[wide-.25,0],[wide+.8,0],[wide+.8,1.2],[wide-.25,2.4]]));
  let body=m.combine([shell,...additions]);
  if(p.vent){
    const fluteRadius=.72, z=tip-nozzle+.6;
    const flute=m.combine([m.cylinder(fluteRadius,tip-z+.2,z),m.cylinder(.05,fluteRadius,z-fluteRadius,fluteRadius)]);
    body=m.clipped(body,[m.move(flute,[narrow+p.taper+.06,0,0])]);
  }
  const assembled=m.rotate(body,[180,0,0]);
  return {groups:[single(body,'Воронка',p.body)],
    view:single(m.move(assembled,[0,0,tip]),'Воронка',p.body),
    note:'Печать широким краем вниз. Длина конуса '+cone.toFixed(1)+' мм; уклон меньше 45°.'};
}
