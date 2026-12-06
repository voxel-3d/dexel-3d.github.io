// Inspect the exported orientation, excluding the build plate and 45° faces.
export function overhangArea(parts){
  let area=0;
  for(const {positions:p,indices} of parts) for(let i=0;i<(indices?.length??p.length/3);i+=3){
    const a=3*(indices?.[i]??i),b=3*(indices?.[i+1]??i+1),c=3*(indices?.[i+2]??i+2);
    const x=p[a],y=p[a+1],z=p[a+2],ax=p[b],ay=p[b+1],az=p[b+2],bx=p[c],by=p[c+1],bz=p[c+2];
    if(Math.max(z,az,bz)<.008) continue;
    const u=[ax-x,ay-y,az-z],v=[bx-x,by-y,bz-z];
    const nz=u[0]*v[1]-u[1]*v[0];
    if(nz>=0) continue;
    const n=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],nz);
    if(nz<-.716*n) area-=nz/2;
  }
  return area;
}

export const supportStatus=parts=>overhangArea(parts)<.12
  ?'Поддержки: не требуются (0%)'
  :'Поддержки: проверьте свесы в слайсере.';
