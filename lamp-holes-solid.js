// Map preview-space cuts to a print part only after proving rigid mesh correspondence.
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>a.map(v=>v/Math.hypot(...a));
const matrix=(a,b,c,t)=>[...a,0,...b,0,...c,0,...t,1];
function rigidPose(source,target){
  if(source===target)return matrix([1,0,0],[0,1,0],[0,0,1],[0,0,0]);
  const a=source.getMesh(), b=target.getMesh();
  if(a.triVerts.length!==b.triVerts.length||a.vertProperties.length/a.numProp!==b.vertProperties.length/b.numProp)return;
  const point=(m,i)=>[0,1,2].map(j=>m.vertProperties[m.triVerts[i]*m.numProp+j]);
  const start=point(a,0),end=point(b,0),shift=sub(end,start);
  const close=(x,y)=>Math.abs(x-y)<.002;
  function verify(columns,delta){
    for(let i=0;i<a.triVerts.length;i++){
      const av=a.triVerts[i]*a.numProp,bv=b.triVerts[i]*b.numProp;
      const x=a.vertProperties[av],y=a.vertProperties[av+1],z=a.vertProperties[av+2];
      for(let j=0;j<3;j++)
        if(!close(delta[j]+columns[j]*x+columns[3+j]*y+columns[6+j]*z,b.vertProperties[bv+j]))return;
    }
    return matrix(columns.slice(0,3),columns.slice(3,6),columns.slice(6,9),delta);
  }
  const fast=verify([1,0,0,0,1,0,0,0,1],shift);
  if(fast)return fast;
  function basis(m,i){
    const origin=point(m,i), u=sub(point(m,i+1),origin),v=sub(point(m,i+2),origin);
    const n=cross(u,v);
    if(Math.hypot(...n)<.01)return;
    const x=norm(u),z=norm(n),y=cross(z,x);
    return {origin,u,v,axes:[x,y,z]};
  }
  for(let i=0;i<a.triVerts.length;i+=3){
    const left=basis(a,i),right=basis(b,i);
    if(!left||!right)continue;
    if(!close(dot(left.u,left.u),dot(right.u,right.u))||!close(dot(left.v,left.v),dot(right.v,right.v)))continue;
    const transform=[0,1,2].map(j=>[0,1,2].map(k=>left.axes.reduce((n,axis,index)=>n+axis[j]*right.axes[index][k],0)));
    const moved=[0,1,2].map(k=>transform.reduce((n,column,j)=>n+column[k]*left.origin[j],0));
    // A matched nondegenerate ordered triangle fixes the only possible rigid pose.
    return verify(transform.flat(),sub(right.origin,moved));
  }
}
// Find the first interior exit opposite the selected surface, not the
// opposite wall of a hollow lamp. Möller–Trumbore against the exact mesh.
function throughDepth(solid,point,normal){
  const {triVerts,vertProperties:v,numProp:n}=solid.getMesh();
  const [dx,dy,dz]=normal.map(x=>-x);
  let nearest=Infinity;
  for(let i=0;i<triVerts.length;i+=3){
    const a=triVerts[i]*n,b=triVerts[i+1]*n,c=triVerts[i+2]*n;
    const ex=v[b]-v[a],ey=v[b+1]-v[a+1],ez=v[b+2]-v[a+2];
    const fx=v[c]-v[a],fy=v[c+1]-v[a+1],fz=v[c+2]-v[a+2];
    const px=dy*fz-dz*fy,py=dz*fx-dx*fz,pz=dx*fy-dy*fx;
    const det=ex*px+ey*py+ez*pz;
    if(det>-.000001)continue; // only the back-facing exit along the inward ray
    const sx=point[0]-v[a],sy=point[1]-v[a+1],sz=point[2]-v[a+2];
    const u=(sx*px+sy*py+sz*pz)/det;
    if(u<-.00001||u>1.00001)continue;
    const qx=sy*ez-sz*ey,qy=sz*ex-sx*ez,qz=sx*ey-sy*ex;
    const j=(dx*qx+dy*qy+dz*qz)/det;
    if(j<-.00001||u+j>1.00001)continue;
    const t=(fx*qx+fy*qy+fz*qz)/det;
    if(t>.02&&t<nearest)nearest=t;
  }
  return nearest+.2;
}
export function cutLampHoles(m,result,holes){
  const messages=[];
  let volume=0;
  for(const h of holes){
    const mounted=result.view?.filter(p=>p.name===h.name);
    const separated=result.exploded?.filter(p=>p.name===h.name);
    const printable=result.groups.flatMap(group=>group.filter(p=>p.name===h.name).map(part=>({group,part})));
    const issue=()=>messages.push('Отверстие не применено: '+h.name);
    if(mounted?.length!==1||separated?.length!==1||printable.length!==1||printable[0].group.printSolid){issue();continue;}
    const source=mounted[0],targets=[source,separated[0],printable[0].part];
    const poses=targets.map(p=>rigidPose(source.solid,p.solid));
    if(poses.some(p=>!p)){issue();continue;}
    const normal=norm(h.normal);
    const depth=h.blind?h.depth:throughDepth(source.solid,h.point,normal), margin=.15;
    if(!Number.isFinite(depth)){issue();continue;}
    let tool=h.shape==='rect'?m.box(h.width,h.height,depth+margin,0,0,-depth):m.cylinder(h.width/2,depth+margin,-depth);
    tool=m.rotate(tool,[0,0,h.angle||0]);
    const reference=Math.abs(normal[2])<.9?[0,0,1]:[0,1,0];
    const tangent=norm(h.tangent??cross(reference,normal)),bitangent=cross(normal,tangent);
    tool=m.keep(tool.transform(matrix(tangent,bitangent,normal,h.point)));
    const cuts=targets.map((p,i)=>m.subtract(p.solid,m.keep(tool.transform(poses[i]))));
    if(cuts.some((s,i)=>s.isEmpty()||s.status()!=='NoError'||targets[i].solid.volume()-s.volume()<.001)){issue();continue;}
    volume+=targets[2].solid.volume()-cuts[2].volume();
    targets.forEach((p,i)=>{p.solid=cuts[i]});
    messages.push('Вырез применён: '+h.name+'.');
  }
  return {messages,volume};
}
