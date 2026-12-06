import {single,rect} from './workshop-solid.js';
import {stand} from './workshop-products.js';
export {headphoneStand} from './workshop-headphones.js';

const radians=degrees=>degrees*Math.PI/180;
const jointGap=.25;
const railHeight=16;
const sideFlat=(m,solid)=>m.rotate(solid,[0,90,0]);
const wideSide=(m,solid,x)=>m.move(m.rotate(solid,[90,0,90]),[x,0,0]);

function frontStop(m,front,z,height,t){
  const center=front-t*.9, r=Math.min(2.2,t);
  const nose=Array.from({length:17},(_,i)=>{
    const a=Math.PI-i*Math.PI/16;
    return [center+r*Math.cos(a),z+height-r+r*Math.sin(a)];
  });
  return m.section([[front-t*1.6,z-3.5],[front-t*1.6,z+1.5],...nose,
    [front+t*.65,z+3.1],[front+t*3.1,z-1.6]]);
}

function frameProfile(m,d,rise,t,lip=0){
  const y=d/2;
  const outer=m.section([[-y,0],[y,0],[y,rise],[-y,lip]]);
  const opening=m.inner(outer,Math.max(3.8,t*2));
  if(opening.isEmpty()) return outer;
  const spine=m.section([[-y*.51,t*.75],[-y*.25,t*.75],[y*.53,rise*.92],[y*.36,rise*.88]]);
  return m.sectionUnion([m.subtract(outer,opening),m.intersect(spine,outer)]);
}

function rackSide(m,p,d,rise,monitor,frontZ,stations){
  const t=p.wall,y=d/2;
  const posts=m.make(stations.map(station=>rect(t*3+2*jointGap,rise,station.y,rise/2)));
  if(!monitor){
    const platform=frameProfile(m,d,rise,t,frontZ);
    const envelope=m.section([[-y,0],[y,0],[y,rise],[-y,frontZ]]);
    const braces=m.intersect(posts,envelope);
    return m.sectionUnion([platform,braces,...(p.lip?[frontStop(m,-y,frontZ,p.device+2,t)]:[])]);
  }
  const outer=m.section([[-y,0],[y,0],[y-7,rise],[7-y,rise]]);
  const opening=m.inner(outer,2.25*t);
  const brace=m.make([rect(t*2.7,rise,0,rise/2),
    [[-d*.39,2],[-d*.35,2],[d*.30,rise-2],[d*.27,rise-2]],
    [[d*.39,2],[d*.35,2],[-d*.30,rise-2],[-d*.27,rise-2]].reverse()]);
  return m.sectionUnion([m.subtract(outer,opening),m.intersect(m.sectionUnion([brace,posts]),outer)]);
}

function framedRack(m,p){
  const monitor=p.style==='monitor',t=p.wall,w=p.width,d=p.depth;
  const angle=p.style==='laptop'?p.laptopAngle:p.speakerAngle;
  const slope=monitor?0:Math.tan(radians(angle));
  const frontZ=p.style==='laptop'?13:15;
  const rise=monitor?p.monitorHeight:frontZ+slope*d;
  const heightAt=y=>monitor?rise:frontZ+slope*(y+d/2);
  const thickness=Math.min(9,t*3),bed=monitor?p.monitorBed:245;
  const sections=Math.ceil(w/bed),span=w/sections;
  const leftEdges=Array.from({length:sections+1},(_,i)=>i===0?-w/2:i===sections?w/2-thickness:-w/2+span*i-thickness/2);
  const centers=leftEdges.map(x=>x+thickness/2);
  // Keep the front rail clear of the toe and at least 11 mm above the bed.
  const stations=[-d*.225,d*.322].map(y=>{
    const top=heightAt(y)-slope*(t/2+jointGap)-.04;
    const h=railHeight;
    return {y,top,h};
  });
  const keel=rackSide(m,p,d,rise,monitor,frontZ,stations);
  const pockets=stations.map(({y,top,h})=>
    rect(t+2*jointGap,rise+4-top+h*.5,y,(rise+4+top-h*.5)/2));
  const block=m.slice(m.subtract(keel,m.make(pockets)),thickness);
  const groups=[],view=[];
  for(const x of leftEdges){
    groups.push(single(block,'Боковая ферменная рама',p.body));
    view.push(...single(wideSide(m,block,x),'Боковая ферменная рама',p.body));
  }
  for(let i=0;i<sections;i++){
    const x=-w/2+span*(i+.5);
    for(const {y,top,h} of stations){
      const crossOutline=m.section(rect(span,h,0,h/2));
      const notches=m.make(centers.filter(center=>Math.abs(center-x)<span/2+thickness/2).map(center=>
        rect(thickness+2*jointGap,h*.5+.1,center-x,(h*.5-.1)/2)));
      const beam=m.slice(m.subtract(crossOutline,notches),t);
      const rib=m.move(m.rotate(beam,[90,0,0]),[x,y+t/2,top-h]);
      groups.push(single(beam,'Вертикальная поперечина со встречными пазами',p.accent));
      view.push(...single(rib,'Вертикальная поперечина',p.accent));
    }
    if(monitor){
      const deck=m.round(span,d-5,2.2);
      const rim=m.subtract(deck,m.inner(deck,t));
      const ribs=[-.24,0,.24].map(offset=>m.box(span-3,t,4,0,d*offset,t-.04));
      const pane=m.combine([m.slice(deck,t),m.slice(rim,4,t-.04),...ribs]);
      groups.push(single(pane,'Облегчённая полка',p.accent));
      view.push(...single(m.move(m.rotate(pane,[180,0,0]),[x,0,rise+4+t-.04]),'Полка',p.accent));
    }
  }
  const note=monitor&&sections>1?'Полка разделена на '+sections+' секции. Соседние секции опираются на общую среднюю раму.':
    'Поперечины встают на ребро во встречные пазы. Зазор на сторону — 0,25 мм.';
  return {groups,view,note,spacing:9};
}

