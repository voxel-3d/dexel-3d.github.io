import {renderWhileVisible,viewportPixelRatio} from './cad-render-lifecycle.js';
import {supportStatus} from './cad-print-check.js';
import {dimensionStepper} from './cad-steppers.js';
import {mountBoxMotion,lidPose} from './box-motion.js?v=box-variants-1';
import {mountBoxPanel,profiles} from './box-panel.js';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import ManifoldModule from 'manifold';
import {buildBox} from './box-geometry.js?v=box-variants-1';
import {cutPresets,surfaceNames} from './box-cut-shapes.js?v=box-panel-1';
import {mountCutEditor} from './box-cut-editor.js?v=box-panel-1';

import {linkButton,readConfiguration} from './project-link.js';
import {color3MF} from './cad-export.js';

const $ = id => document.getElementById(id);
const form = $('cad-form');
const status = $('cad-status');
const viewport = $('viewport');
const zipButton = $('zip-export');
const orderButton = $('box-order');
const downloads = $('part-downloads');
const resetCameraButton = $('reset-camera');
const modeButtons = [...document.querySelectorAll('[data-view]')];
const format = new Intl.NumberFormat('ru-RU', {maximumFractionDigits:2});
const mm = values => values.map(value => format.format(value)).join(' × ');
let wasm, renderer, scene, camera, controls, model;
const render=renderWhileVisible(()=>{
  if(renderer) renderer.render(scene,camera);
});

let initialViewReady = false;
let mode = 'closed';
let meshes = [];
let restoredLogo, logoBitmap, logoName = '', logoVersion = 0;
let logoLoading = false;
let exporting = false;
let rebuild = 0;
let dirty=false;
const edit=()=>{dirty=true;update();};
const cutEditor = mountCutEditor({getParameters:parameters,update:edit,render});
const panel=mountBoxPanel(form,{select:applyScenario,restore(data){restoreConfiguration(data);update();}});

const motion=mountBoxMotion({
  slider:$('box-motion-slider'),toggle:$('box-motion-toggle'),zero:$('box-motion-zero'),
  full:$('box-motion-full'),output:$('box-motion-output'),
  setPose(value,manual){
    if(mode==='side'){
      mode=value===0?'closed':value===1?'open':'motion';
      renderModel();
    }else if(mode!=='section'){
      mode=value===0?'closed':value===1?'open':'motion';
    }
    layout(manual);
  }
});

function showStatus(message, error = false) {
  status.textContent = message;
  status.toggleAttribute('data-error',error);
  $('box-review-status').textContent=message;
  $('box-color-status').textContent=error||!model?'':$('lid').value==='tambour'?
    '0 смен нити при раздельной печати. Корпус — жёсткий пластик, шторка — TPU.':
    '0 смен цвета на деталь при раздельной печати. Цвета 3MF отличаются по деталям.';

  for(const button of form.querySelectorAll('[data-box-action]')) button.disabled=$(button.dataset.boxAction).disabled;
}

