import {Path} from 'three';
import {glyphs} from './keychain-glyphs.js';

const segments=24;
const glyphCache=new Map();
const bounds=polygons=>{
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for (const polygon of polygons) for (const [x,y] of polygon) {
    x0=Math.min(x,x0);x1=Math.max(x,x1);
    y0=Math.min(y,y0);y1=Math.max(y,y1);
  }
  return {x0,y0,x1,y1};
};

function glyph(char) {
  const key=Object.hasOwn(glyphs,char)?char:'?';
  if (!glyphCache.has(key)) {
    const [advance,commands]=glyphs[key];
    const contours=[];
    let path;
    for (const [command,...coordinates] of commands) {
      if (command==='M') {
        path=new Path();
        path.moveTo(...coordinates);
      } else if (command==='L') path.lineTo(...coordinates);
      else if (command==='Q') path.quadraticCurveTo(...coordinates);
      else if (command==='C') path.bezierCurveTo(...coordinates);
      else {
        const points=path.getPoints(segments);
        if (points.length>1&&points.at(-1).equals(points[0])) points.pop();
        if (points.length>=3) contours.push(points.map(point=>point.toArray()));
      }
    }
    glyphCache.set(key,{advance,contours});
  }
  return glyphCache.get(key);
}

export function vectorText(value,width,height,x,y,reversed=false,options={}) {
  let pen=0;
  const contours=[];
  for (const char of value.trim()) {
    const {advance,contours:letters}=glyph(char);
    for (const letter of letters) contours.push(letter.map(([lx,ly])=>[lx+pen,ly]));
    pen+=advance*.99+(options.tracking||0)*1500/height;
  }
  if (!contours.length) return [];
  const {x0,y0,x1,y1}=bounds(contours);
  const aspect=options.aspect||1;
  const scale=Math.min(height/(y1-y0),width/((x1-x0)*aspect));
  const sx=scale*aspect;
  const shift=options.align==='left'?-width/2+(x1-x0)*sx/2:options.align==='right'?width/2-(x1-x0)*sx/2:0;
  return contours.map(polygon=>polygon.map(([px,py])=>[
    (x+shift+(px-(x0+x1)/2)*sx)*(reversed?-1:1),
    y+(py-(y0+y1)/2)*scale
  ]));
}
