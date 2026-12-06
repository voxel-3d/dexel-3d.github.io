import {renderWhileVisible,viewportPixelRatio} from './cad-render-lifecycle.js';
import {supportStatus} from './cad-print-check.js';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {engine} from './cad-geometry.js?v=qr-vector-1';
import {mountFields} from './cad-fields.js?v=badge-plus-1';
import {binarySTL,color3MF,download,triangleCount} from './cad-export.js?v=qr-kit-1';
import {linkButton,readConfiguration} from './project-link.js';
import {sendCADOrder} from './cad-order.js';
import {stencilPalettes} from './stencil-fields.js';
import {chevronPalettes} from './chevron-fields.js?v=badge-plus-1';

const $ = id=>document.getElementById(id);
const kind=document.body.dataset.generator;
const photoMode=kind==='lithophane';
const badgeMode=kind==='chevron';
const qrMode=kind==='qr';
const stencilMode=kind==='stencil';
const photo=photoMode?await import('./lithophane-image.js'):null;
const buildPhoto=photo?.createLithophaneBuilder();
const form=$('settings'), status=$('model-status'), feedback=$('feedback'), host=$('scene');
const title=document.querySelector('h1').textContent;
const fields=mountFields(form,kind);
const buttons=[$('export-stl'),$('export-3mf'),$('print-order'),$('qr-png'),$('qr-svg'),$('stencil-svg'),$('coaster-stl'),$('holder-stl')].filter(Boolean);
const format=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1});
let renderer, camera, controls, scene, group, box, model, config, wasm, grid, keychain, lamp;
let frame, fileVersion=0, revision=0, pendingImage=false, initialized=false;
let source=photo?.previewSource();
let backlit=false;
let badge, badgeLogo, badgeVersion=0, emblemEditor, qr, qrExport, qrContent;
let badgeRaster, badgeTraceKey;
async function syncBadgeTrace(p,version){
  if(!badgeRaster||p.icon!=='upload') return;
  const file=badgeRaster;
  const key=[p.traceThreshold,p.traceDetail,p.traceInvert].join('/');
  if(badgeTraceKey===key) return;
  const result=await emblemEditor.readEmblem(file,true,{threshold:p.traceThreshold/100,detail:p.traceDetail,invert:p.traceInvert});
  if(file===badgeRaster&&version===revision){
    badgeLogo=result;
    badgeTraceKey=key;
  }
}
let cavityVisible=false;
let qrView='assembly', qrProgress=1, qrFrame=0;
const qrEase=t=>t<.5?4*t**3:1-(-2*t+2)**3/2;

function stopAssembly(){
  cancelAnimationFrame(qrFrame);
  qrFrame=0;
  $('qr-play').textContent='▶ Сборка';
  $('qr-play').setAttribute('aria-pressed','false');
}

function showAssembly(progress,redraw=true){
  qrProgress=progress;
  const percent=Math.round(progress*100);
  $('qr-progress').value=percent;
  $('qr-progress-value').textContent=percent+'%';
  if(!group||qrView==='print'||!model.motion) return;
  const total=model.motion.length;
  model.motion.forEach(({first,count,slide,park},index)=>{
    // Move one insert at a time so the two faces of the A-frame clear its crown.
    const distance=1-THREE.MathUtils.clamp(progress*total-index,0,1);
    const along=park?qrEase(Math.min(1,distance/.78)):distance;
    const sideways=qrEase(Math.max(0,(distance-.78)/.22));
    const offset=[park*sideways,slide[1]*along,slide[2]*along];
    for(let i=first;i<first+count;i++) group.children[i].position.set(...offset);
    if(index===0&&model.cavity) group.children.at(-1).position.set(...offset);
  });
  group.updateMatrixWorld(true);
  box.makeEmpty();
  for(const mesh of group.children){
    if(!mesh.userData.nfcMarker) box.union(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld));
  }
  if(redraw) draw();
}

function scrubAssembly(progress){
  if(!model?.motion||!renderer) return;
  if(qrView==='print'){
    qrView=$('qr-view').value='assembly';
    renderModel(model.parts);
  }
  $('qr-view').value=progress===0?'exploded':'assembly';
  qrView=$('qr-view').value;
  showAssembly(progress);
}

let stencil, bridges=[], bridgeMode=false, bridgeStart;
const photoRasters=new Map();

function rasterFor(quality) {
  if (!photoRasters.has(quality)) photoRasters.set(quality,photo.makeRaster(source,Number(quality)));
  return photoRasters.get(quality);
}

function show(message,error=false) {
  status.textContent=message;
  status.toggleAttribute('data-error',error);
}