const fits=[['standard','Стандартная с зазором'],['center','С центрирующим бортиком']];
const lidVariants={
  tambour:['Вид шторки', [['slats','Сегментная (ламели)'],['flex','Цельная с гибким шарниром'],['grip','С ручкой для сдвига']]],
  hinge:['Тип петли',[['pin','Под штифт (Ø1.5–2 мм)'],['printed','Печатный шарнир'],['limit','С ограничителем угла']]],
  slide:['Фиксация сдвига',[['free','Свободный ход'],['stop','Со стопором от выпадения']]],
  snap:['Расположение защёлок',[['front','Спереди и сзади'],['sides','По бокам']]],
  magnet:['Тип посадки магнитов',[['open','Гнёзда под круглые магниты'],['hidden','Скрытые карманы (пауза печати)']]],
  flush:['Посадка',fits],overlap:['Посадка',fits]
};
const variantHints={
  flex:'Цельное гибкое полотно из TPU проходит поворот за счёт собственной гибкости.',
  grip:'Ручка у переднего края имеет высоту ламелей и проходит через паз.',
  printed:'Напечатайте отдельную ось pin.stl и вставьте её в проушины.',
  limit:'Упор ограничивает ход крышки в 3D до 95°.',
  stop:'Выступ на крышке останавливается у внутренней поверхности передней стенки. Для сборки слегка отогните крышку.',
  hidden:'Поставьте печать на паузу перед перекрытием внутренних карманов. Высоту паузы уточните в предпросмотре слайсера.'
};
function updateLidVariant(value=$('lid-variant').value){
  const lid=$('lid').value,field=$('lid-variant-field'),select=$('lid-variant');
  const definition=$('preset').value==='packaging'?undefined:lidVariants[lid];
  field.hidden=!definition;
  if(select.dataset.lid!==lid){
    select.dataset.lid=lid;
    select.replaceChildren(...(definition?.[1]??[]).map(([id,label])=>new Option(label,id)));
  }
  if([...select.options].some(option=>option.value===value)) select.value=value;
  if(definition) $('lid-variant-label').textContent=definition[0];
  const hint=$('lid-variant-hint');
  hint.textContent=variantHints[select.value]??'';
  hint.hidden=!definition||!hint.textContent;
}
function parameters() {
  const values = {};
  for (const id of ['preset','shape','lid','material','board','corner','grid']) values[id] = $(id).value;
  for (const id of ['width','depth','height','radius','sides','wall','skin','lip','gap','columns','rows','pitchX','pitchY','magnetDiameter','magnetDepth']) {
    values[id] = $(id).valueAsNumber || (id === 'sides' ? Number($(id).value) : 0);
  }
  values.lidVariant=$('lid-variant-field').hidden?'':$('lid-variant').value;
  if (values.shape === 'circle') values.depth = values.width;
  if(values.shape==='rounded'){
    values.shape='rectangle';
    values.corner='round';
    values.radius=Math.max(.5,values.radius);
  }else if(values.shape==='rectangle') values.radius=0;
  values.insert = $('insert').value==='yes';
  values.tray = ['tray','tools'].includes(values.preset);
  if(values.preset==='packaging'){
    values.shape='rectangle';
    values.depth=$('depth').valueAsNumber;
  }
  if (values.preset !== 'electronics') values.board = 'none';
  values.text = $('relief-text').value.trim();
  values.cuts = values.preset==='packaging'?[]:cutEditor.getCuts();
  return values;
}

const supportsGrid=shape=>shape==='rectangle'||shape==='rounded';

function updateFields() {
  updateLidVariant();
  const shape = $('shape').value;
  const lid = $('lid').value;
  const selected=$('preset').value;
  const board=selected==='electronics';
  const packaging=selected==='packaging';
  $('insert-field').hidden=packaging || board;
  $('box-cut-panel').toggleAttribute('inert',packaging);
  $('box-cut-panel').classList.toggle('box-na',packaging);
  const showGrid=selected==='tray'&&supportsGrid(shape);
  $('grid-field').hidden=!showGrid;
  if(!showGrid) $('grid').value='custom';
  const straightOnly=packaging||['slide','tambour'].includes(lid);
  for(const option of $('shape').options) option.disabled=straightOnly&&option.value!=='rectangle';
  $('radius-field').hidden=shape!=='rounded'||straightOnly;
  $('sides-field').hidden=true;
  $('box-fold-hint').hidden=!packaging;
  $('box-hinge-hint').hidden=packaging||lid!=='hinge'||$('lid-variant').value==='printed';
  $('box-tambour-hint').hidden=packaging||lid!=='tambour';
  const placement=$('cut-placement');
  if(packaging&&placement.getAttribute('aria-pressed')==='true') placement.click();
  placement.disabled=packaging||!renderer||mode==='side';
  $('board-settings').hidden = !board;
  $('esp-settings').hidden = !board || $('board').value !== 'esp';
  $('depth-field').hidden = shape === 'circle';
  $('width-label').textContent = shape === 'circle' ? 'Диаметр, мм' : 'Ширина, мм';
  $('lid-settings').hidden = packaging||lid==='none';
  $('relief-settings').hidden=packaging||['none','tambour'].includes(lid);
  $('magnet-settings').hidden = lid !== 'magnet';
  $('slide-hint').hidden = lid !== 'slide';
  cutEditor.updateForm(parameters());
  for (const field of form.querySelectorAll('input,select')) {
    const hidden=field.closest('[hidden]:not([role=tabpanel])');
    field.disabled=Boolean(hidden)||(packaging&&['lid','shape','skin','material','columns','rows'].includes(field.id));
  }
  $('shape').disabled=packaging;
  panel.reflectProfile();
  $('clear-logo').hidden = !(logoBitmap || restoredLogo);
  for (const button of form.querySelectorAll('[data-gap]')) {
    button.setAttribute('aria-pressed',String(Number($('gap').value) === Number(button.dataset.gap)));
  }
}

