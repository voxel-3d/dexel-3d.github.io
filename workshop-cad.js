import {createLampGizmo} from './lamp-gizmo.js?v=1';
import {createLampInspector,lampFieldNode,lampMeshNode,lampNodes} from './lamp-inspector.js?v=1';
import {lampHolesUI} from './lamp-holes-ui.js?v=2';
import {setupLampAssembly} from './lamp-assembly.js?v=1';
import {fujiRelief} from './lamp-fuji.js?v=light12';
import {setupLampCustomEditor} from './lamp-custom-editor.js';
import {grillePreview} from './lamp-grilles.js';
import {isSilhouette} from './lamp-silhouettes.js?v=shoji-grille-1';
import {fitVisibleMeshes} from './cad-camera-fit.js';
import {dimensionStepper} from './cad-steppers.js';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {engine} from './cad-geometry.js';
import {binarySTL,color3MF,download} from './cad-export.js?v=all-plates-1';
import {sendCADOrder} from './cad-order.js';
import {parseSVG} from './chevron-emblems.js';
import {lampExamples,lampFromPrompt,lampSocketSizes,lampStyles} from './workshop-flagship-fields.js?v=light12';
import {renderWhileVisible,viewportPixelRatio} from './cad-render-lifecycle.js';
import {lamp,vasePlanter} from './workshop-vessels.js?v=light12';
import {cabinet} from './workshop-cabinet.js';
import {headphoneStand,universalStand} from './workshop-stands.js';
import {commonFields,tools} from './workshop-models.js?v=light12';
import {layout} from './workshop-solid.js?v=lamp-editor-2';
import {battery,cable,gridfinity,pegboard} from './workshop-storage.js';
import {badgeArtwork,cookie,deskBadge,stand} from './workshop-products.js';
import {adapter,maze,tube} from './workshop-mechanics.js';

const builders={'vase-planter':vasePlanter,lamp,'drawer-cabinet':cabinet,'headphone-stand':headphoneStand,'universal-stand':universalStand,gridfinity,pegboard,'battery-sd':battery,'cable-spool':cable,stand,'adapter-funnel':adapter,
  'badge-table':deskBadge,'cookie-cutter':cookie,'maze-box':maze,'tube-connector':tube};
const id=document.body.dataset.workshop;
const tool=tools[id];
const $=id=>document.getElementById(id);
const readouts=['workshop-stl','workshop-3mf','workshop-all-plates','workshop-order'].map($).filter(Boolean);
const materials=id==='lamp'?commonFields.map(field=>{
  if(field.id==='body')return {...field,value:'#232730'};
  if(field.id==='accent')return {...field,label:'Цвет рассеивателя',value:'#fff2d6'};
  return field;
}):commonFields;
const fields=[...tool.fields,...materials];
let studio, assemblyGuide, holeUI, lampGizmo;
const form=$('settings'), sceneElement=$('scene'), status=$('model-status'), feedback=$('feedback');
const platePicker=$('lamp-plate');
const lampPartPicker=$('lamp-print-part');
const onPlate=part=>part.plate===Number(platePicker.value);
function listPlateParts(){
  lampPartPicker.replaceChildren(new Option('Все детали стола',''),
    ...model.stl.filter(onPlate).map(({name,groupIndex:i})=>new Option((i+1)+' · '+name,i)));
}
const lampStyleButtons=[...form.querySelectorAll('[data-lamp-style]')];
const density={PETG:1.27,PLA:1.24,ABS:1.04};
const format=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1});
const fitStand=['headphone-stand','universal-stand'].includes(id);
let fitRequested=false;
let svg=null, model=null, fitted=false, revision=0, pending=0, buildNeeded=true, wasm, renderer, controls;
const scene=new THREE.Scene(), group=new THREE.Group(), bounds=new THREE.Box3();
const plateCamera=platePicker?new THREE.OrthographicCamera():null;
let plateControls;
const camera=new THREE.PerspectiveCamera(42,1,.1,2500);
camera.up.set(0,0,1);
camera.position.set(170,-215,175);
scene.background=new THREE.Color(0x121419);
scene.add(group,new THREE.HemisphereLight(0xffefd7,0x444a58,2.4));
for(const [color,intensity,position] of [
  [0xffe6c2,2.25,[90,-65,160]],[0xb6d5f1,1.35,[-80,85,110]]
]){
  const lamp=new THREE.DirectionalLight(color,intensity);
  lamp.position.set(...position);
  if(id==='lamp'&&color===0xffe6c2){
    lamp.position.multiplyScalar(3);
    lamp.castShadow=true;
    lamp.shadow.mapSize.set(1024,1024);
    Object.assign(lamp.shadow.camera,{left:-210,right:210,top:260,bottom:-200,far:1100});
    lamp.shadow.bias=-.0004;
    lamp.shadow.normalBias=.28;
  }
  scene.add(lamp);
}
const grid=new THREE.GridHelper(260,26,0x8d7344,platePicker?0x75818c:0x39404a);
grid.rotation.x=Math.PI/2;
grid.position.z=-.03;
scene.add(grid);
if(id==='lamp'){
  for(const r of [125,130]){
    const corners=[[-r,-r],[r,-r],[r,r],[-r,r]].map(([x,y])=>new THREE.Vector3(x,.01,y));
    grid.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(corners),
      new THREE.LineBasicMaterial({color:r===130?0xffb450:0x9ca5aa})));
  }
  const plate=new THREE.Mesh(new THREE.PlaneGeometry(260,260),new THREE.MeshBasicMaterial({color:0x909ca8}));
  plate.rotation.x=-Math.PI/2;
  plate.position.y=-.07;
  grid.add(plate);
}

