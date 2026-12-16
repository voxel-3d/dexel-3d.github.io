import * as THREE from 'three';

export function createLampShowroom({canvas,viewport,toolbar,styles,build,selectStyle,onMode,requestDraw}){
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x241a16);scene.fog=new THREE.Fog(0x241a16,1800,3800);
  const camera=new THREE.PerspectiveCamera(40,1,1,4200),aim=new THREE.Vector3();
  camera.up.set(0,0,1);
  const common=(colour,roughness=.74)=>new THREE.MeshStandardMaterial({color:colour,roughness});
  const wall=common(0x514139),wood=common(0x845735,.55),edge=common(0x382820),metal=common(0x211c1a);
  const grainSize=128,grainBytes=new Uint8Array(grainSize*grainSize*4);
  for(let y=0;y<grainSize;y++)for(let x=0;x<grainSize;x++){
    const ridge=y+.45*Math.sin(x/14+y/11)+.7*Math.cos(x/37+y/22);
    const level=Math.round(223+12*Math.sin(ridge*.69)+6*Math.sin(ridge*1.67)+4*Math.sin(ridge*3.13+x*.06));
    grainBytes.set([level,level,level,255],(y*grainSize+x)*4);
  }
  const grain=new THREE.DataTexture(grainBytes,grainSize,grainSize);
  grain.colorSpace=THREE.SRGBColorSpace;grain.generateMipmaps=true;
  grain.wrapS=grain.wrapT=THREE.RepeatWrapping;grain.repeat.set(1.35,3.5);
  grain.minFilter=THREE.LinearMipmapLinearFilter;grain.magFilter=THREE.LinearFilter;grain.needsUpdate=true;
  wood.map=grain;
  const slats=common(0x38241c),lightBar=new THREE.MeshBasicMaterial({color:0xffbe76});
  function block(w,d,h,x,y,z,material){
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,d,h),material);
    mesh.position.set(x,y,z);scene.add(mesh);return mesh;
  }
  const rows=Math.ceil(styles.length/4),firstShelf=12,shelfGap=178,shelfY=108;
  const displayY=shelfY-47,maxModelHeight=142,rackBottom=-15,deskY=-326;
  const rackTop=firstShelf+(rows-1)*shelfGap+maxModelHeight+28,rackHeight=rackTop-rackBottom;
  block(1900,24,rackHeight+200,0,shelfY+165,(rackHeight+100)/2,wall);
  block(1900,1800,24,0,-350,-116,edge);
  for(let x=-900;x<=900;x+=28)block(9,13,rackHeight+140,x,shelfY+148,rackHeight/2+30,slats);
  const table=block(900,335,28,0,deskY,-14,wood);table.receiveShadow=true;
  block(905,25,57,0,deskY-140,-38,edge);
  for(const x of [-407,407])for(const y of [deskY-135,deskY+125])block(34,47,100,x,y,-76,metal);
  for(let row=0;row<rows;row++){
    const z=firstShelf+shelfGap*row;
    block(940,220,18,0,shelfY,z-9,wood);
    block(936,16,15,0,shelfY-109,z-8,edge);
    if(row){
      block(916,7,3,0,shelfY+75,z-20,lightBar);
      const lamp=new THREE.PointLight(0xffb367,39000,580,2);
      lamp.position.set(0,shelfY+53,z-25);scene.add(lamp);
    }
  }
  block(946,225,13,0,shelfY,rackTop-6.5,edge);
  for(const x of [-463,463])block(16,222,rackHeight,x,shelfY,(rackTop+rackBottom)/2,metal);
  scene.add(new THREE.HemisphereLight(0xffecd8,0x4c4151,2.03));
  for(const [x,y,z,power] of [[-440,-660,660,130000],[455,-680,630,105000],[0,-770,321,57000]]){
    const light=new THREE.PointLight(0xffe1bc,power,1300,2);light.position.set(x,y,z);scene.add(light);
  }
  const stage=new THREE.Group(),stagePos=new THREE.Vector3(0,deskY,0);
  scene.add(stage);stage.visible=false;
  // Familiar references use the same millimetres as the editable CAD model.
  const scaleProps=new THREE.Group(),cup=new THREE.Group();
  scene.add(scaleProps);scaleProps.visible=false;
  scaleProps.add(cup);
  const ceramic=common(0xc9c5b0,.37);
  const profile=[[0,0],[32,0],[36,4],[39,13],[39,89],[38,92],[35.5,92],[34.5,89],[34.5,12],[30,7],[0,7]];
  const mug=new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r,z])=>new THREE.Vector2(r,z)),48),ceramic);
  mug.rotation.x=Math.PI/2;cup.add(mug);
  const handle=new THREE.Mesh(new THREE.TorusGeometry(21,3.8,12,32),ceramic);
  handle.rotation.x=Math.PI/2;handle.scale.x=.8;handle.position.set(43,0,49);cup.add(handle);
  const scaleBlock=(w,d,h,colour,parent)=>{
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,d,h),common(colour));
    mesh.castShadow=true;parent.add(mesh);return mesh;
  };
  mug.castShadow=handle.castShadow=true;
  const card=new THREE.Group(),ruler=new THREE.Group();
  scaleProps.add(card,ruler);
  scaleBlock(85.6,54,.76,0x354858,card).position.z=.38;
  scaleBlock(12,10,.08,0xa18b69,card).position.set(-22,7,.80);
  scaleBlock(154,21,1.3,0xa99a83,ruler).position.z=.65;
  const ticks=document.createElement('canvas');
  ticks.width=768;ticks.height=108;
  const ink=ticks.getContext('2d');
  if(ink){
    ink.strokeStyle='#352b21';ink.fillStyle='#352b21';ink.lineWidth=2;ink.font='22px sans-serif';
    for(let i=0;i<=150;i+=5){
      const x=(i+2)/154*ticks.width;
      const length=i%50===0?36:i%10===0?27:16;
      ink.beginPath();ink.moveTo(x,5);ink.lineTo(x,5+length);ink.stroke();
      if(i%50===0)ink.fillText(String(i),Math.min(x+5,ticks.width-39),72);
    }
    const texture=new THREE.CanvasTexture(ticks);texture.colorSpace=THREE.SRGBColorSpace;
    const markings=new THREE.Mesh(new THREE.PlaneGeometry(154,21),new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
    markings.position.z=1.32;ruler.add(markings);
  }
  const stageKey=new THREE.DirectionalLight(0xffe4c5,1.38);
  stageKey.position.set(-155,deskY-160,350);stageKey.target.position.copy(stagePos);
  stageKey.castShadow=true;stageKey.shadow.mapSize.set(256,256);
  Object.assign(stageKey.shadow.camera,{left:-228,right:228,bottom:-214,top:214,near:5,far:820});
  stageKey.shadow.normalBias=.28;stageKey.shadow.bias=-.00008;stageKey.visible=false;
  scene.add(stageKey,stageKey.target);
  const style=document.createElement('style');
  style.textContent=`
    .suite-layout.lamp-showroom-active{display:block!important;height:auto;min-height:0}
    .lamp-showroom-active .suite-settings,.lamp-showroom-active .suite-footer,.lamp-showroom-active #lamp-assembly,.lamp-showroom-active #lamp-photo-note{display:none!important}
    .lamp-showroom-active .suite-preview{display:flex;flex-direction:column;width:100%;min-width:0}
    .lamp-showroom-active .suite-scene{height:clamp(255px,calc(100dvh - 158px),1080px);flex:none;touch-action:none}
    .lamp-showroom-active .suite-scene canvas{touch-action:none}
    .suite-camera.is-showroom{justify-content:flex-start;flex-wrap:wrap;gap:.45rem .7rem}
    .suite-camera.is-showroom>:not(.lamp-showroom-exit):not(.lamp-showroom-list){display:none!important}
    .lamp-showroom-list{display:flex;flex:1 1 32rem;gap:.45rem;align-items:center;flex-wrap:wrap;min-width:0}
    .lamp-showroom-list[hidden],.lamp-showroom-exit[hidden],.lamp-showroom-enter[hidden]{display:none!important}
    .lamp-showroom-list select{max-width:100%;min-width:0;color:#ffebda;background:#2c231e;padding:.42rem;border:1px solid #aa8565;border-radius:.35rem}
    .lamp-showroom-list button{white-space:normal;max-width:100%}
    .lamp-showroom-list output{flex:1 1 14rem;font-size:.83rem;color:#ffe1b8;min-width:0;max-width:100%;overflow-wrap:anywhere}
    @media(max-width:600px){
      .lamp-showroom-list{flex-basis:100%}
      .lamp-showroom-list select{flex:1 1 10rem}
      .lamp-showroom-list output{flex-basis:100%}
    }
    .lamp-showroom-fade{position:absolute;inset:0;z-index:35;pointer-events:none;background:#130f0e;opacity:0;transition:opacity .2s ease}
    @media(max-width:600px){.lamp-showroom-active .suite-scene{height:clamp(255px,calc(100dvh - 203px),640px)}}
    @media(prefers-reduced-motion:reduce){.lamp-showroom-fade{transition:none}}
  `;
  document.head.append(style);
  const button=(caption,fn)=>Object.assign(document.createElement('button'),{type:'button',className:'suite-btn',textContent:caption,onclick:fn});
  const enterBtn=button('Выбрать лампу на стеллаже',()=>toggle(true));enterBtn.classList.add('lamp-showroom-enter');
  const exitBtn=button('Вернуться к настройкам',()=>toggle(false));exitBtn.classList.add('lamp-showroom-exit');exitBtn.hidden=true;
  toolbar.prepend(enterBtn,exitBtn);
  const shade=document.createElement('div');shade.className='lamp-showroom-fade';shade.setAttribute('aria-hidden','true');
  if(getComputedStyle(viewport).position==='static')viewport.style.position='relative';
  viewport.append(shade);
  const hud=document.createElement('div');hud.className='lamp-showroom-list';hud.hidden=true;hud.setAttribute('role','group');hud.setAttribute('aria-label','Управление стеллажом');
  const list=document.createElement('select');list.setAttribute('aria-label','Выбрать лампу');list.append(new Option('Общий вид стеллажа',''));
  const open=button('Настроить размеры и вырезы',()=>{
    if(!chosen?.ready)return;
    selectStyle(chosen.key);toggle(false);
  });open.disabled=true;
  const overview=button('К стеллажу',()=>choose(null));
  const status=document.createElement('output');status.setAttribute('aria-live','polite');
  hud.append(list,overview,open,status);toolbar.append(hud);
  const slots=new Map(),hitList=[];
  const featured=new Set(['wave','torii','pagodaLantern','decoTower']);
  const shelfOrder=[...styles.filter(([key])=>!featured.has(key)),...styles.filter(([key])=>featured.has(key))];
  for(const [key,label] of styles)list.add(new Option(label,key));
  for(const [i,[key,label]] of shelfOrder.entries()){
    const x=(i%4-1.5)*220,z=firstShelf+Math.floor(i/4)*shelfGap;
    const holder=new THREE.Group();holder.position.set(x,displayY,z+1);scene.add(holder);
    const stand=block(146,105,3,x,displayY,z+1.4,edge);
    stand.userData.showroomKey=key;hitList.push(stand);
    slots.set(key,{key,label,holder,stand,size:new THREE.Vector3(110,75,125),ready:false,failed:false});
  }
  let shown=false,chosen=null,loading=false,frame=0,timer=0,version=0,down=null;
  const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function statusLine(){
    if(chosen)status.textContent=chosen.label+(chosen.ready?' · Потяните, чтобы повернуть. Для масштаба: линейка 15 см, кружка 9 см, карточка.':chosen.failed?' · Не удалось открыть.':' · Подготавливаю модель…');
    else{
      const n=[...slots.values()].filter(p=>p.ready).length;
      status.textContent=n===slots.size?'Нажмите на лампу или выберите её в списке.':('Готово к осмотру: '+n+' из '+slots.size);
    }
    open.disabled=!chosen?.ready;
  }
  // Rack slots share one real-world scale. An unusually large model can
  // reduce the common scale, but cannot shrink independently of its peers.
  let rackScale=.47;
  function fitToShelf(slot){
    const {size,center,bottom}=slot.metrics;
    slot.holder.scale.setScalar(rackScale);
    for(const mesh of slot.holder.children)mesh.position.set(-center.x,-center.y,-bottom+3/rackScale);
    slot.size.copy(size).multiplyScalar(rackScale);
    slot.stand.scale.x=Math.max(1,(slot.size.x+4)/146);
    slot.stand.scale.y=Math.max(1,(slot.size.y+4)/105);
  }
  function register(slot,result){
    const bounds=new THREE.Box3();
    const route=result.led?.points;
    for(const p of result.view){
      if(!p.positions?.length)continue;
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.BufferAttribute(p.positions,3));g.computeVertexNormals();g.computeBoundingBox();
      bounds.union(g.boundingBox);
      let power=0;
      if(route?.length&&p.glow){
        const c=g.boundingBox.getCenter(new THREE.Vector3());
        const stride=Math.max(1,Math.floor(route.length/22));
        for(let i=0;i<route.length;i+=stride){
          const [x,y,z]=route[i];
          power=Math.max(power,2100/(1400+(x-c.x)**2+(y-c.y)**2+(z-c.z)**2));
        }
        power=Math.min(1.32,.43+power);
      }
      const material=new THREE.MeshStandardMaterial({color:p.color??0x716353,roughness:.67,
        emissive:0xffbd77,emissiveIntensity:power});
      const mesh=new THREE.Mesh(g,material);mesh.userData.showroomKey=slot.key;
      slot.holder.add(mesh);hitList.push(mesh);
    }
    if(bounds.isEmpty())throw new Error('Empty model');
    const size=bounds.getSize(new THREE.Vector3());
    slot.metrics={size,center:bounds.getCenter(new THREE.Vector3()),bottom:bounds.min.z};
    const nextScale=Math.min(rackScale,192/Math.max(size.x,1),115/Math.max(size.y,1),maxModelHeight/Math.max(size.z,1));
    if(nextScale<rackScale){
      rackScale=nextScale;
      for(const loaded of slots.values())if(loaded.metrics)fitToShelf(loaded);
    }else fitToShelf(slot);
    slot.ready=true;
  }
  async function queue(){
    if(loading)return;loading=true;
    try{
      while(shown){
        const slot=chosen&&!chosen.ready&&!chosen.failed?chosen:[...slots.values()].find(s=>!s.ready&&!s.failed);
        if(!slot)break;
        await new Promise(ok=>setTimeout(ok,38));
        if(!shown)break;
        try{register(slot,await build(slot.key));}catch{slot.failed=true;}
        if(shown&&chosen===slot&&slot.ready)choose(slot);
        if(shown){statusLine();requestDraw();}
      }
    }finally{loading=false;}
  }
  function placeCamera(position,target){
    camera.position.copy(position);aim.copy(target);camera.lookAt(aim);
  }
  function home(){
    const target=new THREE.Vector3(0,shelfY,(rackTop+rackBottom)/2);
    // Keep the entire display visible while filling as much of the viewport as possible.
    // The shallow angle keeps the top lamps clear of the shelf above.
    const direction=new THREE.Vector3(.065,-1,.055).normalize();
    const test=camera.clone(),corner=new THREE.Vector3();
    const base=target.clone();
    const fits=distance=>{
      test.position.copy(base).addScaledVector(direction,distance);test.lookAt(base);
      test.updateMatrixWorld(true);
      for(const x of [-474,474])for(const y of [shelfY-118,shelfY+114]){
        for(const z of [rackBottom,rackTop]){
          corner.set(x,y,z).project(test);
          if(Math.abs(corner.x)>.92||Math.abs(corner.y)>.92)return false;
        }
      }
      return true;
    };
    let near=260,far=5900;
    for(let i=0;i<15;i++){
      const mid=(near+far)/2;
      if(fits(mid))far=mid;else near=mid;
    }
    return [target.clone().addScaledVector(direction,far),target];
  }
  function glide(position,target,duration,done){
    cancelAnimationFrame(frame);
    if(reduced()){placeCamera(position,target);requestDraw();done?.();return;}
    const start=performance.now(),from=camera.position.clone(),origin=aim.clone();
    const positionNow=new THREE.Vector3(),targetNow=new THREE.Vector3();
    function tick(now){
      if(!shown)return;
      const t=Math.min(1,(now-start)/duration),k=t*t*(3-2*t);
      placeCamera(positionNow.lerpVectors(from,position,k),targetNow.lerpVectors(origin,target,k));requestDraw();
      if(t<1)frame=requestAnimationFrame(tick);else done?.();
    }
    frame=requestAnimationFrame(tick);
  }
  function showOnDesk(slot,token){
    if(!shown||token!==version)return;
    const cut=()=>{
      if(!shown||token!==version)return;
      stage.clear();stage.position.copy(stagePos);
      const miniatureScale=slot.holder.scale.x;
      const size=slot.size.clone().divideScalar(miniatureScale);
      for(const m of slot.holder.children){
        const item=m.clone();item.position.z-=3/miniatureScale;
        item.castShadow=item.material.emissiveIntensity===0;item.receiveShadow=true;stage.add(item);
      }
      scaleProps.position.copy(stagePos);
      cup.position.set(size.x/2+55,3,0);
      card.position.set(-Math.max(58,size.x*.33),-Math.max(39,size.y/2+13),0);card.rotation.z=.16;
      ruler.position.set(5,-Math.max(83,size.y/2+43),0);ruler.rotation.z=-.09;
      stage.visible=true;scaleProps.visible=true;stageKey.visible=true;
      const target=stagePos.clone().add(new THREE.Vector3(camera.aspect<1?35:18,-12,Math.max(40,size.z*.48)));
      const span=Math.max(231,size.x+125),aspect=Math.max(.45,camera.aspect);
      const distance=Math.max(270,size.z*2.15,span*(aspect<1?1.64:1.52)/Math.min(1.33,aspect));
      const angle=slot.key==='wave'?-.40:.39;
      placeCamera(target.clone().add(new THREE.Vector3(angle,-.96,.28).multiplyScalar(distance)),target);
      requestDraw();
      requestAnimationFrame(()=>{if(token===version)shade.style.opacity='0';});
    };
    if(reduced())cut();
    else{shade.style.opacity='1';timer=setTimeout(cut,210);}
  }
  function choose(slot){
    const token=++version;clearTimeout(timer);shade.style.opacity='0';stage.visible=false;scaleProps.visible=false;stageKey.visible=false;
    chosen=slot;list.value=slot?.key??'';statusLine();
    if(!slot){const [to,target]=home();glide(to,target,650);return;}
    const target=slot.holder.position.clone().add(new THREE.Vector3(0,0,Math.max(42,slot.size.z*.48)));
    const distance=Math.max(235,Math.max(slot.size.x,slot.size.z)*2.28);
    glide(target.clone().add(new THREE.Vector3(.38,-1,.13).multiplyScalar(distance)),target,670,()=>{
      if(slot.ready)showOnDesk(slot,token);
    });
    queue();
  }
  list.onchange=()=>choose(slots.get(list.value)??null);
  function toggle(active){
    if(active===shown)return;
    shown=active;hud.hidden=!active;exitBtn.hidden=!active;enterBtn.hidden=active;
    toolbar.classList.toggle('is-showroom',active);
    viewport.closest('.suite-layout')?.classList.toggle('lamp-showroom-active',active);
    down=null;onMode(active);
    if(active){
      chosen=null;list.value='';statusLine();
      camera.aspect=viewport.clientWidth/Math.max(1,viewport.clientHeight);
      camera.updateProjectionMatrix();
      const [to,target]=home();placeCamera(to,target);requestDraw();queue();
    }
    else {++version;cancelAnimationFrame(frame);clearTimeout(timer);shade.style.opacity='0';stage.visible=false;scaleProps.visible=false;stageKey.visible=false;requestDraw();}
  }
  const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
  const consume=e=>{e.stopImmediatePropagation();};
  canvas.addEventListener('pointerdown',e=>{
    if(!shown)return;consume(e);
    if(e.button===0){down={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);}
  },true);
  canvas.addEventListener('pointermove',e=>{
    if(!shown)return;consume(e);
    if(down?.id!==e.pointerId||!stage.visible)return;
    if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>5)down.moved=true;
    if(!down.moved)return;
    const v=camera.position.clone().sub(aim),r=v.length();
    const pitch=Math.max(-.22,Math.min(.95,Math.asin(v.z/r)+(e.clientY-down.lastY)*.004));
    const limit=Math.PI*.45;
    const angle=Math.max(-limit,Math.min(limit,Math.atan2(v.x,-v.y)-(e.clientX-down.lastX)*.006));
    const level=r*Math.cos(pitch);
    camera.position.copy(aim).add(new THREE.Vector3(level*Math.sin(angle),-level*Math.cos(angle),r*Math.sin(pitch)));
    camera.lookAt(aim);down.lastX=e.clientX;down.lastY=e.clientY;requestDraw();
  },true);
  canvas.addEventListener('pointerup',e=>{
    if(!shown)return;consume(e);
    const press=down;down=null;
    if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
    if(press?.id!==e.pointerId||press.moved||Math.hypot(e.clientX-press.x,e.clientY-press.y)>6)return;
    const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;
    ndc.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);
    camera.updateMatrixWorld(true);scene.updateMatrixWorld(true);ray.setFromCamera(ndc,camera);
    const stageHit=stage.visible&&ray.intersectObjects(stage.children,false).length;
    if(stageHit)return;
    const hit=ray.intersectObjects(hitList,false)[0];
    if(hit)choose(slots.get(hit.object.userData.showroomKey));
  },true);
  canvas.addEventListener('pointercancel',e=>{if(shown){down=null;consume(e);}},true);
  canvas.addEventListener('wheel',e=>{
    if(!shown)return;consume(e);
    if(!stage.visible)return;e.preventDefault();
    const v=camera.position.clone().sub(aim),r=v.length();
    v.setLength(Math.min(850,Math.max(130,r*Math.exp(e.deltaY*.001))));
    camera.position.copy(aim).add(v);requestDraw();
  },{capture:true,passive:false});
  viewport.closest('.suite-preview')?.addEventListener('keydown',e=>{if(shown&&e.key==='Escape'){e.preventDefault();choose(null);}});
  return {get active(){return shown;},open:()=>toggle(true),render(renderer){
    const aspect=viewport.clientWidth/Math.max(1,viewport.clientHeight);
    if(aspect!==camera.aspect){
      camera.aspect=aspect;camera.updateProjectionMatrix();
      if(!chosen){cancelAnimationFrame(frame);const [to,target]=home();placeCamera(to,target);}
    }
    renderer.render(scene,camera);
  }};
}