const draw=renderWhileVisible(()=>{
  if(!renderer||!grid) return;
  grid.visible=(!photoMode||!backlit)&&(!(kind==='keychain'||badgeMode)||camera.position.z>=0);
  renderer.render(scene,camera);
});

function resetView() {
  if (!box || !controls) return;
  const bounds=box.clone();
  if(qrMode&&!initialized&&model.motion){
    for(const {first,count,slide,park} of model.motion){
      const offset=new THREE.Vector3(park,...slide.slice(1));
      for(let i=first;i<first+count;i++) bounds.union(group.children[i].geometry.boundingBox.clone().translate(offset));
    }
  }
  const center=bounds.getCenter(new THREE.Vector3());
  const size=bounds.getSize(new THREE.Vector3()).length();
  const distance=size*(camera.aspect<1?1.65:1.35);
  controls.target.copy(center);
  camera.position.copy(center).add(new THREE.Vector3(.58,-.8,1).normalize().multiplyScalar(distance));
  controls.update();
  draw();
}

function viewModelSide(back) {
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

function setGrid(size){
  if(grid?.userData.size===size) return;
  if(grid) {
    scene.remove(grid);
    grid.geometry.dispose();
    grid.material.dispose();
  }
  grid=new THREE.GridHelper(size,Math.ceil(size/10),'#8f7744','#373c37');
  grid.userData.size=size;
  grid.rotation.x=Math.PI/2;
  grid.position.z=-.15;
  scene.add(grid);
}

function arrangeBed(result,p){
  const min=Number(p.bed), need=Math.max(result.width,result.depth)+6;
  const size=[180,220,256].find(length=>length>=min&&length>=need)??Math.ceil(need/10)*10;
  if(renderer) setGrid(size);
  $('stencil-bed-size').textContent='Стол '+size+' × '+size+' мм'+(size>min?' · расширен':'');
  if(size>256) return 'Раскладка шире 256 мм. Для меньшего стола скачайте детали отдельно.';
  return '';
}

function preview() {
  renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(viewportPixelRatio());
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  host.append(renderer.domElement);
  scene=new THREE.Scene();
  scene.background=new THREE.Color('#111317');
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
  setGrid(stencilMode?220:260);
  if (photoMode) {
    lamp=new THREE.DirectionalLight('#ffe3a3',4);
    lamp.position.set(0,0,-100);
    lamp.visible=false;
    scene.add(lamp);
  }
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

function qrBounds(parts){
  const lo=[Infinity,Infinity,Infinity], hi=[-Infinity,-Infinity,-Infinity];
  for(const {positions} of parts) for(let i=0;i<positions.length;i++){
    const axis=i%3, value=positions[i];
    lo[axis]=Math.min(lo[axis],value);
    hi[axis]=Math.max(hi[axis],value);
  }
  return hi.map((value,i)=>value-lo[i]);
}

const studioView=$('studio-view');
function visibleParts(){
  if(qrMode) return qrParts();
  if(studioView?.value==='print') return model.exportParts??model.parts;
  return model.assembly??model.parts;
}
studioView?.addEventListener('change',()=>{if(model) renderModel(visibleParts());});
document.addEventListener('visibilitychange',()=>{if(qrMode&&document.hidden) stopAssembly();});

function qrParts(){
  if(qrView==='print') return model.exportParts;
  return model.parts;
}

function renderModel(parts) {
  if (group) {
    for (const mesh of group.children) {
      mesh.geometry.dispose();
      (mesh.userData.plastic??mesh.material).dispose();
      mesh.userData.transmission?.dispose();
      mesh.userData.xray?.dispose();
    }
    group.clear();
  }
  box=new THREE.Box3();
  for (const part of parts) {
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(part.positions,3));
    if (part.indices) geometry.setIndex(new THREE.BufferAttribute(part.indices,1));
    geometry.computeBoundingBox();
    box.union(geometry.boundingBox);
    if (!group) { geometry.dispose(); continue; }
    geometry.computeVertexNormals();
    const plastic=new THREE.MeshStandardMaterial({color:part.color,roughness:.7,metalness:.06});
    const mesh=new THREE.Mesh(geometry,plastic);
    if (part.light) {
      const colors=new Float32Array(part.light.length*3);
      for (let i=0;i<part.light.length;i++) {
        // Approximate light transmission with exponential attenuation through the actual thickness.
        const level=.018+.96*Math.exp(-.9*Math.max(0,part.light[i]-.4));
        colors.set([level,level*.83,level*.6],i*3);
      }
      geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
      mesh.userData.plastic=plastic;
      mesh.userData.transmission=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.94,toneMapped:false});
    }
    if (qrMode) {
      mesh.userData.plastic=plastic;
      mesh.userData.xray=new THREE.MeshStandardMaterial({color:part.color,transparent:true,opacity:.27,depthWrite:false,roughness:.65});
    }
    group.add(mesh);
  }
  if (group) {
    refreshBacklight();
    if (qrMode) {
      const toggle=$('qr-xray');
      const cavity=qrView==='print'?model.printCavity:model.cavity;
      toggle.disabled=!cavity;
      if (!cavity) cavityVisible=false;
      toggle.setAttribute('aria-pressed',String(cavityVisible));
      if(cavity) {
        const geometry=new THREE.BufferGeometry();
        geometry.setAttribute('position',new THREE.BufferAttribute(cavity.positions,3));
        geometry.computeVertexNormals();
        const marker=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:'#ffad37',emissive:'#77350d',roughness:.5}));
        marker.userData.nfcMarker=true;
        group.add(marker);
      }
      refreshCavity();
      showAssembly(qrProgress,false);
    }
    if (!initialized) { resetView(); initialized=true; }
    else draw();
  }
}