function fieldset(title,items){
  const block=document.createElement('fieldset');
  const legend=document.createElement('legend');
  legend.textContent=title;
  block.append(legend);
  for(const field of items){
    const row=document.createElement('label');
    const label=document.createElement('span');
    const input=document.createElement(field.type==='select'?'select':'input');
    label.textContent=field.label;
    input.id=input.name=field.id;
    if(field.type==='select'){
      if(field.groups){
        input.add(new Option(field.options.auto,'auto'));
        for(const [title,options] of Object.entries(field.groups)){
          const group=document.createElement('optgroup');
          group.label=title;
          for(const [value,name] of Object.entries(options))group.append(new Option(name,value));
          input.append(group);
        }
      }else for(const [value,title] of Object.entries(field.options))input.add(new Option(title,value));
    }else{
      input.type=field.type;
      if(field.type==='number'||field.type==='range'){
        input.min=field.min;
        input.max=field.max;
        input.step=field.step;
      }
      if(field.type==='text') input.maxLength=32;
      if(field.type==='file') input.accept='.svg,image/svg+xml';
    }
    if(field.type==='checkbox'){
      input.checked=field.value;
      row.classList.add('workshop-check');
      row.append(input,label);
    }else{
      if(field.value!==undefined) input.value=field.value;
      row.append(label,field.type==='number'?dimensionStepper(input,field.label):input);
    }
    input.addEventListener('change',()=>{
      if(field.type==='number') input.value=fieldValue(field);
    });
    input.addEventListener('input',event=>{
      if(event.isTrusted)delete input.dataset.gizmoPrecision;
      if(id==='adapter-funnel'&&field.id==='style'){
        const [,preset]=tool.presets.find(([,value])=>value.style===input.value);
        applyPreset({...Object.fromEntries(tool.fields.map(item=>[item.id,item.value])),...preset});
        return;
      }
      if(id==='lamp'&&field.id==='roof') $('stepped').checked=input.value==='terrace';
      if(id==='lamp'&&field.id==='stepped'){
        $('roof').value=input.checked?'terrace':lampStyles[$('architecture').value].roof;
        if(!input.checked&&$('roof').value==='terrace') $('roof').value='flat';
      }
      if(id==='lamp'&&field.id==='architecture'){
        applyLampStyle(input.value);
        return;
      }
      if(id==='lamp'&&model&&!buildNeeded&&['brightness','glowMode'].includes(field.id)){
        model.params[field.id]=fieldValue(field);
        if(field.type==='range')label.textContent=field.label+' · '+input.value;
        $('brightness').closest('label').hidden=model.params.glowMode==='off';
        renderModel();
        return;
      }
      if(id==='lamp'&&field.id==='socket') $('mount').value=lampSocketSizes[input.value];
      if(field.type!=='file') requestBuild();
    });
    block.append(row);
    if(field.groups)block.append(grilleGallery(field,input));
  }
  form.append(block);
  return block;
}
function grilleGallery(field,input){
  const details=document.createElement('details');
  details.id='lamp-grille-gallery';
  const summary=document.createElement('summary');
  summary.textContent='Узоры с эскизами';
  details.append(summary);
  for(const [title,options] of Object.entries(field.groups)){
    const heading=document.createElement('p');
    heading.textContent=title;
    const grid=document.createElement('div');
    grid.className='grille-gallery-grid';
    for(const [key,name] of Object.entries(options)){
      const button=quickButton(name,()=>{
        input.value=key;
        input.dispatchEvent(new Event('input',{bubbles:true}));
      });
      button.dataset.pattern=key;
      const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
      icon.setAttribute('aria-hidden','true');
      grillePreview(key,icon);
      button.prepend(icon);
      grid.append(button);
    }
    details.append(heading,grid);
  }
  return details;
}

function quickButton(text,action){
  const button=document.createElement('button');
  button.type='button';
  button.className='suite-btn';
  button.textContent=text;
  button.addEventListener('click',action);
  return button;
}
function markLampStyle(style){
  for(const button of lampStyleButtons){
    const selected=button.dataset.lampStyle===style;
    button.setAttribute('aria-pressed',String(selected));
  }
}

function applyLampStyle(style,overrides={}){
  const defaults=Object.fromEntries(fields.map(field=>[field.id,field.value]));
  applyPreset({...defaults,...lampStyles[style],...overrides},style);
}

