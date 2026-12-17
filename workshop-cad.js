import {makeLampSurfaceFx} from './lamp-surface-fx.js?v=showroom-photo-1';
import {makeJapanesePhotoSet} from './lamp-japanese-room.js?v=real-light-1';
import {minAssembledLampHeight,lampMinDimensions,constrainLampDimensions,assembledLampHeight as lampHeight,growShortLamp} from './lamp-min-height.js?v=shoji-400-1';
import {createLampShowroom} from './lamp-showroom.js?v=modular-ref-1';
import {createLampGizmo} from './lamp-gizmo.js?v=1';
import {createLampInspector,lampFieldNode,lampMeshNode,lampNodes} from './lamp-inspector.js?v=detail-led-1';
import {lampHolesUI} from './lamp-holes-ui.js?v=2';
import {setupLampAssembly} from './lamp-assembly.js?v=shoji-steps-1';
import {setupLampCustomEditor} from './lamp-custom-editor.js?v=tailored-2';
import {grillePreview} from './lamp-grilles.js';
import {isSilhouette} from './lamp-silhouettes.js?v=shoji-400-1';
import {fitVisibleMeshes} from './cad-camera-fit.js';
import {dimensionStepper} from './cad-steppers.js';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {engine} from './cad-geometry.js';
import {binarySTL,color3MF,download} from './cad-export.js?v=bed250-1';
import {sendCADOrder} from './cad-order.js?v=order-draft-1';
import {parseSVG} from './chevron-emblems.js';
import {lampSocketSizes,lampStyles} from './workshop-flagship-fields.js?v=fan-width-1';
import {renderWhileVisible,viewportPixelRatio} from './cad-render-lifecycle.js';
import {lamp,vasePlanter} from './workshop-vessels.js?v=modular-ref-2';
import {cabinet} from './workshop-cabinet.js';
import {headphoneStand,universalStand} from './workshop-stands.js';
import {commonFields,tools} from './workshop-models.js?v=fan-width-1';
import {layout} from './workshop-solid.js?v=bed250-1';
import {battery,cable,gridfinity,pegboard} from './workshop-storage.js?v=pegboard-floor-1';
import {badgeArtwork,cookie,deskBadge,stand} from './workshop-products.js';
import {adapter,maze,tube} from './workshop-mechanics.js';

const builders={'vase-planter':vasePlanter,lamp,'drawer-cabinet':cabinet,'headphone-stand':headphoneStand,'universal-stand':universalStand,gridfinity,pegboard,'battery-sd':battery,'cable-spool':cable,stand,'adapter-funnel':adapter,
  'badge-table':deskBadge,'cookie-cutter':cookie,'maze-box':maze,'tube-connector':tube};
const id=document.body.dataset.workshop;
const sourceTool=tools[id];
const tool=id==='lamp'?{...sourceTool,fields:sourceTool.fields.map(field=>field.id==='glowMode'
  ? {...field,value:'dled',options:{dled:'Белая · DLED 9924',...field.options}}
  : field)}:sourceTool;
const $=id=>document.getElementById(id);
const readouts=['workshop-stl','workshop-3mf','workshop-all-plates','workshop-order'].map($).filter(Boolean);
const materials=id==='lamp'?commonFields.map(field=>{
  if(field.id==='body')return {...field,value:'#232730'};
  if(field.id==='accent')return {...field,label:'Цвет рассеивателя',value:'#fff2d6'};
  return field;
}):commonFields;
const fields=[...tool.fields,...materials];
let studio, surfaceFx, photoTable, assemblyGuide, holeUI, lampGizmo, lampShowroom;
const form=$('settings'), sceneElement=$('scene'), status=$('model-status'), feedback=$('feedback');
const platePicker=$('lamp-plate');
const lampPartPicker=$('lamp-print-part');
const allBeds=()=>platePicker?.value==='all';
const onPlate=part=>allBeds()||part.plate===Number(platePicker.value);
const bedStride=280;
const bedSize=()=>model?.printBed??260;
const bedLabel=size=>size+' × '+size+' мм';
function bedLayout(count,aspect=camera.aspect){
  const n=Math.max(1,count), frameAspect=Math.max(.15,aspect);
  let columns=1,rows=n,best=Infinity,wasted=Infinity;
  for(let cols=1;cols<=n;cols++){
    const lines=Math.ceil(n/cols);
    const space=Math.max(lines*bedStride,((cols-1)*bedStride+bedSize())/frameAspect);
    const empty=cols*lines-n;
    if(space<best-.01||(Math.abs(space-best)<=.01&&empty<wasted)){
      columns=cols;rows=lines;best=space;wasted=empty;
    }
  }
  return {columns,rows,width:(columns-1)*bedStride+bedSize(),height:rows*bedStride,
    origin:i=>[(i%columns-(columns-1)/2)*bedStride,((rows-1)/2-Math.floor(i/columns))*bedStride]};
}
let overviewLayout;
function listPlateParts(){
  lampPartPicker.replaceChildren(new Option('Все детали стола',''),
    ...(allBeds()?[]:model.stl.filter(onPlate).map(({name,groupIndex:i})=>new Option((i+1)+' · '+name,i))));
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
scene.add(group,new THREE.HemisphereLight(id==='lamp'?0xe8edfa:0xffefd7,0x444a58,id==='lamp'?.75:2.4));
for(const [color,intensity,position] of [
  [0xffe6c2,2.25,[90,-65,160]],[0xb6d5f1,1.35,[-80,85,110]]
]){
  const lamp=new THREE.DirectionalLight(id==='lamp'?0xe9efff:color,id==='lamp'?intensity*.28:intensity);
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
if(id==='lamp'||id==='pegboard'){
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

const bedOverview=new THREE.Group();
scene.add(bedOverview);
function renderBedOverview(){
  for(const entry of bedOverview.children){
    const tag=entry.children[1];
    tag.material.map.dispose();
    tag.material.dispose();
  }
  bedOverview.clear();
  if(!overviewLayout)return;
  for(let i=0;i<model.plateCount;i++){
    const [x,y]=overviewLayout.origin(i);
    const entry=new THREE.Group(), bed=grid.clone(true);
    bed.visible=true;bed.scale.setScalar(bedSize()/260);
    const label=document.createElement('canvas');
    label.width=256;label.height=38;
    const ctx=label.getContext('2d');
    ctx.fillStyle='#24262b';ctx.fillRect(0,0,256,38);
    ctx.font='bold 23px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle='#ffe2ad';ctx.fillText('Стол '+(i+1),128,19);
    const texture=new THREE.CanvasTexture(label);
    texture.colorSpace=THREE.SRGBColorSpace;
    const tag=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthTest:false}));
    tag.scale.set(104,15.4,1);tag.position.set(0,139,0);
    entry.position.set(x,y,0);
    entry.add(bed,tag);
    bedOverview.add(entry);
  }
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
  const title=lampStyleButtons.find(b=>b.dataset.lampStyle===style)?.querySelector('strong')?.textContent;
  if(title)$('lamp-style-picker').querySelector('summary').textContent='Стиль лампы: '+title;
  for(const button of lampStyleButtons){
    const selected=button.dataset.lampStyle===style;
    button.setAttribute('aria-pressed',String(selected));
  }
}