function reliefMask(p,logoOnly=false) {
  if (restoredLogo) return restoredLogo;
  if (logoOnly && !logoBitmap) return null;
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 64;
  const ctx = canvas.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle = '#fff';
  ctx.fillRect(0,0,160,64);
  if (logoBitmap) {
    const factor = Math.min(154/logoBitmap.width,62/logoBitmap.height);
    const w=logoBitmap.width*factor,h=logoBitmap.height*factor;
    ctx.drawImage(logoBitmap,(160-w)/2,(64-h)/2,w,h);
  } else {
    ctx.fillStyle = '#000';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.text,80,32,154);
  }
  const pixels = ctx.getImageData(0,0,160,64).data;
  return Array.from({length:160*64},(_,i)=>pixels[i*4]+pixels[i*4+1]+pixels[i*4+2]<360?'1':'0').join('');
}

function reliefPolygons(p) {
  if (p.lid === 'none' || (!p.text && !logoBitmap && !restoredLogo)) return [];
  const mask = reliefMask(p);
  const pitch = Math.min(p.width*.74/160,p.depth*.5/64);
  const runs = [];
  const dark = (x,y) => mask[y*160+x] === '1';
  for (let y=0;y<64;y++) {
    for (let x=0;x<160;x++) {
      if (!dark(x,y)) continue;
      const start = x;
      while (x+1<160 && dark(x+1,y)) x++;
      const x0=(start-80-.08)*pitch, x1=(x+1-80+.08)*pitch;
      const y0=(31-y-.08)*pitch, y1=(32-y+.08)*pitch;
      runs.push([[x0,y0],[x1,y0],[x1,y1],[x0,y1]]);
    }
  }
  if (!runs.length) throw new Error('В рельефе нет тёмных участков. Выберите контрастное изображение.');
  return runs;
}


function resize() {
  const {clientWidth:w,clientHeight:h} = viewport;
  if (!renderer || !w || !h) return;
  renderer.setSize(w,h,false);
  camera.aspect = w/h;
  camera.updateProjectionMatrix();
  render();
}

function fitCamera() {
  const bounds = new THREE.Box3();
  for (const mesh of meshes) bounds.expandByObject(mesh);
  const {center,radius} = bounds.getBoundingSphere(new THREE.Sphere());
  const halfFov = THREE.MathUtils.degToRad(camera.fov/2);
  const limiting = Math.min(halfFov,Math.atan(Math.tan(halfFov)*camera.aspect));
  const distance = radius/Math.sin(limiting)*1.13;
  controls.target.copy(center);
  camera.position.copy(center).add(new THREE.Vector3(.95,-1.2,.95).normalize().multiplyScalar(distance));
  camera.near = Math.max(.1,radius/300);
  camera.far = Math.max(1000,distance*6);
  controls.maxDistance = distance*4;
  camera.updateProjectionMatrix();
  controls.update();
  render();
}

const displayParts=()=>mode==='side'?model.parts:model.assembledParts??model.parts;

const faceDown=(part,p)=>part.name==='lid.stl'&&part.bounds.min[2]<-.04&&
  !p.text&&!logoBitmap&&!restoredLogo;
const printZ=(part,p)=>faceDown(part,p)?part.bounds.max[2]:-part.bounds.min[2];