function applyPreset(params,style=params.architecture){
  markLampStyle(style);
  if(id==='lamp'&&params.architecture&&params.architecture!=='pagoda')$('basicPagoda').checked=false;
  if(fitStand||id==='lamp') fitRequested=true;
  for(const [key,value] of Object.entries(params)){
    const input=$(key);
    if(!input) continue;
    if(input.type==='checkbox') input.checked=value;
    else input.value=value;
  }
  if(id==='lamp') $('stepped').checked=$('roof').value==='terrace';
  requestBuild();
}
function presetsSection(){
  const container=document.createElement(id==='lamp'?'details':'fieldset');
  if(id==='lamp') container.className='lamp-extra';
  const legend=document.createElement(id==='lamp'?'summary':'legend');
  legend.textContent='Быстрые пресеты';
  const choices=document.createElement('div');
  choices.className='suite-actions';
  const kinds=tool.fields.find(item=>item.id==='style'||item.id==='format');
  const presets=tool.presets??(kinds?Object.entries(kinds.options).slice(0,5).map(([value,label])=>[label,{[kinds.id]:value}]):[]);
  const defaults=Object.fromEntries(tool.fields.filter(f=>f.type!=='file').map(f=>[f.id,f.value]));
  choices.append(quickButton('По умолчанию',()=>id==='lamp'?applyLampStyle('deco'):applyPreset(defaults)),
    ...presets.map(([label,params])=>quickButton(label,()=>{
      if(id==='lamp')applyLampStyle(params.architecture,params);
      else applyPreset({...defaults,...params});
    })));
  container.append(legend,choices);
  form.append(container);
}
function promptSection(){
  const section=document.createElement('details');
  section.className='lamp-extra';
  const legend=document.createElement('summary');
  legend.textContent='Генерация формы по промпту';
  const label=document.createElement('label');
  label.textContent='Опишите плафон';
  const prompt=document.createElement('textarea');
  prompt.id='lamp-prompt';
  prompt.rows=3;
  prompt.maxLength=240;
  prompt.placeholder=lampExamples[0];
  label.append(prompt);
  const generate=quickButton('Сгенерировать форму',()=>{
    const preset=lampFromPrompt(prompt.value);
    if(preset) applyLampStyle(preset.architecture,preset);
    else prompt.focus();
  });
  generate.id='lamp-generate';
  const examples=document.createElement('div');
  examples.className='suite-actions lamp-examples';
  for(const [i,name] of ['Спираль','Киберпанк','Тюльпан','Готика','Арт-деко','Оригами','Сёдзи'].entries()){
    const example=quickButton(name,()=>{
      prompt.value=lampExamples[i];
      generate.click();
    });
    example.title=lampExamples[i];
    examples.append(example);
  }
  section.append(legend,label,generate,examples);
  form.append(section);
}
if(id==='lamp'){
  promptSection();
  for(const button of lampStyleButtons){
    button.addEventListener('click',()=>{
      applyLampStyle(button.dataset.lampStyle);
    });
  }
}
presetsSection();
const windowFields=id==='lamp'?tool.fields.slice(tool.fields.findIndex(field=>field.id==='lattice')):[];
const roofFields=id==='lamp'?tool.fields.filter(field=>field.id.startsWith('roof')||['customRoof','stepped'].includes(field.id)):[];
let roofSection=null,windowSection=null,readLampCustom=null,lampInspector=null;
if(id==='lamp'){
  const sections=Object.fromEntries(Object.keys(lampNodes).map(key=>[key,[]]));
  const fieldsFor=tool.fields.filter(field=>!windowFields.includes(field)&&!roofFields.includes(field));
  for(const key of Object.keys(lampNodes)){
    const matches=fieldsFor.filter(field=>lampFieldNode(field.id)===key);
    if(matches.length)sections[key].push(fieldset(lampNodes[key],matches));
  }
  roofSection=fieldset('Крыша',roofFields); sections.roof.push(roofSection);
  windowSection=fieldset('Готовые узоры окон',windowFields); sections.diffuser.push(windowSection);
  sections.all.push(fieldset('Материал и цвет',materials));
  const customTarget=document.createElement('div');
  readLampCustom=setupLampCustomEditor(customTarget,requestBuild);
  const [wallEditor,accessoryEditor]=customTarget.children;
  sections.diffuser.push(wallEditor);sections.details.push(accessoryEditor);
  lampInspector=createLampInspector({form,sections,scene,viewport:sceneElement,group,camera,
    view:()=>$('workshop-view')?.value,requestDraw:()=>requestDraw(),canPick:()=>!holeUI?.active()});
}else{
  fieldset('Конструкция',tool.fields);
  fieldset('Материал и цвет',materials);
}
form.addEventListener('submit',event=>event.preventDefault());
$('svg')?.addEventListener('change',async event=>{
  const input=event.currentTarget, file=input.files[0];
  try{
    if(file?.size>512*1024) throw new Error('Размер SVG должен быть до 512 КБ.');
    if(file){
      const imported=parseSVG(await file.text());
      if(input.files[0]!==file) return;
      svg=imported;
    }else svg=null;
    feedback.textContent='';
  }catch(error){
    input.value='';
    svg=null;
    feedback.textContent=error.message;
  }
  requestBuild();
});

function fieldValue(field){
  const input=$(field.id);
  if(field.type==='checkbox') return input.checked;
  if(field.type==='number'||field.type==='range'){
    if(!Number.isFinite(input.valueAsNumber)) return field.value;
    const precision=input.dataset.gizmoPrecision==='true'?.1:field.step;
    const steps=Math.round((input.valueAsNumber-field.min)/precision);
    return +Math.max(Number(input.min||field.min),Math.min(Number(input.max||field.max),field.min+steps*precision)).toFixed(4);
  }
  return input.value;
}

function drawScene(){
  if(studio&&(lampLight.intensity>0||floorGlow.visible)) studio.render();
  else if(renderer) renderer.render(scene,plateControls?.enabled?plateCamera:camera);
}
const requestDraw=renderWhileVisible(drawScene);

function resize(){
  const {clientWidth:w,clientHeight:h}=sceneElement;
  if(!w||!h) return;
  const previousAspect=camera.aspect;
  camera.aspect=w/h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(viewportPixelRatio());
  renderer.setSize(w,h,false);
  if(studio){
    studio.setPixelRatio(renderer.getPixelRatio());
    studio.setSize(w,h);
  }
  if(model&&Math.abs(camera.aspect-previousAspect)>.018) setView();
  // The resize observer runs after animation callbacks. Paint the resized
  // drawing buffer before the browser presents it.
  if(studio&&model&&!document.hidden) drawScene();
  else requestDraw();
}

function setView(side){
  const printing=$('workshop-view')?.value==='print';
  camera.fov=model?.params.architecture==='pagoda'?17:42;
  camera.updateProjectionMatrix();
  const fan=id==='lamp'&&model?.params.architecture==='deco';
  let direction=id==='lamp'?[.64,-1.45,.42]:[.86,-1.34,.83];
  if(fan)direction=$('workshop-view').value==='exploded'?[1.1,-1,.7]:[.63,-1.85,.32];
  if(['shoji','noren','bamboo','tsuki','origami'].includes(model?.params.architecture))
    direction=$('workshop-view').value==='exploded'?[1,-1.15,.85]:[.48,-1.8,.29];
  if(model?.params.architecture==='fuji')direction=$('workshop-view').value==='exploded'?[.68,-1,.78]:[.32,-1.7,.26];
  if(model?.params.architecture==='pagoda')direction=$('workshop-view').value==='exploded'?[1,-1.45,.85]:[.82,-1.75,.085];
  if(plateControls){
    controls.enabled=!printing;
    plateControls.enabled=printing;
    if(printing){
      const half=145/Math.min(1,camera.aspect);
      Object.assign(plateCamera,{left:-half*camera.aspect,right:half*camera.aspect,top:half,bottom:-half,zoom:1});
      plateControls.target.set(0,0,0);
      plateCamera.position.set(0,0,400);
      plateCamera.updateProjectionMatrix();
      plateControls.update();
      requestDraw();
      return;
    }
  }
  if(printing)direction=[.42,-.50,1.43];
  if($('workshop-view')?.value==='led')direction=model?.led?.helix?[.52,1,.43]:fan?[.3,-1,.3]:[.25,1,1.9];
  if(side==='back')direction=[0,-.05,-1];
  if(side==='front')direction=[0,-.05,1];
  fitVisibleMeshes(camera,controls,group,direction,sceneElement.clientWidth,sceneElement.clientHeight,id==='lamp'?.78:.6);
  if(id==='lamp'){
    // Separate the warm reflection and the tabletop on low-precision depth buffers.
    camera.near=model?.params.architecture==='pagoda'?6:2;
    camera.updateProjectionMatrix();
  }
  requestDraw();
}

