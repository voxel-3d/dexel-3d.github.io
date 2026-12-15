import {single,rect} from './workshop-solid.js';

function hollowSkirt(m,wasm,rows){
  const vertices=[],triangles=[];
  const samples=8,n=samples*4,stride=n*2;
  for(const [z,r,inside,tip,lift] of rows){
    for(const inner of [false,true])for(let i=0;i<n;i++){
      const side=Math.floor(i/samples),t=i%samples/samples;
      const corner=Math.abs(2*t-1)**5;
      const radius=inner?inside:r+corner*tip;
      const a=radius,b=(t*2-1)*radius;
      vertices.push(...[[a,b],[-b,a],[-a,-b],[b,-a]][side],z+(inner?0:corner*lift));
    }
  }
  for(let j=0;j<rows.length;j++)for(let i=0;i<n;i++){
    const a=j*stride+i,b=j*stride+(i+1)%n,c=a+n,d=b+n;
    if(j<rows.length-1)triangles.push(a,b,b+stride,a,b+stride,a+stride,c,d+stride,d,c,c+stride,d+stride);
    if(j===0)triangles.push(a,c,d,a,d,b);
    if(j===rows.length-1)triangles.push(a,b,d,a,d,c);
  }
  return m.keep(new wasm.Manifold(new wasm.Mesh({
    numProp:3,vertProperties:new Float32Array(vertices),triVerts:new Uint32Array(triangles)
  })));
}

function skirtRows(height,seat,edge,crest,inside,tip,k,start=edge-4){
  const shoulder=Math.min(height*.7,(tip+4)*k*1.1);
  const rows=[[0,start*k,seat*k,0,0],[shoulder,edge*k,(seat+(inside-seat)*shoulder/height)*k,tip*k,4.2]];
  for(let i=1;i<=16;i++){
    const f=i/16;
    const inset=(1-(1-f)**.62)*(edge-crest);
    const z=shoulder+(height-shoulder)*f;
    const inner=Math.min(edge-inset-1.6,seat+(inside-seat)*z/height);
    rows.push([z,(edge-inset)*k,inner*k,tip*(1-f)**1.5*k,4.2*(1-f)]);
  }
  return rows;
}

function coloredSkirt(m,wasm,rows,color,silver,trim,name){
  const shell=hollowSkirt(m,wasm,rows);
  if(!trim)return single(shell,name,color);
  const height=rows.at(-1)[0]-rows[0][0];
  const max=rows[1][1]+rows[1][3];
  const bands=[45,135,225,315].map(angle=>m.rotate(m.box(max*1.6,2,height+12,max*.8,.037,-2),[0,0,angle]));
  const mask=m.combine(bands);
  const parts=[
    ...single(m.subtract(shell,mask),name,color),
    ...single(m.keep(shell.intersect(mask)),'Коньковые рёбра · '+name,silver)
  ];
  // STL uses the original closed shell. 3MF keeps the two printable colors.
  parts.printSolid=shell;
  return parts;
}

export function basicRoof(m,wasm,p,k,color,silver){
  const lower=coloredSkirt(m,wasm,skirtRows(26,53.95,60,44,41.6,6,k),color,silver,p.trim,'Нижний скат пагоды');
  const upper=coloredSkirt(m,wasm,skirtRows(21,41.6,42,24,21.6,4,k,44),color,silver,p.trim,'Верхний скат пагоды');
  const ring=m.subtract(m.section(rect(88*k,88*k)),m.section(rect(83.2*k,83.2*k)));
  const slots=[];
  for(let a=0;a<4;a++)for(let i=-2;i<=2;i++){
    const x=i*4.4*k,b=.9*k;
    const point=m.section([[x-b,0],[x+b,0],[x+b,4.7],[x,4.7+b],[x-b,4.7]]);
    slots.push(m.rotate(m.move(m.rotate(m.slice(point,7*k),[90,0,90]),[39*k,0,0]),[0,0,90*a]));
  }
  const neck=single(m.clipped(m.slice(ring,8),slots),'Вентиляционная шейка',color);
  const peak=m.combine([
    m.box(48*k,48*k,2.4),m.loft(m.section(rect(44*k,44*k)),4.65,[.58,.58],2.35),
    m.cylinder(8*k,3,6.98,7*k),m.cylinder(7*k,5,9.96,4*k),
    m.cylinder(4*k,8,14.93,1.15*k)
  ]);
  return {lower,neck,upper,peak:single(peak,'Навершие со шпилем',p.trim?silver:color)};
}
