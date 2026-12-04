import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {engine,buildModel} from './cad-geometry.js?v=keychain-vector';
import {mountFields} from './cad-fields.js?v=keychain-vector';
import {binarySTL,color3MF,download} from './cad-export.js?v=keychain-vector';
import {linkButton,readConfiguration} from './project-link.js';
import {sendCADOrder} from './cad-order.js';

const $ = id=>document.getElementById(id);
const kind=document.body.dataset.generator;
const form=$('settings'), status=$('model-status'), feedback=$('feedback'), host=$('scene');
const title=document.querySelector('h1').textContent;
const fields=mountFields(form,kind);
const buttons=[$('export-stl'),$('export-3mf'),$('print-order')];
const format=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1});
let renderer, camera, controls, scene, group, box, model, config, wasm, grid, keychain;
let frame, fileVersion=0, pendingImage=false, initialized=false;
let image=defaultImage();

function defaultImage() {
  const size=40;
  return {width:size,height:size,pixels:Array.from({length:size*size},(_,i)=>{
    const r=Math.hypot(i%size-size/2,Math.floor(i/size)-size/2);
    return r<5?22:r<10?100:r<15?170:255;
  })};
}

function decodeImage(data) {
  if (!Number.isInteger(data?.width)||!Number.isInteger(data?.height)||
      data.width<2||data.width>72||data.height<2||data.height>72||
      typeof data.samples!=='string'||data.samples.length>6912) return null;
  const pixels=Array.from(atob(data.samples),char=>char.charCodeAt(0));
  return pixels.length===data.width*data.height ? {width:data.width,height:data.height,pixels} : null;
}

function show(message,error=false) {
  status.textContent=message;
  status.toggleAttribute('data-error',error);
}

function draw() {
  grid.visible=kind!=='keychain'||camera.position.z>=0;
  renderer.render(scene,camera);
}

function resetView() {
  if (!box || !controls) return;
  const center=box.getCenter(new THREE.Vector3());
  const size=box.getSize(new THREE.Vector3()).length();
  const distance=size*(camera.aspect<1?1.65:1.35);
  controls.target.copy(center);
  camera.position.copy(center).add(new THREE.Vector3(.58,-.8,1).normalize().multiplyScalar(distance));
  controls.update();
  draw();
}

function viewKeychainSide(back) {
  if (!box || !controls) return;
  const center=box.getCenter(new THREE.Vector3());
  const size=box.getSize(new THREE.Vector3());
  const viewHeight=Math.max(size.y,size.x/Math.min(1,camera.aspect));
  const distance=viewHeight/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)))*1.18;
  controls.target.copy(center);
  camera.position.copy(center).add(new THREE.Vector3(0,back?.14:-.14,back?-1:1).multiplyScalar(distance));
  controls.update();
  draw();
}

function preview() {
  renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  host.append(renderer.domElement);
  scene=new THREE.Scene();
  scene.background=new THREE.Color('#212321');
  camera=new THREE.PerspectiveCamera(42,1,.1,2500);
  camera.up.set(0,0,1);
  camera.position.set(65,-90,105);
  controls=new OrbitControls(camera,renderer.domElement);
  controls.addEventListener('change',draw);
  scene.add(new THREE.HemisphereLight('#fff8e4','#625d50',2.2));
  for (const [x,y,z,power,color] of [[-60,-50,125,2.4,'#fff2d6'],[70,45,60,1.7,'#c6daff']]) {
    const light=new THREE.DirectionalLight(color,power);
    light.position.set(x,y,z);
    scene.add(light);
  }
  grid=new THREE.GridHelper(260,26,'#6d6036','#373c37');
  grid.rotation.x=Math.PI/2;
  grid.position.z=-.15;
  scene.add(grid);
  group=new THREE.Group();
  scene.add(group);
  new ResizeObserver(()=>{
    if (!host.clientWidth||!host.clientHeight) return;
    camera.aspect=host.clientWidth/host.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(host.clientWidth,host.clientHeight,false);
    draw();
  }).observe(host);
}

