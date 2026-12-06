import {renderWhileVisible,viewportPixelRatio} from './cad-render-lifecycle.js';
import {supportStatus} from './cad-print-check.js';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {engine} from './cad-geometry.js';
import {buildSign,makeLetterLayout} from './sign-geometry.js';
import {binarySTL,color3MF,download} from './cad-export.js';
import {sendCADOrder} from './cad-order.js?v=sign-1';

const $=id=>document.getElementById(id);
const form=$('sign-settings'), order=$('sign-order'), host=$('sign-scene');
const status=$('sign-status'), feedback=$('sign-feedback');
const view=$('sign-view'), partSelect=$('sign-part');
const numbers=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
const dimensions=size=>size.map(value=>numbers.format(value)).join(' × ')+' мм';
const density={PETG:1.27,PLA:1.24,ABS:1.04};
let renderer, camera, controls, scene, group, grid, dimension, visibleBounds;
let result, modelParams, initialized=false, revision=0, timer, busy=false;

function stepper(name,label,min,max,step,value){
  const target=form.querySelector('[data-stepper="'+name+'"]');
  target.innerHTML='<label class="sign-range-label" for="sign-'+name+'"></label><div class="sign-step"></div>';
  const reading=document.createElement('output');
  reading.htmlFor='sign-'+name;
  target.querySelector('label').append(label,reading);
  const input=document.createElement('input');
  Object.assign(input,{id:'sign-'+name,name,type:'range',min,max,step,value});
  const controls=target.querySelector('.sign-step');
  for(const [delta,text,title] of [[-1,'−','Уменьшить'],[1,'+','Увеличить']]){
    if(delta===1) controls.append(input);
    const button=document.createElement('button');
    button.type='button';
    button.className='suite-btn';
    button.textContent=text;
    button.setAttribute('aria-label',title+' '+(name==='height'?'высоту букв':'расстояние между буквами'));
    button.addEventListener('click',()=>{
      if(delta>0) input.stepUp(); else input.stepDown();
      input.dispatchEvent(new Event('input',{bubbles:true}));
    });
    controls.append(button);
  }
  const sync=()=>reading.textContent=numbers.format(input.valueAsNumber)+' мм';
  input.addEventListener('input',sync);
  sync();
}
stepper('height','Высота букв',12,500,1,65);
stepper('spacing','Расстояние между буквами',0.4,40,0.2,3);

const draw=renderWhileVisible(()=>{
  if(renderer) renderer.render(scene,camera);
});
function makeScene(){
  renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(viewportPixelRatio());
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  host.prepend(renderer.domElement);
  scene=new THREE.Scene();
  scene.background=new THREE.Color('#111317');
  camera=new THREE.PerspectiveCamera(42,1,.1,220000);
  camera.up.set(0,0,1);
  camera.position.set(145,-190,175);
  controls=new OrbitControls(camera,renderer.domElement);
  controls.addEventListener('change',draw);
  scene.add(new THREE.HemisphereLight('#fff4df','#4b4d57',2.4));
  const key=new THREE.DirectionalLight('#fff1da',2.5);
  key.position.set(-80,-150,240);
  scene.add(key);
  group=new THREE.Group();
  scene.add(group);
  new ResizeObserver(()=>{
    if(!host.clientWidth||!host.clientHeight) return;
    camera.aspect=host.clientWidth/host.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(host.clientWidth,host.clientHeight,false);
    draw();
  }).observe(host);
}

function resetView(){
  if(!visibleBounds||!camera) return;
  const center=visibleBounds.getCenter(new THREE.Vector3());
  const size=visibleBounds.getSize(new THREE.Vector3());
  const aspect=(host.clientWidth||1)/(host.clientHeight||1);
  const halfAngle=THREE.MathUtils.degToRad(camera.fov/2);
  const distance=Math.max(size.x/Math.min(aspect,1.8),size.y+size.z)/(2*Math.tan(halfAngle))*1.36;
  controls.target.copy(center);
  camera.position.copy(center).add(new THREE.Vector3(.26,-.64,1).normalize().multiplyScalar(distance));
  controls.update();
  draw();
}

function lengthText(value){
  if(value>=1000) return numbers.format(value/1000)+' м';
  return value>=100?numbers.format(value/10)+' см':numbers.format(value)+' мм';
}