function clearMeshes(){
  for(const mesh of [...group.children]){
    group.remove(mesh);
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  bounds.makeEmpty();
}

function updateMeasurements(printPart){
  if(!model) return;
  bounds.makeEmpty();
  group.updateMatrixWorld(true);
  for(const mesh of group.children) if(mesh.visible) bounds.expandByObject(mesh,true);
  model.dimensions=bounds.getSize(new THREE.Vector3()).toArray();
  const lightArea=$('wall-light-area');
  if(lightArea)lightArea.textContent=model.lightArea==null?'':'Открытая площадь окон: '+format.format(model.lightArea/100)+' см²';
  const plate=platePicker&&$('workshop-view').value==='print';
  const printed=printPart?[printPart]:plate?model.stl.filter(onPlate):model.stl;
  const plastics=[...new Set(printed.map(part=>part.material||model.params.material))];
  const weight=plate?printed.reduce((sum,p)=>sum+Math.abs(p.volume)*density[p.material||model.params.material]/1000,0):model.weight;
  status.textContent=model.dimensions.map(format.format).join(' × ')+' мм · ≈ '+format.format(weight)+' г ('+
    plastics.join(' + ')+(model.massVolume?' · спиральная стенка':'')+')';
}

function showError(message){
  status.textContent=message;
  status.setAttribute('data-error','');
  if($('wall-light-area'))$('wall-light-area').textContent='';
  $('workshop-support').textContent='';
  readouts.forEach(button=>button.disabled=true);
  model=null;
  clearMeshes();
  requestDraw();
}

function requestBuild(){
  buildNeeded=true;
  readouts.forEach(button=>button.disabled=true);
  if(id==='lamp'){
    const wide=['deco','fuji','shoji','noren'].includes($('architecture').value);
    $('bottom').max=wide?400:210;
    const minHeight=$('architecture').value==='deco'?Math.max(45,Math.ceil(Math.min(400,$('bottom').value)*.29)):45;
    $('height').min=minHeight;
    if($('height').valueAsNumber<minHeight&&document.activeElement!==$('height'))$('height').value=minHeight;
  }
  const params=Object.fromEntries(fields.map(field=>[field.id,fieldValue(field)]));
  if(id==='lamp')params.basicPagoda=params.basicPagoda&&params.architecture==='pagoda'&&params.sides===4;
  if(id==='lamp'&&params.socket==='strip')params.mount=lampSocketSizes.strip;
  if(readLampCustom)Object.assign(params,readLampCustom(params));
  for(const field of tool.fields){
    if(field.when) $(field.id).closest('label').hidden=!field.when(params);
    if(field.type==='range') $(field.id).closest('label').firstElementChild.textContent=field.label+' · '+params[field.id];
  }
  if(roofSection)roofSection.hidden=isSilhouette(params);
  if(windowSection)windowSection.hidden=isSilhouette(params);
  clearTimeout(pending);
  const version=++revision;
  if(id==='lamp'){
    const gallery=$('lamp-grille-gallery');
    gallery.hidden=$('screen').closest('label').hidden;
    for(const button of gallery.querySelectorAll('[data-pattern]')){
      button.setAttribute('aria-pressed',String(button.dataset.pattern===params.screen));
    }
  }
  if(wasm&&!document.hidden) pending=setTimeout(()=>build(params,version),75);
}
async function build(params,version){
  try{
    let artwork=svg;
    if(id==='badge-table') artwork=await badgeArtwork(params);
    if(version!==revision||document.hidden) return;
    buildNeeded=false;
    const next=layout(wasm,builders[id],params,artwork,id==='lamp'?holeUI?.holes():undefined);
    const weight=(next.massVolume!=null?next.massVolume*density[params.material]:
      next.stl.reduce((sum,part)=>sum+Math.abs(part.volume)*density[part.material||params.material],0))/1000;
    const first=!fitted;
    const modeChanged=params.style!==model?.params.style;
    const badgeChanged=id==='badge-table'&&params.style==='badge'&&modeChanged;
    model={...next,params,weight};
    holeUI?.render();
    if(lampPartPicker){
      platePicker.replaceChildren(...Array.from({length:next.plateCount},(_,i)=>
        new Option('Стол '+(i+1)+' из '+next.plateCount,i)));
      listPlateParts();
    }
    if($('workshop-sides')) $('workshop-sides').hidden=params.style!=='badge';
    renderModel();
    if((platePicker&&$('workshop-view').value==='print')||first||badgeChanged||fitRequested||(fitStand&&modeChanged)){
      fitted=true;
      fitRequested=false;
      setView(params.style==='badge'?'front':undefined);
    }
    status.removeAttribute('data-error');
    $('workshop-support').textContent=[
      next.supportFree?'Поддержки: не требуются (0%)':'Поддержки: проверьте свесы в слайсере.',
      id==='lamp'&&next.oversized.length?'Отдельные детали крупнее 260 мм. Уменьшите модель или вынос крыши: '+[...new Set(next.oversized)].join(', ')+'.':'',
      next.tooLarge?'Раскладка выходит за пределы стола 260 мм. Разнесите детали по отдельным столам.':'',
      next.split?'Стыкуйте секции А и Б до установки накладок. Зазор замка 0,2 мм.':'',
      next.led?(next.led.helix?'':'Лента 8–10 мм в канале '+(next.led.width?next.led.width+' × '+next.led.depth:'10,5')+' мм ')+next.led.location+'. '+(next.led.exit?'Жёлтым показана лента, голубым — провод и выход сзади.':'Вырез под провод отключён.'):'',
      next.note
    ].filter(Boolean).join(' ');
    readouts.forEach(button=>button.disabled=false);
    requestDraw();
  }catch(error){
    if(version!==revision) return;
    buildNeeded=false;
    showError(error.message||'Геометрию не удалось построить.');
  }
}
const luminousColors={amber:'#ffac48',sunset:'#ff8b42',neutral:'#ffe6b7',turquoise:'#12d6e8',rgb:'#38bfff'};
const lampLight=id==='lamp'?new THREE.PointLight('#ffad55',0):null;
const rimLight=id==='lamp'?new THREE.PointLight('#ffad55',0):null;
const spillLight=id==='lamp'?new THREE.PointLight('#ffad55',0):null;
function radialMap(stops){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  const gradient=ctx.createRadialGradient(128,128,0,128,128,128);
  for(const [offset,color] of stops)gradient.addColorStop(offset,color);
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,256,256);
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}

