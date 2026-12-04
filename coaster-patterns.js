const TAU=Math.PI*2;
export const rect=(x,y,w,h)=>[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]];
export const circle=(r,x=0,y=0,n=96,phase=0)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(i*TAU/n+phase),y+r*Math.sin(i*TAU/n+phase)]);
export const rounded=(m,x,y,w,h,r)=>{
  r=Math.min(r,w*.47,h*.47);
  const a=m.make([rect(x,y,w-2*r,h-2*r)]);
  return r?m.keep(a.offset(r,'Round',2,96)):a;
};
const ring=(m,polygon,width)=>{
  const outer=m.make([polygon]);
  return m.subtract(outer,m.inner(outer,width));
};
const line=(x,y,angle,length,width)=>rect(0,0,length,width).map(([a,b])=>
  [x+a*Math.cos(angle)-b*Math.sin(angle),y+a*Math.sin(angle)+b*Math.cos(angle)]);

function honey(m,r,pitch,width){
  const n=Math.ceil(r/pitch)+1;
  const cells=[];
  for(let y=-n;y<=n;y++) for(let x=-n;x<=n;x++){
    cells.push(ring(m,circle(pitch/Math.sqrt(3)*.95,(x+(y%2)/2)*pitch,y*pitch*Math.sqrt(3)/2,6,Math.PI/6),width));
  }
  return m.sectionUnion(cells);
}
function ribbon(m,points,width){
  const left=[],right=[];
  for(let i=0;i<points.length;i++){
    const [x,y]=points[i], a=points.at(i-1), b=points[(i+1)%points.length];
    const d=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const dx=(b[1]-a[1])*width/(2*d),dy=(a[0]-b[0])*width/(2*d);
    left.push([x+dx,y+dy]);right.push([x-dx,y-dy]);
  }
  return m.make([left,right.reverse()]);
}

export function patternSection(m,kind,r,density){
  if(kind==='plain') return null;
  const pitch=2*r/(density+3), width=Math.max(.65,pitch*.09);
  if(kind==='honey') return honey(m,r,pitch,width);
  if(kind==='rings'){
    const rings=Array.from({length:density+3},(_,i)=>ring(m,circle((i+1)*pitch*.55),width));
    return m.sectionUnion(rings);
  }
  if(kind==='sun'){
    return m.make(Array.from({length:density*4+8},(_,i)=>{
      const t=TAU*i/(density*4+8);
      return line(Math.cos(t)*r*.69,Math.sin(t)*r*.69,t,r*.71,width*1.35);
    }));
  }
  if(kind==='maze'){
    const bands=Array.from({length:density+2},(_,i)=>{
      const size=(i+1)*pitch*.95, r=Math.min(size*.12,5);
      const outline=rounded(m,0,0,size,size,r);
      const ring=m.subtract(outline,m.inner(outline,width));
      const key=i%4, x=key%2?0:(key===0?1:-1)*size/2,y=key%2?(key===1?1:-1)*size/2:0;
      const gate=rect(x,y,key%2?pitch*.55:width*4,key%2?width*4:pitch*.55);
      return m.subtract(ring,m.make([gate]));
    });
    return m.sectionUnion(bands);
  }
  if(kind==='carbon'){
    const strips=[];
    const bound=density+3, step=pitch*.52;
    for(let i=-bound;i<=bound;i++) for(let j=-bound;j<=bound;j++){
      const angle=Math.PI/4+((i+j)%2?Math.PI/2:0);
      strips.push(line(i*step,j*step,angle,step*.87,width),line(i*step+width,j*step+width,angle,step*.87,width*.62));
    }
    return m.make(strips);
  }
  const knot=[];
  for(let band=0;band<2;band++){
    const points=Array.from({length:288},(_,i)=>{
      const t=TAU*i/288, a=r*(.73+.16*Math.cos((density+1)*t+band*Math.PI));
      return [a*Math.cos(t),a*Math.sin(t)];
    });
    knot.push(ribbon(m,points,width*1.5));
  }
  const crossing=[];
  for(let i=0;i<density+1;i++){
    const a=TAU*(i+.22)/(density+1),x=.73*r*Math.cos(a),y=.73*r*Math.sin(a);
    crossing.push(rect(x,y,width*2.35,width*2.35));
  }
  return m.sectionUnion([knot[0],m.subtract(knot[1],m.make(crossing))]);
}