function layout(refreshCuts=true) {
  if (!model || !renderer) return;
  const p=parameters();
  let nextX = 0;
  meshes.forEach((mesh,i) => {
    const part = displayParts()[i];
    mesh.rotation.x=mode==='side'&&faceDown(part,p)?Math.PI:0;
    if (mode === 'side') {
      mesh.position.set(nextX-part.bounds.min[0],0,printZ(part,p));
      nextX += part.bounds.max[0]-part.bounds.min[0]+12;
    } else {
      mesh.position.set(0,0,part.seat);
      if(part.name==='lid.stl'||part.name==='fold-5') lidPose(mesh,part,model,p,motion.value());
    }
  });
  if (mode === 'side') for (const mesh of meshes) mesh.position.x -= (nextX-12)/2;
  for(const mesh of meshes){
    mesh.material.transparent=mode==='section';
    mesh.material.opacity=mode==='section'?.35:1;
    mesh.material.depthWrite=mode!=='section';
  }
  $('cut-placement').disabled=mode==='side'||parameters().preset==='packaging';
  for (const button of modeButtons) button.setAttribute('aria-pressed',String(button.dataset.view === mode));
  if(refreshCuts) cutEditor.showModel(model,meshes,mode,p);
  render();
}

function mountScene(canvas,context) {
  renderer = new THREE.WebGLRenderer({canvas,context,antialias:true});
  renderer.setPixelRatio(viewportPixelRatio());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute('aria-label','Вращаемая 3D-модель коробки');
  viewport.append(renderer.domElement);
  scene = new THREE.Scene();
  scene.background = new THREE.Color('#161913');
  camera = new THREE.PerspectiveCamera(39,1,.1,2500);
  camera.up.set(0,0,1);
  const grid = new THREE.GridHelper(600,60,'#837455','#373c31');
  grid.rotation.x = Math.PI/2;
  grid.position.z = -.04;
  // The cut clips the solids, not the reference grid.
  grid.material.clipping = false;
  scene.add(grid,new THREE.HemisphereLight('#fff5df','#625844',2));
  for (const [position,intensity,color] of [[[140,-190,250],2.7,'#fff3d1'],[[-140,90,110],1.7,'#d7e4ff']]) {
    const light = new THREE.DirectionalLight(color,intensity);
    light.position.set(...position);
    scene.add(light);
  }
  controls = new OrbitControls(camera,renderer.domElement);
  controls.maxPolarAngle = Math.PI*.94;
  controls.minDistance = 5;
  controls.addEventListener('change',render);
  cutEditor.attach(renderer,scene,camera,controls);
  new ResizeObserver(resize).observe(viewport);
  resize();
}