function refreshBacklight() {
  if (!lamp) return;
  lamp.visible=backlit;
  lamp.position.set(0,config?.panel==='arc'?100:0,config?.panel==='arc'?0:-100);
  scene.background.set(backlit?'#141410':'#111317');
  for (const mesh of group.children) {
    if (mesh.userData.transmission) mesh.material=backlit?mesh.userData.transmission:mesh.userData.plastic;
  }
}

function refreshCavity() {
  if(!group) return;
  for(const mesh of group.children) {
    if(mesh.userData.nfcMarker) mesh.visible=cavityVisible;
    else if(mesh.userData.xray) mesh.material=cavityVisible?mesh.userData.xray:mesh.userData.plastic;
  }
}

function update() {
  const p=fields.values(), version=++revision;
  if(qrMode&&qrFrame) stopAssembly();
  fields.refresh(p);
  if (badgeMode) {
    $('badge-logo-field').hidden=p.icon!=='upload';
    $('badge-invert').hidden=p.icon!=='upload';
    $('badge-invert').setAttribute('aria-pressed',String(p.traceInvert));
    $('badge-rear-mount').value=p.mount;
  }
  if(stencilMode){
    $('stencil-logo-field').hidden=!stencil?.stencilUsesLogo(p);
    $('bridge-tools').hidden=p.mode!=='stencil';
    if(p.mode!=='stencil') setBridgeMode(false);
    $('bridge-count').textContent=bridges.length?'Добавлено: '+bridges.length:'';
    $('bridge-undo').disabled=!bridges.length;
  }
  if ($('key-sides')) $('key-sides').hidden=p.style!=='pet';
  if (photoMode) {
    const toggle=$('light-test');
    toggle.hidden=p.style!=='light';
    toggle.disabled=!renderer;
    if (toggle.hidden&&backlit) {
      backlit=false;
      toggle.setAttribute('aria-pressed','false');
      refreshBacklight();
      if (renderer) draw();
    }
  }
  buttons.forEach(button=>button.disabled=true);
  clearTimeout(frame);
  if ((!wasm&&!photoMode)||pendingImage) return;
  frame=setTimeout(async ()=>{
    try {
      if (!form.checkValidity()) throw new Error('Проверьте диапазоны параметров.');
      if (badgeMode) await syncBadgeTrace(p,version);
      if (version!==revision) return;
      if (buildPhoto) show('Строим сетку…');
      const result=buildPhoto ? await buildPhoto(p,rasterFor(p.quality)) :
        badge ? badge.buildChevron(wasm,p,badgeLogo) :
        qr ? qr.buildQR(wasm,p,badgeLogo) : stencil ? stencil.buildStencilTool(wasm,p,badgeLogo,bridges) : keychain.buildKeychain(wasm,p);
      if (version!==revision||!result) return;
      model=result;
      config=p;
      const bedHint=stencilMode?arrangeBed(model,p):'';
      if(qrMode){
        if(renderer) setGrid(Math.max(260,Math.ceil((model.printSpan+8)/10)*10));
        if(!model.kit&&qrView==='exploded') $('qr-view').value=qrView='assembly';
        $('qr-motion').hidden=!model.motion||!renderer;
      }
      renderModel(visibleParts());
      const size=qrMode?qrBounds(model.parts):box.getSize(new THREE.Vector3()).toArray();
      const dimensions=size.map(n=>format.format(n)).join(' × ');
      const density={PETG:1.27,PLA:1.24,ABS:1.04}[p.material];
      const mass=model.parts.reduce((sum,part)=>sum+part.volume,0)/1000*density;
      const mesh=model.metrics;
      const precision=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
      const stats=mesh?` · ${mesh.width} × ${mesh.height} точек · шаг ${precision.format(mesh.pitch)} мм · ${format.format(model.stl.reduce((sum,part)=>sum+triangleCount(part),0))} треугольников`:'';
      show(dimensions+' мм · ≈ '+format.format(mass)+' г ('+p.material+')'+stats+(!qrMode?' · '+supportStatus(model.stl):'')+(renderer?'':' · 3D-просмотр недоступен'));
      if(qrMode) {
        $('export-stl').textContent=model.zip?'Скачать STL (ZIP)':'Скачать STL';
        $('qr-view').querySelector('[value=exploded]').disabled=!model.kit;
        const note=$('qr-layout-note');
        note.textContent='Модуль QR: '+precision.format(model.pitch)+' мм'+(model.qrWarning?' · '+model.qrWarning:'');
        note.toggleAttribute('data-warning',Boolean(model.qrWarning));
        const kit=model.kit;
        const grams=volume=>precision.format(volume*density/1000)+' г';
        $('qr-info').textContent='Модуль QR: '+precision.format(model.pitch)+' мм · ECC '+model.ecc+
          (kit?` · Корпус ≈ ${grams(kit.holderVolume)}, 0 смен · Вставка ≈ ${grams(kit.insertVolume)} × ${kit.count} · ${kit.changes===0?'0 смен цвета на вставках':'1 смена на Z = '+precision.format(kit.colorHeight)+' мм при отдельной печати вставок'}`:'')+
          (model.printSpan>260?' · Общая раскладка шире 260 мм. Печатайте детали раздельно.':'')+
          (model.supports?' · Поддержки: не требуются (0%)':' · Поддержки: проверьте свесы в слайсере')+
          (model.backing?' · Соедините плоские слои после печати.':'')+
          (model.cavity?(kit?' · NFC: установите метку в отдельную проставку перед сборкой':' · NFC: установите метку перед соединением слоёв'):'')+
          (model.captionWarning?' · '+model.captionWarning:'');
      }
      if(badgeMode){
        const note=$('badge-export-note');
        note.hidden=model.inlayDepth===null;
        note.textContent='Инлей '+precision.format(model.inlayDepth??0)+' мм · 3MF сохраняет цвета, модель лежит лицом вниз. STL одноцветный.';
      }
      if(stencilMode) {
        $('stencil-info').textContent=model.warning||bedHint;
        $('coaster-stl').hidden=p.mode!=='coaster';
        $('holder-stl').hidden=!model.holder;
      }
      buttons.forEach(button=>button.disabled=Boolean(model.warning));
    } catch (error) {
      if (version!==revision) return;
      model=undefined;
      show(error.message,true);
      if(qrMode){
        $('qr-motion').hidden=true;
        $('qr-xray').disabled=true;
        $('qr-info').textContent='';
        $('qr-layout-note').textContent=error.message;
        $('qr-layout-note').toggleAttribute('data-warning',true);
      }
      if(stencilMode) $('stencil-info').textContent='';
    }
  },photoMode?120:70);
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
  update();
  show('Читаем изображение…');
  try {
    const bitmap=await photo.openImage(file);
    if (version!==fileVersion) return;
    source=bitmap;
    photoRasters.clear();
    feedback.textContent='Изображение добавлено.';
  } catch (error) {
    if (version===fileVersion) feedback.textContent=error.message;
  } finally {
    if (version===fileVersion) { pendingImage=false; update(); }
  }
});

