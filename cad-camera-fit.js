import {Box3, Vector3, MathUtils} from 'three';

export function fitVisibleMeshes(camera,controls,root,direction,width,height,coverage=.60){
  if(!width||!height) return null;
  const bounds=new Box3(), meshes=[];
  const collect=mesh=>{
    if(!mesh.isMesh||mesh.userData.ignoreCameraFit||!mesh.geometry.getAttribute('position')) return;
    meshes.push(mesh);
    bounds.expandByObject(mesh,true);
  };
  for(const item of Array.isArray(root)?root:[root]){
    item.updateWorldMatrix(true,true);
    item.traverseVisible(collect);
  }
  if(bounds.isEmpty()) return null;

  const center=bounds.getCenter(new Vector3());
  const axis=new Vector3(...direction).normalize();
  const right=new Vector3().crossVectors(camera.up,axis).normalize();
  const up=new Vector3().crossVectors(axis,right);
  camera.aspect=width/height;
  const point=new Vector3(), projected=[];
  let nearest=0;
  for(const mesh of meshes){
    const positions=mesh.geometry.getAttribute('position');
    for(let i=0;i<positions.count;i++){
      point.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld).sub(center);
      const depth=point.dot(axis);
      projected.push(point.dot(right)/camera.aspect,point.dot(up),depth);
      nearest=Math.max(nearest,depth);
    }
  }

  const halfAngle=Math.tan(MathUtils.degToRad(camera.fov*.5));
  function silhouette(distance){
    let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
    for(let i=0;i<projected.length;i+=3){
      const scale=1/((distance-projected[i+2])*halfAngle);
      const x=projected[i]*scale,y=projected[i+1]*scale;
      left=Math.min(left,x);right=Math.max(right,x);
      bottom=Math.min(bottom,y);top=Math.max(top,y);
    }
    return {coverage:Math.max(right-left,top-bottom)/2,x:(left+right)/2,y:(bottom+top)/2};
  }

  const length=bounds.getSize(new Vector3()).length();
  let low=nearest+Math.max(.00001,length*.0001), high=nearest+length*4+.01;
  while(silhouette(high).coverage>coverage) high*=2;
  for(let i=0;i<22;i++){
    const mid=(low+high)/2;
    if(silhouette(mid).coverage>coverage) low=mid;
    else high=mid;
  }
  const offset=silhouette(high);
  camera.setViewOffset(width,height,offset.x*width/2,-offset.y*height/2,width,height);
  camera.near=Math.max(.001,length/5000);
  camera.far=Math.max(1000,high*12);
  camera.updateProjectionMatrix();
  controls.target.copy(center);
  camera.position.copy(center).addScaledVector(axis,high);
  controls.update();
  return {bounds,distance:high};
}
