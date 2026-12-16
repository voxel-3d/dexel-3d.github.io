const groups=[
  ['Основание и опоры', /основан|цокол|опор|нож|пятк|подстав|нижняя плит|нижняя обвяз/i,
    'Соберите секции основания и установите опоры. Оставьте доступ к выводу питания.'],
  ['Подключение подсветки', /стойка led|муфта led|сердечник|канал led|держатель led|^led$|^провод$|^выход$/i,
    'Проложите провод и уложите одну цельную ленту. Не перекручивайте её и не перегибайте на углах.'],
  ['Несущий каркас', /каркас|боковин|сто[йе]к|секци[яи]|задник|переклад|рама/i,
    'Совместите нижние выступы с пазами основания.'],
  ['Панели и рассеиватели', /рассеивател|реш[её]тк|перепл[её]т|фасад|панел|полотн/i,
    'Вставьте панели и рассеиватели в направляющие. Не зажимайте ленту панелями.'],
  ['Слои и ярусы', /./,
    'Установите оставшиеся слои по порядку, не закрывая канал ленты.'],
  ['Крыша и навершие', /крыш|корон|наверши|шпил|карниз|кровл/i,
    'Установите верхние детали и проверьте, что подсветка включается.']
];
export function assemblyCategory(name){
  if(groups[1][1].test(name))return 1;
  if(groups[0][1].test(name))return 0;
  if(groups[5][1].test(name)&&!/^задняя крышка/i.test(name))return 5;
  if(groups[3][1].test(name))return 3;
  if(groups[2][1].test(name))return 2;
  return 4;
}

// Each Shoji module contains its two faces, diffuser, side returns and
// cap. Move it as one piece and seat the three modules one at a time.
function shojiAssemblyStep(name){
  const match=/^(?:(?:Рама|Рассеиватель) · Секция Сёдзи|Боковина ширмы|Задник Сёдзи с двумя стойками|Карниз Сёдзи) ([123])$/.exec(name);
  return match?Number(match[1])-1:-1;
}
const shojiModules=[
  ['Левая секция','Соберите левую секцию и вставьте её передние и задние стойки в левые пазы.'],
  ['Средняя секция','Вставьте стойки высокой средней секции в центральные пазы.'],
  ['Правая секция','Установите правую секцию в оставшиеся пазы и проверьте подсветку.']
];