function renderModel(){
  if(!result) return;
  const print=view.value==='print';
  const page=result.printable[Number(partSelect.value)]??result.printable[0];
  const parts=print?page.materials:result.assembly;
  const box=new THREE.Box3();
  if(group){
    for(const mesh of group.children){mesh.geometry.dispose();mesh.material.dispose();}
    group.clear();
  }
  for(const part of parts){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(part.positions,3));
    geometry.computeBoundingBox();
    box.union(geometry.boundingBox);
    if(!group){geometry.dispose();continue;}
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:part.color,roughness:.65})));
  }
  visibleBounds=box;
  const width=box.max.x-box.min.x;
  $('sign-dimension').style.visibility='visible';
  $('sign-width').textContent=lengthText(width);
  if(!group) return;
  if(grid){scene.remove(grid);grid.geometry.dispose();grid.material.dispose();}
  grid=new THREE.GridHelper(modelParams.bed,Math.round(modelParams.bed/10),'#8f7744','#373941');
  grid.rotation.x=Math.PI/2;
  grid.position.z=-.12;
  grid.visible=print||width<=modelParams.bed;
  scene.add(grid);
  if(dimension){scene.remove(dimension);dimension.geometry.dispose();dimension.material.dispose();}
  const offset=Math.max(2,width*.028), y=box.min.y-offset, z=box.min.z+.15, a=box.min.x, b=box.max.x;
  const line=new THREE.BufferGeometry();
  line.setAttribute('position',new THREE.Float32BufferAttribute([
    a,y,z,b,y,z,a,y-offset/2,z,a,y+offset/2,z,b,y-offset/2,z,b,y+offset/2,z
  ],3));
  dimension=new THREE.LineSegments(line,new THREE.LineBasicMaterial({color:'#d4af37'}));
  scene.add(dimension);
  if(!initialized){resetView();initialized=true;}
  else draw();
}

function setDownloadState(){
  $('sign-export').disabled=busy||!result;
  $('sign-submit').disabled=busy||!result;
}

function updateEstimate(){
  if(!result){$('sign-estimate').textContent=''; return null;}
  const material=order.elements.material.value;
  const grams=result.volume*density[material]/1000;
  const price=Math.max(200,Math.ceil(grams*1.7/10)*10);
  $('sign-estimate').textContent='≈ '+numbers.format(grams)+' г · ориентир '+numbers.format(price)+' ₽ без доставки';
  return {material,grams,price};
}

function update(){
  const version=++revision;
  clearTimeout(timer);
  result=null;
  setDownloadState();
  $('sign-fit').textContent='';
  updateEstimate();
  const data=Object.fromEntries(new FormData(form));
  for(const text of form.querySelectorAll('.sign-font-sample')) text.textContent=data.text.trim()||'DEXEL 3D';
  if(!form.checkValidity()){
    status.textContent='Заполните надпись и проверьте диапазоны размеров.';
    status.dataset.error='';
    return;
  }
  timer=setTimeout(async ()=>{
    try{
      const p=Object.fromEntries(Object.entries(data).map(([name,value])=>[
        name,form.elements[name]?.type==='number'||['height','spacing','bed'].includes(name)?Number(value):value
      ]));
      const [wasm,layout]=await Promise.all([engine,makeLetterLayout(p)]);
      if(version!==revision) return;
      const next=buildSign(wasm,p,layout);
      if(!next.printable.length) throw new Error('В макете нет деталей для печати.');
      result=next;
      modelParams=p;
      const previous=Number(partSelect.value);
      partSelect.replaceChildren(...next.printable.map((part,index)=>{
        return new Option(part.name+' · '+numbers.format(part.width)+' × '+numbers.format(part.height)+' мм',index);
      }));
      partSelect.value=String(Math.min(previous,next.printable.length-1));
      $('sign-part-field').hidden=view.value!=='print';
      renderModel();
      delete status.dataset.error;
      status.textContent=dimensions(next.size)+' · '+next.segmentCount+' сегм. · '+next.printable.length+' печатных деталей'+
        ' · '+supportStatus(next.printable.map(part=>part.stl))+(next.notes.length?' · '+next.notes.join(' '):'')+(renderer?'':' · 3D-просмотр недоступен');
      $('sign-fit').textContent=layout.ratio<.999
        ? 'Автоподгонка: вся надпись уменьшена до '+numbers.format(layout.ratio*100)+' %. Высота по контуру '+numbers.format(layout.height)+' мм.'
        : 'Высота надписи по контуру: '+numbers.format(layout.height)+' мм.';
      updateEstimate();
    }catch(error){
      if(version!==revision) return;
      result=null;
      status.textContent=error.message;
      status.dataset.error='';
    }
    setDownloadState();
  },110);
}