function renderModel() {
  if (!renderer) return;
  for (const mesh of meshes) {
    scene.remove(mesh);
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  meshes = model?displayParts().map((part,i) => {
    const geometry = new THREE.BufferGeometry();
    const deforming=mode!=='side'&&part.name==='lid.stl'&&(model.tambourPath||$('lid').value==='snap');
    const original=deforming?(model.tambourPositions??part.positions):part.positions;
    geometry.setAttribute('position',new THREE.BufferAttribute(deforming?original.slice():original,3));
    geometry.computeVertexNormals();
    const material = new THREE.MeshStandardMaterial({
      color:['#b69345','#d9b752','#929484'][i%3], roughness:.5, metalness:.16, side:THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geometry,material);
    if(deforming){
      geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled=false;
      if(model.tambourPath){
        geometry.attributes.normal.setUsage(THREE.DynamicDrawUsage);
        mesh.userData.restNormals=geometry.attributes.normal.array.slice();
      }
    }
    scene.add(mesh);
    return mesh;
  }):[];
  motion.enable(Boolean(model&&(model.assembledParts||model.parts.some(part=>part.name==='lid.stl'))));
  if(!model){cutEditor.showModel(undefined,[],mode,parameters());render();return;}
  layout();
  if (!initialViewReady) {
    fitCamera();
    controls.saveState();
    initialViewReady = true;
    resetCameraButton.disabled = false;
  }
}

const printGeometry=(part,p)=>{
  const flip=faceDown(part,p), shift=printZ(part,p);
  return {...part,positions:part.positions.map((value,i)=>{
    const axis=i%3, coordinate=flip&&axis!==0?-value:value;
    return coordinate+(axis===2?shift:0);
  })};
};
function statusText(result, p) {
  const estimate=result.parts.reduce((sum,part)=>sum+part.volume,0)/1000;
  const duration=format.format(Math.max(.1,estimate/(3.5*3.6)+.20));
  const supports=' · '+supportStatus(result.parts.map(part=>printGeometry(part,p)));
  if(result.assembledParts){
    const part=result.parts[0];
    const net=[0,1].map(i=>part.bounds.max[i]-part.bounds.min[i]);
    return 'Внутри '+mm(result.inner)+' мм · развёртка '+mm(net)+' мм · ~'+format.format(estimate*1.27)+
      ' г · ~'+duration+' ч (оценка)'+(Math.max(...net)>260?' · Развёртка больше стола 260 мм':'')+supports;
  }
  const lid = result.parts.find(part => part.name === 'lid.stl');
  const grams=estimate*(p.material==='PETG'?1.27:1.24);
  const outside = [0,1,2].map(axis => {
    const lows = result.parts.map(part => part.bounds.min[axis]+(axis === 2 ? part.seat : 0));
    const highs = result.parts.map(part => part.bounds.max[axis]+(axis === 2 ? part.seat : 0));
    return Math.max(...highs)-Math.min(...lows);
  });
  return 'Снаружи '+mm(outside)+' мм · внутри '+mm(result.inner)+' мм · крышка '+
    (lid ? format.format(lid.bounds.max[2]-lid.bounds.min[2])+' мм' : 'нет')+
    ' · ~'+format.format(grams)+' г ('+p.material+') · ~'+duration+' ч (оценка)'+supports;
}

function update() {
  cancelAnimationFrame(rebuild);
  motion.stop();
  updateFields();
  if (!wasm || logoLoading) return;
  zipButton.disabled = orderButton.disabled = $('box-3mf').disabled = true;
  downloads.replaceChildren();
  rebuild = requestAnimationFrame(() => {
    try {
      if (!form.checkValidity()) throw new Error('Проверьте значения и допустимые диапазоны размеров.');
      const p = parameters();
      if(dirty){
        dirty=false;
        panel.save(getConfiguration(),option('preset')+' · '+mm([p.width,p.depth,p.height])+' мм');
      }
      model = buildBox(wasm,p,reliefPolygons(p));
      renderModel();
      for (const part of model.parts) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = part.name;
        button.addEventListener('click',() => download(new Blob([binarySTL(part)],{type:'model/stl'}),part.name));
        downloads.append(button);
      }
      zipButton.disabled = exporting;
      orderButton.disabled = $('box-3mf').disabled = false;
      showStatus(statusText(model,p) + (model.contourFoot?' · Скругление не вмещает Gridfinity, опора повторяет контур.':'') + (renderer ? '' : ' · 3D-сцена недоступна на этом устройстве'));
    } catch (error) {
      model = undefined;
      renderModel();
      showStatus(error.message || 'Не удалось построить модель.',true);
    }
  });
}

function binarySTL(part) {
  const p=parameters();
  const triangles=part.positions.length/9;
  const flip=faceDown(part,p);
  const position=(value,axis)=>axis===2?(flip?-value:value)+printZ(part,p):axis===1&&flip?-value:value;
  const bytes = new ArrayBuffer(84+triangles*50);
  const out = new DataView(bytes);
  out.setUint32(80,triangles,true);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), normal = new THREE.Vector3();
  for (let i=0;i<triangles;i++) {
    const src = i*9, dest = 84+i*50;
    a.fromArray(part.positions,src);
    b.fromArray(part.positions,src+3).sub(a);
    c.fromArray(part.positions,src+6).sub(a);
    normal.crossVectors(b,c).normalize();
    for (const [j,coordinate] of normal.toArray().entries()) out.setFloat32(dest+j*4,flip&&j!==0?-coordinate:coordinate,true);
    for (let j=0;j<9;j++) {
      const value=position(part.positions[src+j],j%3);
      out.setFloat32(dest+12+j*4,value,true);
    }
  }
  return bytes;
}