function renderModel(parts) {
  if (group) {
    for (const mesh of group.children) { mesh.geometry.dispose(); mesh.material.dispose(); }
    group.clear();
  }
  box=new THREE.Box3();
  for (const part of parts) {
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(part.positions,3));
    geometry.computeBoundingBox();
    box.union(geometry.boundingBox);
    if (!group) { geometry.dispose(); continue; }
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:part.color,roughness:.7,metalness:.06})));
  }
  if (group) {
    if (!initialized) { resetView(); initialized=true; }
    else draw();
  }
}

function update() {
  const p=fields.values();
  fields.refresh(p);
  if ($('key-sides')) $('key-sides').hidden=p.style!=='pet';
  buttons.forEach(button=>button.disabled=true);
  if (!wasm||pendingImage) return;
  clearTimeout(frame);
  frame=setTimeout(()=>{
    try {
      if (!form.checkValidity()) throw new Error('Проверьте диапазоны параметров.');
      model=keychain ? keychain.buildKeychain(wasm,p) : buildModel(wasm,kind,p,image,encodeQR);
      config=p;
      renderModel(model.parts);
      const dimensions=box.getSize(new THREE.Vector3()).toArray().map(n=>format.format(n)).join(' × ');
      const density={PETG:1.27,PLA:1.24,ABS:1.04}[p.material];
      const mass=model.parts.reduce((sum,part)=>sum+part.volume,0)/1000*density;
      show(dimensions+' мм · ≈ '+format.format(mass)+' г ('+p.material+', сплошной объём)'+(renderer?'':' · 3D-просмотр недоступен'));
      buttons.forEach(button=>button.disabled=false);
    } catch (error) {
      model=undefined;
      show(error.message,true);
    }
  },70);
}

function encodeQR(payload) {
  const lib=window.qrcode;
  if (!lib) throw new Error('Библиотека QR недоступна. Обновите страницу.');
  lib.stringToBytes=value=>Array.from(new TextEncoder().encode(value));
  const qr=lib(0,'M');
  qr.addData(payload,'Byte');
  try { qr.make(); } catch { throw new Error('Данные слишком длинные для QR. Сократите текст.'); }
  return qr;
}

