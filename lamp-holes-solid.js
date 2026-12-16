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
function traceWall(mesh,point,normal){
  const {triVerts,vertProperties:v,numProp:n}=mesh;
  const [dx,dy,dz]=normal.map(x=>-x);
  let nearest=Infinity,front=false;
  for(let i=0;i<triVerts.length;i+=3){
    const a=triVerts[i]*n,b=triVerts[i+1]*n,c=triVerts[i+2]*n;
    const ex=v[b]-v[a],ey=v[b+1]-v[a+1],ez=v[b+2]-v[a+2];
    const fx=v[c]-v[a],fy=v[c+1]-v[a+1],fz=v[c+2]-v[a+2];
    const px=dy*fz-dz*fy,py=dz*fx-dx*fz,pz=dx*fy-dy*fx;
    const det=ex*px+ey*py+ez*pz;
    if(Math.abs(det)<.000001)continue;
    const sx=point[0]-v[a],sy=point[1]-v[a+1],sz=point[2]-v[a+2];
    const u=(sx*px+sy*py+sz*pz)/det;
    if(u<-.00001||u>1.00001)continue;
    const qx=sy*ez-sz*ey,qy=sz*ex-sx*ez,qz=sx*ey-sy*ex;
    const j=(dx*qx+dy*qy+dz*qz)/det;
    if(j<-.00001||u+j>1.00001)continue;
    const t=(fx*qx+fy*qy+fz*qz)/det;
    if(det<0&&t>.02&&t<nearest)nearest=t;
    if(det>0&&Math.abs(t)<.15)front=true;
  }
  return {depth:nearest+.2,front};
}
// Use the very same array for preview and export.
export function perforationSpots({rows=3,cols=3,width=3,pitch=6,angle=0}={}){
  const limit=n=>Math.min(5,Math.max(1,Math.round(Number.isFinite(n)?n:3)));
  rows=limit(rows);cols=limit(cols);
  pitch=Math.max(width+1,Math.min(25,Number.isFinite(pitch)?pitch:6));
  const r=angle*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
  return Array.from({length:rows*cols},(_,i)=>{
    const x=(i%cols-(cols-1)/2)*pitch,y=(Math.floor(i/cols)-(rows-1)/2)*pitch;
    return [c*x-s*y,s*x+c*y];
  });
}
export function cutLampHoles(m,result,holes){
  const messages=[];
  let volume=0;
  for(const h of holes){
    const mounted=result.view?.filter(p=>p.name===h.name);
    const separated=result.exploded?.filter(p=>p.name===h.name);
    const printable=result.groups.flatMap(group=>group.filter(p=>p.name===h.name).map(part=>({group,part})));
    const grid=h.shape==='grid';
    const issue=()=>messages.push((grid?'Перфорация не применена. Выберите более широкую плоскую часть: ':'Отверстие не применено: ')+h.name);
    if(mounted?.length!==1||separated?.length!==1||printable.length!==1||printable[0].group.printSolid){issue();continue;}
    const source=mounted[0],targets=[source,separated[0],printable[0].part];
    const poses=targets.map(p=>rigidPose(source.solid,p.solid));
    if(poses.some(p=>!p)){issue();continue;}
    const normal=norm(h.normal),mesh=source.solid.getMesh(),margin=.15;
    const reference=Math.abs(normal[2])<.9?[0,0,1]:[0,1,0];
    const tangent=norm(h.tangent??cross(reference,normal)),bitangent=cross(normal,tangent);
    const tools=[];
    const translate=(point,x,y)=>point.map((v,j)=>v+x*tangent[j]+y*bitangent[j]);
    for(const [x,y] of grid?perforationSpots(h):[[0,0]]){
      const center=translate(h.point,x,y);
      const wall=traceWall(mesh,center,normal);
      let depth=h.blind&&!grid?h.depth:wall.depth;
      if(grid){
        // Reject the whole array instead of making clipped or floating holes near an edge.
        const radius=h.width/2+.5;
        const ring=Array.from({length:8},(_,i)=>{
          const a=Math.PI*i/4;
          return traceWall(mesh,translate(center,radius*Math.cos(a),radius*Math.sin(a)),normal);
        });
        if(!wall.front||ring.some(hit=>!hit.front||!Number.isFinite(hit.depth))){depth=Infinity;}
        else depth=Math.max(depth,...ring.map(hit=>hit.depth));
      }
      if(!Number.isFinite(depth)){tools.length=0;break;}
      let tool=h.shape==='rect'?m.box(h.width,h.height,depth+margin,0,0,-depth):m.cylinder(h.width/2,depth+margin,-depth);
      if(h.shape==='rect')tool=m.rotate(tool,[0,0,h.angle||0]);
      tools.push(m.keep(tool.transform(matrix(tangent,bitangent,normal,center))));
    }
    if(!tools.length){issue();continue;}
    const tool=tools.length===1?tools[0]:m.combine(tools);
    const cuts=targets.map((p,i)=>m.subtract(p.solid,m.keep(tool.transform(poses[i]))));
    if(cuts.some((s,i)=>s.isEmpty()||s.status()!=='NoError'||targets[i].solid.volume()-s.volume()<.001)){issue();continue;}
    volume+=targets[2].solid.volume()-cuts[2].volume();
    targets.forEach((p,i)=>{p.solid=cuts[i]});
    messages.push((grid?'Перфорация применена ('+tools.length+' отв.): ':'Вырез применён: ')+h.name+'.');
  }
  return {messages,volume};
}