function applyLampStyle(style,overrides={}){
  const defaults=Object.fromEntries(fields.map(field=>[field.id,field.value]));
  applyPreset({...defaults,...lampStyles[style],glowMode:'dled',accent:'#ffffff',...overrides},style);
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
if(id==='lamp'){
  const lampPicker=$('lamp-style-picker');
  // Only the summary toggles the list. Preserve the user's choice on re-entry
  // without resetting it on geometry rebuilds or when the style changes.
  try {
    lampPicker.open=sessionStorage.getItem('dexel-lamp-style-picker')!=='closed';
  }catch{}
  lampPicker.addEventListener('toggle',()=>{
    try {sessionStorage.setItem('dexel-lamp-style-picker',lampPicker.open?'open':'closed');}
    catch{}
  });
  for(const button of lampStyleButtons){
    button.addEventListener('click',()=>{
      applyLampStyle(button.dataset.lampStyle);
    });
  }
}
if(id!=='lamp')presetsSection();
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
  sections.light.push(fieldset('Материал и цвет',materials));
  const customTarget=document.createElement('div');
  readLampCustom=setupLampCustomEditor(customTarget,requestBuild);
  const [wallEditor,accessoryEditor]=customTarget.children;
  sections.diffuser.push(wallEditor);sections.annex.push(accessoryEditor);
  lampInspector=createLampInspector({form,sections,scene,viewport:sceneElement,group,camera,
    view:()=>lampShowroom?.active?'showroom':$('workshop-view')?.value,
    setView:mode=>changeLampView(mode),wireField:$('wire'),
    requestDraw:()=>requestDraw(),canPick:()=>!holeUI?.active()});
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
  if(!renderer)return;
  if(lampShowroom?.active){lampShowroom.render(renderer);return;}
  if(surfaceFx){
    const view=$('workshop-view')?.value,toggle=$('lamp-surface-light');
    const active=!!model&&(view==='assembly'||view==='photo');
    if(toggle)toggle.hidden=!active;
    const surface=view==='photo'?(photoSet.visible?photoTable:null):worktop;
    if(active&&toggle?.getAttribute('aria-pressed')==='true'){
      surfaceFx.update(camera,surface,view==='photo');
    }else surfaceFx.mesh.visible=false;
  }
  if(studio&&stripGain.value>0&&!model?.led?.enclosed) studio.render();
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
  if(model&&Math.abs(camera.aspect-previousAspect)>.018){
    if(allBeds()&&$('workshop-view')?.value==='print')renderModel();
    setView();
  }
  // The resize observer runs after animation callbacks. Paint the resized
  // drawing buffer before the browser presents it.
  if(studio&&model&&!document.hidden) drawScene();
  else requestDraw();
}

