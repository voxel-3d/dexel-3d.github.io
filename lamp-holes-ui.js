import * as THREE from 'three';
export function lampHolesUI({canvas,camera,group,mode,architecture,onChange,draw}){
  let enabled=false, start=null, preview=null;
  const panel=document.createElement('fieldset');
  panel.hidden=true;
  const legend=document.createElement('legend'); legend.textContent='Отверстия на деталях'; panel.append(legend);
  const hint=document.createElement('p'); hint.textContent='Выберите поверхность в виде «В сборе». Отверстие появится только там, где совпадают геометрия сборки и печати.';panel.append(hint);
  const list=document.createElement('div');panel.append(list);
  const styleMap=new Map();
  const holes=()=>{
    const s=architecture();
    if(!styleMap.has(s))styleMap.set(s,[]);
    return styleMap.get(s);
  };
  const button=document.createElement('button');button.type='button';button.className='suite-btn';button.textContent='Добавить отверстие';button.setAttribute('aria-pressed','false');
  const view=document.getElementById('workshop-view');
  view.closest('.suite-camera').append(button);
  (document.querySelector('[data-lamp-section=details]')??document.getElementById('settings')).append(panel);
  const ray=new THREE.Raycaster(), cursor=new THREE.Vector2();
  const removePreview=()=>{
    if(!preview)return;
    preview.removeFromParent();preview.geometry.dispose();preview.material.dispose();preview=null;draw();
  };
  const toggle=()=>{
    enabled=!enabled;button.setAttribute('aria-pressed',String(enabled));button.textContent=enabled?'Закончить добавление':'Добавить отверстие';
    panel.hidden=!enabled&&!holes().length;
    if(!enabled)removePreview();
  };
  button.addEventListener('click',()=>{
    if(view.value!=='assembly'){view.value='assembly';view.dispatchEvent(new Event('change'));}
    toggle();
    if(enabled)document.querySelector('[data-lamp-section=details]')?.dispatchEvent(new Event('lamp-show-details',{bubbles:true}));
  });
  const point=e=>{
    if(!enabled||mode()!=='assembly')return;
    const b=canvas.getBoundingClientRect();
    cursor.set(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height);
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
        s.value=String(h[key]);s.addEventListener('change',()=>{h[key]=key==='blind'?s.value==='true':s.value;render();onChange();});addField(name,s);
      }
      function number(name,key,min,max,step=.1){
        const n=document.createElement('input');Object.assign(n,{type:'number',min,max,step,value:h[key]});
        n.addEventListener('change',()=>{n.value=h[key]=Number.isFinite(n.valueAsNumber)?Math.min(max,Math.max(min,n.valueAsNumber)):h[key];onChange();});addField(name,n);
      }
      select('Форма','shape',[['Круглая','circle'],['Прямоугольная','rect']]);
      number(h.shape==='rect'?'Ширина, мм':'Диаметр, мм','width',2,30);
      if(h.shape==='rect'){number('Высота, мм','height',2,30);number('Угол, °','angle',-180,180,1);}
      select('Глубина','blind',[['Сквозное через стенку','false'],['Глухое','true']]);
      if(h.blind)number('Глубина реза, мм','depth',.3,40);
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
      preview=new THREE.Mesh(new THREE.CylinderGeometry(2.5,2.5,6,40).rotateX(Math.PI/2).translate(0,0,-2.8),new THREE.MeshBasicMaterial({color:0xfd7f40,opacity:.65,transparent:true,side:THREE.DoubleSide}));
      group.parent.add(preview);
    }
    const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    preview.position.copy(hit.point).addScaledVector(normal,.08);
    preview.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),normal);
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
    holes().push({name:hit.object.name,point:p.toArray(),normal:n.toArray(),tangent:tangent.toArray(),offsetX:0,offsetY:0,shape:'circle',width:5,height:4,angle:0,depth:6,blind:false});
    removePreview();render();onChange();
  });
  return {button,active:()=>enabled,holes:()=>holes().map(h=>{
    const tangent=new THREE.Vector3(...h.tangent);
    const bitangent=new THREE.Vector3(...h.normal).cross(tangent);
    const p=new THREE.Vector3(...h.point).addScaledVector(tangent,h.offsetX).addScaledVector(bitangent,h.offsetY);
    return {...h,point:p.toArray()};
  }),render};
}
