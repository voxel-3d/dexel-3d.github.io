import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import ManifoldModule from 'manifold';
import {buildBox} from './box-geometry.js?v=cuts-1';
import {cutPresets,surfaceNames} from './box-cut-shapes.js';
import {mountCutEditor} from './box-cut-editor.js';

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
const presets = {
  basic:{width:100,depth:70,height:35,radius:4,lid:'flush',columns:1,rows:1,board:'none'},
  tray:{width:120,depth:80,height:22,radius:5,lid:'none',columns:3,rows:2,board:'none'},
  jewelry:{width:100,depth:75,height:32,radius:6,lid:'flush',columns:1,rows:1,board:'none'},
  electronics:{width:90,depth:65,height:30,radius:3,lid:'overlap',columns:1,rows:1,board:'none'}
};
let wasm, renderer, scene, camera, controls, model;
let frame = 0;
let initialViewReady = false;
let mode = 'side';
let meshes = [];
let restoredLogo, logoBitmap, logoName = '', logoVersion = 0;
let logoLoading = false;
let exporting = false;
let rebuild = 0;
const cutEditor = mountCutEditor({getParameters:parameters,update,render});

function showStatus(message, error = false) {
  status.textContent = message;
  status.toggleAttribute('data-error',error);
}

function parameters() {
  const values = {};
  for (const id of ['preset','shape','lid','material','board']) values[id] = $(id).value;
  for (const id of ['width','depth','height','radius','sides','wall','skin','lip','gap','columns','rows','pitchX','pitchY','magnetDiameter','magnetDepth']) {
    values[id] = $(id).valueAsNumber || (id === 'sides' ? Number($(id).value) : 0);
  }
  if (values.shape === 'circle') values.depth = values.width;
  values.insert = values.preset === 'jewelry';
  values.tray = values.preset === 'tray';
  if (values.preset !== 'electronics') values.board = 'none';
  values.text = $('relief-text').value.trim();
  values.cuts = cutEditor.getCuts();
  return values;
}

function updateFields() {
  const shape = $('shape').value;
  const lid = $('lid').value;
  const board = $('preset').value === 'electronics';
  $('board-settings').hidden = !board;
  $('esp-settings').hidden = !board || $('board').value !== 'esp';
  $('radius-field').hidden = shape !== 'rectangle';
  $('sides-field').hidden = shape !== 'polygon';
  $('depth-field').hidden = shape === 'circle';
  $('width-label').textContent = shape === 'circle' ? 'Диаметр, мм' : 'Ширина, мм';
  $('lid-settings').hidden = $('relief-settings').hidden = lid === 'none';
  $('magnet-settings').hidden = lid !== 'magnet';
  $('slide-hint').hidden = lid !== 'slide';
  cutEditor.updateForm(parameters());
  for (const field of form.querySelectorAll('input,select')) field.disabled = Boolean(field.closest('[hidden]'));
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

function render() {
  if (renderer && !frame) frame = requestAnimationFrame(() => {
    frame = 0;
    renderer.render(scene,camera);
  });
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

function layout() {
  if (!model || !renderer) return;
  let nextX = 0;
  meshes.forEach((mesh,i) => {
    const part = model.parts[i];
    if (mode === 'side') {
      mesh.position.set(nextX-part.bounds.min[0],0,-part.bounds.min[2]);
      nextX += part.bounds.max[0]-part.bounds.min[0]+12;
    } else {
      mesh.position.set(0,0,part.seat);
    }
  });
  if (mode === 'side') for (const mesh of meshes) mesh.position.x -= (nextX-12)/2;
  renderer.clippingPlanes = mode === 'section' ? [new THREE.Plane(new THREE.Vector3(0,1,0),0)] : [];
  for (const button of modeButtons) button.setAttribute('aria-pressed',String(button.dataset.view === mode));
  cutEditor.showModel(model,meshes,mode,parameters());
  render();
}

function mountScene(canvas,context) {
  renderer = new THREE.WebGLRenderer({canvas,context,antialias:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,2));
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
  meshes = model.parts.map((part,i) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(part.positions,3));
    geometry.computeVertexNormals();
    const material = new THREE.MeshStandardMaterial({
      color:['#b69345','#d9b752','#929484'][i], roughness:.5, metalness:.16, side:THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geometry,material);
    scene.add(mesh);
    return mesh;
  });
  layout();
  if (!initialViewReady) {
    fitCamera();
    controls.saveState();
    initialViewReady = true;
    resetCameraButton.disabled = false;
  }
}

function statusText(result, p) {
  const lid = result.parts.find(part => part.name === 'lid.stl');
  const volume = result.parts.reduce((sum,part) => sum+part.volume,0);
  const grams = volume*(p.material === 'PETG' ? 1.27 : 1.24)/1000;
  const outside = [0,1,2].map(axis => {
    const lows = result.parts.map(part => part.bounds.min[axis]+(axis === 2 ? part.seat : 0));
    const highs = result.parts.map(part => part.bounds.max[axis]+(axis === 2 ? part.seat : 0));
    return Math.max(...highs)-Math.min(...lows);
  });
  return 'Снаружи '+mm(outside)+' мм · внутри '+mm(result.inner)+' мм · крышка '+
    (lid ? format.format(lid.bounds.max[2]-lid.bounds.min[2])+' мм' : 'нет')+
    ' · ~'+format.format(grams)+' г ('+p.material+', сплошной пластик)';
}

function update() {
  cancelAnimationFrame(rebuild);
  updateFields();
  if (!wasm || logoLoading) return;
  zipButton.disabled = orderButton.disabled = $('box-3mf').disabled = true;
  downloads.replaceChildren();
  rebuild = requestAnimationFrame(() => {
    try {
      if (!form.checkValidity()) throw new Error('Проверьте значения и допустимые диапазоны размеров.');
      const p = parameters();
      model = buildBox(wasm,p,reliefPolygons(p));
      renderModel();
      showStatus(statusText(model,p) + (renderer ? '' : ' · 3D-сцена недоступна на этом устройстве'));
      for (const part of model.parts) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = part.name;
        button.addEventListener('click',() => download(new Blob([binarySTL(part)],{type:'model/stl'}),part.name));
        downloads.append(button);
      }
      zipButton.disabled = exporting;
      orderButton.disabled = $('box-3mf').disabled = false;
    } catch (error) {
      model = undefined;
      showStatus(error.message || 'Не удалось построить модель.',true);
    }
  });
}

