import * as THREE from 'three';
import {makeComposition} from './workshop-preview-presets.js';

const width=800, height=520;
const vec=(x,y,z)=>new THREE.Vector3(x,y,z);

function peiTexture(repetitions){
  const size=256;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');
  const grains=ctx.createImageData(size,size);
  // Fixed seed so regenerating assets keeps the same material.
  let seed=87391;
  const next=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return (seed>>>24)/255;
  };
  const pits=Float32Array.from({length:64*64},next);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const grain=pits[(y>>2)*64+(x>>2)];
    const value=122+grain*35+next()*68;
    grains.data.set([value,value,value,255],(y*size+x)*4);
  }
  ctx.putImageData(grains,0,0);
  const texture=new THREE.CanvasTexture(canvas);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.setScalar(repetitions);
  texture.anisotropy=8;
  return texture;
}

function lighting(scene,scale){
  scene.add(new THREE.HemisphereLight(0xffeddb,0x998173,1.48));
  // Offset three key-light samples so the combined penumbra is visibly soft.
  for(const [x,y,intensity] of [[-1.6,-1.4,.85],[-1.88,-1.24,.62],[-1.38,-1.58,.65]]){
    const key=new THREE.DirectionalLight(0xffe6c6,intensity);
    key.position.set(scale*x,scale*y,scale*2.7);
    key.castShadow=true;
    const shadow=key.shadow;
    shadow.mapSize.set(2048,2048);
    Object.assign(shadow.camera,{left:-scale, right:scale, top:scale, bottom:-scale, near:1, far:scale*6});
    shadow.bias=-.00015;
    shadow.normalBias=.027;
    scene.add(key);
  }
  const rim=new THREE.DirectionalLight(0xffa758,1.78);
  rim.position.set(scale*.5,scale*1.7,scale*1.3);
  const fill=new THREE.DirectionalLight(0xc8d7f0,.84);
  fill.position.set(scale*2.1,-scale*.3,scale*.8);
  scene.add(rim,fill);
}

function frame(display,direction){
  const bounds=new THREE.Box3().setFromObject(display);
  const center=bounds.getCenter(vec()), size=bounds.getSize(vec());
  const scale=Math.max(size.x,size.y,size.z);
  const camera=new THREE.PerspectiveCamera(36,width/height,.5,scale*40);
  camera.up.set(0,0,1);
  camera.position.copy(center).addScaledVector(direction,scale);
  camera.lookAt(center);
  camera.updateMatrixWorld();
  // Fit actual silhouette in both directions, including each assembled part.
  const projected=new THREE.Box2(), p=new THREE.Vector3();
  const view=new THREE.Matrix4().copy(camera.matrixWorldInverse);
  const point=new THREE.Vector2();
  display.traverse(child=>{
    if(!child.isMesh) return;
    const positions=child.geometry.getAttribute('position');
    for(let i=0;i<positions.count;i++){
      p.fromBufferAttribute(positions,i).applyMatrix4(child.matrixWorld).applyMatrix4(view);
      projected.expandByPoint(point.set(p.x,p.y));
    }
  });
  const span=projected.getSize(new THREE.Vector2());
  const offset=projected.getCenter(new THREE.Vector2());
  const right=vec().setFromMatrixColumn(camera.matrixWorld,0);
  const up=vec().setFromMatrixColumn(camera.matrixWorld,1);
  center.addScaledVector(right,offset.x).addScaledVector(up,offset.y);
  const fovHalf=Math.tan(THREE.MathUtils.degToRad(camera.fov)/2);
  const distance=Math.max(span.y,span.x/camera.aspect)/(2*fovHalf)*1.25 + .22*scale;
  camera.position.copy(center).addScaledVector(direction,distance);
  camera.lookAt(center);
  return {camera,scale};
}

export async function renderWorkshopPreview(id,wasm,builder,defaults,variant){
  return renderPreview(await makeComposition(id,wasm,builder,defaults,variant));
}

export function renderPreview({display,direction,lights=[]}){
  const {camera,scale}=frame(display,direction);
  const canvas=document.createElement('canvas');
  const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(width*2,height*2,false);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.18;

  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x171b21);
  const texture=peiTexture(scale*.38);
  const bed=new THREE.Mesh(new THREE.PlaneGeometry(scale*12,scale*12),new THREE.MeshStandardMaterial({
    color:0x34353a, map:texture, roughnessMap:texture, bumpMap:texture, bumpScale:.20, roughness:.85, metalness:.18
  }));
  bed.receiveShadow=true;
  bed.position.z=-.12;
  scene.add(bed,display,...lights);
  lighting(scene,scale);
  renderer.render(scene,camera);

  canvas.width=width;
  canvas.height=height;
  canvas.dataset.preview='ready';
  canvas.setAttribute('aria-label','Студийный рендер модели');
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(renderer.domElement,0,0,width,height);
  const light=ctx.createRadialGradient(width*.47,height*.43,height*.24,width*.5,height*.5,width*.64);
  light.addColorStop(0,'rgba(9,11,16,0)');
  light.addColorStop(1,'rgba(9,11,16,.47)');
  ctx.fillStyle=light;
  ctx.fillRect(0,0,width,height);

  renderer.dispose();
  renderer.forceContextLoss();
  scene.traverse(item=>{
    if(item.isMesh){item.geometry.dispose();item.material.dispose();}
  });
  texture.dispose();

  document.body.className='workshop-preview-page';
  document.body.style.cssText='margin:0;background:#111317;display:grid;place-items:center;min-height:100vh';
  canvas.style.cssText='display:block;width:min(100%,800px);height:auto';
  document.body.replaceChildren(canvas);
}