function setView(side){
  if(lampShowroom?.active){requestDraw();return;}
  const view=$('workshop-view')?.value,printing=view==='print',photo=view==='photo';
  const architecture=model?.params.architecture;
  camera.fov=photo?(architecture==='pagodaLantern'?23:31):architecture==='pagoda'?17:42;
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
      const half=overviewLayout?Math.max(overviewLayout.height/2,overviewLayout.width/(2*camera.aspect))*1.07:145/Math.min(1,camera.aspect);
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
  if(photo) direction=({
    deco:[.81,-1.85,.48],fuji:[.26,-2,.29],shoji:[-.32,-2,.25],
    noren:[.62,-1.75,.64],origami:[-.52,-1.83,.47],bamboo:[.36,-2,.24],
    tsuki:[.21,-2,.28],pagoda:[.80,-1.8,.23],pagodaLantern:[.07,-1,.19],modular:[1.32,-1.75,.22],
    decoTower:[1.56,-1.64,.315],gothic:[.58,-1.84,.23],bio:[.30,-1.8,.28],cyber:[1.21,-1.68,.22],wave:[-.84,-1.95,.36]
  })[architecture]??direction;
  if(photo&&model?.led?.reference==='cyber'){
    const angle=$('cyber-elevation')?.value;
    direction=({front:[0,-1,.005],side:[1,0,.005],rear:[0,1,.005],top:[0,-.00015,1],bottom:[0,-.00015,-1]})[angle]??direction;
    const bottom=angle==='bottom';
    photoSet.visible=!bottom;
  }
  if($('workshop-view')?.value==='led')direction=model?.led?.mountView==='wavePlinth'?[.22,-1.2,1.95]:model?.led?.helix?[.52,1,.43]:fan?[.3,-1,.3]:[.25,1,1.9];
  if(side==='back')direction=[0,-.05,-1];
  if(side==='front')direction=[0,-.05,1];
  fitVisibleMeshes(camera,controls,group,direction,sceneElement.clientWidth,sceneElement.clientHeight,photo?(architecture==='pagodaLantern'?.9:.86):id==='lamp'?.78:.6);
  if(id==='lamp'){
    // Separate the warm reflection and the tabletop on low-precision depth buffers.
    camera.near=model?.params.architecture==='pagoda'?6:2;
    camera.updateProjectionMatrix();
  }
  if(photo&&photoSet){
    // Align the set to the chosen photo composition, not to orbit/zoom.
    photoSet.rotation.z=Math.atan2(direction[0],-direction[1]);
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
  status.textContent=(plate&&allBeds()?model.plateCount+' столов · '+bedLabel(bedSize())+' каждый':model.dimensions.map(format.format).join(' × ')+' мм')+' · ≈ '+format.format(weight)+' г ('+
    plastics.join(' + ')+(model.massVolume?' · спиральная стенка':'')+')';
}

function showError(message){
  status.textContent=message;
  status.setAttribute('data-error','');
  if($('wall-light-area'))$('wall-light-area').textContent='';
  $('workshop-support').textContent='';
  readouts.forEach(button=>button.disabled=true);
  model=null;
  if(id==='lamp'){configureStrip(null,'off',0,false);if(photoSet)photoSet.visible=false;if(worktop)worktop.visible=true;if(photoFill)photoFill.intensity=0;if(decoPhotoKey)decoPhotoKey.intensity=0;}
  clearMeshes();
  lampInspector?.sync(null);
  overviewLayout=null;
  renderBedOverview();
  requestDraw();
}

function requestBuild(){
  buildNeeded=true;
  readouts.forEach(button=>button.disabled=true);
  if(id==='lamp'){
    const style=$('architecture').value;
    const wide=['deco','fuji','shoji','noren'].includes(style);
    const tower=['pagodaLantern','decoTower'].includes(style);
    const minWidth=tower?56:['modular','cyber'].includes(style)?52:48;
    $('bottom').min=minWidth;
    $('bottom').max=wide?400:style==='tsuki'?230:tower?200:210;
    if(document.activeElement!==$('bottom')){
      $('bottom').value=Math.min(Number($('bottom').max),Math.max(minWidth,$('bottom').valueAsNumber));
    }
    const minHeight=style==='deco'?Math.max(45,Math.ceil(Math.min(400,$('bottom').value)*.29)):tower?58:45;
    $('height').min=minHeight;
    if($('height').valueAsNumber<minHeight&&document.activeElement!==$('height'))$('height').value=minHeight;
  }
  const params=Object.fromEntries(fields.map(field=>[field.id,fieldValue(field)]));
  if(id==='lamp')params.basicPagoda=params.basicPagoda&&params.architecture==='pagoda'&&params.sides===4;
  if(id==='lamp'&&params.socket==='strip')params.mount=lampSocketSizes.strip;
  if(readLampCustom)Object.assign(params,readLampCustom(params));
  if(id==='lamp'){
    const {height,bottom}=lampMinDimensions(params);
    const heightField=$('height'),widthField=$('bottom');
    heightField.min=Math.max(Number(heightField.min),height);
    widthField.min=Math.max(Number(widthField.min),bottom);
    Object.assign(params,constrainLampDimensions(params));
    for(const input of [widthField,heightField]){
      if(document.activeElement!==input&&Number(input.value)!==params[input.id])input.value=params[input.id];
    }
  }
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
function buildAtMinimum(p,holes=[]){
  let params=constrainLampDimensions(p);
  for(let trial=0;trial<4;trial++){
    const result=layout(wasm,lamp,params,null,holes);
    if(lampHeight(result.view)>=minAssembledLampHeight-.0001)return {result,params};
    const grown=growShortLamp(params,result.view);
    if(!grown)break;
    params=grown;
  }
  throw new Error('В текущей конфигурации высота в сборе меньше 200 мм. Увеличьте высоту корпуса или измените крышу.');
}
async function build(params,version){
  try{
    let artwork=svg;
    if(id==='badge-table') artwork=await badgeArtwork(params);
    if(version!==revision||document.hidden) return;
    buildNeeded=false;
    let next;
    if(id==='lamp'){
      const ensured=buildAtMinimum(params,holeUI?.holes()??[]);
      next=ensured.result;params=ensured.params;
      for(const field of [$('height'),$('bottom')]){
        if(document.activeElement!==field&&Number(field.value)!==params[field.id])field.value=params[field.id];
      }
    }else next=layout(wasm,builders[id],params,artwork);
    const weight=(next.massVolume!=null?next.massVolume*density[params.material]:
      next.stl.reduce((sum,part)=>sum+Math.abs(part.volume)*density[part.material||params.material],0))/1000;
    const first=!fitted;
    const modeChanged=params.style!==model?.params.style;
    const badgeChanged=id==='badge-table'&&params.style==='badge'&&modeChanged;
    model={...next,params,weight};
    holeUI?.render();
    if(lampPartPicker){
      const previous=platePicker.value||'all';
      platePicker.replaceChildren(new Option('Все столы','all'),...Array.from({length:next.plateCount},(_,i)=>
        new Option('Стол '+(i+1)+' из '+next.plateCount,i)));
      platePicker.value=previous==='all'||Number(previous)<next.plateCount?previous:'all';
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
      next.supportFree?(next.printBed?'Свесы в положении печати: 0%. Поддержки не предусмотрены.':'Поддержки: не требуются (0%)'):'Поддержки: проверьте свесы в слайсере.',
      id==='lamp'&&next.oversized.length?'Отдельные детали крупнее '+bedSize()+' мм. Уменьшите модель или вынос крыши: '+[...new Set(next.oversized)].join(', ')+'.':'',
      next.tooLarge?'Раскладка выходит за пределы стола '+bedSize()+' мм. Разнесите детали по отдельным столам.':'',
      next.split?'Стыкуйте секции А и Б до установки накладок. Зазор замка 0,2 мм.':'',
      next.led?(next.led.helix?'':(next.led.stripWidth?'Лента '+next.led.stripWidth+' мм, ниша ':'Лента 8–10 мм в канале ')+(next.led.width?next.led.width+' × '+next.led.depth:'10,5')+' мм ')+next.led.location+'. '+(next.led.exit?'Жёлтым показана лента, голубым — провод и выход сзади.':'Вырез под провод отключён.'):'',
      id==='lamp'&&next.led?'Свет рассчитан от трассы LED; яркость и рассеивание предварительные.':'',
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
const STRIP_SAMPLES=24, LED_PITCH=1000/60;
const stripColors={'modular-photo':'#ffb56f','cyber-photo':'#ff9a43',photo:'#ffc078','deco-photo':'#ffe0ae',dled:'#fff9f3',amber:'#ffac48',sunset:'#ff8b42',neutral:'#ffe6b7',turquoise:'#12d6e8',rgb:'#38bfff'};
const stripGain={value:0};
const stripWeights={value:new Float32Array(STRIP_SAMPLES)};
const stripPositions={value:Array.from({length:STRIP_SAMPLES},()=>new THREE.Vector3())};
const stripDirections={value:Array.from({length:STRIP_SAMPLES},()=>new THREE.Vector3())};
const stripTints={value:Array.from({length:STRIP_SAMPLES},()=>new THREE.Color())};
const ledLights=[];
let stripDriver=0,stripFixture=null,stripShape=null,photoSet=null,worktop=null,photoFill=null,photoRack=null,decoPhotoKey=null;
let rackLoading=false,rackLoaded=false;
const palette=[0x219dff,0xbf4fff,0xff6694,0xffc145];

// DLED 9924: 60 emitters/m. Group neighbouring emitters only for the preview
// shader budget; share the same CAD route and emit toward the actual aperture.
function stripNormal(route,point){
  return route.direction?new THREE.Vector3(...route.direction).normalize():route.helix?
    new THREE.Vector3(point.x,point.y,0).normalize():route.vertical?new THREE.Vector3(0,-1,0):new THREE.Vector3(0,0,1);
}
function stripSegment(route,a,b){
  const center=a.clone().lerp(b,.5),along=b.clone().sub(a),length=along.length();
  if(length<.001)return null;
  along.divideScalar(length);
  const normal=stripNormal(route,center);
  normal.addScaledVector(along,-normal.dot(along));
  if(normal.lengthSq()<.001){
    normal.copy(Math.abs(along.z)<.7?new THREE.Vector3(0,0,1):new THREE.Vector3(0,-1,0));
    normal.addScaledVector(along,-normal.dot(along));
  }
  normal.normalize();
  const width=new THREE.Vector3().crossVectors(normal,along).normalize();
  return new THREE.BoxGeometry(length,route.stripWidth??7,route.stripThickness??1)
    .applyMatrix4(new THREE.Matrix4().makeBasis(along,width,normal)).translate(...center.toArray());
}
function sampleLightStrip(route,maximum=STRIP_SAMPLES){
  const vertices=(route?.points??[]).map(p=>new THREE.Vector3(...p));
  const lengths=vertices.slice(1).map((b,i)=>b.distanceTo(vertices[i]));
  const length=lengths.reduce((sum,n)=>sum+n,0);
  if(!Number.isFinite(length)||length<1)return {length:0,points:[]};
  const diodes=Math.max(1,Math.round(length/LED_PITCH)),groups=Math.min(maximum,diodes);
  const points=[];
  let cursor=0,offset=0;
  for(let i=0;i<groups;i++){
    const start=Math.floor(i*diodes/groups),end=Math.floor((i+1)*diodes/groups),weight=end-start;
    const t=(start+end)/(2*diodes),run=t*length;
    while(cursor+1<lengths.length&&offset+lengths[cursor]<run){offset+=lengths[cursor++];}
    const position=vertices[cursor].clone().lerp(vertices[cursor+1],lengths[cursor]?(run-offset)/lengths[cursor]:0);
    const direction=stripNormal(route,position);
    points.push({position,direction,weight,t});
  }
  return {length,points};
}
const referenceRGB=[[0,0x00c5ff],[.27,0x00a8ff],[.40,0xf00092],[.67,0xff0090],[.84,0xff8600],[1,0xffb13b]];
function stripTint(mode,t){
  if(mode==='pagoda-photo'){
    const i=Math.max(0,referenceRGB.findIndex(([stop])=>stop>=t)-1);
    const [a,c1]=referenceRGB[i],[b,c2]=referenceRGB[i+1];
    return new THREE.Color(c1).lerp(new THREE.Color(c2),(t-a)/(b-a));
  }
  if(mode==='modular-photo')return new THREE.Color(0xffc28c).lerp(new THREE.Color(0xff9d66),t);
  if(mode!=='rgb')return new THREE.Color(stripColors[mode]??stripColors.dled);
  const at=t*(palette.length-1),index=Math.min(palette.length-2,Math.floor(at));
  return new THREE.Color(palette[index]).lerp(new THREE.Color(palette[index+1]),at-index);
}
function setStripPower(power){
  stripGain.value=power*stripDriver;
  for(const light of ledLights)light.intensity=power*light.userData.flux;
  if(stripShape)stripShape.visible=power>0;
}
function configureStrip(route,mode,power,showEmitter){
  if(!stripFixture)return;
  stripFixture.clear();
  if(stripShape){
    stripShape.traverse(node=>{if(node.isMesh){node.geometry.dispose();node.material.dispose();}});
    stripShape=null;
  }
  stripWeights.value.fill(0);
  for(const light of ledLights){light.userData.flux=0;light.intensity=0;}
  const sample=sampleLightStrip(route);
  stripDriver=sample.length>0?1:0;
  if(!stripDriver){setStripPower(0);return;}
  sample.points.forEach(({position,direction,weight,t},i)=>{
    stripPositions.value[i].copy(position).addScaledVector(direction,.5);
    stripDirections.value[i].copy(direction);
    stripTints.value[i].copy(stripTint(mode,t));
    stripWeights.value[i]=weight;
  });
  const fixtures=sampleLightStrip(route,ledLights.length).points;
  fixtures.forEach(({position,direction,weight,t},i)=>{
    const light=ledLights[i];
    light.position.copy(position).addScaledVector(direction,.8);
    light.target.position.copy(position).addScaledVector(direction,70);
    light.color.copy(stripTint(mode,t));
    // Three.js distances in this scene are in millimetres. Preview exposure
    // remains relative, not a measured lux value, until a sample is calibrated.
    // In a closed light chamber its LEDs do not act as floor spotlights.
    // The light that leaves the lamp is the transmitted panel light.
    light.userData.flux=route.enclosed?0:weight*82;
  });
  if(showEmitter){
    stripShape=new THREE.Group();
    const add=(geometry,t)=>{
      const material=new THREE.MeshBasicMaterial({color:stripTint(mode,t),side:THREE.DoubleSide});
      stripShape.add(new THREE.Mesh(geometry,material));
    };
    if(route.helix)add(windingMesh(route.points,route.helix),.5);
    else for(let i=1;i<route.points.length;i++){
      const a=new THREE.Vector3(...route.points[i-1]),b=new THREE.Vector3(...route.points[i]);
      const geom=stripSegment(route,a,b);
      if(geom)add(geom,(i-.5)/(route.points.length-1));
    }
    stripFixture.add(stripShape);
  }
  setStripPower(power);
}

// Finite LED emitters with the specified 120° beam interpreted as half
// intensity at 60°. The PETG layer uses a soft scattering approximation,
// anchored by the observed loss of LED dots at 20 mm through a 0.8 mm wall.
function ledDiffuser(material,wall,photoStyle,enclosed=false){
  const referenceContrast={value:photoStyle==='pagodaLantern'?.78:photoStyle==='decoTower'?.86:photoStyle==='cyber'?.76:photoStyle==='modular'?.54:1};
  const modularPhoto={value:Number(photoStyle==='modular')};
  const referenceZone={value:photoStyle==='pagodaLantern'?1:photoStyle==='modular'?.56:0};
  const photoBounce={value:enclosed?.48:(({origami:.88,tsuki:.78,noren:.48,deco:.32,shoji:.28,wave:.75,decoTower:.34})[photoStyle]??(photoStyle?.2:0))};
  const wallMm={value:Math.max(.4,Math.min(3,Number(wall)||.8))};
  material.customProgramCacheKey=()=> 'physical-led-diffuser-1';
  material.onBeforeCompile=shader=>{
    shader.uniforms.stripGain=stripGain;
    shader.uniforms.stripWallMm=wallMm;
    shader.uniforms.stripPhotoBounce=photoBounce;
    shader.uniforms.stripContrast=referenceContrast;
    shader.uniforms.stripZone=referenceZone;
    shader.uniforms.stripModular=modularPhoto;
    shader.uniforms.stripPositions=stripPositions;
    shader.uniforms.stripDirections=stripDirections;
    shader.uniforms.stripWeights=stripWeights;
    shader.uniforms.stripTints=stripTints;
    shader.vertexShader='varying vec3 vStripPoint;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\n vStripPoint=(modelMatrix*vec4(transformed,1.0)).xyz;'
    );
    shader.fragmentShader='varying vec3 vStripPoint;\n uniform float stripGain,stripWallMm,stripPhotoBounce,stripContrast,stripZone,stripModular;\n uniform vec3 stripPositions[24],stripDirections[24],stripTints[24];\n uniform float stripWeights[24];\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n'+
      'vec3 fromStrip=vec3(0.0);\n'+
      'for(int i=0;i<24;i++){\n'+
      'vec3 ray=vStripPoint-stripPositions[i];\n'+
      'float d2=max(dot(ray,ray),1.0);\n'+
      'float direction=max(dot(ray*inversesqrt(d2),stripDirections[i]),0.0);\n'+
      'float direct=direction*225.0/(d2+125.0*stripWallMm);\n'+
      'float bounce=stripPhotoBounce*620.0/(d2+4100.0);\n'+
      'float locality=mix(1.0,exp(-abs(ray.z)/28.0),stripZone);\n'+
      'float deckGlow=stripModular*(1.0-smoothstep(0.0,12.0,abs(stripPositions[i].z-stripPositions[0].z)))*exp(-pow((vStripPoint.z-stripPositions[0].z-29.0)/29.0,2.0));\n'+
      'fromStrip+=stripTints[i]*(stripWeights[i]*(direct+bounce)*locality);\n'+
      'fromStrip+=vec3(1.,.89,.63)*(stripWeights[i]*direct*deckGlow*2.7);\n'+
      '}\n'+
      'totalEmissiveRadiance*=stripGain*exp(-0.2*max(0.0,stripWallMm-0.8))*(vec3(1.0)-exp(-fromStrip*stripContrast));'
    );
  };
}
function decoPrintFinish(material){
  material.roughness=.54;
  material.customProgramCacheKey=()=> 'deco-printed-finish-1';
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 decoPrintPosition;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n decoPrintPosition=position;');
    shader.fragmentShader='varying vec3 decoPrintPosition;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\n'+
      // Only a subtle preview detail. The layer lines are not geometry.
      'float layerAxis=decoPrintPosition.z/0.55;\n'+
      'float visibleLayer=1.0-smoothstep(0.18,0.82,fwidth(layerAxis));\n'+
      'float printTone=0.965+0.075*visibleLayer*sin(layerAxis*6.2831853);\n'+
      'diffuseColor.rgb*=printTone;');
  };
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
function loadPhotoRack(){
  if(rackLoaded||rackLoading||!wasm||!photoRack)return;
  rackLoading=true;
  (async()=>{
    for(const [key,x,z] of [['tsuki',-154,58.5],['bamboo',146,58.5],['pagodaLantern',-122,188.5],['origami',131,188.5]]){
      if(!photoSet.visible)break;
      await new Promise(resolve=>setTimeout(resolve,110));
      if(!photoSet.visible)break;
      if(photoRack.getObjectByName('rack-'+key))continue;
      try{
        const model=sampleLamp(key),item=new THREE.Group(),bounds=new THREE.Box3();
        item.name='rack-'+key;
        for(const p of model.view){
          const geometry=new THREE.BufferGeometry();
          geometry.setAttribute('position',new THREE.BufferAttribute(p.positions,3));geometry.computeVertexNormals();
          geometry.computeBoundingBox();bounds.union(geometry.boundingBox);
          item.add(new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:p.color,roughness:.75,
            emissive:0xffaf62,emissiveIntensity:p.glow&&model.led?.points.length?.62:0})));
        }
        const c=bounds.getCenter(new THREE.Vector3()),b=bounds.getSize(new THREE.Vector3());
        const scale=Math.min(.62,72/Math.max(1,b.x),49/Math.max(1,b.y),92/Math.max(1,b.z));
        item.scale.setScalar(scale);item.position.set(x-c.x*scale,199-c.y*scale,z-bounds.min.z*scale);
        photoRack.add(item);requestDraw();
      }catch{ /* A shelf prop is not a dependency of the editor or export. */ }
    }
    rackLoaded=['tsuki','bamboo','pagodaLantern','origami'].every(k=>photoRack.getObjectByName('rack-'+k));
    rackLoading=false;
  })();
}