const creamMap=id==='lamp'?radialMap([[0,'#fff0c8'],[.25,'#ffecb4'],[.56,'#ffcb8a'],[1,'#dca478']]):null;
const pagodaWindow=id==='lamp'?radialMap([[0,'#ffeaac'],[.3,'#ffcf79'],[.74,'#ffad54'],[1,'#da7833']]):null;
const eaveBounce=id==='lamp'?radialMap([[0,'#ffb04e'],[.45,'#a74a12'],[1,'#000000']]):null;

// Project the amber reflection onto the soffit and the lintel directly
// beneath it. Unlit faces sample the black corner of the texture.
function shadeEave(geometry,material,{side,r,outer,top,edge},brightness,color){
  const {position,normal}=geometry.attributes;
  const uv=new Float32Array(position.count*2);
  for(let i=0;i<position.count;i++){
    if(outer && normal.getZ(i)>-.8)continue;
    const x=position.getX(i),y=position.getY(i);
    const depth=side%2?x:y;
    const distance=outer?(Math.abs(depth)-r)/(1.65*(outer-r)):
      (top-position.getZ(i))/(edge*2.7);
    uv[2*i]=.5+(side%2?y:x)/(2.7*r);
    uv[2*i+1]=.5+distance;
  }
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  material.emissiveMap=eaveBounce;
  material.emissive.set(color);
  material.emissiveIntensity=brightness*(outer?.82:.32);
}
const floorGlow=id==='lamp'?new THREE.Mesh(new THREE.PlaneGeometry(1,1),
  new THREE.MeshBasicMaterial({
    map:radialMap([[0,'#ffd899'],[.46,'#ffb96499'],[1,'#ff9b4200']]),
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2
  })):null;

function lightFan(geometry,material,origin,params){
  const points=geometry.attributes.position;
  const uv=new Float32Array(points.count*2);
  for(let i=0;i<points.count;i++){
    uv[2*i]=.5+points.getX(i)/(params.bottom*1.16);
    uv[2*i+1]=.5+(points.getZ(i)-origin)/(params.height*2.06);
  }
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  material.emissive.set(0xffffff);
  material.emissiveMap=creamMap;
  material.roughness=.85;
  material.emissiveIntensity*=.86;
}

function woodGrain(){
  const size=128,bytes=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const warp=y+2.6*Math.sin(x/22)+1.2*Math.sin(x/8+y/15);
    const grain=Math.round(229+11*Math.sin(warp*.64)+7*Math.sin(warp*1.67));
    const i=4*(y*size+x);
    bytes.set([grain,grain,grain,255],i);
  }
  const map=new THREE.DataTexture(bytes,size,size);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.repeat.set(28,78);
  map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}
if(lampLight){
  const bed=new THREE.Mesh(new THREE.PlaneGeometry(12000,12000),new THREE.MeshStandardMaterial({color:'#442e20',roughness:.83,metalness:.03,map:woodGrain()}));
  bed.receiveShadow=true;
  bed.position.z=-.22;
  scene.fog=new THREE.FogExp2(0x121419,.00058);
  floorGlow.visible=false;
  scene.add(bed,lampLight,rimLight,spillLight,floorGlow);
}
const amberTexture=id==='lamp'?verticalGlow([
  [0,0xffcb76],[.22,0xffe6ae],[.58,0xffd798],[1,0xe9a560]
]):null;
function verticalGlow(stops){
  const levelCount=128;
  const bytes=new Uint8Array(levelCount*4);
  let stop=0;
  for(let i=0;i<levelCount;i++){
    const v=i/(levelCount-1);
    while(stop+1<stops.length-1&&v>stops[stop+1][0])stop++;
    const [start,a]=stops[stop], [end,b]=stops[stop+1];
    const blend=(v-start)/(end-start);
    for(let j=0;j<3;j++){
      const channel=16-8*j;
      const low=(a>>channel)&255,high=(b>>channel)&255;
      bytes[i*4+j]=Math.round(low+(high-low)*blend);
    }
    bytes[i*4+3]=255;
  }
  return new THREE.DataTexture(bytes,1,levelCount);
}
const rainbowTexture=id==='lamp'?verticalGlow([
  [0,0x18b8ff],[.32,0x3b82f6],[.40,0xd946ef],[.65,0xec4899],[.73,0xff8a1e],[1,0xffc145]
]):null;
const cyanTexture=id==='lamp'?verticalGlow([[0,0x00a8cc],[.55,0x12d6e8],[1,0x00a8cc]]):null;
for(const texture of [rainbowTexture,amberTexture,cyanTexture].filter(Boolean)){
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.minFilter=texture.magFilter=THREE.LinearFilter;
  texture.needsUpdate=true;
}

function applyDiffuserGradient(geometry,material,texture){
  const points=geometry.attributes.position;
  geometry.computeBoundingBox();
  const {min,max}=geometry.boundingBox;
  const coordinates=new Float32Array(points.count*2);
  for(let i=0;i<points.count;i++){
    coordinates[i*2]=.5;
    const along=(points.getZ(i)-min.z)/Math.max(1,max.z-min.z);
    const edge=.5/texture.image.height;
    coordinates[i*2+1]=edge+(1-2*edge)*along;
  }
  geometry.setAttribute('uv',new THREE.BufferAttribute(coordinates,2));
  material.emissive.set('#ffffff');
  material.emissiveMap=texture;
}

