import {setupTailoredAccessories} from './lamp-tailored-ui.js?v=1';
import {isSilhouette} from './lamp-silhouettes.js';
import {accessoryKinds} from './lamp-accessories.js?v=annex-1';
import {resolveGrille} from './lamp-grilles.js';
import {wallCells,wallTemplateImage} from './lamp-wall-editor.js';

function node(tag,text){
  const element=document.createElement(tag);
  if(text)element.textContent=text;
  return element;
}

function section(title){
  const fieldset=node('fieldset');
  fieldset.append(node('legend',title));
  return fieldset;
}

function action(title,run){
  const button=node('button',title);
  button.type='button';
  button.className='suite-btn';
  button.onclick=run;
  return button;
}

function select(values,value){
  const input=node('select');
  for(const [key,title] of Object.entries(values))input.add(new Option(title,key));
  input.value=value;
  return input;
}

function number(value,min,max,step=1){
  const input=node('input');
  Object.assign(input,{type:'number',value,min,max,step});
  return input;
}

function toggle(value){
  const input=node('input');
  Object.assign(input,{type:'checkbox',checked:value});
  return input;
}

function field(title,input,parent){
  const label=node('label');
  label.append(node('span',title),input);
  if(input.type==='checkbox')label.className='workshop-check';
  parent.append(label);
  return input;
}

function row(parent){
  const container=node('div');
  container.className='lamp-custom-grid';
  parent.append(container);
  return container;
}

function numeric(input,fallback){
  if(!Number.isFinite(input.valueAsNumber))return fallback;
  return Math.min(Number(input.max),Math.max(Number(input.min),input.valueAsNumber));
}

