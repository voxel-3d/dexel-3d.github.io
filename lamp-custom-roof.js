import {tau} from './workshop-solid.js';

// Each tier shares its mating contour with the next. Radial change, twist and
// lateral shift all consume the same slope budget on the inner and outer walls.
export function customRoofRows(p,rim){
  const n=p.sides, cosine=Math.cos(Math.PI/n);
  const rows=[[0,rim,rim-2.7],[3,rim,rim-2.7],[5,rim,rim-4.4]];
  const sections=[];
  let previous=[5,rim,rim-4.4,0,0];
  let z=5;
  function level(out,inside,angle,shift,requested){
    const radial=Math.max(Math.abs(out-previous[1]),Math.abs(inside-previous[2]))/cosine;
    const turn=Math.abs(angle-previous[3])*Math.PI/180*Math.max(out,previous[1])/cosine;
    z+=Math.max(requested,(radial+turn+Math.abs(shift-previous[4]))*1.03);
    previous=[z,out,inside,angle,shift];
    return previous;
  }
  const span=rim+p.roofOverhang;
  const eave=level(span,span-3,0,0,1.5);
  rows.push(eave);
  sections.push(rows);
  const end=Math.max(9,span*.38);
  for(let tier=0;tier<p.roofLevels;tier++){
    const start=previous;
    const target=span+(end-span)*(tier+1)/p.roofLevels;
    const section=[start];
    const steps=10;
    for(let i=1;i<=steps;i++){
      const f=i/steps;
      const progression={
        straight:f,stepped:Math.min(1,f*2),concave:Math.sqrt(f),convex:f*f
      }[p.roofSlope];
      const out=start[1]+(target-start[1])*progression;
      section.push(level(out,out-3,(tier+f)*p.roofTwist,(tier+f)*p.roofShift,p.roofRise/steps));
    }
    sections.push(section);
  }
  return {sections,last:previous};
}

export function crownMesh(m,wasm,shelves,sides){
  const vertices=[],triangles=[];
  for(const [z,outer,inner,angle=0,shift=0] of shelves){
    for(const apothem of [outer,inner]){
      const radius=apothem/Math.cos(Math.PI/sides);
      for(let i=0;i<sides;i++){
        const a=(i+.5)*tau/sides+angle*Math.PI/180;
        vertices.push(shift+radius*Math.cos(a),radius*Math.sin(a),z);
      }
    }
  }
  const ring=sides*2;
  for(let j=0;j<shelves.length;j++){
    for(let i=0;i<sides;i++){
      const a=j*ring+i,b=j*ring+(i+1)%sides,c=a+sides,d=b+sides;
      if(j<shelves.length-1)triangles.push(a,b,b+ring,a,b+ring,a+ring,c,d+ring,d,c,c+ring,d+ring);
      if(j===0)triangles.push(a,c,d,a,d,b);
      if(j===shelves.length-1)triangles.push(a,b,d,a,d,c);
    }
  }
  return m.keep(new wasm.Manifold(new wasm.Mesh({
    numProp:3,vertProperties:new Float32Array(vertices),triVerts:new Uint32Array(triangles)
  })));
}
