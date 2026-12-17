import {makeLampSurfaceFx} from './lamp-surface-fx.js?v=showroom-photo-1';
import * as THREE from 'three';
import {makeShowroomBackdrop} from './lamp-showroom-backdrop.js?v=rack-finish-1';
import {showroomWood,showroomBox} from './lamp-showroom-materials.js?v=rack-finish-1';
import {makeJapaneseRoom} from './lamp-japanese-room.js?v=1';

const shelfStyles=[
  ['Япония',['wave','torii','pagodaLantern','shoji','noren','pagoda']],
  ['Архитектура и арт-деко',['deco','decoTower','gothic','modular','cyber']],
  ['Природа и геометрия',['bamboo','tsuki','fuji','bio','origami']]
];
const shelfWidth=756,shelfPitch=914,shelfColumns=3;

export function createLampShowroom({canvas,viewport,toolbar,styles,build,selectStyle,onMode,requestDraw}){
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x241a16);scene.fog=new THREE.Fog(0x241a16,1800,3800);
  const camera=new THREE.PerspectiveCamera(40,1,1,4200),aim=new THREE.Vector3();
  camera.up.set(0,0,1);
  const common=(colour,roughness=.74)=>new THREE.MeshStandardMaterial({color:colour,roughness});
  const wall=common(0x514139),wood=showroomWood(0xe9bf98),edge=showroomWood(0xb1937b,.48);
  const cabinetWood=showroomWood(0xb59a83,.58),metal=common(0x211c1a);
  const slats=common(0x38241c),lightBar=new THREE.MeshBasicMaterial({color:0xffbe76});
  function block(w,d,h,x,y,z,material){
    const mesh=new THREE.Mesh(showroomBox(w,d,h,material,[x,y,z]),material);
    mesh.position.set(x,y,z);scene.add(mesh);return mesh;
  }
  const assigned=new Set(shelfStyles.flatMap(([,keys])=>keys)),byKey=new Map(styles);
  const shelves=shelfStyles.map(([label,keys])=>({label,entries:keys.filter(key=>byKey.has(key)).map(key=>[key,byKey.get(key)])}));
  const extras=styles.filter(([key])=>!assigned.has(key));
  if(extras.length)shelves.push({label:'Другие стили',entries:extras});
  const firstShelf=12,shelfGap=178,shelfY=108;
  const displayY=shelfY-47,maxModelHeight=142,rackBottom=-15,deskY=-326;
  const rows=Math.max(2,...shelves.map(s=>Math.ceil(s.entries.length/shelfColumns)));
  const rackTop=firstShelf+(rows-1)*shelfGap+maxModelHeight+28,rackHeight=rackTop-rackBottom,signHeight=48;
  const centers=shelves.map((_,i)=>(i-(shelves.length-1)/2)*shelfPitch);
  const dayRoom=makeShowroomBackdrop(rackTop,centers,shelfWidth),deskBackdrop=new THREE.Group();
  const dayTint=new THREE.Color(0xb9a994),nightTint=new THREE.Color(0x241a16);
  scene.add(dayRoom,deskBackdrop);
  deskBackdrop.add(block(1900,24,rackHeight+200,0,shelfY+165,(rackHeight+100)/2,wall));
  deskBackdrop.add(block(1900,1800,24,0,-350,-116,edge));
  for(let x=-900;x<=900;x+=28)deskBackdrop.add(block(9,13,rackHeight+140,x,shelfY+148,rackHeight/2+30,slats));
  deskBackdrop.visible=false;
  const table=block(900,335,28,0,deskY,-14,wood);table.receiveShadow=true;deskBackdrop.add(table);
  deskBackdrop.add(block(905,25,57,0,deskY-140,-38,edge));
  for(const x of [-407,407])for(const y of [deskY-135,deskY+125])deskBackdrop.add(block(34,47,100,x,y,-76,metal));
  const rackGroup=new THREE.Group(),inspectionRack=new THREE.Group();
  scene.add(rackGroup,inspectionRack);
  const boards=shelves.map(()=>[]);
  const racks=shelves.map(({label},i)=>{
    const cabinet=new THREE.Group();
    cabinet.name='style-rack-'+i;cabinet.position.x=centers[i];rackGroup.add(cabinet);
    const rackBlock=(...args)=>{const obj=block(...args);cabinet.add(obj);return obj;};
    for(let row=0;row<rows;row++){
      const z=firstShelf+shelfGap*row;
      const board=rackBlock(shelfWidth,220,18,0,shelfY,z-9,wood);
      board.receiveShadow=true;boards[i].push(board);
      rackBlock(shelfWidth-4,16,15,0,shelfY-109,z-8,edge);
      if(row){
        rackBlock(shelfWidth-34,7,3,0,shelfY+69,z-20,lightBar);
        const lamp=new THREE.PointLight(0xffb367,25000,480,2);
        lamp.position.set(0,shelfY+49,z-25);cabinet.add(lamp);
      }
    }
    rackBlock(shelfWidth+6,225,13,0,shelfY,rackTop-6.5,edge);
    for(const x of [-shelfWidth/2+7.4,shelfWidth/2-7.4])rackBlock(16,222,rackHeight,x,shelfY,(rackTop+rackBottom)/2,cabinetWood);
    const bitmap=document.createElement('canvas');bitmap.width=1024;bitmap.height=96;
    const c=bitmap.getContext('2d');
    const face=c.createLinearGradient(0,0,0,96);
    face.addColorStop(0,'#e6d6b8');face.addColorStop(1,'#c9b18b');
    c.fillStyle=face;c.fillRect(0,0,1024,96);
    c.strokeStyle='#765d42';c.lineWidth=2;c.strokeRect(10,9,1004,78);
    c.fillStyle='#291e16';c.font='600 55px system-ui, sans-serif';c.textAlign='center';c.textBaseline='middle';
    if('letterSpacing' in c)c.letterSpacing='1.2px';
    c.fillText(label,512,48,950);
    const map=new THREE.CanvasTexture(bitmap);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
    rackBlock(590,15,signHeight,0,shelfY-103,rackTop+signHeight/2-1,edge);
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(579,signHeight-6),new THREE.MeshBasicMaterial({map}));
    sign.name='sign-'+i;sign.rotation.x=Math.PI/2;sign.position.set(0,shelfY-111,rackTop+signHeight/2-1);cabinet.add(sign);
    return cabinet;
  });
  const ambient=new THREE.HemisphereLight(0xffecd8,0x4c4151,2.03);
  scene.add(ambient);
  function roomMode(desk){
    dayRoom.visible=!desk;deskBackdrop.visible=desk;
    scene.background.copy(desk?nightTint:dayTint);scene.fog.color.copy(scene.background);
    ambient.groundColor.set(desk?0x4c4151:0xbfaa92);
    ambient.intensity=photoMode?(desk?1.76:1.88):(desk?2.03:2.24);
  }
  let photoMode=true;
  roomMode(false);
  for(const [x,y,z,power] of [[-440,-660,660,130000],[455,-680,630,105000],[0,-770,321,57000]]){
    const light=new THREE.PointLight(0xffe1bc,power,1300,2);light.position.set(x,y,z);scene.add(light);
  }
  const japaneseRoom=makeJapaneseRoom(rackHeight);scene.add(japaneseRoom);
  const stage=new THREE.Group(),stagePos=new THREE.Vector3(0,deskY,0);
  scene.add(stage);stage.visible=false;
  // Familiar references use the same millimetres as the editable CAD model.
  const scaleProps=new THREE.Group(),cup=new THREE.Group();
  scene.add(scaleProps);scaleProps.visible=false;
  cup.name='mug';scaleProps.add(cup);
  const ceramic=common(0xc9c5b0,.37);
  const profile=[[0,0],[32,0],[36,4],[39,13],[39,89],[38,92],[35.5,92],[34.5,89],[34.5,12],[30,7],[0,7]];
  const mug=new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r,z])=>new THREE.Vector2(r,z)),48),ceramic);
  mug.rotation.x=Math.PI/2;cup.add(mug);
  const handle=new THREE.Mesh(new THREE.TorusGeometry(21,3.8,12,32),ceramic);
  handle.rotation.x=Math.PI/2;handle.scale.x=.8;handle.position.set(43,0,49);cup.add(handle);
  const scaleBlock=(w,d,h,colour,parent)=>{
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,d,h),common(colour));
    mesh.castShadow=true;parent.add(mesh);return mesh;
  };
  mug.castShadow=handle.castShadow=true;
  const ruler=new THREE.Group();
  ruler.name='ruler-300-mm';
  scaleProps.add(ruler);
  const rulerLength=308,rulerWidth=34;
  scaleBlock(rulerLength,rulerWidth,1.3,0xe9dbc0,ruler).position.z=.65;
  const ticks=document.createElement('canvas');
  ticks.width=2048;ticks.height=226;
  const ink=ticks.getContext('2d');
  if(ink){
    ink.fillStyle='#efe2c7';ink.fillRect(0,0,ticks.width,ticks.height);
    ink.strokeStyle='#28251f';ink.fillStyle='#28251f';ink.textAlign='center';
    for(let i=0;i<=300;i++){
      const cm=i%10===0,half=i%5===0;
      const x=(i+4)/rulerLength*ticks.width;
      const length=cm?95:half?66:34;
      ink.lineWidth=cm?5:half?3.5:2.3;
      ink.beginPath();ink.moveTo(x,6);ink.lineTo(x,6+length);ink.stroke();
      if(cm){
        ink.font=i%50===0?'bold 53px sans-serif':'42px sans-serif';
        ink.fillText(String(i/10),Math.max(25,Math.min(x,ticks.width-35)),171);
      }
    }
    ink.font='bold 28px sans-serif';ink.fillText('см',ticks.width/2,211);
    const texture=new THREE.CanvasTexture(ticks);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;
    const markings=new THREE.Mesh(new THREE.PlaneGeometry(rulerLength,rulerWidth),new THREE.MeshBasicMaterial({map:texture,polygonOffset:true,polygonOffsetFactor:-1}));
    markings.position.z=1.33;ruler.add(markings);
  }
  const stageKey=new THREE.DirectionalLight(0xffe4c5,1.38);
  stageKey.position.set(-155,deskY-160,350);stageKey.target.position.copy(stagePos);
  stageKey.castShadow=true;stageKey.shadow.mapSize.set(768,768);
  Object.assign(stageKey.shadow.camera,{left:-228,right:228,bottom:-214,top:214,near:5,far:820});
  stageKey.shadow.normalBias=.28;stageKey.shadow.bias=-.00008;stageKey.visible=false;
  scene.add(stageKey,stageKey.target);
  const shelfKey=new THREE.DirectionalLight(0xffe6ca,1.08);
  shelfKey.castShadow=true;shelfKey.shadow.mapSize.set(768,768);
  Object.assign(shelfKey.shadow.camera,{left:-454,right:454,bottom:-305,top:305,near:12,far:1380});
  shelfKey.shadow.normalBias=.65;shelfKey.shadow.bias=-.00015;
  scene.add(shelfKey,shelfKey.target);
  let shelfFx,deskFx,litRack=0;
  function showPhotoEffects(renderer){
    shelfKey.visible=photoMode&&!stage.visible;
    stageKey.intensity=photoMode?1.52:1.38;
    if(!photoMode){
      if(deskFx)deskFx.mesh.visible=false;
      for(const fx of shelfFx??[])fx.mesh.visible=false;
      return;
    }
    if(!deskFx){
      deskFx=makeLampSurfaceFx(renderer,scene,null,{maxWidth:550,meshes:()=>{
        const visible=[...stage.children,mug,handle];
        ruler.traverse(mesh=>{if(mesh.isMesh)visible.push(mesh);});
        return visible;
      }});
      shelfFx=Array.from({length:rows},(_,row)=>makeLampSurfaceFx(renderer,scene,null,{maxWidth:420,relativeStrength:.93,
        meshes:()=>[...slots.values()].filter(slot=>slot.category===litRack&&slot.row===row&&slot.ready)
          .flatMap(slot=>[slot.stand,...slot.holder.children])
      }));
    }
    if(stage.visible){
      for(const fx of shelfFx)fx.mesh.visible=false;
      deskFx.update(camera,table,true);
      return;
    }
    deskFx.mesh.visible=false;
    litRack=centers.reduce((nearest,x,i)=>Math.abs(x-aim.x)<Math.abs(centers[nearest]-aim.x)?i:nearest,0);
    shelfKey.position.set(aim.x-300,-480,720);
    shelfKey.target.position.set(aim.x,105,rackTop*.49);
    for(const [row,fx] of shelfFx.entries())fx.update(camera,boards[litRack][row],true);
  }
  const style=document.createElement('style');
  style.textContent=`
    .suite-layout.lamp-showroom-active{display:block!important;height:auto;min-height:0}
    .lamp-showroom-active .suite-settings,.lamp-showroom-active .suite-footer,.lamp-showroom-active #lamp-assembly,.lamp-showroom-active #lamp-photo-note{display:none!important}
    .lamp-showroom-active .suite-preview{display:flex;flex-direction:column;width:100%;min-width:0}
    .lamp-showroom-active .suite-scene{height:clamp(255px,calc(100dvh - 158px),1080px);flex:none;touch-action:none}
    .lamp-showroom-active .suite-scene canvas{touch-action:none}
    .suite-camera.is-showroom{justify-content:flex-start;flex-wrap:wrap;gap:.45rem .7rem}
    .suite-camera.is-showroom>:not(.lamp-showroom-exit):not(.lamp-showroom-list){display:none!important}
    .lamp-showroom-list{display:flex;flex:1 1 32rem;gap:.45rem;align-items:center;flex-wrap:wrap;min-width:0}
    .lamp-showroom-list[hidden],.lamp-showroom-exit[hidden],.lamp-showroom-enter[hidden]{display:none!important}
    .lamp-rack-nav{order:-1;min-width:0;padding:.22rem .48rem}
    .lamp-rack-arrows{position:absolute;inset:0;z-index:36;pointer-events:none}
    .lamp-rack-arrows[hidden]{display:none}
    .lamp-rack-arrows button{position:absolute;top:50%;transform:translateY(-50%);display:grid;place-items:center;width:clamp(44px,6vw,58px);height:clamp(44px,6vw,58px);padding:0;border:1px solid #e8c897;border-radius:50%;background:#291e17eb;color:#fff4d8;box-shadow:0 3px 14px #0006;pointer-events:auto;cursor:pointer}
    .lamp-rack-arrows button:first-child{left:clamp(7px,2.1vw,30px)}
    .lamp-rack-arrows button:last-child{right:clamp(7px,2.1vw,30px)}
    .lamp-rack-arrows button:hover:not(:disabled),.lamp-rack-arrows button:focus-visible{background:#f4d4a0;color:#23170e}
    .lamp-rack-arrows button:focus-visible{outline:2px solid #fff4d8;outline-offset:3px}
    .lamp-rack-arrows button:disabled{opacity:.30;pointer-events:none}
    .lamp-rack-arrows svg{width:24px;height:24px}

    .lamp-rack-nav strong{display:block;color:#ffe4ba;font-size:.88rem;text-align:center;min-width:10rem}
    .lamp-rack-nav small{display:block;margin:.1rem 0 0;color:#d4b992;font-size:.72rem;text-align:center}
    .lamp-showroom-list select{max-width:100%;min-width:0;color:#ffebda;background:#2c231e;padding:.42rem;border:1px solid #aa8565;border-radius:.35rem}
    .lamp-showroom-photo[aria-pressed=true]{border-color:#d6ad75;color:#ffebc1}
    .lamp-showroom-list button{white-space:normal;max-width:100%}
    .lamp-showroom-list output{flex:1 1 14rem;font-size:.83rem;color:#ffe1b8;min-width:0;max-width:100%;overflow-wrap:anywhere}
    @media(max-width:600px){
      .lamp-showroom-list{flex-basis:100%}
      .lamp-rack-nav{flex-basis:100%}
      .lamp-showroom-list select{flex:1 1 10rem}
      .lamp-showroom-list output{flex-basis:100%}
    }
    .lamp-showroom-tooltip{position:absolute;z-index:34;pointer-events:none;max-width:calc(100% - 16px);padding:.38rem .55rem;border:1px solid #b88959;border-radius:.38rem;background:#231a14;color:#ffe4ba;font-size:.81rem;box-shadow:0 2px 9px #0007}
    .lamp-showroom-tooltip[hidden]{display:none}
    .lamp-showroom-fade{position:absolute;inset:0;z-index:35;pointer-events:none;background:#130f0e;opacity:0;transition:opacity .2s ease}
    @media(max-width:600px){.lamp-showroom-active .suite-scene{height:clamp(255px,calc(100dvh - 238px),640px)}}
    @media(prefers-reduced-motion:reduce){.lamp-showroom-fade{transition:none}}
  `;
  document.head.append(style);
  const button=(caption,fn)=>Object.assign(document.createElement('button'),{type:'button',className:'suite-btn',textContent:caption,onclick:fn});
  const enterBtn=button('Выбрать лампу на стеллаже',()=>toggle(true));enterBtn.classList.add('lamp-showroom-enter');
  const exitBtn=button('Вернуться к настройкам',()=>toggle(false));exitBtn.classList.add('lamp-showroom-exit');exitBtn.hidden=true;
  toolbar.prepend(enterBtn,exitBtn);
  const shade=document.createElement('div');shade.className='lamp-showroom-fade';shade.setAttribute('aria-hidden','true');
  if(getComputedStyle(viewport).position==='static')viewport.style.position='relative';
  const tooltip=document.createElement('div');
  tooltip.className='lamp-showroom-tooltip';tooltip.hidden=true;tooltip.setAttribute('aria-hidden','true');
  viewport.append(shade,tooltip);
  const hud=document.createElement('div');hud.className='lamp-showroom-list';hud.hidden=true;hud.setAttribute('role','group');hud.setAttribute('aria-label','Управление стеллажом');
  const list=document.createElement('select');list.setAttribute('aria-label','Выбрать лампу');
  const open=button('Настроить размеры и вырезы',()=>{
    if(!chosen?.ready)return;
    selectStyle(chosen.key);toggle(false);
  });open.disabled=true;
  const overview=button('К стеллажу',()=>choose(null));
  const status=document.createElement('output');status.setAttribute('aria-live','polite');
  const nav=document.createElement('div');nav.className='lamp-rack-nav';nav.setAttribute('role','group');nav.setAttribute('aria-label','Стеллажи по стилям');
  const arrows=document.createElement('div');arrows.className='lamp-rack-arrows';arrows.hidden=true;
  arrows.setAttribute('role','group');arrows.setAttribute('aria-label','Переключить стеллаж');
  const prevRack=button('',()=>moveShelf(-1)),nextRack=button('',()=>moveShelf(1));
  for(const [button,pathData] of [[prevRack,'M15 5l-7 7 7 7'],[nextRack,'M9 5l7 7-7 7']]){
    button.className='lamp-rack-arrow';
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const path=document.createElementNS('http://www.w3.org/2000/svg','path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',pathData);path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');
    path.setAttribute('stroke-width','2.3');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');
    svg.append(path);button.append(svg);arrows.append(button);
  }
  viewport.append(arrows);
  prevRack.setAttribute('aria-label','Предыдущий стеллаж');nextRack.setAttribute('aria-label','Следующий стеллаж');
  const caption=document.createElement('div'),rackName=document.createElement('strong'),rackCount=document.createElement('small');
  caption.setAttribute('aria-live','polite');caption.append(rackName,rackCount);
  nav.append(caption);
  const photoButton=button('Как на фото',()=>{
    photoMode=!photoMode;photoButton.setAttribute('aria-pressed',String(photoMode));
    roomMode(stage.visible);requestDraw();
  });
  photoButton.classList.add('lamp-showroom-photo');
  photoButton.setAttribute('aria-pressed','true');
  photoButton.title='Мягкие тени и отражения на дереве';
  hud.append(nav,list,overview,open,photoButton,status);toolbar.append(hud);
  const slots=new Map();
  for(const [category,shelf] of shelves.entries())for(const [i,[key,label]] of shelf.entries.entries()){
    // Read left-to-right starting on the top shelf, centering the last row.
    const row=Math.floor(i/shelfColumns),used=Math.min(shelfColumns,shelf.entries.length-row*shelfColumns);
    const x=(i%shelfColumns-(used-1)/2)*240,z=firstShelf+(rows-1-row)*shelfGap;
    const cabinet=racks[category],holder=new THREE.Group();
    holder.name='rack-slot-'+key;holder.position.set(x,displayY,z+1);cabinet.add(holder);
    const stand=block(146,105,3,x,displayY,z+1.4,edge);cabinet.add(stand);stand.receiveShadow=true;stand.userData.showroomKey=key;
    stand.updateWorldMatrix(true,false);
    slots.set(key,{key,label,category,row:rows-1-row,holder,stand,hitBounds:new THREE.Box3().setFromObject(stand),size:new THREE.Vector3(110,75,125),ready:false,failed:false});
  }
  let shown=false,chosen=null,loading=false,frame=0,timer=0,version=0,down=null,hovered=null,currentShelf=0;
  function refreshShelf(){
    const shelf=shelves[currentShelf];
    rackName.textContent=shelf.label;rackCount.textContent=(currentShelf+1)+' / '+shelves.length;
    prevRack.disabled=currentShelf===0;nextRack.disabled=currentShelf===shelves.length-1;
    prevRack.title=shelves[currentShelf-1]?.label??'';nextRack.title=shelves[currentShelf+1]?.label??'';
    list.replaceChildren(new Option('Общий вид стеллажа',''),...shelf.entries.map(([key,label])=>new Option(label,key)));
  }
  function moveShelf(step){
    const target=currentShelf+step;
    if(target<0||target>=shelves.length)return;
    currentShelf=target;refreshShelf();choose(null);queue();
  }
  refreshShelf();
  const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function statusLine(){
    if(chosen)status.textContent=chosen.label+(chosen.ready?' · Потяните, чтобы повернуть. Для масштаба: линейка 30 см, кружка 9 см.':chosen.failed?' · Не удалось открыть.':' · Подготавливаю модель…');
    else{
      const visible=shelves[currentShelf].entries.map(([key])=>slots.get(key));
      const n=visible.filter(p=>p.ready).length;
      status.textContent=visible.every(p=>p.ready||p.failed)?'Нажмите на лампу или выберите её в списке.':('Готово к осмотру: '+n+' из '+visible.length);
    }
    open.disabled=!chosen?.ready;
  }
  // Rack slots share one real-world scale. An unusually large model can
  // reduce the common scale, but cannot shrink independently of its peers.
  let rackScale=.47;
  function fitToShelf(slot){
    const {size,center,bottom}=slot.metrics;
    slot.holder.scale.setScalar(rackScale);
    for(const mesh of slot.holder.children)mesh.position.set(-center.x,-center.y,-bottom+3/rackScale);
    slot.size.copy(size).multiplyScalar(rackScale);
    slot.stand.scale.x=Math.max(1,(slot.size.x+4)/146);
    slot.stand.scale.y=Math.max(1,(slot.size.y+4)/105);
    slot.stand.updateWorldMatrix(true,false);slot.holder.updateWorldMatrix(true,true);
    slot.hitBounds.setFromObject(slot.stand).expandByObject(slot.holder);
  }
  // The same CAD route drives the modular diffuser on the rack and desk.
  // Local positions keep the result stable as the exhibit moves or scales.
  function modularDiffuser(material,route){
    const sample=Array.from({length:8},(_,i)=>new THREE.Vector3(...route[Math.floor((i+.5)*route.length/8)]));
    material.customProgramCacheKey=()=> 'modular-showroom-strip-1';
    material.onBeforeCompile=shader=>{
      shader.uniforms.modularEmitters={value:sample};
      shader.vertexShader='varying vec3 vModularPoint;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n vModularPoint=position;');
      shader.fragmentShader='varying vec3 vModularPoint;\n uniform vec3 modularEmitters[8];\n'+shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        vec3 modularLight = vec3(0.);
        for (int i=0;i<8;i++){
          vec3 ray=vModularPoint-modularEmitters[i];
          vec2 n=normalize(modularEmitters[i].xy);
          float angular=.30+.70*max(0.,dot(n,normalize(ray.xy)));
          float level=1400.*angular/(dot(ray,ray)+900.);
          level*=mix(1.0,.47,float(i)/7.);
          modularLight+=level*mix(vec3(1.,.79,.58),vec3(1.,.46,.29),float(i)/7.);
        }
        float baseBounce = exp(-pow((vModularPoint.z-modularEmitters[0].z-26.)/27.,2.));
        totalEmissiveRadiance*=vec3(1.)-exp(-modularLight-vec3(.69,.61,.43)*baseBounce);
      `);
    };
  }
  function register(slot,result){
    const bounds=new THREE.Box3();
    const route=result.led?.points;
    for(const p of result.view){
      if(!p.positions?.length)continue;
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.BufferAttribute(p.positions,3));g.computeVertexNormals();g.computeBoundingBox();
      bounds.union(g.boundingBox);
      let power=0;
      if(route?.length&&p.glow){
        const c=g.boundingBox.getCenter(new THREE.Vector3());
        const stride=Math.max(1,Math.floor(route.length/22));
        for(let i=0;i<route.length;i+=stride){
          const [x,y,z]=route[i];
          power=Math.max(power,2100/(1400+(x-c.x)**2+(y-c.y)**2+(z-c.z)**2));
        }
        power=Math.min(1.32,.43+power);
      }
      const cyberGlow=slot.key==='cyber'&&result.led?.reference==='cyber'&&p.glow;
      const modularGlow=slot.key==='modular'&&result.led?.reference==='modular'&&p.glow&&route?.length;
      const material=new THREE.MeshStandardMaterial({color:modularGlow?0xa4775b:cyberGlow?0xd4a17a:p.color??0x716353,roughness:.67,
        emissive:modularGlow?0xffc49b:cyberGlow?0xff984a:0xffbd77,emissiveIntensity:modularGlow?power*.90:cyberGlow?power*.92:power});
      if(modularGlow)modularDiffuser(material,route);
      const mesh=new THREE.Mesh(g,material);mesh.userData.showroomKey=slot.key;
      mesh.userData.restEmission=material.emissiveIntensity;
      mesh.castShadow=!p.glow;
      slot.holder.add(mesh);
    }
    if(bounds.isEmpty())throw new Error('Empty model');
    const size=bounds.getSize(new THREE.Vector3());
    slot.metrics={size,center:bounds.getCenter(new THREE.Vector3()),bottom:bounds.min.z};
    const nextScale=Math.min(rackScale,192/Math.max(size.x,1),115/Math.max(size.y,1),maxModelHeight/Math.max(size.z,1));
    if(nextScale<rackScale){
      rackScale=nextScale;
      for(const loaded of slots.values())if(loaded.metrics)fitToShelf(loaded);
    }else fitToShelf(slot);
    slot.ready=true;
  }
  async function queue(){
    if(loading)return;loading=true;
    try{
      while(shown){
        const pending=[...slots.values()].filter(s=>!s.ready&&!s.failed);
        const slot=chosen&&!chosen.ready&&!chosen.failed?chosen:pending.find(s=>s.category===currentShelf)??pending[0];
        if(!slot)break;
        await new Promise(ok=>setTimeout(ok,38));
        if(!shown)break;
        try{register(slot,await build(slot.key));}catch{slot.failed=true;}
        if(shown&&chosen===slot&&slot.ready)choose(slot);
        if(shown){
          if(stage.visible&&chosen?.category===slot.category&&inspectionRack.children.length){
            const back=inspectionRack.children[0];
            const old=back.getObjectByName(slot.holder.name);if(old)back.remove(old);
            back.add(slot.holder.clone(true));
          }
          statusLine();requestDraw();
        }
      }
    }finally{loading=false;}
  }
  function placeCamera(position,target){
    camera.position.copy(position);aim.copy(target);camera.lookAt(aim);
  }
  function home(){
    const cx=centers[currentShelf],half=shelfWidth/2+5;
    const target=new THREE.Vector3(cx,shelfY,(rackTop+signHeight+rackBottom)/2);
    // Keep the entire display visible while filling as much of the viewport as possible.
    // The shallow angle keeps the top lamps clear of the shelf above.
    const direction=new THREE.Vector3(.065,-1,.055).normalize();
    const test=camera.clone(),corner=new THREE.Vector3();
    const base=target.clone();
    const fits=distance=>{
      test.position.copy(base).addScaledVector(direction,distance);test.lookAt(base);
      test.updateMatrixWorld(true);
      for(const x of [cx-half,cx+half])for(const y of [shelfY-118,shelfY+114]){
        for(const z of [rackBottom,rackTop+signHeight]){
          corner.set(x,y,z).project(test);
          if(Math.abs(corner.x)>.92||Math.abs(corner.y)>.92)return false;
        }
      }
      return true;
    };
    let near=260,far=5900;
    for(let i=0;i<15;i++){
      const mid=(near+far)/2;
      if(fits(mid))far=mid;else near=mid;
    }
    return [target.clone().addScaledVector(direction,far),target];
  }
  function glide(position,target,duration,done){
    cancelAnimationFrame(frame);
    if(reduced()){placeCamera(position,target);requestDraw();done?.();return;}
    const start=performance.now(),from=camera.position.clone(),origin=aim.clone();
    const positionNow=new THREE.Vector3(),targetNow=new THREE.Vector3();
    function tick(now){
      if(!shown)return;
      const t=Math.min(1,(now-start)/duration),k=t*t*(3-2*t);
      placeCamera(positionNow.lerpVectors(from,position,k),targetNow.lerpVectors(origin,target,k));requestDraw();
      if(t<1)frame=requestAnimationFrame(tick);else done?.();
    }
    frame=requestAnimationFrame(tick);
  }
  function showOnDesk(slot,token){
    if(!shown||token!==version)return;
    const cut=()=>{
      if(!shown||token!==version)return;
      stage.clear();stage.position.copy(stagePos);
      const miniatureScale=slot.holder.scale.x;
      const size=slot.size.clone().divideScalar(miniatureScale);
      for(const m of slot.holder.children){
        const item=m.clone();item.position.z-=3/miniatureScale;
        item.castShadow=item.material.emissiveIntensity===0;item.receiveShadow=true;stage.add(item);
      }
      scaleProps.position.copy(stagePos);
      cup.position.set(size.x/2+55,3,0);
      ruler.position.set(5,-Math.max(83,size.y/2+43),0);ruler.rotation.z=0;
      inspectionRack.clear();
      const backdrop=racks[slot.category].clone(true);
      backdrop.position.set(-45,40,0);
      backdrop.scale.setScalar(.68);
      backdrop.traverse(o=>{if(o.isPointLight)o.intensity*=.38;});
      inspectionRack.add(backdrop);
      rackGroup.visible=false;
      roomMode(true);
      arrows.hidden=true;stage.visible=true;japaneseRoom.visible=true;scaleProps.visible=true;stageKey.visible=true;
      const target=stagePos.clone().add(new THREE.Vector3(camera.aspect<1?35:18,-12,Math.max(40,size.z*.48)));
      const span=Math.max(345,size.x+125),aspect=Math.max(.45,camera.aspect);
      const distance=Math.max(270,size.z*2.15,span*(aspect<1?1.64:1.52)/Math.min(1.33,aspect));
      const angle=slot.key==='wave'?-.28:slot.key==='cyber'?.48:slot.key==='modular'?(aspect<1?.39:.57):.15;
      const portraitFit=aspect<1?1:1.19;
      placeCamera(target.clone().add(new THREE.Vector3(angle,-.98,slot.key==='modular'?.19:.30).multiplyScalar(distance*portraitFit)),target);
      requestDraw();
      requestAnimationFrame(()=>{if(token===version)shade.style.opacity='0';});
    };
    if(reduced())cut();
    else{shade.style.opacity='1';timer=setTimeout(cut,210);}
  }
  function choose(slot){
    highlight(null);
    roomMode(false);
    const token=++version;clearTimeout(timer);shade.style.opacity='0';stage.visible=false;japaneseRoom.visible=false;rackGroup.visible=true;inspectionRack.clear();scaleProps.visible=false;stageKey.visible=false;
    if(slot&&slot.category!==currentShelf){currentShelf=slot.category;refreshShelf();}
    chosen=slot;arrows.hidden=!!slot;list.value=slot?.key??'';statusLine();
    if(!slot){const [to,target]=home();glide(to,target,650);return;}
    const target=slot.holder.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,0,Math.max(42,slot.size.z*.48)));
    const distance=Math.max(235,Math.max(slot.size.x,slot.size.z)*2.28);
    glide(target.clone().add(new THREE.Vector3(.38,-1,.13).multiplyScalar(distance)),target,670,()=>{
      if(slot.ready)showOnDesk(slot,token);
    });
    queue();
  }
  list.onchange=()=>choose(slots.get(list.value)??null);
  function toggle(active){
    if(active===shown)return;
    highlight(null);
    shown=active;arrows.hidden=!active;hud.hidden=!active;exitBtn.hidden=!active;enterBtn.hidden=active;
    toolbar.classList.toggle('is-showroom',active);
    viewport.closest('.suite-layout')?.classList.toggle('lamp-showroom-active',active);
    down=null;onMode(active);
    if(active){
      roomMode(false);
      chosen=null;list.value='';statusLine();
      camera.aspect=viewport.clientWidth/Math.max(1,viewport.clientHeight);
      camera.updateProjectionMatrix();
      const [to,target]=home();placeCamera(to,target);requestDraw();queue();
    }
    else {++version;cancelAnimationFrame(frame);clearTimeout(timer);shade.style.opacity='0';stage.visible=false;japaneseRoom.visible=false;rackGroup.visible=true;inspectionRack.clear();scaleProps.visible=false;stageKey.visible=false;requestDraw();}
  }
  const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
  function highlight(slot,pointer){
    if(hovered!==slot){
      for(const mesh of hovered?.holder.children??[])mesh.material.emissiveIntensity=mesh.userData.restEmission;
      hovered=slot;
      for(const mesh of slot?.holder.children??[]){
        const rest=mesh.userData.restEmission;
        mesh.material.emissiveIntensity=rest+(rest>0?.36:.20);
      }
      canvas.style.cursor=slot?'pointer':'';
      tooltip.textContent=slot?.label??'';tooltip.hidden=!slot;
      requestDraw();
    }
    if(slot&&pointer){
      const rect=viewport.getBoundingClientRect();
      tooltip.style.left=Math.max(8,Math.min(pointer.clientX-rect.left+13,viewport.clientWidth-tooltip.offsetWidth-8))+'px';
      tooltip.style.top=Math.max(8,Math.min(pointer.clientY-rect.top+15,viewport.clientHeight-tooltip.offsetHeight-8))+'px';
    }
  }
  function pointRay(x,y){
    const r=canvas.getBoundingClientRect();
    if(!r.width||!r.height)return false;
    ndc.set((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2);
    camera.updateMatrixWorld(true);scene.updateMatrixWorld(true);ray.setFromCamera(ndc,camera);
    return true;
  }
  function rackHit(){
    // Avoid testing every lamp's triangles for each mouse movement.
    const candidates=[];
    for(const slot of slots.values())if(ray.ray.intersectsBox(slot.hitBounds))candidates.push(slot.stand,...slot.holder.children);
    return ray.intersectObjects(candidates,false)[0];
  }
  const consume=e=>{e.stopImmediatePropagation();};
  canvas.addEventListener('pointerdown',e=>{
    if(!shown)return;consume(e);
    highlight(null);
    if(e.button===0){down={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);}
  },true);
  canvas.addEventListener('pointermove',e=>{
    if(!shown)return;consume(e);
    if(!stage.visible){
      if(!down&&!chosen&&e.pointerType!=='touch'&&pointRay(e.clientX,e.clientY)){
        const hit=rackHit();
        const slot=hit&&slots.get(hit.object.userData.showroomKey);
        highlight(slot?.ready?slot:null,e);
      }
      return;
    }
    if(down?.id!==e.pointerId)return;
    if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>5)down.moved=true;
    if(!down.moved)return;
    const v=camera.position.clone().sub(aim),r=v.length();
    const pitch=Math.max(-.22,Math.min(.95,Math.asin(v.z/r)+(e.clientY-down.lastY)*.004));
    const limit=Math.PI*.45;
    const angle=Math.max(-limit,Math.min(limit,Math.atan2(v.x,-v.y)-(e.clientX-down.lastX)*.006));
    const level=r*Math.cos(pitch);
    camera.position.copy(aim).add(new THREE.Vector3(level*Math.sin(angle),-level*Math.cos(angle),r*Math.sin(pitch)));
    camera.lookAt(aim);down.lastX=e.clientX;down.lastY=e.clientY;requestDraw();
  },true);
  canvas.addEventListener('pointerup',e=>{
    if(!shown)return;consume(e);
    const press=down;down=null;
    if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
    if(press?.id!==e.pointerId||press.moved||Math.hypot(e.clientX-press.x,e.clientY-press.y)>6)return;
    if(!pointRay(e.clientX,e.clientY))return;
    const stageHit=stage.visible&&ray.intersectObjects(stage.children,false).length;
    if(stageHit)return;
    const hit=stage.visible?ray.intersectObject(inspectionRack,true).find(result=>result.object.userData.showroomKey):rackHit();
    if(hit)choose(slots.get(hit.object.userData.showroomKey));
  },true);
  canvas.addEventListener('pointerleave',()=>highlight(null),true);
  canvas.addEventListener('pointercancel',e=>{if(shown){down=null;highlight(null);consume(e);}},true);
  canvas.addEventListener('wheel',e=>{
    if(!shown)return;consume(e);
    if(!stage.visible)return;e.preventDefault();
    const v=camera.position.clone().sub(aim),r=v.length();
    v.setLength(Math.min(1150,Math.max(130,r*Math.exp(e.deltaY*.001))));
    camera.position.copy(aim).add(v);requestDraw();
  },{capture:true,passive:false});
  viewport.closest('.suite-preview')?.addEventListener('keydown',e=>{if(shown&&e.key==='Escape'){e.preventDefault();choose(null);}});
  return {get active(){return shown;},open:()=>toggle(true),render(renderer){
    const aspect=viewport.clientWidth/Math.max(1,viewport.clientHeight);
    if(aspect!==camera.aspect){
      camera.aspect=aspect;camera.updateProjectionMatrix();
      if(!chosen){cancelAnimationFrame(frame);const [to,target]=home();placeCamera(to,target);}
    }
    showPhotoEffects(renderer);
    renderer.render(scene,camera);
  }};
}
