import * as THREE from 'three';
export const lampNodes={all:'Вся лампа',base:'Основание и ввод кабеля',frame:'Каркас и секции',diffuser:'Рассеиватели и узоры',roof:'Крыша и навершие',led:'Сердечник и LED',details:'Модификаторы и отверстия'};
export function lampFieldNode(id){
  if(/^(plinth|feet|wire)$/.test(id))return 'base';
  if(/^(socket|mount)$/.test(id))return 'led';
  if(/^(profile|pattern|waist|top|sides|frequency|relief|twist|tiers|trim|seed|basicPagoda)$/.test(id))return 'frame';
  return id==='wall'?'diffuser':'all';
}
export function lampMeshNode(part){
  const n=part.name??'';
  if(/основан|цокол|подставк|ножк|дно|нижняя обвяз|опор/i.test(n))return 'base';
  if(/LED|сердечник|намотк/i.test(n))return 'led';
  if(part.glow||/рассеивател|реш[ёе]тк|экран|вставк|лунный диск/i.test(n))return 'diffuser';
  if(/крыш(а|и|к|у)|скат|карниз|козыр|наверш|шпил|корона/i.test(n))return 'roof';
  return /декор|накладк|аксессуар/i.test(n)?'details':'frame';
}
export function createLampInspector({form,sections,scene,viewport,group,camera,view,requestDraw,canPick=()=>true}){
  const style=document.createElement('style');style.textContent=`
    .lamp-parts,.lamp-inspector{display:grid;min-width:0;gap:.45rem;margin-block:.6rem}
    .lamp-parts h2,.lamp-inspector h2{margin:.25rem 0;font-size:1.04rem}
    .lamp-part-row{display:grid;grid-template-columns:minmax(0,1fr) 2.45rem;gap:.3rem}
    .lamp-part-row button{border:1px solid #6f5c48;border-radius:.45rem;background:#25211e;color:#ffe7c0;text-align:left;padding:.45rem;min-height:2.25rem;overflow-wrap:anywhere;cursor:pointer}
    .lamp-part-row button[aria-current=true]{border-color:#f5bf79;background:#4b3322}
    .lamp-part-row button:disabled{opacity:.55}
    .lamp-inspector section[hidden],.lamp-part-tip[hidden]{display:none}
    .lamp-part-tip{position:absolute;z-index:5;pointer-events:none;background:#231b13;color:#ffe4bd;border:1px solid #8e6e4a;padding:.4rem .55rem;border-radius:.35rem;max-width:90%;font-size:.77rem}
  `;document.head.append(style);
  const el=(tag,cls='',text='')=>Object.assign(document.createElement(tag),{className:cls,textContent:text});
  const tree=el('div','lamp-parts'),panel=el('div','lamp-inspector'),title=el('h2');
  tree.setAttribute('role','group');tree.setAttribute('aria-label','Дерево узлов лампы');tree.append(el('h2','','Узлы лампы'));
  panel.append(title);
  if(getComputedStyle(viewport).position==='static')viewport.style.position='relative';
  const tip=el('div','lamp-part-tip');tip.hidden=true;viewport.append(tip);
  const selectedBox=new THREE.Box3(),hoverBox=new THREE.Box3(),box=new THREE.Box3();
  const outline=new THREE.Box3Helper(selectedBox,0xffbb60),hoverOutline=new THREE.Box3Helper(hoverBox,0x88c8ff);
  for(const a of [outline,hoverOutline]){a.visible=false;a.material.depthTest=false;a.renderOrder=20;scene.add(a);}
  const rows={},panels={},hidden=new Set();let selected='all',hover=null,lastStyle=null;
  const active=()=>['assembly','exploded'].includes(view());
  const meshes=()=>group.children.filter(m=>m.isMesh&&m.userData.partKey);
  function paint(){
    const available=active();selectedBox.makeEmpty();hoverBox.makeEmpty();group.updateMatrixWorld(true);
    for(const mesh of meshes()){
      if(available)mesh.visible=!hidden.has(mesh.userData.partKey);
      if(available&&mesh.visible&&mesh.userData.partKey===selected)selectedBox.union(box.setFromObject(mesh));
    }
    if(available&&hover?.parent===group&&hover.visible)hoverBox.setFromObject(hover);
    outline.visible=!selectedBox.isEmpty();hoverOutline.visible=!hoverBox.isEmpty()&&hover?.userData.partKey!==selected;
    if(hoverBox.isEmpty())tip.hidden=true;
    requestDraw();
  }
  function update(){
    const present=new Set(meshes().map(m=>m.userData.partKey));
    title.textContent='Параметры: '+lampNodes[selected];
    for(const [key,[choose,eye]] of Object.entries(rows)){
      choose.setAttribute('aria-current',String(key===selected));panels[key].hidden=key!==selected;
      if(eye){
        const shown=!hidden.has(key);
        eye.textContent=shown?'◉':'○';
        eye.disabled=!active()||!present.has(key);
        eye.setAttribute('aria-label',(shown?'Скрыть: ':'Показать: ')+lampNodes[key]);
      }
    }
  }
  function select(key){
    selected=Object.hasOwn(lampNodes,key)?key:'all';
    update();paint();form.dispatchEvent(new CustomEvent('lamp-node-change',{detail:selected}));
  }
  for(const [key,label] of Object.entries(lampNodes)){
    const row=el('div','lamp-part-row'),choose=el('button','',label);
    choose.type='button';choose.onclick=()=>select(key);row.append(choose);
    let eye=null;
    if(key!=='all'){
      eye=el('button');eye.type='button';eye.onclick=()=>{hidden.has(key)?hidden.delete(key):hidden.add(key);update();paint();};row.append(eye);
    }
    rows[key]=[choose,eye];tree.append(row);
    const section=el('section');section.dataset.lampSection=key;section.append(...sections[key].filter(Boolean));panel.append(section);panels[key]=section;
  }
  form.append(tree,panel);update();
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
  return {bind,select,get selected(){return selected;},sync(style){
    if(style!==lastStyle){hidden.clear();lastStyle=style;selected='all';}
    hover=null;update();paint();
  }};
}
