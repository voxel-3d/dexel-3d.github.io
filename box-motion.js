const clamp = value => Math.max(0,Math.min(1,value));
const ease = t => t<.5?4*t*t*t:1-((-2*t+2)**3)/2;

export function lidPose(mesh,part,model,p,opening){
  const attributes=mesh.geometry.attributes;
  const {position,normal}=attributes;
  if(model.tambourPath){
    const {center,bend,back,seat,travel}=model.tambourPath;
    const source=model.tambourPositions, normals=mesh.userData.restNormals;
    const arc=bend*Math.PI/2;
    for(let i=0;i<source.length;i+=3){
      const offset=source[i+1]+travel*opening-center[0];
      const angle=Math.min(Math.PI/2,Math.max(0,offset/bend));
      const sin=Math.sin(angle), cos=Math.cos(angle);
      const z=source[i+2];
      position.array[i+1]=offset<=0?source[i+1]+travel*opening:
        offset>=arc?back+z:center[0]+(bend+z)*sin;
      position.array[i+2]=offset<=0?z:
        offset>=arc?center[1]-(offset-arc)-seat:center[1]+(bend+z)*cos-seat;
      normal.array[i+1]=normals[i+1]*cos+normals[i+2]*sin;
      normal.array[i+2]=-normals[i+1]*sin+normals[i+2]*cos;
    }
    position.needsUpdate=normal.needsUpdate=true;
    return;
  }
  if(model.hingeAxis||model.assembledParts){
    const [y,z]=model.hingeAxis??[p.depth/2,p.wall+p.height];
    const angle=-opening*(model.assembledParts?Math.PI/2:Math.PI*model.openingAngle/180);
    const pivotZ=z-part.seat;
    mesh.rotation.x=angle;
    mesh.position.y=y-y*Math.cos(angle)+pivotZ*Math.sin(angle);
    mesh.position.z=z-y*Math.sin(angle)-pivotZ*Math.cos(angle);
    return;
  }
  if(p.lid==='slide'){
    mesh.position.y=-opening*(model.slideTravel??(p.depth+p.wall+p.gap)*.92);
    return;
  }
  const release=p.lid==='snap'?.22:0;
  const lift=clamp((opening-release)/.58);
  const aside=clamp((opening-release-.4)/(1-release-.4));
  mesh.position.z=part.seat+lift*Math.max(35,2-part.bounds.min[2]);
  mesh.position.y=-aside*p.depth*.29;
  if(p.lid==='snap'){
    const source=part.positions;
    const sides=p.lidVariant==='sides';
    const zone=Math.min((sides?p.depth:p.width)*.22,12)/2+.6;
    const flex=(p.gap+.8)*clamp(opening/release)*(1-clamp((lift-.28)/.32));
    for(let i=0;i<source.length;i+=3){
      const x=source[i],y=source[i+1],z=source[i+2];
      const along=sides?x:y, across=sides?y:x;
      const tab=Math.abs(across)<=zone&&Math.abs(along)>(sides?p.width:p.depth)/2;
      position.array[i+(sides?0:1)]=along+(tab?Math.sign(along)*flex*clamp(-z/p.lip):0);
    }
    position.needsUpdate=true;
  }
}

export function mountBoxMotion({slider,toggle,zero,full,output,setPose}){
  let opening=0,frame=0,direction=1,origin=0;
  const half=1700;
  const inverseEase=y=> y<.5?Math.cbrt(y/4):1-Math.cbrt((1-y)/4);

  function reflect(){
    const percent=Math.round(opening*100);
    slider.value=percent;
    output.value=percent+'%';
    toggle.textContent=frame?'⏸ Пауза':'▶ Анимация';
    toggle.setAttribute('aria-pressed',String(Boolean(frame)));
  }
  function stop(){
    cancelAnimationFrame(frame);
    frame=0;
    reflect();
  }
  function set(value){
    stop();
    opening=value;
    reflect();
  }
  function manual(value){
    set(value);
    setPose(value,true);
  }
  function animate(now){
    const phase=((now-origin)/half)%2;
    direction=phase<1?1:-1;
    opening=ease(phase<1?phase:2-phase);
    reflect();
    setPose(opening,false);
    frame=requestAnimationFrame(animate);
  }
  slider.addEventListener('input',()=>manual(slider.valueAsNumber/100));
  zero.addEventListener('click',()=>manual(0));
  full.addEventListener('click',()=>manual(1));
  toggle.addEventListener('click',()=>{
    if(frame){stop();setPose(opening,true);return;}
    if(opening===1) direction=-1;
    else if(opening===0) direction=1;
    const phase=inverseEase(opening);
    origin=performance.now()-(direction===1?phase:2-phase)*half;
    frame=requestAnimationFrame(animate);
    reflect();
    setPose(opening,true);
  });
  return {set,stop,value:()=>opening,enable(enabled){
    for(const control of [slider,toggle,zero,full]) control.disabled=!enabled;
    if(!enabled) stop();
  }};
}