function makeGuide(p,model){
  return [
    'DEXEL 3D · Памятка по печати',p.text,'Габариты сборки: '+dimensions(model.size),
    'Детали в STL и 3MF указаны в миллиметрах. 3MF сохраняет цвета.',
    'Каждая деталь расположена на Z = 0. Откройте один STL или 3MF на одну печать и проверьте первый слой, свесы и мелкие штрихи в слайсере.',
    'Тонкие штрихи, засечки и мелкие отверстия требуют проверки под диаметр сопла.',
    'Подложку и крышку печатайте раздельно. Посадочный зазор на сторону: '+p.fit+' мм.',
    'Если вывеска разделена по столу, совместите сегменты по 3D-макету и соедините по шву. Мелкие островки букв («ё», «i») печатаются отдельно.',
    'Для подсветки: примеряйте LED-ленту и ввод провода до установки крышки. Рассеиватель печатайте полупрозрачным пластиком.',
    ...model.notes
  ].join('\n');
}

$('sign-export').addEventListener('click',async ()=>{
  if(!result||busy) return;
  busy=true;
  const model=result, params=modelParams;
  setDownloadState();
  feedback.textContent='Готовим архив…';
  try{
    const zip=new window.JSZip();
    for(const {slug,stl,materials} of model.printable){
      zip.file('STL/'+slug+'.stl',await binarySTL([stl]).arrayBuffer());
      zip.file('3MF/'+slug+'.3mf',await (await color3MF(materials)).arrayBuffer());
    }
    zip.file('Памятка.txt',makeGuide(params,model));
    download(await zip.generateAsync({type:'blob',compression:'DEFLATE'}),'dexel-letters.zip');
    feedback.textContent='Архив готов.';
  }catch{feedback.textContent='Не удалось создать архив. Попробуйте ещё раз.';}
  finally{busy=false;setDownloadState();}
});

order.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!result||busy) return;
  const contact=order.elements.contact.value.trim();
  if(!contact){order.elements.contact.value=''; order.reportValidity();return;}
  const {material,grams,price}=updateEstimate();
  const p=modelParams;
  const description=[
    'Макет генератора букв DEXEL 3D: «'+p.text+'»',
    'Тип: '+form.elements.product.selectedOptions[0].textContent+' · шрифт '+p.font,
    'Габариты сборки: '+dimensions(result.size)+' · высота букв по настройке '+p.height+' мм · зазор '+p.spacing+' мм',
    'Подложка '+p.base+' мм, крышка '+form.elements.cap.selectedOptions[0].textContent+
      ' ('+p.top+' мм), крепление: '+form.elements.mount.selectedOptions[0].textContent,
    'Цвета: '+p.body+' / '+p.face+' · '+(p.led==='strip'?'под LED':'без подсветки'),
    result.segmentCount+' сегм., стол '+p.bed+' мм · '+material+' ≈ '+numbers.format(grams)+' г',
    'Ориентир '+numbers.format(price)+' ₽ без доставки. Итог после проверки.'
  ].join('\n');
  busy=true;
  setDownloadState();
  try{
    // Attach the separable print solids rather than overlapping assembled parts.
    let x=0,y=0,row=0;
    const plate=result.printable.map(({stl,width,height})=>{
      if(x&&x+width>400){x=0;y+=row+6;row=0;}
      const positions=stl.positions.slice();
      for(let i=0;i<positions.length;i+=3){positions[i]+=x+width/2;positions[i+1]+=y+height/2;}
      x+=width+6;
      row=Math.max(row,height);
      return {...stl,positions};
    });
    const file=new File([binarySTL(plate)],'dexel-letters.stl',{type:'model/stl'});
    await sendCADOrder(description,material,file,1,contact);
  }catch{
    feedback.textContent='Не удалось перенести макет в заявку. Попробуйте ещё раз.';
    busy=false;
    setDownloadState();
  }
});

const signPresets={
  case:{product:'letters',wall:'rim',cap:'overlap',led:'none'},
  light:{product:'letters',wall:'step',cap:'diffuser',led:'strip'},
  plaque:{product:'plaque',wall:'solid',cap:'flush',led:'none'}
};
for(const button of form.querySelectorAll('[data-sign-preset]')) button.addEventListener('click',()=>{
  for(const [key,value] of Object.entries(signPresets[button.dataset.signPreset])) form.elements[key].value=value;
  update();
});
view.addEventListener('change',()=>{
  $('sign-part-field').hidden=view.value!=='print';
  renderModel();
});
partSelect.addEventListener('change',renderModel);
$('sign-reset').addEventListener('click',resetView);
form.addEventListener('input',update);
form.addEventListener('submit',event=>event.preventDefault());
order.elements.material.addEventListener('change',updateEstimate);
if(new URLSearchParams(location.search).get('preview')==='1'){
  try{
    const {renderLegacyPreview}=await import('./scripts/legacy-preview-presets.js');
    await renderLegacyPreview('sign',await engine,{});
  }catch(error){
    document.body.dataset.previewError=error.message;
    console.error(error);
  }
}else{
  try{makeScene();}catch{renderer=null;scene=null;group=null;}
  update();
}
