import {single} from './workshop-solid.js';

const spindle=13,wall=1.2,seatRadius=spindle-wall-.2;
export const cableY=17.5;

function tube(m,r,h){
  return m.subtract(m.cylinder(r,h),m.cylinder(r-wall,h+2,-1));
}

export function spindleSeat(m,deck,height){
  const ring=m.move(tube(m,seatRadius,4.1),[0,0,height-.1]);
  return m.combine([deck,ring]);
}

// Distance along the developed cylinder fixes both the winding angle
// and the spacing. Choose a ready-made length in 50 mm increments.
function winding(radius,start,end,exit){
  const rise=end-start,circumference=2*Math.PI*radius;
  const length=50*Math.floor(Math.hypot(rise,rise*circumference/11.5)/50);
  const turns=Math.sqrt(length**2-rise**2)/circumference;
  const pitch=rise/turns,count=Math.ceil(turns*96);
  const points=Array.from({length:count+1},(_,i)=>{
    const a=2*Math.PI*turns*i/count;
    return [-radius*Math.sin(a),radius*Math.cos(a),start+rise*i/count];
  });
  const cable=exit?[points[0],[0,cableY,start-2],[0,cableY,exit[2]],exit]:null;
  return {points,cable,exit,helix:{radius,pitch,turns,length},
    location:'Лента 8–10 мм, длина '+length+' мм. Намотайте с тыльной стороны вверх диодами наружу, без резки и пайки. '+
      'Число витков — '+turns.toFixed(2)+', шаг '+pitch.toFixed(1)+' мм, радиус стойки 13 мм'};
}

// Only the tube and internal sleeve belong to the printable parts.
// Keep the ribbon and feed wire as a single preview route.
export function withSpindle(m,p,model,base,top,exit,explode=5){
  const count=Math.ceil((top-base)/230),span=(top-base)/count;
  function add(solid,name,z,lift){
    const parts=single(solid,name,p.body);
    model.groups.push(parts);
    model.view.push({...parts[0],solid:m.move(solid,[0,0,z])});
    model.exploded.push({...parts[0],solid:m.move(solid,[0,0,z+explode+lift])});
  }
  for(let i=0;i<count;i++){
    const at=base+i*span;
    add(tube(m,spindle,span),'Стойка LED · '+(i+1),at,24*i);
    if(i)add(tube(m,seatRadius,16),'Муфта LED · '+i,at-8,24*i-12);
  }
  model.led=winding(spindle+.6,base+6,top-6,p.wire?exit:null);
  model.note=(count>1?'Склейте секции стойки на внутренней муфте. ':'')+
    (p.wire?'Пропустите провод через отверстие в основании и выведите назад. ':'')+
    'Вклейте стойку на кольцо основания и намотайте ленту до установки стенок. '+model.note;
  return model;
}