if(id==='lamp'){
  stripFixture=new THREE.Group();
  scene.add(stripFixture);
  for(let i=0;i<6;i++){
    const light=new THREE.SpotLight(0xffffff,0,0,Math.PI*.42,.63,2);
    light.userData.flux=0;
    light.castShadow=i===1||i===4;
    light.shadow.mapSize.set(128,128);
    light.shadow.camera.near=2;
    light.shadow.camera.far=300;
    light.shadow.bias=-.00015;
    scene.add(light,light.target);
    ledLights.push(light);
  }
  ({set:photoSet,rack:photoRack,table:photoTable}=makeJapanesePhotoSet());
  scene.add(photoSet);
  photoFill=new THREE.HemisphereLight(0xffecd7,0x30251d,0);
  decoPhotoKey=new THREE.DirectionalLight(0xffe8da,0);
  decoPhotoKey.position.set(-220,-255,390);
  decoPhotoKey.target.position.set(0,0,108);
  scene.add(photoFill,decoPhotoKey,decoPhotoKey.target);
  const bed=new THREE.Mesh(new THREE.PlaneGeometry(12000,12000),new THREE.MeshStandardMaterial({color:'#442e20',roughness:.83,metalness:.03,map:woodGrain()}));
  worktop=bed;
  bed.receiveShadow=true;
  bed.position.z=-.22;
  scene.fog=new THREE.FogExp2(0x121419,.00058);
  scene.add(bed);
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

function showRoute(routeInfo){
  const {points,cable,exit,helix,mountView}=routeInfo;
  function mark(geometry,color,name){
    const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color,depthTest:mountView==='wavePlinth'||!!helix&&name==='LED'}));
    mesh.name=name;
    mesh.renderOrder=10;
    group.add(mesh);
  }
  if(helix)mark(windingMesh(points,helix),'#ffcf47','LED');
  else for(let i=1;i<points.length;i++){
    const segment=stripSegment(routeInfo,new THREE.Vector3(...points[i-1]),new THREE.Vector3(...points[i]));
    if(segment)mark(segment,'#ffcf47','LED');
  }
  if(exit){
    const route=new THREE.CurvePath();
    for(let i=1;i<cable.length;i++)route.add(new THREE.LineCurve3(
      new THREE.Vector3(...cable[i-1]),new THREE.Vector3(...cable[i])));
    mark(new THREE.TubeGeometry(route,48,mountView==='wavePlinth'?1:1.45,8,false),'#28ddff','Провод');
    mark(new THREE.SphereGeometry(3).translate(...exit),'#28ddff','Выход');
  }
}

