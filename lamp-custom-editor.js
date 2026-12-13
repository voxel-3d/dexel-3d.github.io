import {accessoryKinds} from './lamp-accessories.js';
import {wallCells} from './lamp-wall-editor.js';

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
  const panel=section('Стены и узоры');
  panel.append(node('p','В ручном режиме рисунок наносится на матовую вставку. Пустая ячейка пропускает свет через рассеиватель.'));
  const mode=field('Рисунок стен',select({preset:'Готовые узоры',manual:'Ручной рисунок'},'preset'),panel);
  mode.id='wall-mode';
  const controls=node('div');
  controls.className='lamp-wall-controls';
  panel.append(controls);
  const sizes=row(controls);
  const nx=field('Столбцы',number(4,2,10),sizes);
  const ny=field('Строки',number(6,2,12),sizes);
  const thickness=field('Перемычка, мм',number(1.6,1.2,4,.1),sizes);
  const symmetric=field('Симметрия по граням',toggle(true),controls);
  const face=field('Редактируемая грань',select({0:'Грань 1'},'0'),controls);
  const brush=field('Тип ячейки',select(Object.fromEntries(Object.entries(wallCells).map(([key,[title]])=>[key,title])),'solid'),controls);
  const buttons=row(controls);
  const grid=node('div');
  grid.className='lamp-wall-grid';
  grid.setAttribute('role','group');
  grid.setAttribute('aria-label','Ячейки рисунка стены');
  controls.append(grid);
  const state={cols:4,rows:6,faces:[Array(24).fill('window')]};
  let active=0,available=0;

  function cells(){
    const index=symmetric.checked?0:active;
    return state.faces[index]??=(state.faces[0].slice());
  }

  function paint(button,i,value){
    const [title,symbol]=wallCells[value];
    button.dataset.cell=value;
    button.textContent=symbol;
    button.setAttribute('aria-label','Ячейка '+(i+1)+' · '+title);
  }

  function draw(){
    grid.style.setProperty('--wall-columns',state.cols);
    grid.replaceChildren();
    cells().forEach((value,i)=>{
      const button=action('',()=>{
        const pattern=cells();
        pattern[i]=pattern[i]===brush.value?'window':brush.value;
        paint(button,i,pattern[i]);
        onUpdate();
      });
      paint(button,i,value);
      grid.append(button);
    });
  }

  function resize(){
    const cols=Math.round(numeric(nx,state.cols)),rows=Math.round(numeric(ny,state.rows));
    Object.assign(nx,{value:cols});
    Object.assign(ny,{value:rows});
    state.faces=state.faces.map(previous=>Array.from({length:cols*rows},(_,i)=>{
      const x=i%cols,y=Math.floor(i/cols);
      return x<state.cols&&y<state.rows?previous[y*state.cols+x]:'window';
    }));
    Object.assign(state,{cols,rows});
    draw();
    onUpdate();
  }

  const fill=value=>{cells().fill(value);draw();onUpdate();};
  buttons.append(action('Очистить',()=>fill('window')),action('Заполнить сеткой',()=>fill('grid')));
  nx.onchange=ny.onchange=resize;
  thickness.oninput=onUpdate;
  face.onchange=()=>{active=Number(face.value);draw();};
  symmetric.onchange=()=>{
    if(symmetric.checked)state.faces[0]=cellsFor(active).slice();
    draw();
    onUpdate();
  };
  function cellsFor(index){return state.faces[index]||state.faces[0];}
  mode.onchange=()=>{draw();onUpdate();};
  form.append(panel);
  draw();

  return p=>{
    const usable=p.architecture!=='bio';
    panel.hidden=!usable;
    controls.hidden=mode.value==='preset';
    if(available!==p.sides){
      available=p.sides;
      active=Math.min(active,available-1);
      face.replaceChildren(...Array.from({length:available},(_,i)=>new Option('Грань '+(i+1),i)));
      face.value=active;
      draw();
    }
    face.closest('label').hidden=symmetric.checked;
    return usable&&mode.value==='manual'?{
      ...state,faces:state.faces.map(c=>c.slice()),bar:numeric(thickness,1.6),symmetric:symmetric.checked
    }:null;
  };
}

function accessoryEditor(form,onUpdate){
  const panel=section('Навесные элементы и обвес');
  const help=node('p','Точки крепления отсчитываются от грани. X идёт вдоль неё, Y задаёт вынос, Z — высоту. Перед печатью проверьте посадку в сборе.');
  panel.append(help);
  const pick=row(panel);
  const names=Object.fromEntries(Object.entries(accessoryKinds).map(([key,[title]])=>[key,title]));
  const kind=field('Категория обвеса',select(names,'spire'),pick);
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
    bind('zone','Уровень',select({base:'Основание',wall:'Ярус корпуса',roof:'Крыша'},item.zone),true);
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
  function add(){
    const key=kind.value;
    const zone=key==='spire'?'roof':key==='figure'?'base':'wall';
    const item={
      kind:key,variant:Object.keys(accessoryKinds[key][1])[0],enabled:true,zone,
      anchor:zone==='roof'?'center':'face',side:items.length%faces+1,tier:1,
      width:key==='spire'?11:22,height:key==='spire'?30:18,depth:4,lean:0,pitch:4,
      turn:0,offsetX:0,radial:key==='figure'?-4:0,offsetZ:0,material:'same',color:'#9aa2b1',light:'#ffaf51'
    };
    if(key==='trim'){item.height=14;item.width=28;item.depth=2.4;}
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
  commands.append(action('Добавить элемент',add),duplicate,remove);
  list.onchange=()=>{index=Number(list.value);draw();};
  form.append(panel);
  draw();
  return p=>{
    if(faces!==p.sides||tiers!==p.tiers){faces=p.sides;tiers=p.tiers;draw();}
    return items.map(item=>({...item}));
  };
}

export function setupLampCustomEditor(form,onUpdate){
  const walls=wallEditor(form,onUpdate);
  const accessories=accessoryEditor(form,onUpdate);
  return p=>({manualWall:walls(p),accessories:accessories(p)});
}
