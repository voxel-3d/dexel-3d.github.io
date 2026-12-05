import {circle,rect,single,tau} from './workshop-solid.js';

export function maze(m,p){
  const r=p.diameter/2;
  const h=p.height;
  const depth=1.65+p.fit;
  const peg=1.55+p.fit;
  const pitch=Math.min(5.5,(h-12)/(p.complexity+1));
  if(pitch<3.1) throw new Error('Для этого числа уровней увеличьте высоту корпуса.');
  const bottom=h-pitch*(p.complexity+1);
  const lead=h-pitch;
  const cuts=[];
  const gate=(a,z,sz)=>{
    const inner=r-depth, outer=r+1, roof=z+sz;
    const prism=m.profile([[inner,z],[outer,z],[outer,roof+outer-inner],[inner,roof]],2*peg);
    cuts.push(m.rotate(prism,[0,0,a-90]));
  };
  let angle=0;
  gate(angle,lead-peg,pitch+peg+1);
  for(let i=0;i<p.complexity;i++){
    const z=lead-i*pitch, next=angle+(i%2===0?68:-51);
    // Down-facing groove roof retreats toward the perimeter at 45°.
    const arc=m.revolve([
      [r-depth,z-peg],[r+.65,z-peg],[r+.65,z+peg+depth+.65],[r-depth,z+peg]
    ],Math.abs(next-angle)+4);
    cuts.push(m.rotate(arc,[0,0,Math.min(angle,next)-2]));
    gate(next,z-pitch-peg,pitch+2*peg);
    if(i>0&&i<p.complexity-1){
      const decoy=m.revolve([[r-depth,z-peg],[r+.6,z-peg],[r+.6,z+peg+depth+.6],[r-depth,z+peg]],27);
      cuts.push(m.rotate(decoy,[0,0,angle+(next>angle?-22:-5)]));
    }
    angle=next;
  }
  gate(angle,bottom-peg,pitch+2*peg);
  const inside=m.cylinder(r-3.35,h,2);
  const tube=m.clipped(m.cylinder(r,h),[inside,...cuts]);
  const sleeveHeight=h-bottom+4, clearance=r+p.fit;
  const sleeve=m.clipped(m.cylinder(clearance+2.35,sleeveHeight),[m.cylinder(clearance,sleeveHeight,2.4)]);
  const pinZ=sleeveHeight-3.3;
  const pin=m.profile([[clearance+.4,pinZ-3.0],[clearance+.4,pinZ+1.3],
    [clearance-1.6,pinZ+1.3],[clearance-1.6,pinZ-1.0]],2.75);
  const cap=m.combine([sleeve,pin]);
  return {groups:[single(tube,'Контейнер с лабиринтом',p.body),single(cap,'Крышка с печатным пином',p.accent)],
    note:'Начните с открытого паза у торца. Напечатайте крышку закрытым торцом вниз.'};
}

const stemSection=(m,d,square)=>square?m.round(d,d,1):m.disk(d/2);
function flatRoundProfile(r){
  const shift=Math.SQRT1_2*r;
  return Array.from({length:73},(_,i)=>{
    const a=-Math.PI/4+i*3*Math.PI/2/72;
    return [r*Math.cos(a),r*Math.sin(a)+shift];
  });
}
export function tube(m,p){
  const d=p.diameter, inner=d-2*p.wall-.35, len=p.reach, square=p.section==='square';
  if(inner<5) throw new Error('Стенка слишком толстая для выбранного сечения.');
  if(p.style==='plug'){
    const face=m.slice(stemSection(m,d+.7,square),2.7);
    const insert=m.slice(stemSection(m,inner-.9,square),len,2.6);
    const ribs=Array.from({length:4},(_,i)=>{
      const taper=[[inner/2-.9,2.55],[inner/2-.75,2.75],[inner/2+.07,5],
        [inner/2+.07,len+.8],[inner/2-.80,len+2.6]];
      return m.rotate(m.profile(taper,Math.min(3,inner*.22)),[0,0,i*90]);
    });
    return {groups:[single(m.combine([face,insert,...ribs]),'Торцевая заглушка',p.body)],
      note:'Посадочные рёбра рассчитаны на номинальный внутренний размер трубы.'};
  }
  if(p.style==='clip'){
    const outside=stemSection(m,d+4.4,square);
    const cavity=stemSection(m,d+.35,square);
    const entrance=m.section(rect(d*.57,d,0,d*.5));
    const ring=m.subtract(outside,m.sectionUnion([cavity,entrance]));
    const wings=m.round(d+23,9,2,0,-d*.42);
    const holes=m.sectionUnion([-1,1].map(s=>m.disk(2,s*(d/2+7),-d*.42)));
    const shape=m.subtract(m.sectionUnion([ring,m.subtract(wings,cavity)]),holes);
    return {groups:[single(m.slice(shape,len*.62),'Монтажная клипса',p.body)],
      note:'Для упругой клипсы используйте PETG и проверьте посадку на образце.'};
  }
  const arms=p.style==='elbow'?[0,90]:p.style==='tee'?[0,90,180]:[0,90,180,270];
  const r=inner/2;
  const coreH=square?inner:r*(1+Math.SQRT1_2);
  const points=square?rect(inner,inner,0,inner/2):flatRoundProfile(r);
  const arm=m.move(m.profile(points,len+.5),[len/2+d/2-.2,0,0]);
  const core=m.slice(m.round(d,d,Math.min(2,d*.10)),coreH);
  const body=m.combine([core,...arms.map(angle=>m.rotate(arm,[0,0,angle]))]);
  return {groups:[single(body,'Соединитель профиля',p.body)],
    note:square?'Зазор посадки 0,35 мм по ширине.':'Круглые шипы имеют плоскую снизу грань для печати в одной детали.'};
}
