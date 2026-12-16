import * as THREE from 'three';
import * as lampHolesSolid from './lamp-holes-solid.js?v=rigid-1';
export function lampHolesUI({canvas,camera,group,mode,architecture,onChange,draw}){
  let enabled=false, start=null, preview=null;
  const shapes=[['Круглое отверстие','circle'],['Прямоугольный вырез','rect']];
  if(lampHolesSolid.perforationSpots)shapes.push(['Перфорация сеткой','grid']);
  const draft={shape:'circle',width:5,height:4,rows:3,cols:3,pitch:6,angle:0,depth:6,blind:false};
  const panel=document.createElement('fieldset');
  panel.hidden=true;
  const legend=document.createElement('legend'); legend.textContent='Отверстия на деталях'; panel.append(legend);
  const hint=document.createElement('p');
  hint.textContent='Выберите форму в верхней панели и кликните по детали. Для сетки выбирайте широкую, ровную поверхность.';
  const draftFields=document.createElement('div');
  panel.append(hint,draftFields);
  const list=document.createElement('div');panel.append(list);
  const styleMap=new Map();
  const holes=()=>{
    const s=architecture();
    if(!styleMap.has(s))styleMap.set(s,[]);
    return styleMap.get(s);
  };
  const button=document.createElement('button');button.type='button';button.className='suite-btn';button.textContent='Добавить отверстие';button.setAttribute('aria-pressed','false');
  const view=document.getElementById('workshop-view');
  const shapeLabel=document.createElement('label');
  shapeLabel.textContent='Форма выреза ';
  const shapeSelect=document.createElement('select');
  shapes.forEach(([text,value])=>shapeSelect.add(new Option(text,value)));
  shapeLabel.hidden=true;
  shapeLabel.append(shapeSelect);
  view.closest('.suite-camera').append(button,shapeLabel);
  (document.querySelector('[data-lamp-section=details]')??document.getElementById('settings')).append(panel);
  const ray=new THREE.Raycaster(), cursor=new THREE.Vector2();
  const removePreview=()=>{
    if(!preview)return;
    const assets=new Set();
    preview.traverse(child=>{if(child.isMesh){assets.add(child.geometry);assets.add(child.material);}});
    preview.removeFromParent();preview=null;for(const asset of assets)asset.dispose();draw();
  };
  const toggle=()=>{
    enabled=!enabled;button.setAttribute('aria-pressed',String(enabled));button.textContent=enabled?'Закончить добавление':'Добавить отверстие';
    shapeLabel.hidden=!enabled;
    renderDraft();
    panel.hidden=!enabled&&!holes().length;
    if(!enabled)removePreview();
  };
  button.addEventListener('click',()=>{
    if(view.value!=='assembly'){view.value='assembly';view.dispatchEvent(new Event('change'));}
    toggle();
    if(enabled)document.querySelector('[data-lamp-section=details]')?.dispatchEvent(new Event('lamp-show-details',{bubbles:true}));
  });
  shapeSelect.addEventListener('change',()=>{
    draft.shape=shapeSelect.value;
    draft.width=draft.shape==='grid'?3:Math.max(2,draft.width);
    draft.angle=0;
    removePreview();
    renderDraft();
  });
  function renderDraft(){
    draftFields.replaceChildren();
    draftFields.hidden=!enabled;
    if(!enabled)return;
    const integer=draft.shape==='grid';
    const dims=draft.shape==='rect'?[['Ширина','width',2,30,.1],['Высота','height',2,30,.1]]:
      [['Диаметр','width',2,integer?12:30,.1]];
    if(integer)dims.push(['Ряды','rows',1,5,1],['Столбцы','cols',1,5,1],['Шаг центров','pitch',draft.width+1,25,.1],['Поворот, °','angle',-180,180,1]);
    for(const [name,key,min,max,step] of dims){
      const label=document.createElement('label');label.textContent=name+(step===.1?', мм':'');
      const input=document.createElement('input');Object.assign(input,{type:'number',min,max,step,value:Math.max(min,draft[key])});
      input.addEventListener('change',()=>{
        if(Number.isFinite(input.valueAsNumber))draft[key]=Math.max(min,Math.min(max,integer&&step===1?Math.round(input.valueAsNumber):input.valueAsNumber));
        if(integer)draft.pitch=Math.max(draft.width+1,draft.pitch);
        removePreview();
        renderDraft();
      });label.append(input);draftFields.append(label);
    }
  }
  const point=e=>{
    if(!enabled||mode()!=='assembly')return;
    const b=canvas.getBoundingClientRect();
    cursor.set(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height);
    camera.updateMatrixWorld(true);group.updateMatrixWorld(true);
    ray.setFromCamera(cursor,camera);
    return ray.intersectObjects(group.children.filter(p=>p.visible&&p.isMesh&&p.name&&p!==preview),false)[0];
  };
  function render(){
    list.replaceChildren();panel.hidden=!enabled&&!holes().length;
    for(const h of holes()){
      const row=document.createElement('fieldset');
      const l=document.createElement('legend');l.textContent=h.name;row.append(l);
      const addField=(name,input)=>{
        const label=document.createElement('label');
        label.textContent=name;label.append(input);row.append(label);
      };
      function select(name,key,options){
        const s=document.createElement('select');
        for(const [text,value] of options)s.add(new Option(text,value));
        s.value=String(h[key]);s.addEventListener('change',()=>{h[key]=key==='blind'?s.value==='true':s.value;if(h.shape==='grid'){h.width=Math.min(12,h.width);h.pitch=Math.max(h.width+1,h.pitch??6);}render();onChange();});addField(name,s);
      }
      function number(name,key,min,max,step=.1){
        const n=document.createElement('input');Object.assign(n,{type:'number',min,max,step,value:h[key]});
        n.addEventListener('change',()=>{n.value=h[key]=Number.isFinite(n.valueAsNumber)?Math.min(max,Math.max(min,step===1?Math.round(n.valueAsNumber):n.valueAsNumber)):h[key];if(h.shape==='grid'&&key==='width'){h.pitch=Math.max(h.width+1,h.pitch);render();}onChange();});addField(name,n);
      }
      select('Форма','shape',shapes);
      const grid=h.shape==='grid';
      number(h.shape==='rect'?'Ширина, мм':'Диаметр, мм','width',2,grid?12:30);
      if(h.shape==='rect')number('Высота, мм','height',2,30);
      if(h.shape==='rect'||grid)number('Угол, °','angle',-180,180,1);
      if(grid){
        number('Ряды','rows',1,5,1);number('Столбцы','cols',1,5,1);number('Шаг центров, мм','pitch',h.width+1,25);
      }else{
        select('Глубина','blind',[['Сквозное через стенку','false'],['Глухое','true']]);
        if(h.blind)number('Глубина реза, мм','depth',.3,40);
      }
      number('Смещение по грани X, мм','offsetX',-100,100);
      number('Смещение по грани Y, мм','offsetY',-100,100);
      for(const [label,action] of [['Дублировать',()=>holes().push({...h,point:[h.point[0]+h.tangent[0]*h.width*1.3,h.point[1]+h.tangent[1]*h.width*1.3,h.point[2]+h.tangent[2]*h.width*1.3]})],['Удалить',()=>holes().splice(holes().indexOf(h),1)]]){
        const b=document.createElement('button');b.type='button';b.textContent=label;b.className='suite-btn';row.append(b);
        b.addEventListener('click',()=>{action();render();onChange();});
      }
      list.append(row);
    }
  }
  canvas.addEventListener('pointermove',e=>{
    if(start&&Math.hypot(e.clientX-start[0],e.clientY-start[1])>5){removePreview();return;}
    const hit=point(e);if(!hit){removePreview();return;}
    if(!preview){
      preview=new THREE.Group();
      const depth=2.2,geometry=draft.shape==='rect'
        ?new THREE.BoxGeometry(draft.width,draft.height,depth)
        :new THREE.CylinderGeometry(draft.width/2,draft.width/2,depth,32).rotateX(Math.PI/2);
      const material=new THREE.MeshBasicMaterial({color:0xfd7f40,opacity:.65,transparent:true});
      const spots=draft.shape==='grid'?lampHolesSolid.perforationSpots(draft):[[0,0]];
      for(const [x,y] of spots){
        const glyph=new THREE.Mesh(geometry,material);
        glyph.position.set(x,y,-depth/2+.24);
        preview.add(glyph);
      }
      group.parent.add(preview);
    }
    const local=hit.face.normal.clone().normalize();
    const tangent=(Math.abs(local.z)<.9?new THREE.Vector3(0,0,1):new THREE.Vector3(0,1,0)).cross(local).normalize();
    const normal=local.transformDirection(hit.object.matrixWorld);
    tangent.transformDirection(hit.object.matrixWorld);
    const bitangent=normal.clone().cross(tangent);
    preview.position.copy(hit.point);
    preview.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(tangent,bitangent,normal));
    draw();
  });
  canvas.addEventListener('pointerleave',removePreview);
  canvas.addEventListener('pointercancel',()=>{start=null;removePreview();});
  canvas.addEventListener('pointerdown',e=>{start=enabled&&e.button===0?[e.clientX,e.clientY]:null;});
  canvas.addEventListener('pointerup',e=>{
    const clicked=start&&Math.hypot(e.clientX-start[0],e.clientY-start[1])<=5;
    start=null;if(!clicked)return;
    const hit=point(e);if(!hit)return;
    const n=hit.face.normal.clone().normalize(), p=hit.object.worldToLocal(hit.point.clone());
    const reference=Math.abs(n.z)<.9?new THREE.Vector3(0,0,1):new THREE.Vector3(0,1,0);
    const tangent=reference.cross(n).normalize();
    if(e.altKey){
      const bitangent=n.clone().cross(tangent);
      for(const axis of [tangent,bitangent]){
        const v=p.dot(axis);p.addScaledVector(axis,Math.round(v)-v);
      }
    }
    holes().push({name:hit.object.name,point:p.toArray(),normal:n.toArray(),tangent:tangent.toArray(),offsetX:0,offsetY:0,...draft});
    removePreview();render();onChange();
  });
  return {button,active:()=>enabled,holes:()=>holes().map(h=>{
    const tangent=new THREE.Vector3(...h.tangent);
    const bitangent=new THREE.Vector3(...h.normal).cross(tangent);
    const p=new THREE.Vector3(...h.point).addScaledVector(tangent,h.offsetX).addScaledVector(bitangent,h.offsetY);
    return {...h,point:p.toArray()};
  }),render};
}