($('badge-logo')??$('qr-logo')??$('stencil-logo'))?.addEventListener('change',async event=>{
  const file=event.target.files[0];
  const version=++badgeVersion;
  if (!file) {
    if(badgeMode&&pendingImage){ pendingImage=false; update(); }
    return;
  }
  if(badgeMode){
    pendingImage=true;
    feedback.textContent='Читаем изображение…';
    update();
  }
  try {
    emblemEditor??=await import('./chevron-emblems.js?v=badge-plus-1');
    const p=fields.values();
    const artwork=await emblemEditor.readEmblem(file,qrMode||badgeMode,badgeMode?
      {threshold:p.traceThreshold/100,detail:p.traceDetail,invert:p.traceInvert}:undefined);
    if(version!==badgeVersion) return;
    badgeLogo=badgeMode?artwork:emblemEditor.restoreEmblem(emblemEditor.linkEmblem(artwork));
    if(badgeMode){
      badgeRaster=/\.svg$/i.test(file.name)?null:file;
      badgeTraceKey=[p.traceThreshold,p.traceDetail,p.traceInvert].join('/');
      $('icon').value='upload';
    }
    if(qrMode) $('useLogo').checked=true;
    feedback.textContent='Логотип загружен.';
    if(!badgeMode) update();
  } catch (error) {
    if(version===badgeVersion) feedback.textContent=error.message;
  } finally{
    if(badgeMode&&version===badgeVersion){pendingImage=false;update();}
  }
});