// Sample the lower ridge in global panel coordinates so the light wash
// remains continuous across seams and follows the hill in front of it.
function reliefMap(layer){
  const n=512,bytes=new Uint8Array(n*n*4);
  for(let i=0;i<n;i++){
    const [lower,upper]=fujiRelief(layer,i/(n-1));
    for(let j=0;j<n;j++){
      const dz=Math.max(0,j/(n-1)-lower);
      const rim=Math.min(1,Math.max(0,(upper-j/(n-1))/.035));
      const spread=layer==='middle'?.15:.205;
      const fade=rim*rim*(3-2*rim)*Math.exp(-Math.pow(dz/spread,1.7));
      const k=(j*n+i)*4;
      bytes[k]=255*Math.pow(fade,.58);
      bytes[k+1]=183*Math.pow(fade,.76);
      bytes[k+2]=95*Math.pow(fade,1.08);
      bytes[k+3]=255;
    }
  }
  const map=new THREE.DataTexture(bytes,n,n);
  map.colorSpace=THREE.SRGBColorSpace;
  map.minFilter=map.magFilter=THREE.LinearFilter;
  map.needsUpdate=true;
  return map;
}
const slopeMaps={};
function lightSlope(geometry,material,part,params,brightness,color){
  const pos=geometry.attributes.position;
  const uv=new Float32Array(pos.count*2);
  for(let i=0;i<pos.count;i++){
    uv[i*2]=pos.getX(i)/params.bottom+.5;
    // Only the front of a ridge catches the wash from the slit below.
    uv[i*2+1]=geometry.attributes.normal.getY(i)<-.99?(pos.getZ(i)-part.deck)/params.height:1;
  }
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  material.emissiveMap=slopeMaps[part.ridge]??=reliefMap(part.ridge);
  material.emissive.set(params.glowMode==='amber'?'#ffffff':color);
  material.emissiveIntensity=brightness*1.12;
  material.roughness=.88;
  material.metalness=.05;
}

// Offset across the strip perpendicular to its centreline on the
// unrolled cylinder. A single indexed ribbon keeps the rear turns hidden.
function windingMesh(points,{radius,pitch}){
  const slope=pitch/(2*Math.PI*radius),dz=5/Math.hypot(1,slope);
  const positions=[],indices=[];
  points.forEach(([x,y,z],i)=>{
    for(const offset of [-dz,dz]){
      const angle=Math.atan2(y,x)-offset*slope/radius;
      positions.push(radius*Math.cos(angle),radius*Math.sin(angle),z+offset);
    }
    const j=i*2;
    if(i)indices.push(j-2,j,j-1,j-1,j,j+1);
  });
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  return geometry;
}

function showRoute({points,vertical,cable,exit,helix}){
  function mark(geometry,color,name){
    const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color,depthTest:!!helix&&name==='LED'}));
    mesh.name=name;
    mesh.renderOrder=10;
    group.add(mesh);
  }
  if(helix)mark(windingMesh(points,helix),'#ffcf47','LED');
  else for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    const dims=b.map((v,j)=>v!==a[j]?Math.abs(v-a[j])+(points.length>2?10:0):(j===(vertical?1:2)?1:10));
    mark(new THREE.BoxGeometry(...dims).translate(...b.map((v,j)=>(v+a[j])/2)),'#ffcf47','LED');
  }
  if(exit){
    const route=new THREE.CurvePath();
    for(let i=1;i<cable.length;i++)route.add(new THREE.LineCurve3(
      new THREE.Vector3(...cable[i-1]),new THREE.Vector3(...cable[i])));
    mark(new THREE.TubeGeometry(route,48,1.45,8,false),'#28ddff','Провод');
    mark(new THREE.SphereGeometry(3).translate(...exit),'#28ddff','Выход');
  }
}

