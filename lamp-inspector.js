import * as THREE from 'three';
export const lampNodes={all:'Вся лампа',light:'Свет и цвет',annex:'Боковые элементы',base:'Основание и ввод кабеля',frame:'Каркас и секции',diffuser:'Рассеиватели и узоры',roof:'Крыша и навершие',led:'Сердечник и LED',details:'Модификаторы и отверстия'};
export function lampFieldNode(id){
  if(/^(glowMode|brightness)$/.test(id))return 'light';
  if(/^(plinth|feet|wire)$/.test(id))return 'base';
  if(/^(socket|mount)$/.test(id))return 'led';
  if(/^(profile|pattern|waist|top|sides|frequency|relief|twist|tiers|trim|seed|basicPagoda)$/.test(id))return 'frame';
  return id==='wall'?'diffuser':'all';
}
export function lampMeshNode(part){
  const n=part.name??'';
  if(n.startsWith('Декор · '))return 'annex';
  if(/^(?:Стойка|Муфта|Держатель|Канал|Крепление) LED|^Сердечник/i.test(n))return 'led';
  if(/основан|цокол|подставк|ножк|дно|нижняя обвяз|опор/i.test(n))return 'base';
  if(/LED|сердечник|намотк/i.test(n))return 'led';
  if(part.glow||/рассеивател|реш[ёе]тк|экран|вставк|лунный диск/i.test(n))return 'diffuser';
  if(/крыш(а|и|к|у)|скат|карниз|козыр|наверш|шпил|корона/i.test(n))return 'roof';
  return /декор|накладк|аксессуар/i.test(n)?'details':'frame';
}
export function createLampInspector({form,sections,scene,viewport,group,camera,view,setView,wireField,requestDraw,canPick=()=>true}){
  const style=document.createElement('style');style.textContent=`
    .lamp-settings-tabs,.lamp-inspector{min-width:0;margin:.55rem 0}
    .lamp-settings-tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.32rem}
    .lamp-settings-tabs button{border:1px solid #605446;border-radius:.4rem;background:#25211e;color:#ffe7c0;padding:.5rem;min-height:2.4rem;cursor:pointer}
    .lamp-settings-tabs button[aria-selected=true]{border-color:#f5bf79;background:#4b3322}
    .lamp-settings-tabs button[hidden]{display:none}
    .lamp-inspector-more{margin:.2rem 0 .55rem}
    .lamp-settings-tabs button:focus-visible{outline:2px solid #f5bf79;outline-offset:2px}
    .lamp-inspector section[hidden],.lamp-part-tip[hidden],.lamp-inspector [hidden]{display:none}
    .lamp-inspector p{margin:.6rem 0;color:#d1bea8;font-size:.87rem;line-height:1.45}
    .lamp-detail-specs{margin:.5rem 0;padding:.6rem .7rem;border:1px solid #62513e;border-radius:.45rem}
    .lamp-detail-specs legend{padding:0 .25rem}
    .lamp-detail-specs p:first-of-type{margin-top:.25rem}
    .lamp-detail-specs button{white-space:normal}
    .lamp-detail-actions{display:flex;gap:.4rem;flex-wrap:wrap;margin:.45rem 0}
    .lamp-part-tip{position:absolute;z-index:5;pointer-events:none;background:#231b13;color:#ffe4bd;border:1px solid #8e6e4a;padding:.4rem .55rem;border-radius:.35rem;max-width:90%;font-size:.77rem}
  `;document.head.append(style);
  const el=(tag,cls='',text='')=>Object.assign(document.createElement(tag),{className:cls,textContent:text});
  const tabs=el('div','lamp-settings-tabs'),panel=el('div','lamp-inspector');
  tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Настройки лампы');
  const tabNames={size:'Размеры',holes:'Вырезы',light:'Свет и цвет',part:'Деталь',addons:'Обвес'};
  const primary=['size','holes'];
  let more=false;
  const advanced=el('button','suite-btn','Расширенные настройки');
  advanced.type='button';
  advanced.onclick=()=>{more=!more;if(!more&&!primary.includes(tab))open('size');else update();};
  const sectionOwner=key=>({all:'size',light:'light',details:'holes',annex:'addons'})[key]??'part';
  const tabButtons={},tabPanels={};
  const detailPrompt=el('p','','Кликните по детали в 3D или выберите её здесь.');
  const detailLabel=el('label','','Деталь');
  const partPicker=el('select');
  detailLabel.append(partPicker);
  const detailActions=el('div','lamp-detail-actions');
  const showHide=el('button','suite-btn','Скрыть');
  const reset=el('button','suite-btn','Показать все');
  for(const b of [showHide,reset])b.type='button';
  const isolate=el('button','suite-btn','Показать отдельно');isolate.type='button';
  detailActions.append(showHide,isolate,reset);
  const ledPanel=el('fieldset','lamp-detail-specs');
  ledPanel.append(el('legend','','Установка подсветки'));
  const ledStats=el('p'),ledHint=el('p');
  ledStats.setAttribute('aria-live','polite');
  const wireLabel=el('label','workshop-check'),wire=el('input');wire.type='checkbox';
  wireLabel.append(wire,el('span','','Вырез под провод'));
  wire.onchange=()=>{if(wireField&&wireField.checked!==wire.checked)wireField.click();};
  const route=el('button','suite-btn','Показать путь ленты');route.type='button';
  route.onclick=()=>setView(view()==='led'?'assembly':'led');
  ledPanel.append(ledStats,wireLabel,route,ledHint);
  const addCut=el('button','suite-btn','Добавить вырез на модели');
  addCut.type='button';
  addCut.onclick=()=>form.dispatchEvent(new Event('lamp-add-hole'));
  for(const [key,label] of Object.entries(tabNames)){
    const button=el('button','',label),content=el('section');
    button.type='button';button.id='lamp-tab-'+key;
    button.setAttribute('role','tab');button.setAttribute('aria-controls','lamp-settings-'+key);
    button.onclick=()=>open(key);
    button.onkeydown=event=>{
      const keys=Object.keys(tabNames).filter(k=>more||primary.includes(k)),i=keys.indexOf(key);
      const j=event.key==='ArrowRight'?(i+1)%keys.length:event.key==='ArrowLeft'?(i+keys.length-1)%keys.length:
        event.key==='Home'?0:event.key==='End'?keys.length-1:-1;
      if(j>=0){event.preventDefault();open(keys[j]);tabButtons[keys[j]].focus();}
    };
    content.id='lamp-settings-'+key;
    content.setAttribute('role','tabpanel');content.setAttribute('aria-labelledby',button.id);
    tabButtons[key]=button;tabPanels[key]=content;
    tabs.append(button);panel.append(content);
    if(key==='size')content.append(el('p','','Минимальная высота лампы в сборе: 200 мм.'));
    if(key==='part')content.append(detailPrompt,detailLabel,detailActions);
    if(key==='holes')content.append(addCut);
  }
  if(getComputedStyle(viewport).position==='static')viewport.style.position='relative';
  const tip=el('div','lamp-part-tip');tip.hidden=true;viewport.append(tip);
  const selectedBox=new THREE.Box3(),hoverBox=new THREE.Box3(),box=new THREE.Box3();
  const outline=new THREE.Box3Helper(selectedBox,0xffbb60),hoverOutline=new THREE.Box3Helper(hoverBox,0x88c8ff);
  for(const a of [outline,hoverOutline]){a.visible=false;a.material.depthTest=false;a.renderOrder=20;scene.add(a);}
  const panels={},hidden=new Set();let selected='all',tab='size',hover=null,lastStyle=null,knownParts='',model=null,solo=null,lastView=null;
  const active=()=>['assembly','exploded'].includes(view());
  const meshes=()=>group.children.filter(m=>m.isMesh&&m.userData.partKey);
  function paint(){
    const available=active();selectedBox.makeEmpty();hoverBox.makeEmpty();group.updateMatrixWorld(true);
    for(const mesh of meshes()){
      if(available)mesh.visible=solo?mesh.userData.partKey===solo:!hidden.has(mesh.userData.partKey);
      if(available&&tab==='part'&&mesh.visible&&mesh.userData.partKey===selected)selectedBox.union(box.setFromObject(mesh));
    }
    if(available&&hover?.parent===group&&hover.visible)hoverBox.setFromObject(hover);
    outline.visible=!selectedBox.isEmpty();hoverOutline.visible=!hoverBox.isEmpty()&&hover?.userData.partKey!==selected;
    if(hoverBox.isEmpty())tip.hidden=true;
    requestDraw();
  }
  function update(){
    const modelParts=new Set((model?.view??[]).map(lampMeshNode));
    const led=model?.led?.points?.length>1?model.led:null;
    const present=Object.keys(lampNodes).filter(key=>sectionOwner(key)==='part'&&(modelParts.has(key)||(key==='led'&&led)));
    const signature=present.join(',');
    if(signature!==knownParts){
      partPicker.replaceChildren(new Option('Выберите деталь','all'),...present.map(key=>new Option(lampNodes[key],key)));
      knownParts=signature;
    }
    const picked=present.includes(selected);
    partPicker.value=picked?selected:'all';
    partPicker.disabled=!present.length;
    detailPrompt.hidden=picked;
    detailPrompt.textContent=present.length?'Выберите деталь для настройки или отдельного просмотра.':'Детали появятся, когда загрузится модель.';
    showHide.hidden=!picked||!modelParts.has(selected)||!active()||!!solo;
    showHide.textContent=hidden.has(selected)?'Показать деталь':'Скрыть деталь';
    isolate.hidden=!picked||!modelParts.has(selected);
    isolate.textContent=solo===selected&&active()?'Вернуть всю лампу':'Показать отдельно';
    reset.hidden=(!hidden.size&&!solo)||!active();
    ledPanel.hidden=!led;
    wireLabel.hidden=!led||!wireField||!!wireField.closest('label')?.hidden;
    wire.checked=!!wireField?.checked;
    route.textContent=view()==='led'?'Вернуться к сборке':'Показать путь ленты';
    if(led){
      const length=led.helix?.length??led.points.slice(1).reduce((sum,p,i)=>{
        const q=led.points[i];
        return sum+Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);
      },0);
      ledStats.textContent=(led.helix?'Спиральная намотка':'Лента в канале')+' · '+Math.round(length)+' мм';
      ledHint.textContent=view()==='led'
        ?'Жёлтым показана лента'+(led.exit?', голубым — провод и выход.':'.')
        :(led.location??'Проверьте положение ленты в режиме просмотра подсветки.');
    }
    for(const [key,button] of Object.entries(tabButtons)){
      button.hidden=!more&&!primary.includes(key);
      button.setAttribute('aria-selected',String(key===tab));button.tabIndex=key===tab?0:-1;tabPanels[key].hidden=key!==tab;
    }
    advanced.setAttribute('aria-expanded',String(more));
    advanced.textContent=more?'Свернуть расширенные настройки':'Расширенные настройки';
    for(const [key,section] of Object.entries(panels)){
      section.hidden=sectionOwner(key)==='part'&&key!==selected;
      for(const fieldset of section.querySelectorAll(':scope > fieldset:not(.lamp-detail-specs)')){
        const labels=[...fieldset.querySelectorAll(':scope > label')];
        if(labels.length)fieldset.hidden=labels.every(label=>label.hidden);
      }
    }
  }
  function notify(){
    update();paint();form.dispatchEvent(new CustomEvent('lamp-node-change',{detail:selected}));
  }
  function open(key){if(key!=='part')solo=null;tab=key;if(!primary.includes(key))more=true;notify();}
  function select(key){
    solo=null;
    selected=Object.hasOwn(lampNodes,key)&&key!=='light'?key:'all';
    open(sectionOwner(selected));
  }
  partPicker.onchange=()=>{selected=partPicker.value;solo=null;notify();};
  showHide.onclick=()=>{if(selected!=='all'){hidden.has(selected)?hidden.delete(selected):hidden.add(selected);notify();}};
  isolate.onclick=()=>{
    if(solo===selected&&active()){solo=null;notify();return;}
    // Fit the whole lamp before isolating a single component.
    solo=null;hidden.delete(selected);
    if(!active())setView('assembly');
    solo=selected;notify();
  };
  reset.onclick=()=>{solo=null;hidden.clear();notify();};
  for(const key of Object.keys(lampNodes)){
    const section=el('section');
    section.dataset.lampSection=key;section.append(...sections[key].filter(Boolean));
    if(key==='led')section.prepend(ledPanel);
    tabPanels[sectionOwner(key)].append(section);panels[key]=section;
  }
  advanced.classList.add('lamp-inspector-more');
  form.append(tabs,advanced,panel);update();
  const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
  function pick(canvas,evt){
    if(!active()||!canPick())return null;
    const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return null;
    ndc.set((evt.clientX-r.left)/r.width*2-1,1-(evt.clientY-r.top)/r.height*2);
    camera.updateMatrixWorld(true);group.updateMatrixWorld(true);ray.setFromCamera(ndc,camera);
    return ray.intersectObjects(meshes().filter(m=>m.visible),false)[0];
  }
  function bind(canvas){
    let start=null,last=null,frame=0;
    canvas.addEventListener('pointerdown',e=>{if(e.button===0&&!e.defaultPrevented&&canPick())start=e;});
    canvas.addEventListener('pointerup',e=>{
      if(!e.defaultPrevented&&start?.pointerId===e.pointerId&&Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)<=5&&active())select(pick(canvas,e)?.object.userData.partKey??'all');
      start=null;
    });
    function clear(){start=null;hover=null;last=null;paint();}
    canvas.addEventListener('pointerleave',clear);canvas.addEventListener('pointercancel',clear);
    canvas.addEventListener('pointermove',e=>{
      if(e.defaultPrevented||start||!active()||e.pointerType==='touch')return;
      last=e;if(frame)return;
      frame=requestAnimationFrame(()=>{
        frame=0;if(!last||start)return;
        hover=pick(canvas,last)?.object??null;paint();
        if(!hover)return;
        const dims=hoverBox.getSize(new THREE.Vector3()).toArray().map(n=>n.toFixed(1));
        tip.textContent=hover.name+' · '+dims.join(' × ')+' мм';tip.hidden=false;
        const rect=viewport.getBoundingClientRect();
        tip.style.left=Math.max(0,Math.min(last.clientX-rect.left+10,viewport.clientWidth-tip.offsetWidth-5))+'px';
        tip.style.top=Math.max(0,last.clientY-rect.top-tip.offsetHeight-8)+'px';
      });
    });
  }
  return {bind,select,get selected(){return tab==='size'?'all':tab==='part'?selected==='all'?'none':selected:'none';},sync(current){
    const sameView=lastView===view();
    lastView=view();
    if(!sameView)solo=null;
    model=current;
    const style=model?.params.architecture;
    if(style!==lastStyle){hidden.clear();solo=null;lastStyle=style;selected='all';}
    hover=null;update();paint();
  }};
}