if(badgeMode){
  const mount=$('mount'), rear=$('badge-rear-mount');
  for(const option of mount.options) rear.add(option.cloneNode(true));
  rear.addEventListener('change',()=>{
    mount.value=rear.value;
    mount.dispatchEvent(new Event('input',{bubbles:true}));
  });
  $('badge-invert').addEventListener('click',()=>{
    $('traceInvert').checked=!$('traceInvert').checked;
    update();
  });
  $('badge-center').addEventListener('click',()=>{
    for(const axis of ['x','y']) for(let i=1;i<=3;i++) $(axis+i).value=0;
    for(let i=1;i<=3;i++) $('align'+i).value='center';
    $('iconX').value=$('iconY').value=0;
    update();
  });
  $('badge-fit').addEventListener('click',()=>{
    $('autoFit').checked=true;
    update();
  });
}
const viewPresets={
  chevron:[['Тактический',{shape:'octagon',size:'80x50',chamfer:'soft'}],['Круглый',{shape:'round',size:'80x80'}]],
  keychain:[['Автономер',{style:'plate',text:'А123ВС',region:'123'}],['Жетон',{style:'pet'}]],
  lithophane:[['Цветной рельеф',{style:'relief',layers:'4'}],['Изогнутая литофания',{style:'light',panel:'arc',curve:120}]],
  qr:[['Настольный QR',{mount:'stand',content:'link'}],['Табличка Wi-Fi',{mount:'tape',content:'wifi',ssid:'DEXEL Guest'}]],
  stencil:[['Костер с сотами',{mode:'coaster',shape:'hex',pattern:'honey'}],['Трафарет',{mode:'stencil',handle:true}]]
};
const quickPresets=document.createElement('fieldset');
const quickLegend=document.createElement('legend');
quickLegend.textContent='Быстрые пресеты';
const quickActions=document.createElement('div');
quickActions.className='suite-actions';
for(const [title,values] of viewPresets[kind]??[]){
  const button=document.createElement('button');
  button.type='button';
  button.className='suite-btn';
  button.textContent=title;
  button.addEventListener('click',()=>{fields.restore({...fields.values(),...values});update();});
  quickActions.append(button);
}
quickPresets.append(quickLegend,quickActions);
form.prepend(quickPresets);

