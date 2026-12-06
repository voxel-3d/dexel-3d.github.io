import {dimensionStepper} from './cad-steppers.js';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {engine} from './cad-geometry.js';
import {binarySTL,color3MF,download} from './cad-export.js';
import {sendCADOrder} from './cad-order.js';
import {parseSVG} from './chevron-emblems.js';
import {lampExamples,lampFromPrompt,lampSocketSizes} from './workshop-flagship-fields.js';
import {renderWhileVisible,viewportPixelRatio} from './cad-render-lifecycle.js';
import {lamp,vasePlanter} from './workshop-vessels.js';
import {cabinet} from './workshop-cabinet.js';
import {headphoneStand,universalStand} from './workshop-stands.js';
import {commonFields,tools} from './workshop-models.js';
import {layout} from './workshop-solid.js';
import {battery,cable,gridfinity,pegboard} from './workshop-storage.js';
import {badgeArtwork,cookie,deskBadge,stand} from './workshop-products.js';
import {adapter,maze,tube} from './workshop-mechanics.js';

const builders={'vase-planter':vasePlanter,lamp,'drawer-cabinet':cabinet,'headphone-stand':headphoneStand,'universal-stand':universalStand,gridfinity,pegboard,'battery-sd':battery,'cable-spool':cable,stand,'adapter-funnel':adapter,
  'badge-table':deskBadge,'cookie-cutter':cookie,'maze-box':maze,'tube-connector':tube};
const id=document.body.dataset.workshop;
const tool=tools[id];
const $=id=>document.getElementById(id);
const readouts=['workshop-stl','workshop-3mf','workshop-order'].map($);
const fields=[...tool.fields,...commonFields];
const form=$('settings'), sceneElement=$('scene'), status=$('model-status'), feedback=$('feedback');
const density={PETG:1.27,PLA:1.24,ABS:1.04};
const format=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1});
const fitStand=['headphone-stand','universal-stand'].includes(id);
let fitRequested=false;
let svg=null, model=null, fitted=false, revision=0, pending=0, buildNeeded=true, wasm, renderer, controls;
const scene=new THREE.Scene(), group=new THREE.Group(), bounds=new THREE.Box3();
const camera=new THREE.PerspectiveCamera(42,1,.1,2500);
camera.up.set(0,0,1);
camera.position.set(170,-215,175);
scene.background=new THREE.Color(0x111317);
scene.add(group,new THREE.HemisphereLight(0xffefd7,0x444a58,2.4));
for(const [color,intensity,position] of [
  [0xffe6c2,2.25,[90,-65,160]],[0xb6d5f1,1.35,[-80,85,110]]
]){
  const lamp=new THREE.DirectionalLight(color,intensity);
  lamp.position.set(...position);
  scene.add(lamp);
}
const grid=new THREE.GridHelper(260,26,0x8d7344,0x39404a);
grid.rotation.x=Math.PI/2;
grid.position.z=-.03;
scene.add(grid);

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
      for(const [value,title] of Object.entries(field.options)) input.add(new Option(title,value));
    }else{
      input.type=field.type;
      if(field.type==='number'){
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
    input.addEventListener('input',()=>{
      if(id==='lamp'&&field.id==='socket') $('mount').value=lampSocketSizes[input.value];
      if(field.type!=='file') requestBuild();
    });
    block.append(row);
  }
  form.append(block);
}
function quickButton(text,action){
  const button=document.createElement('button');
  button.type='button';
  button.className='suite-btn';
  button.textContent=text;
  button.addEventListener('click',action);
  return button;
}
function applyPreset(params){
  if(fitStand) fitRequested=true;
  for(const [key,value] of Object.entries(params)){
    const input=$(key);
    if(!input) continue;
    if(input.type==='checkbox') input.checked=value;
    else input.value=value;
  }
  requestBuild();
}
function presetsSection(){
  const container=document.createElement('fieldset');
  const legend=document.createElement('legend');
  legend.textContent='Быстрые пресеты';
  const choices=document.createElement('div');
  choices.className='suite-actions';
  const kinds=tool.fields.find(item=>item.id==='style'||item.id==='format');
  const presets=tool.presets??(kinds?Object.entries(kinds.options).slice(0,5).map(([value,label])=>[label,{[kinds.id]:value}]):[]);
  const defaults=Object.fromEntries(tool.fields.filter(f=>f.type!=='file').map(f=>[f.id,f.value]));
  choices.append(quickButton('По умолчанию',()=>applyPreset(defaults)),
    ...presets.map(([label,params])=>quickButton(label,()=>applyPreset({...defaults,...params}))));
  container.append(legend,choices);
  form.append(container);
}
function promptSection(){
  const section=document.createElement('fieldset');
  const legend=document.createElement('legend');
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
    if(preset) applyPreset(preset);
    else prompt.focus();
  });
  generate.id='lamp-generate';
  const examples=document.createElement('div');
  examples.className='suite-actions lamp-examples';
  for(const [i,name] of ['Спираль','Киберпанк','Тюльпан','Амфора','Оригами','Конус'].entries()){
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
if(id==='lamp') promptSection();
presetsSection();
fieldset('Конструкция',tool.fields);
fieldset('Материал и цвет',commonFields);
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
  if(field.type==='number'){
    if(!Number.isFinite(input.valueAsNumber)) return field.value;
    const steps=Math.round((input.valueAsNumber-field.min)/field.step);
    return +Math.max(field.min,Math.min(field.max,field.min+steps*field.step)).toFixed(4);
  }
  return input.value;
}