function shaftSeat(m,y,height){
  // Open on top: 8 mm shaft passes the elastic 7.65 mm throat.
  const race=m.disk(4.13,y,height);
  const funnel=m.section([[y-3.825,height],[y+3.825,height],[y+3.825,height+4.8],
    [y+5.1,height+7.3],[y+5.1,height+9],[y-5.1,height+9],[y-5.1,height+7.3],[y-3.825,height+4.8]]);
  return m.sectionUnion([race,funnel]);
}

function guideRoll(m,length,metal){
  const rim=metal?15.6:13.9, core=metal?13:11.2;
  const envelope=[[rim,0],[rim,1.35],[core,3.8],[core,length-4.1],
    [rim,length-1.10],[rim,length]];
  if(!metal) return m.revolve([[4.13,0],...envelope,[4.13,length],[4.13,length-3],
    [8.4,length-7.3],[8.4,6],[4.13,3]]);
  // Both counterbores have a circular 22 mm seat for a 7 mm bearing.
  // The lower seat closes with a 45° shoulder behind the bearing.
  return m.revolve([[11.045,0],...envelope,[11.045,length],[11.045,length-7.14],
    [9.58,length-8.74],[9.58,8.74],[11.045,7.14]]);
}

function rollers(m,p){
  const run=p.spoolWidth+3, sideThickness=4.2, gap=run+1.5;
  const sideX=(gap+sideThickness)/2, t=p.wall, radius=4;
  const height=25;
  const foot=m.round(gap+2*sideThickness+16,86,4);
  const connectors=[-sideX,sideX].flatMap(x=>[-33,33].map(y=>m.round(sideThickness+.48,10.4,.4,x,y)));
  const windows=[m.round(gap-6,29,5),...[-1,1].flatMap(side=>[-1,1].map(diagonal=>
    m.section([[diagonal*2,side*17],[diagonal*(gap*.46),side*34],[diagonal*(gap*.44),side*17]])))];
  const baseProfile=m.subtract(foot,m.sectionUnion(connectors));
  const floor=m.slice(m.subtract(baseProfile,m.sectionUnion(windows)),t);
  const sideOutline=m.section([[-42,t],[-42,12],[-34,height+9],[34,height+9],[42,12],[42,t]]);
  const seats=[-27,27].map(y=>shaftSeat(m,y,height));
  const sideBlank=m.subtract(sideOutline,m.sectionUnion(seats));
  const sideHole=m.round(42,19,4,0,15.1);
  const tabs=[-33,33].map(y=>m.box(sideThickness,9.95,t+.03,0,y,0));
  const cheekProfile=m.subtract(sideBlank,sideHole);
  const profile3D=(shape)=>m.move(wideSide(m,m.slice(shape,sideThickness),0),[-sideThickness/2,0,0]);
  const cheek=m.combine([profile3D(cheekProfile),...tabs]);
  const round=guideRoll(m,run,p.bearing==='metal');
  const radiusHead=6.5;
  const axleLength=gap+2*sideThickness+1.4;
  const axle=m.combine([m.cylinder(radiusHead,2),m.cylinder(radius,axleLength,1.95)]);
  const groups=[single(floor,'Облегчённое основание',p.body),single(sideFlat(m,cheek),'Боковина 1',p.body),
    single(sideFlat(m,cheek),'Боковина 2',p.body)];
  const view=[...single(floor,'Облегчённое основание',p.body)];
  for(const x of [-sideX,sideX]) view.push(...single(m.move(cheek,[x,0,0]),'Боковина',p.body));
  for(const y of [-27,27]){
    groups.push(single(round,'Ролик с направляющими бортиками',p.accent),single(axle,'Ось Ø8 мм',p.body));
    view.push(...single(m.move(m.rotate(round,[0,90,0]),[-run/2,y,height]),'Ролик',p.accent),
      ...single(m.move(m.rotate(axle,[0,90,0]),[-sideX-sideThickness/2-2-.2,y,height]),'Ось Ø8 мм',p.body));
  }
  const before=baseProfile.area()*t+2*sideBlank.area()*sideThickness;
  const saved=Math.round(100*(1-(floor.volume()+2*(cheek.volume()-tabs.reduce((sum,tab)=>sum+tab.volume(),0)))/before));
  const note='Оси защёлкиваются сверху. '+(p.bearing==='metal'?
    'По два подшипника 608ZZ (Ø22 × 7 мм) на ролик. ':'Печатная ось проходит через сквозную втулку. ')+
    'Окна экономят '+saved+'% пластика основания и боковин.';
  return {groups,view,note,spacing:9};
}

export function universalStand(m,p){
  if(p.style==='spool') return rollers(m,p);
  if(['laptop','monitor','speaker'].includes(p.style)) return framedRack(m,p);
  return stand(m,{...p,style:p.style==='game'?'game':'phone',width:p.smallWidth,
    back:p.style==='phone'?34:40,windows:true,cable:p.style==='book'?false:p.cable,label:''});
}