function download(blob,name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url),2000);
}

zipButton.addEventListener('click',async () => {
  if (!model || exporting) return;
  const batch = model;
  exporting = true;
  zipButton.disabled = true;
  try {
    if (!window.JSZip) throw new Error('JSZip недоступен. Скачайте STL по отдельности.');
    const zip = new window.JSZip();
    for (const part of batch.parts) zip.file(part.name,binarySTL(part));
    const blob = await zip.generateAsync({type:'blob',compression:'DEFLATE'});
    download(blob,'dexel-box-stl.zip');
  } catch (error) { showStatus(error.message,true); }
  finally { exporting = false; zipButton.disabled = !model; }
});

const option = id => $(id).selectedOptions[0].textContent;
orderButton.addEventListener('click',() => {
  if (!model) return;
  const p = parameters();
  const description = [
    'Проект коробки DEXEL 3D: '+option('preset'),
    statusText(model,p),
    'Форма: '+option('shape')+(p.shape === 'rectangle' ? ', скругление '+p.radius+' мм' : p.shape === 'polygon' ? ', '+p.sides+' граней' : ''),
    'Стенка '+p.wall+' мм, дно / верх '+p.skin+' мм',
    'Крышка: '+option('lid')+(p.lid === 'none' ? '' : ', глубина '+p.lip+' мм, зазор '+p.gap+' мм на сторону'),
    'Ячейки: '+p.columns+' × '+p.rows+(p.tray ? ', со скруглённым дном' : ''),
    p.insert && 'Вкладыш 1,6 мм под обтяжку',
    p.lid === 'magnet' && 'Посадка под магниты Ø'+p.magnetDiameter+' × '+p.magnetDepth+' мм',
    p.board !== 'none' && 'Стойки: '+option('board')+(p.board === 'esp' ? ', шаг '+p.pitchX+' × '+p.pitchY+' мм' : ''),
    p.lid !== 'none' && (logoName ? 'Рельефный логотип: '+logoName : p.text && 'Рельефный текст: '+p.text),
    ...p.cuts.filter(cut => cut.side !== 'lid' || p.lid !== 'none').map(cut =>
      cutPresets[cut.preset].label+' · '+surfaceNames[cut.side]+': '+
      (['circle','chamfer'].includes(cut.shape) ? 'Ø'+cut.width : cut.width+'×'+cut.height)+
      ' мм; X '+cut.offset+', Y '+cut.z+(cut.n*cut.m>1 ? ', '+cut.n+'×'+cut.m+', шаг '+cut.step : '')),
    'Файлы: '+model.parts.map(part => part.name).join(', ')
  ].filter(Boolean).join('\n');
  try {
    sessionStorage.setItem('dexel-box-order',JSON.stringify({description,material:p.material}));
    location.href = './?from=box#request';
  } catch {
    showStatus('Не удалось передать параметры. Скопируйте спецификацию в заявку.',true);
    status.textContent += ' '+description;
  }
});

function applyScenario(id){
  $('preset').value=id;
  applyPreset();
}

function applyPreset() {
  const id=$('preset').value;
  const preset=profiles[id].values;
  const defaults={shape:'rectangle',corner:'round',wall:2.4,skin:2.4,gap:.25,lip:5,
    columns:1,rows:1,board:'none',grid:'custom',insert:'no'};
  for (const [key,value] of Object.entries({...defaults,...preset})) $(key).value=value;
  $('lid-variant').selectedIndex=0;
  if(preset.radius>0) $('shape').value='rounded';
  if($('lid').value==='tambour') $('corner').value='square';
  cutEditor.restore(id==='electronics'?[
    {preset:'usbC',side:'front',offset:-20,z:13,width:9,height:3.2,n:1,m:1,step:8},
    {preset:'jack',side:'right',offset:-10,z:13,width:8,height:8,n:1,m:1,step:8},
    {preset:'slots',side:'back',offset:0,z:17,width:12,height:2.6,n:4,m:1,step:15}
  ]:[]);
  edit();
}