const requestDraw=renderWhileVisible(()=>{
  if(renderer) renderer.render(scene,camera);
});

function resize(){
  const {clientWidth:w,clientHeight:h}=sceneElement;
  if(!w||!h) return;
  const previousAspect=camera.aspect;
  camera.aspect=w/h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(viewportPixelRatio());
  renderer.setSize(w,h,false);
  if(fitStand&&model&&Math.abs(camera.aspect-previousAspect)>.018) setView();
  requestDraw();
}

function fitStandFrame(center,axis){
  const right=new THREE.Vector3().crossVectors(camera.up,axis).normalize();
  const up=new THREE.Vector3().crossVectors(axis,right);
  const position=new THREE.Vector3();
  const vertices=[];
  let nearest=0;
  for(const mesh of group.children){
    if(!mesh.visible) continue;
    const points=mesh.geometry.getAttribute('position');
    for(let i=0;i<points.count;i++){
      position.fromBufferAttribute(points,i).applyMatrix4(mesh.matrixWorld).sub(center);
      const depth=position.dot(axis);
      vertices.push(position.dot(right)/camera.aspect,position.dot(up),depth);
      nearest=Math.max(nearest,depth);
    }
  }
  const halfFov=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
  function projectionBounds(distance){
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
    for(let i=0;i<vertices.length;i+=3){
      const scale=1/((distance-vertices[i+2])*halfFov);
      const x=vertices[i]*scale,y=vertices[i+1]*scale;
      minX=Math.min(minX,x);
      maxX=Math.max(maxX,x);
      minY=Math.min(minY,y);
      maxY=Math.max(maxY,y);
    }
    return {coverage:Math.max(maxX-minX,maxY-minY)/2,centerX:(minX+maxX)/2,centerY:(minY+maxY)/2};
  }
  let low=nearest+1,high=nearest+Math.max(30,bounds.getSize(new THREE.Vector3()).length()*4);
  while(projectionBounds(high).coverage>.60) high*=2;
  for(let i=0;i<24;i++){
    const middle=(low+high)/2;
    if(projectionBounds(middle).coverage>.60) low=middle;
    else high=middle;
  }
  const {centerX,centerY}=projectionBounds(high);
  const {clientWidth:w,clientHeight:h}=sceneElement;
  if(w&&h) camera.setViewOffset(w,h,centerX*w/2,-centerY*h/2,w,h);
  return high;
}