function wallEditor(form,onUpdate){
  const panel=section('Корпус и стены');
  const mode=field('Рисунок стен',select({preset:'Готовые узоры',manual:'Ручной рисунок'},'preset'),panel);
  mode.id='wall-mode';
  const area=node('output');
  area.id='wall-light-area';
  panel.append(area);
  const controls=node('div');
  panel.append(controls);
  const sizes=row(controls);
  const nx=field('Столбцы',number(4,3,10),sizes);
  const ny=field('Строки',number(6,4,12),sizes);
  const thickness=field('Толщина узора, мм',number(1.6,1.2,4,.1),sizes);
  const scope=field('Применить к',select({all:'Все грани одинаково',face:'Выбранная грань'},'all'),controls);
  const face=field('Редактируемая грань',select({0:'Грань 1'},'0'),controls);
  const tools=row(controls);
  const pattern=field('Декор кисти',select({grid:'Решётка',vertical:'Вертикаль',horizontal:'Горизонталь',diagonal:'Диагональ',arch:'Арка'},'grid'),controls);
  const board=node('div');
  board.className='lamp-wall-board';
  const grid=node('div');
  grid.className='lamp-wall-grid';
  grid.setAttribute('role','group');
  grid.setAttribute('aria-label','Ячейки рисунка стены');
  const overlay=node('div');
  overlay.className='lamp-wall-strip-overlay';
  overlay.setAttribute('aria-hidden','true');
  board.append(grid,overlay);
  controls.append(board);
  const actions=row(controls);
  const copy=action('Перенести текущий шаблон в сетку',importTemplate);
  panel.append(copy);
  controls.append(node('h3','Полосы и стойки'));
  const lineActions=row(controls);
  const stripList=node('div');
  stripList.className='lamp-strip-list';
  controls.append(stripList);
  const presets=row(controls);
  const flatHint='Печатайте матовую вставку гладкой стороной вниз. Тогда клетки и полосы опираются на неё по всей длине.';
  const hint=node('p',flatHint);
  hint.className='lamp-wall-hint';
  controls.append(hint);
  const state={cols:4,rows:6,faces:[Array(24).fill('window')],strips:[[]],templates:[]};
  let active=0,available=0,params,brush='solid',drag;

  function index(){return scope.value==='all'?0:active;}
  function cells(){return state.faces[index()]??=(state.faces[0].slice());}
  function strips(){return state.strips[index()]??=state.strips[0].map(strip=>({...strip}));}
  function template(){
    return index() in state.templates?state.templates[index()]:state.templates[0];
  }

  function paint(button,i,value){
    const [title,symbol]=wallCells[value];
    button.dataset.cell=value;
    button.textContent=symbol;
    button.setAttribute('aria-label','Ячейка '+(i+1)+' · '+title);
  }

  const brushButtons=new Map();
  for(const [key,title] of Object.entries({window:'Окно',solid:'Перемычка',pattern:'Узор',eraser:'Ластик'})){
    const button=action(title,()=>{brush=key;drawBrush();});
    button.dataset.brush=key;
    brushButtons.set(key,button);
    tools.append(button);
  }
  function drawBrush(){
    for(const [key,button] of brushButtons)button.setAttribute('aria-pressed',String(brush===key));
    pattern.closest('label').hidden=brush!=='pattern';
  }
  function brushValue(){return brush==='pattern'?pattern.value:brush==='eraser'?'window':brush;}

  function draw(){
    const imported=template();
    const w=Math.max(16,(params?.waist||80)*Math.tan(Math.PI/(params?.sides||4))*.8);
    const h=params?.height||120;
    grid.style.setProperty('--wall-columns',state.cols);
    grid.style.setProperty('--wall-rows',state.rows);
    grid.style.setProperty('--imported-wall',imported?wallTemplateImage(imported,w,h):'none');
    grid.replaceChildren();
    cells().forEach((value,i)=>{
      const button=action('',()=>{
        const next=brushValue();
        apply(i,cells()[i]===next?'window':next);
        onUpdate();
      });
      // Pointer gestures are handled by the grid. Leave keyboard activation native.
      const activate=button.onclick;
      button.onclick=event=>{if(event.detail===0)activate();};
      button.dataset.index=i;
      button.style.setProperty('--tile-x',100*(i%state.cols)/(state.cols-1)+'%');
      button.style.setProperty('--tile-y',100*Math.floor(i/state.cols)/(state.rows-1)+'%');
      paint(button,i,value);
      grid.append(button);
    });
  }

  function apply(i,value){
    cells()[i]=value;
    paint(grid.children[i],i,value);
  }

  function tileAt(event){
    const tile=document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-index]');
    return tile?.parentElement===grid?Number(tile.dataset.index):null;
  }
  grid.addEventListener('pointerdown',event=>{
    if(drag||!event.isPrimary||event.button!==0)return;
    const i=tileAt(event);
    if(i===null)return;
    const value=brushValue();
    drag={id:event.pointerId,last:i,value,original:cells()[i]};
    grid.children[i].focus({preventScroll:true});
    grid.setPointerCapture(event.pointerId);
    apply(i,drag.original===value?'window':value);
    onUpdate();
  });
  grid.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId)return;
    const next=tileAt(event);
    if(next===null||next===drag.last)return;
    const x=drag.last%state.cols,y=Math.floor(drag.last/state.cols);
    const dx=next%state.cols-x,dy=Math.floor(next/state.cols)-y;
    const steps=Math.max(Math.abs(dx),Math.abs(dy));
    for(let i=0;i<=steps;i++){
      const index=(y+Math.round(dy*i/steps))*state.cols+x+Math.round(dx*i/steps);
      apply(index,drag.value);
    }
    drag.last=next;
    onUpdate();
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture']){
    grid.addEventListener(event,e=>{if(drag?.id===e.pointerId)drag=null;});
  }

  function resize(){
    const cols=Math.round(numeric(nx,state.cols)),rows=Math.round(numeric(ny,state.rows));
    state.faces=state.faces.map(previous=>Array.from({length:cols*rows},(_,i)=>{
      const x=i%cols,y=Math.floor(i/cols);
      return x<state.cols&&y<state.rows?previous[y*state.cols+x]:'window';
    }));
    Object.assign(state,{cols,rows});
    nx.value=cols;
    ny.value=rows;
    draw();
    onUpdate();
  }

  const line=(axis,position,width=1.6)=>({axis,position,width});
  const axisName={vertical:'Вертикальная стойка',horizontal:'Горизонтальная полоса'};

  function drawOverlay(){
    const h=params?.height||120;
    const w=Math.max(16,(params?.waist||80)*Math.tan(Math.PI/(params?.sides||4))*.8);
    const bands=strips();
    hint.textContent=flatHint+(bands.some(strip=>strip.axis==='horizontal')||cells().some(cell=>cell==='horizontal')
      ?' При вертикальной печати длинные горизонтальные участки могут провиснуть.':'');
    overlay.replaceChildren(...bands.map(strip=>{
      const marker=node('i');
      marker.dataset.axis=strip.axis;
      marker.style.setProperty('--position',(strip.axis==='vertical'?strip.position:100-strip.position)+'%');
      marker.style.setProperty('--thickness',100*strip.width/(strip.axis==='vertical'?w:h)+'%');
      return marker;
    }));
  }

  function drawStrips(){
    stripList.replaceChildren();
    for(const strip of strips()){
      const card=row(stripList);
      const axis=field('Направление',select(axisName,strip.axis),card);
      const position=field('Позиция, %',number(strip.position,0,100,.5),card);
      const width=field('Толщина, мм',number(strip.width,1.2,12,.1),card);
      axis.oninput=()=>{strip.axis=axis.value;drawOverlay();onUpdate();};
      position.oninput=()=>{strip.position=numeric(position,strip.position);drawOverlay();onUpdate();};
      width.oninput=()=>{strip.width=numeric(width,strip.width);drawOverlay();onUpdate();};
      card.append(action('Удалить полосу',()=>{
        const current=strips();
        current.splice(current.indexOf(strip),1);
        redraw();
      }));
    }
    drawOverlay();
  }
  function redraw(){draw();drawStrips();onUpdate();}
  function replaceCells(fn){
    state.faces[index()]=cells().map((_,i)=>fn(i%state.cols,Math.floor(i/state.cols)));
    redraw();
  }
  function mirror(axis){
    const imported=template();
    if(imported)state.templates[index()]={...imported,[axis==='horizontal'?'mirrorX':'mirrorY']:true};
    const current=cells().slice();
    replaceCells((x,y)=>current[(axis==='horizontal'?y:Math.min(y,state.rows-1-y))*state.cols+
      (axis==='horizontal'?Math.min(x,state.cols-1-x):x)]);
    for(const strip of strips().slice()){
      if(strip.axis!==(axis==='horizontal'?'vertical':'horizontal'))continue;
      const position=100-strip.position;
      if(!strips().some(s=>s.axis===strip.axis&&s.position===position&&s.width===strip.width))strips().push({...strip,position});
    }
    drawStrips();
    onUpdate();
  }
  actions.append(
    action('Очистить · всё окно',()=>{
      state.strips[index()]=[];
      state.templates[index()]=null;
      replaceCells(()=>'window');
    }),
    action('Заполнить перемычками',()=>replaceCells(()=>'solid')),
    action('Шахматный узор',()=>replaceCells((x,y)=>(x+y)%2?'window':'grid')),
    action('Рамка из клеток',()=>replaceCells((x,y)=>x===0||y===0||x===state.cols-1||y===state.rows-1?'solid':'window')),
    action('Зеркало слева направо',()=>mirror('horizontal')),
    action('Зеркало сверху вниз',()=>mirror('vertical'))
  );
  for(const axis of Object.keys(axisName)){
    lineActions.append(action('Добавить '+(axis==='vertical'?'стойку':'полосу'),()=>{
      strips().push(line(axis,50));
      redraw();
    }));
  }
  for(const [title,lines] of [
    ['Оконный крест',[line('vertical',50),line('horizontal',50)]],
    ['Частые ламели',[20,35,50,65,80].map(p=>line('vertical',p))],
    ['Горизонтальные жалюзи',[20,35,50,65,80].map(p=>line('horizontal',p))],
    ['Рамка по краю',[line('vertical',3),line('vertical',97),line('horizontal',3),line('horizontal',97)]]
  ])presets.append(action(title,()=>{state.strips[index()]=lines.map(strip=>({...strip}));redraw();}));

  function importTemplate(){
    if(!params)return;
    const selected=params.lattice?resolveGrille(params):'clean';
    state.templates[index()]=selected==='clean'?null:{
      pattern:selected,tiers:params.tiers,density:params.grilleDensity,
      thickness:params.grilleBar,corner:params.grilleCorner
    };
    mode.value='manual';
    replaceCells(()=>selected==='clean'?'window':'template');
  }

  nx.onchange=ny.onchange=resize;
  thickness.oninput=onUpdate;
  face.onchange=()=>{active=Number(face.value);draw();drawStrips();};
  scope.onchange=()=>{
    if(scope.value==='all'){
      state.faces[0]=(state.faces[active]||state.faces[0]).slice();
      state.strips[0]=(state.strips[active]||state.strips[0]).map(strip=>({...strip}));
      if(active in state.templates)state.templates[0]=state.templates[active];
    }
    redraw();
  };
  mode.onchange=redraw;
  form.append(panel);
  drawBrush();
  draw();

  return p=>{
    const before=params;
    params=p;
    const usable=p.architecture!=='bio'&&!isSilhouette(p);
    panel.hidden=!usable;
    controls.hidden=mode.value==='preset';
    if(available!==p.sides){
      available=p.sides;
      active=Math.min(active,available-1);
      face.replaceChildren(...Array.from({length:available},(_,i)=>new Option('Грань '+(i+1),i)));
      face.value=active;
      draw();
    }else if(before&&(before.height!==p.height||before.waist!==p.waist))draw();
    face.closest('label').hidden=scope.value==='all';
    drawOverlay();
    const symmetric=scope.value==='all';
    if(!usable||controls.hidden)return null;
    const indices=Array.from({length:available},(_,i)=>i);
    return {
      cols:state.cols,rows:state.rows,bar:numeric(thickness,1.6),symmetric,
      faces:indices.map(i=>(state.faces[i]||state.faces[0]).slice()),
      strips:indices.map(i=>(state.strips[i]||state.strips[0]).map(strip=>({...strip}))),
      templates:indices.map(i=>i in state.templates?state.templates[i]:state.templates[0]??null)
    };
  };
}