function renderModel(){
  if(!model) return;
  const view=$('workshop-view')?.value??'assembly';
  const guide=view==='guide';
  const selected=lampPartPicker?.value;
  const printPart=view==='print'&&selected?model.stl[Number(selected)]:null;
  const parts=view==='led'?model.view.filter(p=>/^(Стойка LED|Муфта LED|Основание|Опора|Задняя крышка|Верхняя плита|Арочный фасад|Торцевая|Нижняя обвязка)/.test(p.name)):
    printPart?[centerPrintPart(printPart)]:(view==='exploded'?model.exploded:
    view==='assembly'||guide?model.view:null)||(platePicker?model.parts.filter(onPlate):model.parts);
  const lampBrightness=id==='lamp'&&view!=='print'&&view!=='led'&&model.params.glowMode!=='off'?model.params.brightness/100:0;
  const fan=id==='lamp'&&model.params.architecture==='deco';
  const fuji=model.params.architecture==='fuji';
  const pagoda=model.params.architecture==='pagoda';
  const glowColor=luminousColors[model.params.glowMode]??'#ffaf51';
  clearMeshes();
  for(const part of parts){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(part.positions,3));
    geometry.computeVertexNormals();
    const diffuser=id==='lamp'&&part.glow&&view!=='print';
    const emission=view!=='print'&&part.emission;
    const Material=diffuser?THREE.MeshPhysicalMaterial:THREE.MeshStandardMaterial;
    const satin=part.color==='#a6aeb8';
    const mesh=new THREE.Mesh(geometry,new Material({
      color:part.color,metalness:diffuser?0:satin?.5:id==='lamp'?.18:0,roughness:diffuser?.45:satin?.36:id==='lamp'?.62:.58,transparent:diffuser||part.opacity!==undefined,opacity:diffuser?.92:(part.opacity??1),
      depthWrite:!diffuser&&part.opacity===undefined,side:part.opacity===undefined?THREE.FrontSide:THREE.DoubleSide,
      emissive:emission|| (part.glow?glowColor:'#000000'),emissiveIntensity:emission?lampBrightness*1.7:part.glow?(id==='lamp'?lampBrightness*1.35:.42):0
    }));
    if(fan&&['#b88b4a','#c99b56'].includes(part.color)){
      mesh.material.metalness=.65;
      mesh.material.roughness=.35;
    }
    if((part.eave||part.lintel)&&view==='assembly'){
      mesh.material.roughness=.83;
      mesh.material.metalness=.07;
      if(lampBrightness)shadeEave(geometry,mesh.material,part.eave??part.lintel,lampBrightness,
        model.params.glowMode==='amber'?'#ffffff':glowColor);
    }
    if(part.ridge&&view==='assembly'&&lampBrightness){
      lightSlope(geometry,mesh.material,part,model.params,lampBrightness,glowColor);
    }
    if(diffuser&&lampBrightness){
      mesh.material.color.multiplyScalar(.045);
      const gradient={rgb:rainbowTexture,amber:amberTexture,turquoise:cyanTexture}[model.params.glowMode];
      if((pagoda||['shoji','tsuki','noren','modular','cyber','gothic'].includes(model.params.architecture))&&model.params.glowMode==='amber'){
        geometry.computeBoundingBox();
        const {min,max}=geometry.boundingBox;
        const pos=geometry.attributes.position,uv=new Float32Array(pos.count*2);
        const axis=max.x-min.x>max.y-min.y?'x':'y';
        for(let i=0;i<pos.count;i++){
          uv[2*i]=((axis==='x'?pos.getX(i):pos.getY(i))-min[axis])/(max[axis]-min[axis]);
          const level=(pos.getZ(i)-min.z)/(max.z-min.z);
          if(!pagoda)uv[2*i]=.5+(uv[2*i]-.5)*.64;
          uv[2*i+1]=pagoda?level:model.params.architecture==='shoji'?.35+level*.63:.12+level*.76;
        }
        geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
        mesh.material.emissiveMap=pagoda?pagodaWindow:creamMap;
        mesh.material.emissive.set('#ffffff');
        mesh.material.emissiveIntensity=lampBrightness*(pagoda?1.4:1.13);
        mesh.material.roughness=.92;
      }else if(fuji&&model.params.glowMode==='amber'){
        mesh.material.emissive.set('#ffce89');
        mesh.material.emissiveIntensity=lampBrightness*1.01;
        mesh.material.roughness=.92;
      }else if(fan&&model.params.glowMode==='amber')lightFan(geometry,mesh.material,part.glowOrigin,model.params);
      else if(gradient)applyDiffuserGradient(geometry,mesh.material,gradient);
    }
    mesh.name=part.name??'';
    if(lampInspector){mesh.userData.partKey=lampMeshNode(part);mesh.userData.partLabel=mesh.name;}
    mesh.userData.travel=part.travel??0;
    if(lampLight){
      mesh.castShadow=!diffuser;
      mesh.receiveShadow=!diffuser;
    }
    group.add(mesh);
  }
  if(lampLight){
    const {bottom,feet}=model.params;
    grid.visible=view==='print';
    if((view==='led'||guide)&&model.led)showRoute(model.led);
    // Diffusers supply the visible colour. A broad floor reflection
    // replaces the two sharp hotspots on the front rail.
    lampLight.intensity=rimLight.intensity=spillLight.intensity=0;
    floorGlow.visible=(fan||feet)&&lampBrightness>0&&view==='assembly';
    floorGlow.scale.set(bottom*(pagoda?2.14:fuji?1.24:1.55),pagoda?bottom*2.1:fuji?Math.max(145,bottom*.54):bottom*.76,1);
    floorGlow.position.set(0,pagoda?-bottom*.26:fuji?-30:-bottom*.097,-.14);
    floorGlow.material.opacity=Math.min(1,lampBrightness*(fuji?.84:.92));
    floorGlow.material.color.set(model.params.glowMode==='amber'?(pagoda?'#ffbc74':fuji?'#ffdaac':fan?'#ffffff':'#ffb96e'):glowColor);
    platePicker.closest('label').hidden=view!=='print';
    lampPartPicker.closest('label').hidden=view!=='print';
    $('workshop-stl').textContent=printPart?'Скачать STL детали':'Скачать STL';
  }
  setTravel();
  if(guide)assemblyGuide?.setup(group.children,model.led);
  else assemblyGuide?.close();
  lampInspector?.sync(model.params.architecture);
  lampGizmo?.sync();
  updateMeasurements(printPart);
  requestDraw();
}
function centerPrintPart(part){
  const positions=part.positions.slice();
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(let i=0;i<positions.length;i+=3){
    minX=Math.min(minX,positions[i]); maxX=Math.max(maxX,positions[i]);
    minY=Math.min(minY,positions[i+1]); maxY=Math.max(maxY,positions[i+1]);
  }
  const x=(minX+maxX)/2,y=(minY+maxY)/2;
  for(let i=0;i<positions.length;i+=3){
    positions[i]-=x;
    positions[i+1]-=y;
  }
  return {...part,positions};
}

function setTravel(){
  const slider=$('workshop-travel');
  if(!slider) return;
  const assembled=$('workshop-view').value==='assembly';
  slider.closest('label').hidden=!assembled;
  const fraction=Number(slider.value)/100;
  $('travel-value').textContent=slider.value+'%';
  for(const mesh of group.children) mesh.position.y=assembled?-fraction*mesh.userData.travel:0;
  updateMeasurements();
  requestDraw();
}
$('workshop-travel')?.addEventListener('input',setTravel);
platePicker?.addEventListener('change',()=>{
  if(!model)return;
  listPlateParts();
  renderModel();
  setView();
});
lampPartPicker?.addEventListener('change',()=>{
  renderModel();
  if(model)setView();
});
$('workshop-view')?.addEventListener('change',()=>{
  renderModel();
  if(model){
    const guide=$('workshop-view').value==='guide';
    // Fit to the entire assembled object, not just the first visible step.
    if(guide){
      const visibility=group.children.map(mesh=>mesh.visible);
      group.children.forEach(mesh=>{mesh.visible=true;});
      setView();
      group.children.forEach((mesh,i)=>{mesh.visible=visibility[i];});
    }else setView();
  }
});
$('lamp-show-assembly')?.addEventListener('click',()=>{
  const view=$('workshop-view');
  view.value=view.value==='guide'?'assembly':'guide';
  view.dispatchEvent(new Event('change'));
});
$('workshop-new-seed')?.addEventListener('click',()=>{
  let seed;
  do{seed=(crypto.getRandomValues(new Uint32Array(1))[0]&0x7fffffff)||1;}
  while(seed===$('seed').valueAsNumber);
  $('seed').value=seed;
  requestBuild();
});

