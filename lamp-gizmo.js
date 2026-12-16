import * as THREE from 'three';

export function createLampGizmo({scene,viewport,canvas,camera,controls,group,getView,getNode,getField,draw,enabled=()=>true}){
  const handles=new THREE.Group(),box=new THREE.Box3(),temp=new THREE.Box3(),rays=new THREE.Raycaster();
  const ndc=new THREE.Vector2(),plane=new THREE.Plane(),hit=new THREE.Vector3();
  const center=new THREE.Vector3(),size=new THREE.Vector3();
  const badge=document.createElement('output');
  badge.setAttribute('aria-live','polite');badge.hidden=true;
  badge.style.cssText='position:absolute;z-index:6;left:.7rem;bottom:.7rem;padding:.45rem;background:#231b13;color:#ffe4bd;border:1px solid #8e6e4a;border-radius:.35rem;pointer-events:none';
  if(getComputedStyle(viewport).position==='static')viewport.style.position='relative';
  viewport.append(badge);scene.add(handles);
  const defs=[['z',1],['z',-1],['x',1],['x',-1],['y',1],['y',-1]];
  for(const [axis,sign] of defs){
    const material=new THREE.MeshBasicMaterial({color:axis==='z'?0xffc15d:axis==='x'?0x71d6ff:0x9fe398,depthTest:false});
    const mesh=new THREE.Mesh(new THREE.SphereGeometry(3,14,10),material);
    mesh.renderOrder=30;mesh.userData={axis,sign};handles.add(mesh);
  }
  let drag=null;
  function active(){return ['assembly','exploded'].includes(getView())&&enabled();}
  function parameter(node,axis){
    if(node==='roof')return axis==='z'?'roofRise':'roofOverhang';
    if(node==='base')return axis==='z'?null:'bottom';
    if(['all','frame','diffuser'].includes(node))return axis==='z'?'height':'bottom';
    return null;
  }
  function sync(){
    const node=getNode();
    box.makeEmpty();
    if(active()){
      group.updateMatrixWorld(true);
      for(const mesh of group.children)if(mesh.visible&&mesh.isMesh&&mesh.userData.partKey&&
        (node==='all'||mesh.userData.partKey===node))box.union(temp.setFromObject(mesh));
    }
    handles.visible=!box.isEmpty();
    if(!handles.visible){draw();return;}
    box.getCenter(center);box.getSize(size);
    for(const mesh of handles.children){
      const {axis,sign}=mesh.userData, key=parameter(node,axis),input=key&&getField(key);
      mesh.visible=!!(input&&input.type==='number'&&!input.closest('label')?.hidden);
      mesh.position.copy(center);mesh.position[axis]+=sign*(size[axis]/2+5);
      mesh.scale.setScalar(Math.max(.75,camera.position.distanceTo(center)/520));
    }
    handles.updateMatrixWorld(true);
    if(drag)refreshBadge(drag.input.valueAsNumber);
    draw();
  }
  function project(e){
    const rect=canvas.getBoundingClientRect();
    ndc.set((e.clientX-rect.left)*2/rect.width-1,1-(e.clientY-rect.top)*2/rect.height);
    camera.updateMatrixWorld(true);rays.setFromCamera(ndc,camera);
  }
  function pick(e){
    if(!active()||!handles.visible)return null;
    project(e);
    return rays.intersectObjects(handles.children.filter(m=>m.visible),false)[0]?.object;
  }
  function consume(e){e.preventDefault();e.stopImmediatePropagation();}
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||drag)return;
    const mesh=pick(e);if(!mesh)return;
    const {axis,sign}=mesh.userData,key=parameter(getNode(),axis),input=getField(key);
    if(!Number.isFinite(input?.valueAsNumber))return;
    const normal=camera.getWorldDirection(new THREE.Vector3());
    plane.setFromNormalAndCoplanarPoint(normal,mesh.position);
    if(!rays.ray.intersectPlane(plane,hit)||1-normal[axis]**2<.12)return;
    drag={id:e.pointerId,axis,sign,key,input,start:input.valueAsNumber,from:hit[axis],factor:1-normal[axis]**2,wasEnabled:controls.enabled};
    controls.enabled=false;
    canvas.setPointerCapture(e.pointerId);
    badge.hidden=false;refreshBadge(drag.start);consume(e);
  },true);
  function refreshBadge(value){
    const {input,start,key}=drag;
    const label=input.closest('label')?.firstElementChild?.textContent?.replace(/, мм$/,'')??'Размер';
    const delta=value-start;
    const oversize=group.children.some(mesh=>{
      if(!mesh.isMesh||!mesh.visible||!mesh.userData.partKey)return false;
      const bounds=temp.setFromObject(mesh);
      const x=bounds.max.x-bounds.min.x,y=bounds.max.y-bounds.min.y;
      return Math.max(x,y)>250&&(x+y)/Math.SQRT2>250;
    });
    badge.textContent=label+': '+value.toFixed(1)+' мм ('+(delta>=0?'+':'')+delta.toFixed(1)+')'+
      (oversize?' · Проверьте раскладку: габарит больше рабочей зоны.':'');
  }
  canvas.addEventListener('pointermove',e=>{
    if(!drag){canvas.style.cursor=pick(e)?'grab':'';return;}
    if(e.pointerId!==drag.id)return;
    project(e);
    if(rays.ray.intersectPlane(plane,hit)){
      const {input,start,axis,sign,key,from,factor}=drag;
      const delta=sign*(hit[axis]-from)/factor*(key==='roofOverhang'||axis==='z'?1:2);
      const step=e.shiftKey?.1:.5;
      const min=input.min===''?-Infinity:Number(input.min),max=input.max===''?Infinity:Number(input.max);
      const value=Math.max(min,Math.min(max,Math.round((start+delta)/step)*step));
      if(input.valueAsNumber!==value){
        input.dataset.gizmoPrecision='true';
        input.value=value.toFixed(1);
        input.dispatchEvent(new Event('input',{bubbles:true}));
      }
      refreshBadge(value);
    }
    canvas.style.cursor=drag.axis==='z'?'ns-resize':'ew-resize';
    consume(e);
  },true);
  function end(e){
    if(drag?.id!==e.pointerId)return;
    controls.enabled=drag.wasEnabled;
    drag=null;badge.hidden=true;canvas.style.cursor='';
    if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
    if(e.type!=='lostpointercapture')consume(e);
    sync();
  }
  canvas.addEventListener('pointerup',end,true);
  canvas.addEventListener('pointercancel',end,true);
  canvas.addEventListener('lostpointercapture',end,true);
  canvas.addEventListener('pointerleave',()=>{if(!drag)canvas.style.cursor='';},true);
  return {sync};
}
