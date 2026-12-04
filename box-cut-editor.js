import * as THREE from 'three';
import {surfaceNames,cutPresets,isFlatCut,usesWidth,cutBounds,cutExtent,cutProfiles,fitCut,wallCoordinate} from './box-cut-shapes.js?v=box-panel-1';

const $ = id => document.getElementById(id);
const svgNS = 'http://www.w3.org/2000/svg';
const GOLD = '#d4af37';
const MIRROR = {front:'back',back:'front',left:'right',right:'left'};
const MAX_GROUPS = 16;

function svg(tag, attributes = {}, text) {
  const node = document.createElementNS(svgNS,tag);
  for (const [key,value] of Object.entries(attributes)) node.setAttribute(key,value);
  if (text) node.textContent = text;
  return node;
}

function populate(select, values) {
  select.replaceChildren(...Object.entries(values).map(([value,label]) => new Option(label,value)));
}

export function mountCutEditor({getParameters,update,render}) {
  const list = $('cuts'), plan = $('cut-plan'), surface = $('cut-surface');
  const preset = $('cut-preset'), snap = $('cut-snap'), feedback = $('cut-feedback');
  const addButton = $('add-cut'), placementButton = $('cut-placement'), viewport = $('viewport');
  let serial = 0, selected, hover, placement = false, drawing, current, canvas, scene, camera, controls;
  let drag, pending, planDrag;
  let outline, wallGuide;
  const raycaster = new THREE.Raycaster();
  populate(surface,surfaceNames);
  populate(preset,Object.fromEntries(Object.entries(cutPresets).map(([id,item])=>[id,item.label])));

  function announce(message, error = false) {
    feedback.textContent = message;
    feedback.toggleAttribute('data-error',error);
  }

  function readRow(row) {
    const cut = {id:row.dataset.cutId,shape:row.dataset.shape,preset:row.dataset.preset};
    for (const field of row.querySelectorAll('[data-cut]')) cut[field.dataset.cut] = field.type === 'number' ? field.valueAsNumber : field.value;
    return cut;
  }
  const rows = () => [...list.children];
  const getCuts = () => rows().map(readRow);
  const rowFor = id => rows().find(row=>row.dataset.cutId === id);
  const shouldSnap = () => snap.checked;

  function writePosition(row,cut) {
    row.querySelector('[data-cut="offset"]').value = cut.offset;
    row.querySelector('[data-cut="z"]').value = cut.z;
  }

  function selectCut(cut) {
    selected = cut.id;
    surface.value = cut.side;
    drawWallGuide();
  }

  function addCut(raw,restoring=false) {
    if (list.children.length >= MAX_GROUPS) {
      announce('В модели может быть до '+MAX_GROUPS+' групп вырезов.',true);
      return;
    }
    const p = getParameters();
    const cut = restoring ? raw : fitCut(p,raw,shouldSnap());
    const b = cutBounds(p,cut.side);
    const [x,y] = cutExtent(cut);
    if (b.right-b.left < 2*x || b.top-b.bottom < 2*y) {
      announce('Вырез не помещается на этой поверхности. Уменьшите размер или шаг.',true);
      return;
    }
    const row = $('cut-template').content.firstElementChild.cloneNode(true);
    row.dataset.cutId = String(++serial);
    row.dataset.shape = cut.shape;
    row.dataset.preset = cut.preset;
    populate(row.querySelector('[data-cut="side"]'),surfaceNames);
    for (const input of row.querySelectorAll('[data-cut]')) input.value = cut[input.dataset.cut];
    row.querySelector('[data-array-settings]').open = cut.m > 1 || cut.n > 1;
    list.append(row);
    selectCut(readRow(row));
    announce('Вырез добавлен. Перетащите его или измените X и Y.');
    update();
    return row;
  }

  function addPreset(side, u = 0, v) {
    const item = cutPresets[preset.value];
    if (item.surface) {
      side = item.surface;
      u = 0;
      v = undefined;
    }
    const b = cutBounds(getParameters(),side);
    return addCut({
      ...item,preset:preset.value,side,offset:u,z:v ?? (b.bottom+b.top)/2,
      n:item.n ?? 1,m:item.m ?? 1,step:item.step ?? 8
    });
  }

  function drawPlan(p) {
    if (!p || ![p.width,p.depth,p.height,p.skin].every(value=>Number.isFinite(value)&&value>0)) return;
    const side = surface.value, flat = isFlatCut(side);
    const w = flat || usesWidth(side) ? p.width : p.depth;
    const h = flat ? p.depth : p.height+p.skin;
    const low = flat ? -h/2 : 0;
    const scale = Math.min(244/w,140/h);
    const left = 150-w*scale/2, bottom = 105+h*scale/2;
    const x = u=>150+u*scale, y = v=>bottom-(v-low)*scale;
    drawing = {scale,bottom,low};
    plan.setAttribute('viewBox','0 0 300 185');
    plan.replaceChildren(svg('rect',{x:left,y:bottom-h*scale,width:w*scale,height:h*scale,
      fill:'#1d2019',stroke:'#9d8a53'}));
    const b = cutBounds(p,side);
    if (b.right>b.left && b.top>b.bottom) plan.append(svg('rect',{
      x:x(b.left),y:y(b.top),width:(b.right-b.left)*scale,height:(b.top-b.bottom)*scale,
      fill:'none',stroke:'#746649','stroke-dasharray':'3 3'
    }));
    const tick = w <= 40 ? 5 : w <= 100 ? 10 : 20;
    for (let u=-Math.floor(w/2/tick)*tick;u<=w/2;u+=tick) {
      plan.append(svg('line',{x1:x(u),x2:x(u),y1:bottom+1,y2:bottom+6,stroke:'#948767'}),
        svg('text',{x:x(u),y:bottom+16,'text-anchor':'middle',fill:'#b9ad90','font-size':8},String(u)));
    }
    for (let v=Math.ceil(low/tick)*tick;v<=low+h;v+=tick) {
      plan.append(svg('line',{x1:left-4,x2:left,y1:y(v),y2:y(v),stroke:'#948767'}),
        svg('text',{x:left-6,y:y(v)+2,'text-anchor':'end',fill:'#b9ad90','font-size':7},String(v)));
    }
    plan.append(svg('text',{x:150,y:18,'text-anchor':'middle',fill:'#dcd4be','font-size':11},surfaceNames[side]+' · '+w+' × '+h+' мм'));
    for (const cut of p.cuts) {
      if (cut.side !== side || !validCut(cut)) continue;
      const group = svg('g',{'data-cut-id':cut.id});
      const path = cutProfiles(cut).map(points => 'M'+points.map(([u,v])=>x(u)+','+y(v)).join('L')+'Z').join(' ');
      group.append(svg('path',{d:path,fill:'#513d1b',stroke:GOLD}));
      group.append(svg('circle',{cx:x(cut.offset),cy:y(cut.z),r:8,fill:cut.id===selected ? GOLD : '#e5c670','fill-opacity':.8}));
      plan.append(group);
    }
  }

  function validCut(cut) {
    return ['width','height','offset','z','n','m','step'].every(key=>Number.isFinite(cut[key])) &&
      cut.n >= 1 && cut.n <= 12 && cut.m >= 1 && cut.m <= 12;
  }

  function updateForm(p) {
    surface.querySelector('[value="lid"]').disabled = p.lid === 'none';
    if (p.lid === 'none' && surface.value === 'lid') surface.value = 'front';
    addButton.disabled = list.children.length >= MAX_GROUPS;
    for (const row of rows()) {
      const cut = readRow(row);
      row.querySelector('[data-cut-title]').textContent = cutPresets[cut.preset].label+
        (cut.n*cut.m>1 ? ' · '+cut.n+'×'+cut.m : '');
      row.querySelector('[data-cut-height]').hidden = ['circle','chamfer'].includes(cut.shape);
      row.querySelector('[data-cut="side"] [value="lid"]').disabled = p.lid === 'none' && cut.side !== 'lid';
    }
    drawPlan(p);
  }

  function planPoint(event) {
    const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(plan.getScreenCTM().inverse());
    return [(point.x-150)/drawing.scale,drawing.low+(drawing.bottom-point.y)/drawing.scale];
  }

  function setPosition(id, u, v) {
    const row = rowFor(id);
    if (!row) return;
    const cut = readRow(row);
    const fitted = fitCut(getParameters(),{...cut,offset:u,z:v},shouldSnap());
    if (cut.offset === fitted.offset && cut.z === fitted.z) return;
    writePosition(row,fitted);
    update();
  }

  addButton.addEventListener('click',()=>addPreset(surface.value));
  surface.addEventListener('change',()=>{drawPlan(getParameters());drawWallGuide();render();});
  list.addEventListener('input',event=>{
    const row = event.target.closest('.cad-cut');
    if (!row) return;
    selectCut(readRow(row));
  });
  list.addEventListener('click',event=>{
    const row = event.target.closest('.cad-cut');
    if (!row) return;
    if (event.target.matches('[data-remove-cut]')) {
      row.remove();selected = undefined;update();
    } else if (event.target.matches('[data-duplicate-cut],[data-mirror-cut]')) {
      const cut = readRow(row);
      const [x,y] = cutExtent(cut);
      const p = getParameters();
      if (event.target.matches('[data-mirror-cut]')) {
        const opposite = MIRROR[cut.side];
        if (!opposite && Math.abs(cut.offset) < .001) {
          announce('Вырез уже на оси симметрии. Смещайте его по X для зеркальной копии.',true);
          return;
        }
        addCut({...cut,side:opposite || cut.side,offset:opposite ? cut.offset : -cut.offset});
      } else {
        const positions = [[2*x+2,0],[-2*x-2,0],[0,2*y+2],[0,-2*y-2]];
        const copy = positions.map(([u,v])=>fitCut(p,{...cut,offset:cut.offset+u,z:cut.z+v},shouldSnap()))
          .find(next=>Math.abs(next.offset-cut.offset)>=2*x+.6 || Math.abs(next.z-cut.z)>=2*y+.6);
        if (copy) addCut(copy);
        else announce('Нет свободного места рядом для копии. Уменьшите вырез или массив.',true);
      }
    }
  });
  plan.addEventListener('pointerdown',event=>{
    const node = event.target.closest('[data-cut-id]');
    if (!node || !drawing || !event.isPrimary) return;
    const cut = readRow(rowFor(node.dataset.cutId));
    const [u,v] = planPoint(event);
    selectCut(cut);
    planDrag = {id:cut.id, pointer:event.pointerId,du:cut.offset-u,dv:cut.z-v};
    plan.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  plan.addEventListener('pointermove',event=>{
    if (planDrag?.pointer !== event.pointerId) return;
    const [u,v] = planPoint(event);
    setPosition(planDrag.id,u+planDrag.du,v+planDrag.dv);
  });
  for (const name of ['pointerup','pointercancel','lostpointercapture']) plan.addEventListener(name,event=>{
    if (planDrag?.pointer === event.pointerId) planDrag = undefined;
  });

  function meshFor(side) {
    if(!current||current.mode==='side'||current.model.assembledParts) return;
    return current.meshes[side==='lid'?current.model.parts.findIndex(part=>part.name==='lid.stl'):0];
  }
  function worldPoint(side,u,v) {
    const mesh = meshFor(side);
    if (!mesh) return;
    if (isFlatCut(side)) {
      const part = current.model.parts[side === 'lid' ? 1 : 0];
      return mesh.localToWorld(new THREE.Vector3(u,v,side==='lid'?Math.min(current.p.skin,part.bounds.max[2])+.07:-.07));
    }
    const normal = wallCoordinate(current.model.outlinePolygons,side,u);
    if (normal === undefined) return;
    const depth = normal+(side === 'front' || side === 'left' ? -.06 : .06);
    return mesh.localToWorld(usesWidth(side)?new THREE.Vector3(u,depth,v):new THREE.Vector3(depth,u,v));
  }
  function normalFor(side) {
    if (isFlatCut(side)) return new THREE.Vector3(0,0,side === 'bottom' ? -1 : 1);
    return usesWidth(side) ? new THREE.Vector3(0,side === 'front' ? -1 : 1,0) :
      new THREE.Vector3(side === 'left' ? -1 : 1,0,0);
  }
  function localUV(point,side) {
    const local=meshFor(side).worldToLocal(point.clone());
    return isFlatCut(side) ? [local.x,local.y] : [usesWidth(side) ? local.x : local.y,local.z];
  }
  function ray(event) {
    const rect = canvas.getBoundingClientRect();
    raycaster.setFromCamera(new THREE.Vector2(
      (event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1
    ),camera);
    return raycaster.ray;
  }
  function hitSolid() {
    return raycaster.intersectObjects(current.meshes,false)[0];
  }

  function hitHandle(hit) {
    let best;
    for (const cut of current.p.cuts) {
      if (!validCut(cut) || !meshFor(cut.side)) continue;
      const n = normalFor(cut.side);
      if (raycaster.ray.direction.dot(n) >= 0) continue;
      const [ex,ey] = cutExtent({...cut,n:1,m:1});
      for (let i=0;i<cut.n;i++) for (let j=0;j<cut.m;j++) {
        const u=cut.offset+(i-(cut.n-1)/2)*cut.step, v=cut.z+(j-(cut.m-1)/2)*cut.step;
        const center = worldPoint(cut.side,u,v);
        if (!center) continue;
        const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n,center);
        const point = raycaster.ray.intersectPlane(plane,new THREE.Vector3());
        if (!point) continue;
        const [pu,pv] = localUV(point,cut.side);
        const distance = raycaster.ray.origin.distanceTo(point);
        if (Math.abs(pu-u)>ex+1 || Math.abs(pv-v)>ey+1 || (hit && distance>hit.distance+1.5) || (best && distance >= best.distance)) continue;
        best = {cut,plane,point,distance};
      }
    }
    return best;
  }

  function drawOutline(id) {
    if (!scene) return;
    if (outline) {
      scene.remove(outline);outline.geometry.dispose();outline.material.dispose();outline = undefined;
    }
    const cut = current?.p.cuts.find(c=>c.id === id);
    if (!cut || !validCut(cut) || !meshFor(cut.side)) {render();return;}
    const points = [];
    for (const polygon of cutProfiles(cut)) for (let i=0;i<polygon.length;i++) {
      const a = worldPoint(cut.side,...polygon[i]), b = worldPoint(cut.side,...polygon[(i+1)%polygon.length]);
      if (a && b) points.push(a,b);
    }
    outline = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({color:GOLD,depthTest:false}));
    outline.renderOrder = 20;
    scene.add(outline);
    render();
  }

  function drawWallGuide(){
    if(!scene) return;
    if(wallGuide){
      scene.remove(wallGuide);
      wallGuide.traverse(object=>{object.geometry?.dispose();object.material?.dispose();});
      wallGuide=undefined;
    }
    const side=surface.value;
    if(!meshFor(side)||$('box-panel-build').hidden) return;
    const {left,right,bottom,top}=cutBounds(current.p,side);
    if(right<=left||top<=bottom) return;
    const lower=[],upper=[];
    for(let i=0;i<=36;i++){
      const u=left+(right-left)*i/36;
      const a=worldPoint(side,u,bottom),b=worldPoint(side,u,top);
      if(a&&b){lower.push(a);upper.push(b);}
    }
    if(lower.length<2) return;
    const vertices=[],segments=[];
    for(let i=1;i<lower.length;i++){
      vertices.push(lower[i-1],lower[i],upper[i],lower[i-1],upper[i],upper[i-1]);
      segments.push(lower[i-1],lower[i],upper[i-1],upper[i]);
    }
    segments.push(lower[0],upper[0],lower.at(-1),upper.at(-1));
    wallGuide=new THREE.Group();
    wallGuide.name='cut-wall-guide';
    const area=new THREE.Mesh(new THREE.BufferGeometry().setFromPoints(vertices),
      new THREE.MeshBasicMaterial({color:GOLD,transparent:true,opacity:.11,depthWrite:false,side:THREE.DoubleSide}));
    const border=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(segments),
      new THREE.LineBasicMaterial({color:GOLD,transparent:true,opacity:.82,depthWrite:false}));
    wallGuide.add(area,border);
    scene.add(wallGuide);
  }
  $('cad-form').addEventListener('box-tab-change',()=>{drawWallGuide();render();});
  function showModel(model,meshes,mode,p) {
    current=model?{model,meshes,mode,p}:undefined;
    drawWallGuide();
    for (const mesh of meshes) mesh.updateMatrixWorld(true);
    drawOutline(drag?.id || hover);
  }
  function setPlacement(enabled) {
    placement = enabled;
    placementButton.setAttribute('aria-pressed',String(enabled));
    viewport.toggleAttribute('data-placement',enabled);
  }
  placementButton.addEventListener('click',()=>{
    setPlacement(!placement);
    if (placement) announce('Кликните по стенке, дну или верхней плоскости крышки.');
  });

  function surfaceAt(hit) {
    const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    if (!meshFor('front')) return;
    if (hit.object === meshFor('lid')) return Math.abs(normal.z)>.7 ? 'lid' : undefined;
    const local = hit.point.clone().sub(hit.object.position);
    if (Math.abs(normal.z)>.7) return local.z <= current.p.skin+.15 ? 'bottom' : undefined;
    const alongX = Math.abs(normal.x)>Math.abs(normal.y);
    const depth = alongX ? local.x : local.y;
    const side = alongX ? (depth<0 ? 'left' : 'right') : (depth<0 ? 'front' : 'back');
    const edge = wallCoordinate(current.model.outlinePolygons,side,alongX ? local.y : local.x);
    return edge !== undefined && Math.abs(edge-depth) <= current.p.wall*1.8+.5 ? side : undefined;
  }

  function attach(renderer,sceneObject,cameraObject,orbit) {
    canvas = renderer.domElement;scene=sceneObject;camera=cameraObject;controls=orbit;
    placementButton.disabled = false;
    canvas.addEventListener('pointerdown',event=>{
      if (!current || current.mode==='side' || current.model.assembledParts || event.button !== 0 || !event.isPrimary) return;
      ray(event);
      const hit = hitSolid();
      const handle = hitHandle(hit);
      if (!handle && (!placement || !hit)) return;
      if (handle) {
        const [u,v] = localUV(handle.point,handle.cut.side);
        drag = {id:handle.cut.id,side:handle.cut.side,plane:handle.plane,du:handle.cut.offset-u,dv:handle.cut.z-v,pointer:event.pointerId};
        selectCut(handle.cut);
        drawPlan(getParameters());
        drawOutline(handle.cut.id);
        viewport.setAttribute('data-cut-drag','');
      } else {
        const side = surfaceAt(hit);
        if (!side) return;
        pending = {side,uv:localUV(hit.point,side),x:event.clientX,y:event.clientY,pointer:event.pointerId};
      }
      controls.enabled = false;
      canvas.setPointerCapture(event.pointerId);
      event.preventDefault();
      event.stopImmediatePropagation();
    },true);
    canvas.addEventListener('pointermove',event=>{
      if (!current) return;
      const pointer = ray(event);
      if (drag?.pointer === event.pointerId) {
        const point = pointer.intersectPlane(drag.plane,new THREE.Vector3());
        if (point) {
          const [u,v] = localUV(point,drag.side);
          setPosition(drag.id,u+drag.du,v+drag.dv);
        }
        return;
      }
      if (pending || event.buttons) return;
      const id = hitHandle(hitSolid())?.cut.id;
      if (id !== hover) {
        hover = id;
        viewport.toggleAttribute('data-cut-hover',Boolean(id));
        drawOutline(id);
      }
    });
    function release(event, place) {
      if (drag?.pointer !== event.pointerId && pending?.pointer !== event.pointerId) return;
      if (place && pending && Math.hypot(event.clientX-pending.x,event.clientY-pending.y)<6) {
        addPreset(pending.side,...pending.uv);
      }
      drag = pending = undefined;
      viewport.removeAttribute('data-cut-drag');
      controls.enabled = true;
      drawOutline(hover);
    }
    canvas.addEventListener('pointerup',event=>release(event,true));
    for (const name of ['pointercancel','lostpointercapture']) canvas.addEventListener(name,event=>release(event,false));
    canvas.addEventListener('pointerleave',()=>{
      if (!drag) {hover=undefined;viewport.removeAttribute('data-cut-hover');drawOutline();}
    });
  }

  return {getCuts,updateForm,showModel,attach,
    restore(cuts) {
      this.clear();
      for (const cut of cuts.slice(0,MAX_GROUPS)) {
        const preset = Object.hasOwn(cutPresets,cut?.preset) && cutPresets[cut.preset];
        if (!preset || !Object.hasOwn(surfaceNames,cut.side)) continue;
        if (!['offset','z','width','height','n','m','step'].every(key=>Number.isFinite(cut[key]))) continue;
        if (cut.n<1 || cut.n>12 || cut.m<1 || cut.m>12 || !Number.isInteger(cut.n) || !Number.isInteger(cut.m)) continue;
        addCut({...cut,shape:preset.shape},true);
      }
    },
    clear() {list.replaceChildren();selected=hover=undefined;}};
}
