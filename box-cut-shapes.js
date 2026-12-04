export const surfaceNames = {
  front:'Спереди', back:'Сзади', left:'Слева', right:'Справа', bottom:'Дно', lid:'Крышка'
};

export const cutPresets = {
  circle:{label:'Круглое Ø',shape:'circle',width:8,height:8},
  rectangle:{label:'Прямоугольное',shape:'rectangle',width:10,height:6},
  usbC:{label:'USB Type-C',shape:'oval',width:9,height:3.2},
  microUSB:{label:'Micro-USB',shape:'micro',width:8,height:3.5},
  jack:{label:'DC Jack 5.5×2.1',shape:'circle',width:8,height:8},
  button:{label:'Кнопка 12 мм',shape:'circle',width:12,height:12},
  toggle:{label:'Тумблер 6 мм',shape:'circle',width:6,height:6},
  cable:{label:'Кабельный ввод с фаской',shape:'chamfer',width:8,height:8},
  keyhole:{label:'Замочная скважина (пара)',shape:'keyhole',width:8,height:13,n:2,m:1,step:28,surface:'back'},
  slots:{label:'Вентиляционные прорези',shape:'oval',width:12,height:2.6,n:4,m:1,step:15},
  vents:{label:'Массив вентиляции (4×2)',shape:'circle',width:4,height:4,n:4,m:2,step:8}
};

export const isFlatCut = side => side === 'bottom' || side === 'lid';
export const usesWidth = side => side === 'front' || side === 'back';

export function cutBounds(p, side) {
  const horizontal = isFlatCut(side);
  const reach = horizontal || usesWidth(side) ? p.width : p.depth;
  const keepTop = p.lid === 'slide' ? p.skin+2*p.gap+.7 :
    ['flush','magnet'].includes(p.lid) ? p.lip+p.gap : 0;
  // Flat holes stay inside the nominal interior, away from lip and wall.
  const margin = horizontal ? 1.2 : 2;
  const floor = horizontal ? -p.depth/2+margin : p.skin+.8;
  const ceiling = horizontal ? p.depth/2-margin : p.skin+p.height-Math.max(2,keepTop+.8);
  return {left:-reach/2+margin,right:reach/2-margin,bottom:floor,top:ceiling};
}

export function cutExtent(cut) {
  return [
    (cut.width+(cut.n-1)*cut.step)/2,
    ((['circle','chamfer'].includes(cut.shape) ? cut.width : cut.height)+(cut.m-1)*cut.step)/2
  ];
}

const round = (radius,cx = 0,cy = 0) => Array.from({length:32},(_,i) => {
  const a = i*Math.PI/16;
  return [cx+radius*Math.cos(a),cy+radius*Math.sin(a)];
});
const rectangle = (x,y,w,h) => [[x,y],[x+w,y],[x+w,y+h],[x,y+h]];

export function cutProfiles(cut) {
  const {width:w,height:h} = cut;
  let outline;
  if (['circle','chamfer'].includes(cut.shape)) outline = [round(w/2)];
  else if (cut.shape === 'micro') outline = [[[-w/2,-h/2],[w/2,-h/2],[w/2-.8,h/2],[-w/2+.8,h/2]]];
  else if (cut.shape === 'keyhole') {
    const radius = w/2;
    const stemRadius = w*.23;
    const lower = -h/2+radius;
    const upper = h/2-stemRadius;
    outline = [round(radius,0,lower),rectangle(-stemRadius,lower,2*stemRadius,upper-lower),round(stemRadius,0,upper)];
  } else if (cut.shape === 'oval') {
    // Capsule with straight sides and semicircular ends.
    const r = Math.min(w,h)/2;
    const dx = (w-2*r)/2;
    const dy = (h-2*r)/2;
    outline = [round(r).map(([x,y])=>[x+Math.sign(x)*dx,y+Math.sign(y)*dy])];
  } else outline = [rectangle(-w/2,-h/2,w,h)];
  const result = [];
  for (let x=0;x<cut.n;x++) for (let y=0;y<cut.m;y++) {
    const u = cut.offset+(x-(cut.n-1)/2)*cut.step;
    const v = cut.z+(y-(cut.m-1)/2)*cut.step;
    for (const polygon of outline) result.push(polygon.map(([a,b])=>[a+u,b+v]));
  }
  return result;
}

export function fitCut(p, cut, snap) {
  const b = cutBounds(p,cut.side);
  const [x,y] = cutExtent(cut);
  const fit = (value,min,max) => {
    if (snap && Math.ceil(min) <= Math.floor(max)) {
      min = Math.ceil(min);
      max = Math.floor(max);
      value = Math.round(value);
    }
    return Number(Math.max(min,Math.min(max,value)).toFixed(2));
  };
  return {...cut,offset:fit(cut.offset,b.left+x,b.right-x),z:fit(cut.z,b.bottom+y,b.top-y)};
}

// Cross the actual outer outline at a given lateral coordinate. This also
// aligns the handles on round, polygonal and rounded-corner box walls.
export function wallCoordinate(polygons, side, u) {
  const horizontal = usesWidth(side);
  const a = horizontal ? 0 : 1, b = 1-a;
  const intersections = [];
  for (const poly of polygons) for (let i=0;i<poly.length;i++) {
    const start = poly[i], end = poly[(i+1)%poly.length];
    if ((start[a] <= u && end[a] > u) || (end[a] <= u && start[a] > u)) {
      intersections.push(start[b]+(end[b]-start[b])*(u-start[a])/(end[a]-start[a]));
    }
  }
  if (!intersections.length) return undefined;
  return (side === 'front' || side === 'left' ? Math.min : Math.max)(...intersections);
}