const paletteColors=['body','border','ink','iconColor'];
form.addEventListener('submit',event=>event.preventDefault());
form.addEventListener('input',event=>{
  const id=event.target.id;
  if (id==='image'||id==='badge-logo'||id==='qr-logo'||id==='stencil-logo') return;
  if(stencilMode){
    const colors=['body','border','ink'];
    if(id==='palette'&&event.target.value!=='custom'){
      stencilPalettes[event.target.value].forEach((value,i)=>$(colors[i]).value=value);
    }
    if(colors.includes(id)) $('palette').value='custom';
    if((id==='holder'||id==='holderCount')&&$('holder').value==='on'&&['4','6'].includes($('holderCount').value)) $('quantity').value=$('holderCount').value;
  }
  if(qrMode) {
    if(id==='preset'&&qrContent) $('payload').value=qrContent.presetURL(event.target.value);
    if(id==='shape'&&event.target.value==='horizontal'&&+$('width').value<=+$('height').value) {
      [$('width').value,$('height').value]=[$('height').value,$('width').value];
    }
    if(id==='shape'&&event.target.value==='vertical'&&+$('width').value>+$('height').value) {
      [$('width').value,$('height').value]=[$('height').value,$('width').value];
    }
    if(id==='content'&&event.target.value==='wifi'&&$('mount').value==='tag') $('width').value=Math.max(65,+$('width').value);
  }
  if (badgeMode) {
    if (id==='palette'&&event.target.value!=='custom') {
      chevronPalettes[event.target.value].forEach((value,i)=>$(paletteColors[i]).value=value);
      if (event.target.value==='medical') $('icon').value='cross';
    }
    if (paletteColors.includes(id)) $('palette').value='custom';
    if (id==='size'&&event.target.value==='80x80') $('shape').value='round';
    if (id==='mount'&&event.target.value==='molle'&&['80x25','100x25','120x30'].includes($('size').value)&&$('shape').value!=='round') {
      $('size').value='80x50';
      feedback.textContent='Для прорезей MOLLE выбран размер 80 × 50 мм.';
    }
  }
  if (photoMode) {
    if (id==='arcPreset'&&event.target.value!=='custom') $('curve').value=event.target.value;
    if (id==='curve') $('arcPreset').value=['120','180'].includes(event.target.value)?event.target.value:'custom';
    if (id==='minThickness'&&+$('minThickness').value>+$('maxThickness').value) $('maxThickness').value=$('minThickness').value;
    if (id==='maxThickness'&&+$('maxThickness').value<+$('minThickness').value) $('minThickness').value=$('maxThickness').value;
    if (id==='size'&&(!Number.isFinite(event.target.valueAsNumber)||event.target.valueAsNumber<20||event.target.valueAsNumber>250)) return;
  }
  update();
});
if (photoMode) $('size').addEventListener('change',event=>{
  const input=event.target;
  input.value=Math.max(20,Math.min(250,Math.round(input.valueAsNumber||20)));
  update();
});
$('camera-reset').addEventListener('click',resetView);
$('light-test')?.addEventListener('click',event=>{
  backlit=!backlit;
  event.currentTarget.setAttribute('aria-pressed',String(backlit));
  refreshBacklight();
  draw();
});
$('key-front')?.addEventListener('click',()=>{
  if(badgeMode) $('badge-rear-options').hidden=true;
  viewModelSide(false);
});
$('key-back')?.addEventListener('click',()=>{
  if(badgeMode) $('badge-rear-options').hidden=false;
  viewModelSide(true);
});
const filename='dexel-'+kind;
function setBridgeMode(active){
  bridgeMode=active;
  if(!active) bridgeStart=undefined;
  if($('bridge-toggle')) $('bridge-toggle').setAttribute('aria-pressed',String(active));
  host.classList.toggle('bridge-active',active);
  if(controls) controls.enabled=!active;
}
function bridgePoint(event){
  const bounds=renderer.domElement.getBoundingClientRect();
  const mouse=new THREE.Vector2((event.clientX-bounds.left)/bounds.width*2-1,-((event.clientY-bounds.top)/bounds.height)*2+1);
  const ray=new THREE.Raycaster();
  ray.setFromCamera(mouse,camera);
  const hit=ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,0,1),-config.thickness),new THREE.Vector3());
  return hit?.sub(new THREE.Vector3(...model.shift,0));
}
function isOpening([x,y],loops){
  let inside=false;
  for(const loop of loops) for(let i=0;i<loop.length;i++){
    const [ax,ay]=loop[i],[bx,by]=loop[(i+1)%loop.length];
    if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax) inside=!inside;
  }
  return inside;
}
function enableBridges(){
  $('bridge-toggle').addEventListener('click',()=>setBridgeMode(!bridgeMode));
  $('bridge-undo').addEventListener('click',()=>{bridges.pop();update();});
  renderer?.domElement.addEventListener('pointerdown',event=>{
    if(bridgeMode&&event.isPrimary&&event.button===0) bridgeStart=[event.clientX,event.clientY];
  });
  renderer?.domElement.addEventListener('pointerup',event=>{
    if(!bridgeMode||!bridgeStart||!model?.openPaths) return;
    const distance=Math.hypot(event.clientX-bridgeStart[0],event.clientY-bridgeStart[1]);
    bridgeStart=undefined;
    if(distance>9) return;
    const point=bridgePoint(event);
    if(!point||!isOpening([point.x,point.y],model.openPaths)){
      feedback.textContent='Нажмите внутри выреза, чтобы добавить перемычку.';
      return;
    }
    if(bridges.length>=40){feedback.textContent='Добавлено максимальное число перемычек.';return;}
    bridges.push({x:Number(point.x.toFixed(3)),y:Number(point.y.toFixed(3)),width:+$('bridge').value,
      vertical:$('bridgeDirection').value==='vertical'});
    feedback.textContent='Перемычка добавлена.';
    update();
  });
  renderer?.domElement.addEventListener('pointercancel',()=>{bridgeStart=undefined;});
}