function accessoryEditor(form,onUpdate){
  const panel=section('Боковые детали и обвес');
  const help=node('p','Точки крепления отсчитываются от грани. X идёт вдоль неё, Y задаёт вынос, Z — высоту. Перед печатью проверьте посадку в сборе.');
  panel.append(help);
  const pick=row(panel);
  const names=Object.fromEntries(Object.entries(accessoryKinds).map(([key,[title]])=>[key,title]));
  const kind=field('Что добавить',select(names,'annex'),pick);
  kind.id='accessory-kind';
  const commands=row(panel);
  const list=field('Элементы модели',select({},''),panel);
  list.id='accessory-list';
  const editor=node('div');
  panel.append(editor);
  const items=[];
  let index=0,faces=8,tiers=4;
  function refresh(){
    list.replaceChildren(...items.map((item,i)=>new Option(
      (i+1)+' · '+accessoryKinds[item.kind][1][item.variant]+(item.enabled?'':' · скрыт'),i)));
    list.value=index;
    list.closest('label').hidden=!items.length;
    duplicate.disabled=remove.disabled=!items.length;
  }
  function draw(){
    refresh();
    editor.replaceChildren();
    const item=items[index];
    if(!item)return;
    const grid=row(editor);
    const bind=(key,title,input,rebuild=false)=>{
      field(title,input,grid);
      input.name='accessory-'+key;
      input.oninput=()=>{
        item[key]=input.type==='checkbox'?input.checked:input.type==='number'?numeric(input,item[key]):input.value;
        if(key==='zone'&&item.zone!=='roof'&&item.anchor==='center')item.anchor='face';
        if(rebuild)draw();
        else if(key==='variant'||key==='enabled')refresh();
        onUpdate();
      };
    };
    bind('enabled','Показывать и экспортировать',toggle(item.enabled));
    bind('variant','Вариант',select(accessoryKinds[item.kind][1],item.variant));
    if(item.kind!=='annex')bind('zone','Уровень',select({base:'Основание',wall:'Ярус корпуса',roof:'Крыша'},item.zone),true);
    bind('anchor','Точка установки',select({
      face:'Грань',corner:'Угол',...(item.zone==='roof'?{center:'Центр крыши'}:{})
    },item.anchor),true);
    if(item.anchor!=='center')bind('side','Номер грани / угла',number(Math.min(faces,item.side),1,faces));
    if(item.zone==='wall')bind('tier','Ярус',number(Math.min(tiers,item.tier),1,tiers));
    bind('width','Ширина / диаметр, мм',number(item.width,6,70));
    bind('height','Высота, мм',number(item.height,8,90));
    if(item.kind!=='spire')bind('depth','Толщина, мм',number(item.depth,1.6,24,.2));
    else bind('lean','Наклон шпиля, °',number(item.lean,-18,18));
    if(item.kind==='grille')bind('pitch','Шаг ламелей, мм',number(item.pitch,2.4,18,.2));
    bind('turn','Поворот, °',number(item.turn,-180,180));
    bind('offsetX','Смещение X, мм',number(item.offsetX,-100,100,.5));
    bind('radial','Вынос Y, мм',number(item.radial,-30,100,.5));
    bind('offsetZ','Смещение Z, мм',number(item.offsetZ,-120,120,.5));
    bind('material','Материал обвеса',select({same:'Как у корпуса',PETG:'PETG',PLA:'PLA',ABS:'ABS'},item.material));
    bind('color','Цвет обвеса',Object.assign(node('input'),{type:'color',value:item.color}));
    if(item.kind==='lamp')bind('light','Свечение',select({'#ffaf51':'Янтарное','#fff0d3':'Тёплый белый','#42dbd2':'Бирюза','#ff74a3':'Розовое'},item.light));
  }
  function update(){draw();onUpdate();}
  function add(annex){
    const key=annex?'annex':kind.value;
    const zone=key==='spire'?'roof':key==='figure'||key==='annex'?'base':'wall';
    const item={
      kind:key,variant:annex||Object.keys(accessoryKinds[key][1])[0],enabled:true,zone,
      anchor:zone==='roof'?'center':'face',side:items.length%faces+1,tier:1,
      width:key==='spire'?11:22,height:key==='spire'?30:18,depth:4,lean:0,pitch:4,
      turn:0,offsetX:0,radial:key==='figure'?-4:0,offsetZ:0,material:'same',color:'#9aa2b1',light:'#ffaf51'
    };
    if(key==='trim'){item.height=14;item.width=28;item.depth=2.4;}
    if(key==='annex'){
      item.anchor='corner';item.width=annex==='bay'?25:13;
      item.height=annex==='buttress'?48:annex==='bay'?32:42;
      item.depth=annex==='bay'?18:13;item.color='#34363c';
    }
    items.push(item);
    index=items.length-1;
    update();
  }
  const duplicate=action('Дублировать',()=>{
    const item=items[index];
    const shifted=item.anchor==='center'?{offsetX:Math.min(100,item.offsetX+item.width+2)}:{side:item.side%faces+1};
    items.splice(index+1,0,{...item,...shifted});
    index++;
    update();
  });
  const remove=action('Удалить',()=>{
    items.splice(index,1);
    index=Math.max(0,Math.min(index,items.length-1));
    update();
  });
  commands.append(action('+ Контрфорс',()=>add('buttress')),action('+ Башенка',()=>add('turret')),action('Добавить элемент',()=>add()),duplicate,remove);
  list.onchange=()=>{index=Number(list.value);draw();};
  form.append(panel);
  draw();
  return p=>{
    panel.hidden=isSilhouette(p);
    if(panel.hidden)return [];
    if(faces!==p.sides||tiers!==p.tiers){faces=p.sides;tiers=p.tiers;draw();}
    return items.map(item=>({...item}));
  };
}

export function setupLampCustomEditor(form,onUpdate){
  const walls=wallEditor(form,onUpdate);
  const accessories=setupTailoredAccessories(form,onUpdate);
  return p=>({manualWall:walls(p),tailoredAccessories:accessories(p)});
}