function readImage(file) {
  return new Promise((resolve,reject)=>{
    const img=new Image();
    const url=URL.createObjectURL(file);
    img.onload=()=>{
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror=()=>{
      URL.revokeObjectURL(url);
      reject(new Error('Не удалось прочитать изображение.'));
    };
    img.src=url;
  });
}

$('image')?.addEventListener('change',async event=>{
  const file=event.target.files[0];
  const version=++fileVersion;
  if (!file) { pendingImage=false; update(); return; }
  if (!/\.(png|jpe?g|svg)$/i.test(file.name)||file.size>12*1024*1024) {
    pendingImage=false;
    feedback.textContent='Выберите PNG, JPG или SVG до 12 МБ.';
    update();
    return;
  }
  pendingImage=true;
  clearTimeout(frame);
  buttons.forEach(button=>button.disabled=true);
  show('Читаем изображение…');
  try {
    const source=await readImage(file);
    if (version!==fileVersion) return;
    if (!source.naturalWidth||!source.naturalHeight) throw new Error('У изображения нет размеров.');
    const scale=72/Math.max(source.naturalWidth,source.naturalHeight);
    const canvas=document.createElement('canvas');
    const width=canvas.width=Math.max(2,Math.round(source.naturalWidth*scale));
    const height=canvas.height=Math.max(2,Math.round(source.naturalHeight*scale));
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.fillStyle='white';
    ctx.fillRect(0,0,width,height);
    ctx.drawImage(source,0,0,width,height);
    const rgba=ctx.getImageData(0,0,width,height).data;
    const pixels=Array.from({length:width*height},(_,i)=>Math.round(rgba[i*4]*.2126+rgba[i*4+1]*.7152+rgba[i*4+2]*.0722));
    image={width,height,pixels};
    feedback.textContent='Изображение добавлено.';
  } catch (error) {
    if (version===fileVersion) feedback.textContent=error.message;
  } finally {
    if (version===fileVersion) { pendingImage=false; update(); }
  }
});

form.addEventListener('submit',event=>event.preventDefault());
form.addEventListener('input',event=>{ if (event.target.id!=='image') update(); });
$('camera-reset').addEventListener('click',resetView);
$('key-front')?.addEventListener('click',()=>viewKeychainSide(false));
$('key-back')?.addEventListener('click',()=>viewKeychainSide(true));
const filename='dexel-'+kind;
$('export-stl').addEventListener('click',()=>download(binarySTL(model.stl),filename+'.stl'));
$('export-3mf').addEventListener('click',async ()=>{
  try { download(await color3MF(model.parts),filename+'.3mf'); }
  catch { feedback.textContent='Не удалось создать 3MF. Попробуйте ещё раз.'; }
});
$('print-order').addEventListener('click',async ()=>{
  try {
    const {material,text,second,style}=config;
    const [body,border,ink]=keychain&&style!=='pet'&&config.theme!=='custom'
      ? keychain.platePalettes[config.theme] : [config.body,config.border,config.ink];
    const details=[title,status.textContent,style&&`Формат: ${form.querySelector('#style').selectedOptions[0].textContent}`,
      text&&!keychain&&`Надпись: ${text}`,config.lines==='2'&&second&&`Вторая строка: ${second}`,
      keychain&&`Надпись: ${style==='pet'?config.petName:style==='moto'?config.motoNumber:text}`,
      keychain&&style!=='pet'&&`Регион: ${config.region}. Флаг: ${config.mark==='flag'?'да':'нет'}`,
      keychain&&style==='pet'&&`Оборот: ${[config.phone,config.backLines==='2'&&config.phone2].filter(Boolean).join(' / ')}`,
      kind==='qr'&&config.nfc&&'Карман NFC Ø25 мм',
      kind==='qr'&&config.heading&&`Заголовок: ${config.heading}`,
      kind==='qr'&&config.caption&&`Подпись: ${config.caption}`,
      kind==='chevron'&&`Основа / кант / буквы: ${config.base} / ${config.rim} / ${config.letters} мм`,
      kind==='lithophane'&&style==='light'&&`Литофания, изгиб: ${config.curve}°, белый пластик`,
      body&&`Основа: ${body}`,border&&`Кант: ${border}`,ink&&`Символы: ${ink}`,
      kind==='lithophane'&&style==='relief'&&`Слои: ${[config.color1,config.color2,config.color3].slice(0,Number(config.layers)-1).join(', ')}`]
      .filter(Boolean).join('\n');
    await sendCADOrder(details,material,new File([binarySTL(model.stl)],filename+'.stl',{type:'model/stl'}));
  } catch { feedback.textContent='Не удалось перенести файл. Скачайте STL и приложите его к заявке вручную.'; }
});
linkButton($('share-layout'),feedback,()=>({
  ...fields.values(),...(kind==='lithophane'?{image:{width:image.width,height:image.height,samples:btoa(String.fromCharCode(...image.pixels))}}:{})
}));

try { preview(); }
catch { $('camera-reset').disabled=true; }

try {
  const data=await readConfiguration();
  if (data) {
    if (kind==='keychain'&&!data.theme) {
      data.theme='custom';
      if (data.style==='pet') data.petName=data.text;
      if (data.ear==='right') data.ear='left';
      if (data.mark==='none') data.mark='rus';
    }
    fields.restore(data);
    const restored=kind==='lithophane'&&decodeImage(data.image);
    if (restored) {
      image=restored;
      feedback.textContent='Изображение восстановлено из ссылки.';
    }
  }
} catch (error) { feedback.textContent=error.message; }

try {
  const modelSource=kind==='keychain' ? import('./keychain-geometry.js') :
    Promise.all(['CadSans','CadMono','CadSerif'].map(name=>document.fonts.load('bold 16px '+name))).then(()=>null);
  [wasm,keychain]=await Promise.all([engine,modelSource]);
  update();
} catch { show('Не удалось загрузить CAD-движок. Обновите страницу.',true); }