function exportSingleStencilPart(index,name){
  const part=model.stl[index], positions=part.positions.slice();
  const bounds=new THREE.Box3().setFromBufferAttribute(new THREE.BufferAttribute(positions,3));
  const center=bounds.getCenter(new THREE.Vector3());
  for(let i=0;i<positions.length;i+=3) {
    positions[i]-=center.x;
    positions[i+1]-=center.y;
  }
  download(binarySTL([{...part,positions}]),name);
}
$('coaster-stl')?.addEventListener('click',()=>exportSingleStencilPart(0,'dexel-coaster.stl'));
$('holder-stl')?.addEventListener('click',()=>exportSingleStencilPart(1,'dexel-holder.stl'));
$('stencil-svg')?.addEventListener('click',()=>download(new Blob([model.svg],{type:'image/svg+xml;charset=utf-8'}),'dexel-'+config.mode+'.svg'));
$('qr-view')?.addEventListener('change',event=>{
  stopAssembly();
  const previous=qrView;
  qrView=event.target.value;
  if(!model) return;
  if(qrView!=='print') qrProgress=qrView==='exploded'?0:1;
  if(qrView==='print'||previous==='print') renderModel(qrParts());
  else showAssembly(qrProgress);
});
$('qr-progress')?.addEventListener('input',event=>{
  stopAssembly();
  scrubAssembly(event.target.valueAsNumber/100);
});
for(const [id,value] of [['qr-start',0],['qr-end',1]]) $(id)?.addEventListener('click',()=>{
  stopAssembly();
  scrubAssembly(value);
});
$('qr-play')?.addEventListener('click',()=>{
  if(qrFrame){ stopAssembly(); return; }
  if(!model?.motion) return;
  const from=qrProgress>=1||qrView==='print'?0:qrProgress;
  scrubAssembly(from);
  $('qr-play').textContent='⏸ Пауза';
  $('qr-play').setAttribute('aria-pressed','true');
  const start=performance.now();
  function step(now){
    const t=Math.min(1,(now-start)/(4300*(1-from)));
    scrubAssembly(from+(1-from)*qrEase(t));
    if(t<1) qrFrame=requestAnimationFrame(step);
    else stopAssembly();
  }
  qrFrame=requestAnimationFrame(step);
});
$('qr-xray')?.addEventListener('click',event=>{
  cavityVisible=!cavityVisible;
  event.currentTarget.setAttribute('aria-pressed',String(cavityVisible));
  refreshCavity();
  if(renderer) draw();
});
$('qr-svg')?.addEventListener('click',()=>qrExport.downloadSVG(model.graphic));
$('qr-png')?.addEventListener('click',async ()=>{
  try{await qrExport.downloadPNG(model.graphic,config.imageBg);}
  catch{feedback.textContent='Не удалось создать PNG. Попробуйте SVG.';}
});
$('export-stl').addEventListener('click',async ()=>{
  try {
    if(qrMode) await qrExport.downloadQRStl(model);
    else download(binarySTL(model.stl),filename+'.stl');
  }catch{feedback.textContent='Не удалось экспортировать STL.';}
});
$('export-3mf').addEventListener('click',async ()=>{
  try { download(await color3MF(model.exportParts??model.parts,model.exportGroups),filename+'.3mf'); }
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
      stencilMode&&`Изделие: ${$('mode').selectedOptions[0].textContent}. Комплект: ${config.quantity} шт.`,
      stencilMode&&config.mode==='coaster'&&config.holder!=='none'&&`Органайзер на ${config.holderCount} костеров`,
      stencilMode&&[config.artText,config.line2,config.line3].slice(0,Number(config.lines)).filter(Boolean).join(' / '),
      qrMode&&`Крепление: ${$('mount').selectedOptions[0].textContent}`,
      qrMode&&model.cavity&&'Карман NFC Ø'+config.pocket+' мм',
      kind==='qr'&&config.heading&&`Заголовок: ${config.heading}`,
      kind==='qr'&&config.caption&&`Подпись: ${config.caption}`,
      badgeMode&&`Текст: ${[1,2,3].slice(0,Number(config.lines)).map(i=>config['line'+i]).filter(Boolean).join(' / ')}`,
      badgeMode&&`Форма: ${$('shape').selectedOptions[0].textContent}. Крепление: ${$('mount').selectedOptions[0].textContent}`,
      badgeMode&&`Рельеф: ${$('reliefMode').selectedOptions[0].textContent}. Отступ канта: ${config.edgeInset} мм`,
      badgeMode&&`Эмблема: ${$('icon').selectedOptions[0].textContent} (${config.iconColor}). Тираж: ${config.quantity} шт.`,
      photoMode&&style==='light'&&`Литофания, изгиб: ${config.panel==='arc'?config.curve:0}°, толщина: ${config.minThickness}–${config.maxThickness} мм, белый пластик`,
      body&&`Основа: ${body}`,border&&`Кант: ${border}`,ink&&`Символы: ${ink}`,
      kind==='lithophane'&&style==='relief'&&`Слои: ${[config.color1,config.color2,config.color3].slice(0,Number(config.layers)-1).join(', ')}`]
      .filter(Boolean).join('\n');
    await sendCADOrder(details,material,new File([binarySTL(model.orderStl??model.stl)],filename+'.stl',{type:'model/stl'}),(badgeMode||stencilMode)?Number(config.quantity):undefined);
  } catch { feedback.textContent='Не удалось перенести файл. Скачайте STL и приложите его к заявке вручную.'; }
});
linkButton($('share-layout'),feedback,()=>({
  ...fields.values(),...(photoMode?{image:photo.encodeThumbnail(source)}:{}),
  ...(((badgeMode&&$('icon').value==='upload')||(qrMode&&$('useLogo').checked)||(stencilMode&&stencil?.stencilUsesLogo(fields.values())))?{logo:emblemEditor?.linkEmblem(badgeLogo)}:{}),
  ...(stencilMode?{bridges}:{})
}));