$('apply-item-size').addEventListener('click',()=>{
  const sizes=['width','depth','height'].map(dimension=>$('item-'+dimension));
  const clearance=$('item-clearance');
  const message=$('item-size-status');
  const dimensions=['width','depth','height'];
  const values=sizes.map(field=>field.valueAsNumber+2*clearance.valueAsNumber);
  if([...sizes,clearance].some(field=>!field.checkValidity()||!Number.isFinite(field.valueAsNumber)) ||
      values.some((value,i)=>value<Number($(dimensions[i]).min)||value>Number($(dimensions[i]).max))){
    message.textContent='Проверьте размеры предмета и запас. Результат должен помещаться в диапазоны корпуса.';
    return;
  }
  const shape=$('shape').value;
  const scale=shape==='oval'?Math.SQRT2:shape==='polygon'?1.5:1;
  values[0]*=scale;
  values[1]*=scale;
  if(shape==='circle') values[0]=Math.max(values[0],values[1])*Math.SQRT2;
  if(values[0]>240||values[1]>240){
    message.textContent='Предмет с запасом не помещается в выбранную форму. Выберите более широкую форму или уменьшите запас.';
    return;
  }
  dimensions.forEach((dimension,i)=>{$(dimension).value=Number(values[i].toFixed(2));});
  $('grid').value='custom';
  message.textContent='Внутренние размеры обновлены с учётом формы корпуса.';
  edit();
});

for(const [id,title,step] of [['width','Ширина',1],['depth','Глубина',1],['height','Высота',1],['wall','Стенка',.2]]){
  const input=$(id);
  const marker=document.createComment('');
  input.before(marker);
  marker.replaceWith(dimensionStepper(input,title,step));
}
document.addEventListener('visibilitychange',()=>{if(document.hidden) motion.stop();});
form.addEventListener('submit',event => event.preventDefault());
form.addEventListener('input',event => {
  if (['preset','relief-logo','cut-preset','cut-surface','item-width','item-depth','item-height','item-clearance'].includes(event.target.id)) return;
  if(event.target===$('grid')&&$('grid').value!=='custom'){
    const [x,y]=$('grid').value.split('x').map(Number);
    for(const [id,n] of [['width',x],['depth',y]]) $(id).value=(42*n-.4-2*Number($('wall').value)).toFixed(1);
  }else if(['width','depth','wall'].includes(event.target.id)) $('grid').value='custom';
  if (event.target === $('shape') && $('shape').value==='rounded' && Number($('radius').value)<.5) $('radius').value='4';
  if (event.target === $('lid') && ['slide','tambour'].includes($('lid').value)) {
    $('shape').value = 'rectangle';
    $('corner').value='square';
  }
  edit();
});
$('preset').addEventListener('change',applyPreset);
for (const button of form.querySelectorAll('[data-gap]')) button.addEventListener('click',() => {
  $('gap').value = button.dataset.gap;
  edit();
});
for (const button of modeButtons) button.addEventListener('click',() => {
  const previous=mode;
  mode=button.dataset.view;
  motion.set(mode==='open'?1:0);
  if((mode==='side')!==(previous==='side')) renderModel();
  else layout();
});
resetCameraButton.addEventListener('click',() => {
  if (initialViewReady) controls.reset();
});
$('relief-logo').addEventListener('change',async () => {
  const file = $('relief-logo').files[0];
  const version = ++logoVersion;
  if (!file) { logoLoading = false; update(); return; }
  if (!['image/png','image/webp'].includes(file.type) || file.size > 4*1024*1024) {
    logoLoading = false;
    showStatus('Для рельефа нужен файл PNG или WebP до 4 МБ.',true);
    return;
  }
  logoLoading = true;
  zipButton.disabled = orderButton.disabled = $('box-3mf').disabled = true;
  downloads.replaceChildren();
  try {
    const bitmap = await createImageBitmap(file);
    if (version !== logoVersion) { bitmap.close(); return; }
    logoBitmap?.close();
    restoredLogo = undefined;
    logoBitmap = bitmap;
    logoName = file.name.slice(0,100);
    logoLoading = false;
    edit();
  } catch {
    if (version !== logoVersion) return;
    logoLoading = false;
    showStatus('Не удалось прочитать логотип. Выберите другой файл или измените параметр для пересчёта.',true);
  }
});
$('clear-logo').addEventListener('click',() => {
  logoVersion++;
  logoLoading = false;
  logoBitmap?.close();
  logoBitmap = restoredLogo = undefined;
  logoName = '';
  $('relief-logo').value = '';
  edit();
});