function binarySTL(part) {
  const triangles = part.positions.length/9;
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
    for (const [j,coordinate] of normal.toArray().entries()) out.setFloat32(dest+j*4,coordinate,true);
    for (let j=0;j<9;j++) {
      const value = part.positions[src+j]-(j%3 === 2 ? part.bounds.min[2] : 0);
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

function applyPreset() {
  const preset = presets[$('preset').value];
  $('shape').value = 'rectangle';
  for (const [key,value] of Object.entries(preset)) $(key).value = value;
  cutEditor.clear();
  update();
}

form.addEventListener('submit',event => event.preventDefault());
form.addEventListener('input',event => {
  if (['preset','relief-logo','cut-preset','cut-surface','cut-snap'].includes(event.target.id)) return;
  if (event.target === $('lid') && $('lid').value === 'slide') {
    $('shape').value = 'rectangle';
    $('radius').value = '0';
  }
  update();
});
$('preset').addEventListener('change',applyPreset);
for (const button of form.querySelectorAll('[data-gap]')) button.addEventListener('click',() => {
  $('gap').value = button.dataset.gap;
  update();
});
for (const button of modeButtons) button.addEventListener('click',() => {
  mode = button.dataset.view;
  layout();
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
    update();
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
  update();
});

try {
  wasm = await ManifoldModule();
  wasm.setup();
  // Check for WebGL before constructing Three.js so export also works without GPU access.
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2',{antialias:true});
  if (context) mountScene(canvas,context);
  update();
} catch (error) {
  showStatus('Не удалось запустить CAD-редактор. '+error.message,true);
}


linkButton($('share-box'),$('box-link-status'),()=>({
  ...Object.fromEntries([...form.querySelectorAll('input[id],select[id]')]
    .filter(field=>field.type!=='file').map(field=>[field.id,field.type==='checkbox'?field.checked:field.value])),
  cuts:parameters().cuts,logo:reliefMask(parameters(),true),logoName
}));
try {
  const data = await readConfiguration();
  if (data) {
    for (const field of form.querySelectorAll('input[id],select[id]')) {
      const value = data[field.id];
      if (field.type==='checkbox') field.checked=value===true;
      else if (field.type!=='file' && typeof value==='string') {
        if (field.tagName==='SELECT' && ![...field.options].some(option=>option.value===value)) continue;
        field.value=field.maxLength>0?value.slice(0,field.maxLength):value;
      }
    }
    if (typeof data.logo==='string' && /^[01]{10240}$/.test(data.logo)) {
      restoredLogo=data.logo;
      logoName=typeof data.logoName==='string'?data.logoName.slice(0,100):'Логотип';
    }
    if (Array.isArray(data.cuts)) cutEditor.restore(data.cuts);
    update();
  }
} catch (error) { $('box-link-status').textContent=error.message; }

$('box-3mf').addEventListener('click',async ()=>{
  if (!model) return;
  let left=0;
  try {
    const parts=model.parts.map((part,index)=>{
      const {min,max}=part.bounds;
      const x=left-min[0];
      left+=max[0]-min[0]+5;
      const positions=part.positions.map((value,i)=>value+[x,0,-min[2]][i%3]);
      return {positions,color:['#45564d','#dbb65a','#e8d6a2'][index]};
    });
    download(await color3MF(parts),'dexel-box.3mf');
  } catch { $('box-link-status').textContent='Не удалось создать файл 3MF.'; }
});