function renderModel(){
  if(!model) return;
  const view=$('workshop-view')?.value??'assembly';
  const guide=view==='guide',photo=view==='photo';
  if(id==='pegboard')grid.visible=view==='print';
  const pagodaPhoto=photo&&model.params.architecture==='pagodaLantern';
  const decoPhoto=photo&&model.params.architecture==='decoTower';
  const cyberPhoto=photo&&model.led?.reference==='cyber';
  const modularPhoto=photo&&model.led?.reference==='modular';
  overviewLayout=view==='print'&&allBeds()?bedLayout(model.plateCount):null;
  renderBedOverview();
  const waveMount=view==='led'&&model.led?.mountView==='wavePlinth';
  const selected=lampPartPicker?.value;
  const printPart=view==='print'&&selected?model.stl[Number(selected)]:null;
  const parts=view==='led'?model.view.filter(p=>(waveMount&&p.name==='Нижняя крышка основания')||/^(Стойка LED|Муфта LED|Держатель LED|Основание|Опора|Задняя крышка|Верхняя плита|Арочный фасад|Торцевая|Нижняя обвязка)/.test(p.name)):
    printPart?[centerPrintPart(printPart)]:(view==='exploded'?model.exploded:
    view==='assembly'||guide||photo?model.view:null)||(platePicker?model.parts.filter(onPlate):model.parts);
  const lighting=id==='lamp'&&view!=='print'&&view!=='led';
  const power=lighting&&model.params.glowMode!=='off'?model.params.brightness/100:0;
  const fan=id==='lamp'&&model.params.architecture==='deco';
  clearMeshes();
  if(id==='lamp'){
    const tower=['modular','gothic','bio','cyber','decoTower'].includes(model.params.architecture);
    const anglePicker=$('cyber-elevation');
    if(anglePicker)anglePicker.closest('label').hidden=!cyberPhoto;
    photoSet.visible=photo&&!(cyberPhoto&&anglePicker?.value==='bottom');
    worktop.visible=!photo;
    if(photo)loadPhotoRack();
    photoFill.intensity=photo?(decoPhoto?.28:tower?.31:.72):0;
    decoPhotoKey.intensity=decoPhoto?1.26:cyberPhoto?.96:modularPhoto?1.12:0;
    configureStrip(lighting?model.led:null,pagodaPhoto?'pagoda-photo':decoPhoto?'deco-photo':cyberPhoto?'cyber-photo':modularPhoto?'modular-photo':photo?'photo':model.params.glowMode,guide?0:power,!guide);
    const caption=$('lamp-photo-note');
    if(caption){
      caption.hidden=!photo;
      caption.textContent=pagodaPhoto?'Ракурс и цветная RGB-лента как на фото. Цвета корпуса и рассеивателя в печати не меняются.':'Ракурс и тёплый свет как на примере. Для обычного света DLED вернитесь в «В сборе».';
    }
  }
  for(const part of parts){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(part.positions,3));
    geometry.computeVertexNormals();
    const diffuser=id==='lamp'&&part.glow&&view!=='print';
    const emission=id!=='lamp'&&view!=='print'&&part.emission;
    const Material=diffuser?THREE.MeshPhysicalMaterial:THREE.MeshStandardMaterial;
    const satin=part.color==='#a6aeb8';
    const translucentCover=waveMount&&part.name==='Основание с арочными прорезями';
    const mesh=new THREE.Mesh(geometry,new Material({
      color:part.color,metalness:diffuser?0:satin?.5:id==='lamp'?.18:0,roughness:diffuser?.45:satin?.36:id==='lamp'?.62:.58,transparent:translucentCover||diffuser||part.opacity!==undefined,opacity:translucentCover?.24:diffuser?.92:(part.opacity??1),
      depthWrite:!translucentCover&&!diffuser&&part.opacity===undefined,side:part.opacity===undefined?THREE.FrontSide:THREE.DoubleSide,
      emissive:diffuser?(pagodaPhoto?'#ffffff':decoPhoto?'#fff0d6':cyberPhoto?'#ffdec6':modularPhoto?'#ffe9d5':photo?'#ffdcaa':part.color):emission||(part.glow&&id!=='lamp'?'#ffaf51':'#000000'),emissiveIntensity:diffuser?1.38:emission?1.7:part.glow&&id!=='lamp'?.42:0
    }));
    if((decoPhoto||cyberPhoto||modularPhoto)&&!diffuser)decoPrintFinish(mesh.material);
    if(cyberPhoto&&!diffuser&&['#56595c','#919296','#d96d29'].includes(part.color)){
      mesh.material.roughness=.43;
      mesh.material.metalness=part.color==='#d96d29'?.19:.39;
    }
    if(fan&&['#b88b4a','#c99b56'].includes(part.color)){
      mesh.material.metalness=.65;
      mesh.material.roughness=.35;
    }
    if(diffuser){
      // Emission is calculated from the strip; the housing never glows on its own.
      ledDiffuser(mesh.material,model.params.wall,photo?model.params.architecture:null,model.led?.enclosed);
      if(photo&&power>0)mesh.material.color.multiplyScalar(pagodaPhoto?.11:decoPhoto?.20:cyberPhoto?.13:modularPhoto?.095:.30);
      mesh.material.roughness=.65;
      mesh.material.opacity=photo?.995:.87;
      if(photo&&['origami','tsuki'].includes(model.params.architecture))mesh.material.emissiveIntensity*=1.55;
    }
    if(overviewLayout){
      [mesh.position.x,mesh.position.y]=overviewLayout.origin(part.plate);
      mesh.userData.bedOffsetY=mesh.position.y;
    }
    mesh.name=part.name??'';
    if(lampInspector){mesh.userData.partKey=lampMeshNode(part);mesh.userData.partLabel=mesh.name;}
    mesh.userData.travel=part.travel??0;
    if(id==='lamp'){
      mesh.castShadow=!translucentCover&&!diffuser;
      mesh.receiveShadow=!diffuser;
    }
    group.add(mesh);
  }
  if(id==='lamp'){
    grid.scale.setScalar(bedSize()/260);
    grid.visible=view==='print'&&!overviewLayout;
    if((view==='led'||guide)&&model.led)showRoute(model.led);
    platePicker.closest('label').hidden=view!=='print';
    lampPartPicker.closest('label').hidden=view!=='print'||allBeds();
    $('workshop-stl').textContent=printPart?'Скачать STL детали':model.printBed&&(view!=='print'||allBeds())?'Скачать STL по столам (.zip)':'Скачать STL';
  }
  setTravel();
  if(guide)assemblyGuide?.setup(group.children,model.led);
  else assemblyGuide?.close();
  lampInspector?.sync(model);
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
  for(const mesh of group.children) mesh.position.y=assembled?-fraction*mesh.userData.travel:(mesh.userData.bedOffsetY??0);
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
function changeLampView(mode){
  const view=$('workshop-view');
  if(view.value===mode)return;
  view.value=mode;
  view.dispatchEvent(new Event('change'));
}
$('lamp-show-assembly')?.addEventListener('click',()=>{
  changeLampView($('workshop-view').value==='guide'?'assembly':'guide');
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
  const accessories=current.view?.filter(item=>item.name.startsWith('Декор · '));
  if(accessories?.length)values.push(...accessories.map(item=>item.name));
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
    if(type==='all-plates'||(type==='3mf'&&allBeds()&&$('workshop-view').value==='print')){
      const {parts,exportGroups,plateCount,params}=current;
      const blob=await color3MF(parts,exportGroups,{plateCount,bedSize:bedSize()});
      download(blob,'lamp-'+params.architecture+'-all-'+plateCount+'-plates.3mf');
      feedback.textContent='Готово. 3MF · '+bedLabel(bedSize())+' · Количество столов — '+plateCount;
      return;
    }
    if(type==='stl'&&current.printBed&&($('workshop-view').value!=='print'||allBeds())){
      if(!window.JSZip)throw Error('ZIP недоступен. Выберите отдельный стол и скачайте STL.');
      const zip=new window.JSZip();
      for(let plate=0;plate<current.plateCount;plate++){
        const pieces=current.stl.filter(p=>p.plate===plate);
        zip.file('lamp-'+current.params.architecture+'-plate-'+(plate+1)+'.stl',await binarySTL(pieces).arrayBuffer());
      }
      download(await zip.generateAsync({type:'blob'}),'lamp-'+current.params.architecture+'-stl-plates.zip');
      feedback.textContent='Готово. STL по столам · '+bedLabel(current.printBed);
      return;
    }
    const stl=type==='stl'||(type==='order'&&id==='lamp');
    const plate=platePicker&&!allBeds()&&type!=='order'&&$('workshop-view').value==='print';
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
if(id==='lamp')for(const el of [$('height'),$('bottom')])el.addEventListener('blur',requestBuild);
$('workshop-stl').onclick=()=>exportModel('stl');
$('workshop-all-plates')?.addEventListener('click',()=>exportModel('all-plates'));
$('workshop-3mf').onclick=()=>exportModel('3mf');
$('workshop-order').onclick=()=>exportModel('order');
$('cyber-elevation')?.addEventListener('change',()=>setView());
$('camera-reset').onclick=()=>{
  if($('cyber-elevation'))$('cyber-elevation').value='perspective';
  setView(model?.params.style==='badge'?'front':undefined);
};
$('workshop-front')?.addEventListener('click',()=>setView('front'));
$('workshop-back')?.addEventListener('click',()=>setView('back'));

function sampleLamp(key){
  const params={...Object.fromEntries(fields.map(f=>[f.id,f.value])),...lampStyles[key],glowMode:'amber'};
  if(params.socket==='strip')params.mount=lampSocketSizes.strip;
  return buildAtMinimum(params).result;
}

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
      surfaceFx=makeLampSurfaceFx(renderer,scene,group);
      const toggle=$('lamp-surface-light');
      toggle?.addEventListener('click',()=>{
        toggle.setAttribute('aria-pressed',String(toggle.getAttribute('aria-pressed')!=='true'));
        requestDraw();
      });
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
        mode:()=>lampShowroom?.active?'showroom':$('workshop-view').value,architecture:()=>$('architecture').value,onChange:requestBuild,draw:requestDraw});
      lampInspector?.bind(renderer.domElement);
      lampGizmo=createLampGizmo({scene,viewport:sceneElement,canvas:renderer.domElement,camera,controls,group,
        getView:()=>lampShowroom?.active?'showroom':$('workshop-view').value,getNode:()=>lampInspector.selected,getField:$,draw:requestDraw,enabled:()=>!holeUI?.active()});
      form.addEventListener('lamp-show-details',()=>lampInspector.select('details'));
      form.addEventListener('lamp-add-hole',()=>{if(!holeUI.active())holeUI.button.click();});
      form.addEventListener('lamp-node-change',()=>lampGizmo?.sync());
      holeUI.button?.addEventListener('click',()=>lampGizmo?.sync());
    }
    if(id==='lamp')assemblyGuide=setupLampAssembly({
      panel:$('lamp-assembly'),draw:requestDraw,camera,controls,
      glow:enabled=>setStripPower(enabled&&model.params.glowMode!=='off'?model.params.brightness/100:0)
    });
    new ResizeObserver(resize).observe(sceneElement);
    resize();
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden) clearTimeout(pending);
      else if(buildNeeded) requestBuild();
    });
    const style=query.get('style');
    if(id==='lamp'){
      if(['photo','led'].includes(query.get('view')))$('workshop-view').value=query.get('view');
      const selected=Object.hasOwn(lampStyles,style)?style:'deco';
      applyLampStyle(selected);
    }
    else requestBuild();
    wasm=await engine;
    if(id==='lamp'){
      lampShowroom=createLampShowroom({
        canvas:renderer.domElement,viewport:sceneElement,toolbar:$('workshop-view').closest('.suite-camera'),
        styles:lampStyleButtons.map(b=>[b.dataset.lampStyle,b.querySelector('strong').textContent]),
        build:sampleLamp,selectStyle:key=>{
          $('workshop-view').value='assembly';
          applyLampStyle(key);
        },
        onMode:active=>{
          if(active){controls.enabled=false;if(plateControls)plateControls.enabled=false;}
          else setView();
          resize();
          requestDraw();
        },requestDraw
      });
      if((!query.has('style')&&!query.has('view'))||query.get('view')==='showroom')lampShowroom.open();
    }
    requestBuild();
  }
}catch(error){
  if(previewMode){
    document.body.dataset.previewError=error.message;
    console.error(error);
  }
  showError('Не удалось запустить 3D-редактор. Проверьте поддержку WebGL и обновите страницу.');
}