function setView(side){
  if(bounds.isEmpty()) return;
  const center=bounds.getCenter(new THREE.Vector3());
  const size=bounds.getSize(new THREE.Vector3());
  const viewHeight=Math.max(size.y,size.z,size.x/Math.min(1,camera.aspect));
  const printing=$('workshop-view')?.value==='print';
  const direction=side==='back'?[0,-.05,-1]:side==='front'?[0,-.05,1]:
    fitStand?(printing?[.42,-.50,1.43]:[.86,-1.34,.83]):[.8,-1,1.1];
  const axis=new THREE.Vector3(...direction).normalize();
  const distance=fitStand?fitStandFrame(center,axis):Math.max(15,viewHeight*1.35);
  controls.target.copy(center);
  camera.position.copy(center).addScaledVector(axis,distance);
  controls.update();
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

function updateMeasurements(){
  if(!model) return;
  bounds.makeEmpty();
  group.updateMatrixWorld(true);
  for(const mesh of group.children) if(mesh.visible) bounds.expandByObject(mesh,true);
  model.dimensions=bounds.getSize(new THREE.Vector3()).toArray();
  status.textContent=model.dimensions.map(format.format).join(' × ')+' мм · ≈ '+format.format(model.weight)+' г ('+
    model.params.material+(model.massVolume?' · спиральная стенка':'')+')';
}

function showError(message){
  status.textContent=message;
  status.setAttribute('data-error','');
  $('workshop-support').textContent='';
  readouts.forEach(button=>button.disabled=true);
  model=null;
  clearMeshes();
  requestDraw();
}

function requestBuild(){
  buildNeeded=true;
  readouts.forEach(button=>button.disabled=true);
  const params=Object.fromEntries(fields.map(field=>[field.id,fieldValue(field)]));
  for(const field of tool.fields){
    if(field.when) $(field.id).closest('label').hidden=!field.when(params);
  }
  clearTimeout(pending);
  const version=++revision;
  if(wasm&&!document.hidden) pending=setTimeout(()=>build(params,version),75);
}
async function build(params,version){
  try{
    let artwork=svg;
    if(id==='badge-table') artwork=await badgeArtwork(params);
    if(version!==revision||document.hidden) return;
    buildNeeded=false;
    const next=layout(wasm,builders[id],params,artwork);
    const volume=next.massVolume??next.stl.reduce((sum,part)=>sum+Math.abs(part.volume),0);
    const weight=volume*density[params.material]/1000;
    const first=!fitted;
    const modeChanged=params.style!==model?.params.style;
    const badgeChanged=id==='badge-table'&&params.style==='badge'&&modeChanged;
    model={...next,params,weight};
    if($('workshop-sides')) $('workshop-sides').hidden=params.style!=='badge';
    renderModel();
    if(first||badgeChanged||(fitStand&&(modeChanged||fitRequested))){
      fitted=true;
      fitRequested=false;
      setView(params.style==='badge'?'front':undefined);
    }
    status.removeAttribute('data-error');
    $('workshop-support').textContent=[
      next.supportFree?'Поддержки: не требуются (0%)':'Поддержки: проверьте свесы в слайсере.',
      next.tooLarge?'Раскладка выходит за пределы стола 260 мм. Разнесите детали по отдельным столам.':'',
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
function renderModel(){
  if(!model) return;
  const showAssembly=$('workshop-view')?$('workshop-view').value==='assembly':true;
  const parts=(showAssembly&&model.view)||model.parts;
  clearMeshes();
  for(const part of parts){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(part.positions,3));
    geometry.computeVertexNormals();
    const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({
      color:part.color,roughness:.72,transparent:part.opacity!==undefined,opacity:part.opacity??1,
      depthWrite:part.opacity===undefined,side:part.opacity===undefined?THREE.FrontSide:THREE.DoubleSide,
      emissive:part.glow?'#dc7a2c':'#000000',emissiveIntensity:part.glow?.42:0
    }));
    mesh.userData.travel=part.travel??0;
    group.add(mesh);
  }
  setTravel();
  updateMeasurements();
  requestDraw();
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
$('workshop-view')?.addEventListener('change',()=>{
  renderModel();
  if(fitStand&&model) setView();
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
  return [tool.title,...values,
    current.dimensions.map(format.format).join(' × ')+' мм',
    'Оценка массы: '+format.format(current.weight)+' г ('+current.params.material+')'].join('\n');
}
async function exportModel(type){
  if(!model) return;
  const current=model;
  feedback.textContent='';
  try{
    const stl=type==='stl';
    const blob=stl?binarySTL(current.stl):await color3MF(current.parts,current.exportGroups);
    const name=id+'.'+(stl?'stl':'3mf');
    if(type==='order'){
      await sendCADOrder(description(current),current.params.material,new File([blob],name,{type:blob.type}),1);
    }else download(blob,name);
  }catch(error){
    feedback.textContent=error.message||'Не удалось подготовить файл.';
  }
}
$('workshop-stl').onclick=()=>exportModel('stl');
$('workshop-3mf').onclick=()=>exportModel('3mf');
$('workshop-order').onclick=()=>exportModel('order');
$('camera-reset').onclick=()=>setView(model?.params.style==='badge'?'front':undefined);
$('workshop-front')?.addEventListener('click',()=>setView('front'));
$('workshop-back')?.addEventListener('click',()=>setView('back'));

const previewMode=new URLSearchParams(location.search).get('preview')==='1';
try{
  if(previewMode){
    const {renderWorkshopPreview}=await import('./scripts/workshop-preview-scene.js');
    const defaults=Object.fromEntries(fields.map(field=>[field.id,field.value]));
    await renderWorkshopPreview(id,await engine,builders[id],defaults);
  }else{
    renderer=new THREE.WebGLRenderer({antialias:true});
    renderer.domElement.setAttribute('aria-label','Предпросмотр модели в 3D');
    sceneElement.append(renderer.domElement);
    controls=new OrbitControls(camera,renderer.domElement);
    controls.addEventListener('change',requestDraw);
    new ResizeObserver(resize).observe(sceneElement);
    resize();
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden) clearTimeout(pending);
      else if(buildNeeded) requestBuild();
    });
    requestBuild();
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
