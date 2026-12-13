import {rect} from './workshop-solid.js';

export const wallCells={
  window:['Окно','·'],solid:['Сплошная панель','■'],grid:['Решётка','#'],
  vertical:['Вертикальная перемычка','│'],horizontal:['Горизонтальная перемычка','─'],
  diagonal:['Диагональ','╱'],arch:['Арка','∩']
};

export function wallDesign(m,wall,face,w,h){
  const cells=wall.faces[wall.symmetric?0:face]||[];
  const dx=2*w/wall.cols,dy=(h-4)/wall.rows;
  const bars=[];
  const thickness=Math.min(wall.bar,dx*.38,dy*.38);
  function line(x,y,u,v){
    const len=Math.hypot(u-x,v-y);
    const a=(v-y)*thickness/2/len,b=(x-u)*thickness/2/len;
    bars.push(m.section([[x+a,y+b],[u+a,v+b],[u-a,v-b],[x-a,y-b]]));
    bars.push(m.disk(thickness/2,u,v,12));
  }
  for(let row=0;row<wall.rows;row++)for(let col=0;col<wall.cols;col++){
    const type=cells[row*wall.cols+col];
    const x=-w+(col+.5)*dx,y=h-2-(row+.5)*dy;
    if(type==='solid')bars.push(m.section(rect(dx+.04,dy+.04,x,y)));
    if(type==='grid'||type==='vertical')bars.push(m.section(rect(thickness,dy+.04,x,y)));
    if(type==='grid'||type==='horizontal')bars.push(m.section(rect(dx+.04,thickness,x,y)));
    if(type==='diagonal')line(x-dx/2,y-dy/2,x+dx/2,y+dy/2);
    if(type==='arch'){
      const half=(dx-thickness)/2,bottom=y-dy/2;
      const rise=Math.min(half,(dy-thickness)/2);
      const points=[[x-half,bottom],...Array.from({length:13},(_,i)=>{
        const angle=Math.PI-i*Math.PI/12;
        return [x+half*Math.cos(angle),y+rise*Math.sin(angle)];
      }),[x+half,bottom]];
      for(let i=1;i<points.length;i++)line(...points[i-1],...points[i]);
    }
  }
  return bars.length?m.sectionUnion(bars):null;
}