const studioPreview=new URLSearchParams(location.search).get('preview')==='1';
if(studioPreview){
  try{
    const {renderLegacyPreview}=await import('./scripts/legacy-preview-presets.js');
    await renderLegacyPreview(kind,await engine,fields.values());
  }catch(error){
    document.body.dataset.previewError=error.message;
    console.error(error);
  }
}else await startEditor();

async function startEditor(){
  try { preview(); }
  catch { $('camera-reset').disabled=true; }

  try {
    if(badgeMode||qrMode||stencilMode) emblemEditor=await import('./chevron-emblems.js?v=badge-plus-1');
    const data=await readConfiguration();
    if(stencilMode&&!data&&new URLSearchParams(location.search).get('mode')==='stencil') $('mode').value='stencil';
    if (data) {
      if (kind==='keychain'&&!data.theme) {
        data.theme='custom';
        if (data.style==='pet') data.petName=data.text;
        if (data.ear==='right') data.ear='left';
        if (data.mark==='none') data.mark='rus';
      }
      if (photoMode&&!data.panel) {
        data.panel=data.style==='light'&&Number(data.curve)?'arc':'stand';
        data.curve=Number(data.curve)||120;
        if (data.relief==='key') data.ear='left';
      }
      if (badgeMode) {
        if (typeof data.text==='string'&&!data.line1) data.line1=data.text;
        if (typeof data.second==='string'&&!data.line2) data.line2=data.second;
        if (data.logo) badgeLogo=emblemEditor.restoreEmblem(data.logo);
        if(data.edgeHeight===undefined&&Number.isFinite(data.raise)) data.edgeHeight=data.raise;
      }
      if(qrMode) {
        if(!data.mount){
          data.mount={desk:'stand',wall:'screws',key:'tag'}[data.style]||'stand';
          if(data.content==='wifi') data.ssid=data.payload;
          if(data.content==='vcard') data.contact=data.payload;
          if(data.security==='WEP') data.security='WPA';
          if(data.nfc) data.pocket='25.5';
          if(Number.isFinite(data.size)) {
            data.width=Math.round(data.size+16);
            data.height=Math.round(data.size+38);
          }
        }
        if(data.logo) badgeLogo=emblemEditor.restoreEmblem(data.logo);
      }
      if(stencilMode){
        if(['4','6'].includes(data.holder)){data.holderCount=data.holder;data.holder='on';}
        if(data.logo) badgeLogo=emblemEditor.restoreEmblem(data.logo);
        bridges=Array.isArray(data.bridges)?data.bridges.slice(0,40).filter(b=>b&&
          Number.isFinite(b.x)&&Number.isFinite(b.y)&&Math.abs(b.x)<160&&Math.abs(b.y)<160&&b.width>=1&&b.width<=3)
          .map(b=>({x:b.x,y:b.y,width:+b.width,vertical:b.vertical===true})):[];
        if(data.tool==='stencil'&&data.values){
          const legacy=data.values;
          data.artText=legacy.label;
          if(legacy.mode==='stencil') { data.mode='stencil';data.height=Number(legacy.height); }
          else { data.mode='coaster';data.size=Math.max(80,Math.min(130,Number(legacy.height)||96));data.shape=legacy.mode==='round'?'circle':'square'; }
        }
      }
      fields.restore(data);
      const restored=photoMode&&photo.decodeThumbnail(data.image);
      if (restored) {
        source=restored;
        photoRasters.clear();
        feedback.textContent='Восстановлена миниатюра из ссылки. Для исходной детализации загрузите оригинал.';
      }
    }
  } catch (error) { feedback.textContent=error.message; }

  try {
    if (!photoMode) {
      const modelSource=kind==='keychain' ? import('./keychain-geometry.js') : null;
      [wasm,keychain]=await Promise.all([engine,modelSource]);
    }
    if (badgeMode) {
      badge=await import('./chevron-geometry.js?v=badge-plus-1');
    }
    if(stencilMode){stencil=await import('./stencil-geometry.js');enableBridges();}
    if(qrMode) [qr,qrExport,qrContent]=await Promise.all([import('./qr-geometry.js?v=qr-assembly-1'),import('./qr-export.js?v=qr-assembly-1'),import('./qr-content.js')]);
    update();
  } catch { show('Не удалось загрузить CAD-движок. Обновите страницу.',true); }
}