function description(current){
  const values=tool.fields.filter(f=>f.type!=='file'&&(!f.when||f.when(current.params))).map(f=>{
    const value=current.params[f.id];
    return f.label+' — '+(f.options?.[value]??(f.type==='checkbox'?(value?'да':'нет'):value));
  });
  if(current.lightArea!=null)values.push('Открытая площадь окон · '+format.format(current.lightArea/100)+' см²');
  if(current.params.manualWall)values.push('Ручной рисунок · '+current.params.manualWall.cols+' × '+current.params.manualWall.rows);
  const accessories=current.params.accessories?.filter(item=>item.enabled);
  if(accessories?.length)values.push('Навесные элементы · '+accessories.length);
  if(id==='lamp')values.push('Корпус — '+current.params.body,'Рассеиватель — '+current.params.accent);
  let dimensions=current.dimensions;
  if(id==='lamp'&&current.view){
    const box=new THREE.Box3(),point=new THREE.Vector3();
    for(const {positions} of current.view)for(let i=0;i<positions.length;i+=3){
      box.expandByPoint(point.fromArray(positions,i));
    }
    dimensions=box.getSize(point).toArray();
  }
  return [tool.title,...values,
    dimensions.map(format.format).join(' × ')+' мм',
    'Оценка массы: '+format.format(current.weight)+' г ('+current.params.material+')'].join('\n');
}
// Outside print mode retain a single kit file, keeping plate origins distinct.
function kitOffset(part,columns){
  if(!part.plate)return part;
  const positions=part.positions.slice();
  for(let i=0;i<positions.length;i+=3){
    positions[i]+=280*(part.plate%columns);
    positions[i+1]+=280*Math.floor(part.plate/columns);
  }
  return {...part,positions};
}
async function exportModel(type){
  if(!model) return;
  const current=model;
  feedback.textContent='';
  try{
    if(type==='all-plates'){
      const {parts,exportGroups,plateCount,params}=current;
      const blob=await color3MF(parts,exportGroups,{plateCount});
      download(blob,'lamp-'+params.architecture+'-all-'+plateCount+'-plates.3mf');
      feedback.textContent='Готово. 3MF · 260 × 260 мм · Количество столов — '+plateCount;
      return;
    }
    const stl=type==='stl'||(type==='order'&&id==='lamp');
    const plate=platePicker&&type!=='order'&&$('workshop-view').value==='print';
    const selected=plate&&lampPartPicker.value;
    const include=p=>selected?p.groupIndex===Number(selected):!plate||onPlate(p);
    const groups=current.stl.filter(include);
    const parts=(stl?groups:current.parts.filter(include)).map(p=>
      plate?p:kitOffset(p,Math.ceil(Math.sqrt(current.plateCount))));
    const blob=stl?binarySTL(selected?[centerPrintPart(groups[0])]:parts):
      await color3MF(parts,groups.map(p=>current.exportGroups[p.groupIndex]));
    const name=(id==='lamp'?id+'-'+current.params.architecture:id)+
      (selected?'-part-'+(Number(selected)+1):plate?'-plate-'+(groups[0].plate+1):'')+'.'+(stl?'stl':'3mf');
    if(type==='order'){
      await sendCADOrder(description(current),current.params.material,new File([blob],name,{type:blob.type}),1,undefined,id==='lamp'?'Интерьерный светильник':undefined);
    }else download(blob,name);
  }catch(error){
    feedback.textContent=error.message||'Не удалось подготовить файл.';
  }
}
$('workshop-stl').onclick=()=>exportModel('stl');
$('workshop-all-plates')?.addEventListener('click',()=>exportModel('all-plates'));
$('workshop-3mf').onclick=()=>exportModel('3mf');
$('workshop-order').onclick=()=>exportModel('order');
$('camera-reset').onclick=()=>setView(model?.params.style==='badge'?'front':undefined);
$('workshop-front')?.addEventListener('click',()=>setView('front'));
$('workshop-back')?.addEventListener('click',()=>setView('back'));

const query=new URLSearchParams(location.search);
const previewMode=query.get('preview')==='1';
try{
  if(previewMode){
    const {renderWorkshopPreview}=await import('./scripts/workshop-preview-scene.js');
    const defaults=Object.fromEntries(fields.map(field=>[field.id,field.value]));
    await renderWorkshopPreview(id,await engine,builders[id],defaults,query.get('style'));
  }else{
    renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:id==='lamp'});
    if(id==='lamp'){
      renderer.shadowMap.enabled=true;
      renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    }
    if(id==='lamp'&&renderer.extensions.has('EXT_color_buffer_float')){
      const {lampStudio}=await import('./lamp-studio.js?v=msaa-1');
      studio=lampStudio(renderer,scene,camera);
    }
    renderer.domElement.setAttribute('aria-label','Предпросмотр модели в 3D');
    sceneElement.append(renderer.domElement);
    if(plateCamera){
      plateControls=new OrbitControls(plateCamera,renderer.domElement);
      plateControls.enabled=false;
      plateControls.enableRotate=false;
      plateControls.addEventListener('change',requestDraw);
    }
    controls=new OrbitControls(camera,renderer.domElement);
    controls.addEventListener('change',requestDraw);
    if(id==='lamp'){
      holeUI=lampHolesUI({canvas:renderer.domElement,camera,group,
        mode:()=>$('workshop-view').value,architecture:()=>$('architecture').value,onChange:requestBuild,draw:requestDraw});
      lampInspector?.bind(renderer.domElement);
      lampGizmo=createLampGizmo({scene,viewport:sceneElement,canvas:renderer.domElement,camera,controls,group,
        getView:()=>$('workshop-view').value,getNode:()=>lampInspector.selected,getField:$,draw:requestDraw,enabled:()=>!holeUI?.active()});
      form.addEventListener('lamp-show-details',()=>lampInspector.select('details'));
      form.addEventListener('lamp-node-change',()=>lampGizmo?.sync());
      holeUI.button?.addEventListener('click',()=>lampGizmo?.sync());
    }
    if(id==='lamp')assemblyGuide=setupLampAssembly({
      panel:$('lamp-assembly'),draw:requestDraw,camera,controls,
      glow:enabled=>{floorGlow.visible=enabled&&model.params.glowMode!=='off';}
    });
    new ResizeObserver(resize).observe(sceneElement);
    resize();
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden) clearTimeout(pending);
      else if(buildNeeded) requestBuild();
    });
    const style=query.get('style');
    if(id==='lamp'){
      const selected=Object.hasOwn(lampStyles,style)?style:'deco';
      applyLampStyle(selected);
    }
    else requestBuild();
    wasm=await engine;
    requestBuild();
  }
}catch(error){
  if(previewMode){
    document.body.dataset.previewError=error.message;
    console.error(error);
  }
  showError('Не удалось запустить 3D-редактор. Проверьте поддержку WebGL и обновите страницу.');
}