const studioPreview=new URLSearchParams(location.search).get('preview')==='1';
try {
  wasm = await ManifoldModule();
  wasm.setup();
  if(!studioPreview){
    // Export remains available if the device cannot initialize WebGL.
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2',{antialias:true});
    if (context) mountScene(canvas,context);
    update();
  }
} catch (error) {
  showStatus('Не удалось запустить CAD-редактор. '+error.message,true);
}


function getConfiguration(){
  return {
    panelVersion:2,
    ...Object.fromEntries([...form.querySelectorAll('input[id],select[id]')]
      .filter(field=>field.type!=='file').map(field=>[field.id,field.type==='checkbox'?field.checked:field.value])),
    cuts:parameters().cuts,logo:reliefMask(parameters(),true),logoName
  };
}

function restoreConfiguration(data){
  logoBitmap?.close();
  logoBitmap=restoredLogo=undefined;
  logoName='';
  $('relief-logo').value='';
  for (const field of form.querySelectorAll('input[id],select[id]')) {
    const value=data[field.id];
    if (field.type==='checkbox'&&typeof value==='boolean') field.checked=value;
    else if (field.type!=='file' && typeof value==='string') {
      if (field.tagName==='SELECT' && ![...field.options].some(option=>option.value===value)) continue;
      field.value=field.maxLength>0?value.slice(0,field.maxLength):value;
    }
  }
  updateLidVariant(data['lid-variant']);
  if(!data.panelVersion&&data.shape==='rectangle'&&data.corner!=='square'&&Number(data.radius)>0&& !['slide','tambour'].includes(data.lid)&&data.preset!=='packaging') $('shape').value='rounded';
  if(['slide','tambour'].includes($('lid').value)) $('shape').value='rectangle';
  if(!Object.hasOwn(data,'insert')&&data.preset==='jewelry') $('insert').value='yes';
  if(typeof data.logo==='string'&&/^[01]{10240}$/.test(data.logo)){
    restoredLogo=data.logo;
    logoName=typeof data.logoName==='string'?data.logoName.slice(0,100):'Логотип';
  }
  cutEditor.restore(Array.isArray(data.cuts)?data.cuts:[]);
}

linkButton($('share-box'),$('box-link-status'),getConfiguration);
try {
  const data=await readConfiguration();
  if(data){restoreConfiguration(data);update();}
} catch (error) {$('box-link-status').textContent=error.message;}

$('box-3mf').addEventListener('click',async ()=>{
  if (!model) return;
  let left=0;
  try {
    const parts=model.parts.map((part,index)=>{
      const {min,max}=part.bounds;
      const x=left-min[0];
      left+=max[0]-min[0]+5;
      const p=parameters(),flip=faceDown(part,p);
      const positions=part.positions.map((value,i)=>[value+x,flip?-value:value,(flip?-value:value)+printZ(part,p)][i%3]);
      return {positions,name:part.name,color:['#45564d','#dbb65a','#e8d6a2','#baaa79'][index]};
    });
    download(await color3MF(parts,parts.map(()=>1)),'dexel-box.3mf');
  } catch { $('box-link-status').textContent='Не удалось создать файл 3MF.'; }
});


if(studioPreview){
  try{
    if(!wasm) throw new Error('Не удалось загрузить CAD-движок.');
    const {renderLegacyPreview}=await import('./scripts/legacy-preview-presets.js');
    await renderLegacyPreview('box',wasm,parameters());
  }catch(error){
    document.body.dataset.previewError=error.message;
    console.error(error);
  }
}