export function setupLampAssembly({panel,draw,camera,controls,glow}){
  const progress=panel.querySelector('input[type=range]');
  const note=panel.querySelector('output');
  const speed=panel.querySelector('select');
  const auto=panel.querySelector('input[type=checkbox]');
  const play=panel.querySelector('[data-assembly="play"]');
  const dots=panel.querySelector('.lamp-assembly-dots');
  let steps=[],index=0,frame=0,last=0,fraction=1,playing=false,active=false;
  const route=mesh=>/^(LED|Провод|Выход)$/.test(mesh.name);
  function paint(value=fraction){
    const t=1-(1-value)**3;
    steps.forEach((step,i)=>step.meshes.forEach(mesh=>{
      const helper=route(mesh);
      mesh.visible=i<=index;
      // Use through-housing annotations only when installing the strip,
      // then keep the installed items and let the housing cover them normally.
      if(helper)mesh.material.depthTest=i!==index||mesh.userData.assemblyRouteDepthTest;
      mesh.position.z=i===index&&!helper? (1-t)*Math.max(14,Math.min(42,mesh.userData.assemblyRise)):0;
      if(mesh.material.emissiveIntensity!==undefined){
        mesh.material.emissiveIntensity=(index===steps.length-1?t:0)*mesh.userData.assemblyLight;
      }
    }));
    glow(index===steps.length-1&&value>.7);
    draw();
  }
  function stop(){
    playing=false;
    cancelAnimationFrame(frame);
    frame=0;last=0;
    play.textContent='▶ Играть';
    play.setAttribute('aria-pressed','false');
  }
  function select(next,animate=false){
    index=Math.max(0,Math.min(next,steps.length-1));
    const step=steps[index]; if(!step)return;
    progress.value=String(index);
    const counts=new Map();
    for(const m of step.meshes)if(!route(m))counts.set(m.name,(counts.get(m.name)??0)+1);
    note.textContent='Шаг '+(index+1)+' из '+steps.length+' · '+step.title+'. '+step.note+
      (counts.size?' Детали: '+[...counts].map(([k,v])=>k+(v>1?' ×'+v:'')).join(', ')+'.':'');
    for(const [i,dot] of [...dots.children].entries())dot.setAttribute('aria-pressed',String(i===index));
    if(auto.checked&&step.meshes.length){
      const target=controls.target,old=target.z;
      const slice=step.meshes.filter(m=>!route(m));
      if(slice.length){
        target.z=slice.reduce((n,m)=>n+m.userData.assemblyFocus,0)/slice.length;
        camera.position.z+=target.z-old;
        controls.update();
      }
    }
    fraction=animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?0:1;
    paint();
    if(!frame&&fraction<1)frame=requestAnimationFrame(tick);
  }
  function tick(now){
    frame=0;
    if(!active)return;
    if(!last)last=now;
    fraction=Math.min(1,fraction+(now-last)*Number(speed.value)/850);
    last=now;paint();
    if(fraction<1)frame=requestAnimationFrame(tick);
    else if(playing&&index<steps.length-1){
      last=0;select(index+1,true);
      if(!frame)frame=requestAnimationFrame(tick);
    }else stop();
  }
  panel.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button||!active)return;
    const action=button.dataset.assembly;
    if(action==='play'){
      if(playing){stop();return;}
      if(index===steps.length-1)select(0,true);
      else if(fraction>=1)select(index+1,true);
      playing=true;play.textContent='❚❚ Пауза';play.setAttribute('aria-pressed','true');
      if(!frame)frame=requestAnimationFrame(tick);
      return;
    }
    stop();
    select(action==='start'?0:action==='back'?index-1:action==='next'?index+1:Number(button.dataset.step),true);
  });
  progress.addEventListener('input',()=>{stop();select(Number(progress.value));});
  return {
    setup(meshes,led){
      stop();active=true;
      const chunks=groups.map(([title,,note])=>({title,note,meshes:[]}));
      const sections=shojiModules.map(([title,note])=>({title,note,meshes:[]}));
      const shoji=[1,2,3].every(i=>meshes.some(mesh=>mesh.name==='Рама · Секция Сёдзи '+i));
      for(const mesh of meshes){
        mesh.geometry.computeBoundingBox();
        const {min,max}=mesh.geometry.boundingBox;
        mesh.userData.assemblyRise=(max.z-min.z)*.35;
        mesh.userData.assemblyFocus=(max.z+min.z)/2;
        mesh.userData.assemblyLight=mesh.material.emissiveIntensity??0;
        if(route(mesh))mesh.userData.assemblyRouteDepthTest=mesh.material.depthTest!==false;
        const module=shoji?shojiAssemblyStep(mesh.name):-1;
        if(module>=0){
          mesh.userData.assemblyRise=38;
          sections[module].meshes.push(mesh);
        }else chunks[assemblyCategory(mesh.name)].meshes.push(mesh);
      }
      const ordered=shoji?[...chunks.slice(0,2),...sections,...chunks.slice(2)]:chunks;
      steps=ordered.filter((group,i)=>group.meshes.length||(i===1&&led));
      dots.replaceChildren(...steps.map((step,i)=>{
        const b=document.createElement('button');b.type='button';b.dataset.step=String(i);
        b.textContent=String(i+1);b.title=step.title;b.setAttribute('aria-label','Шаг '+(i+1)+': '+step.title);return b;
      }));
      progress.max=String(steps.length-1);panel.hidden=false;
      select(0);
    },
    close(){stop();active=false;panel.hidden=true;steps=[];}
  };
}
