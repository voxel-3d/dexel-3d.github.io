import * as THREE from 'three';
import {printedPart} from './workshop-preview-presets.js';
import {renderPreview} from './workshop-preview-scene.js';

const graphite='#1e2229', gold='#d4af37', coyote='#9c8462', white='#f4f3e8';
const v=(x,y,z)=>new THREE.Vector3(x,y,z);

function partsGroup(parts,materialFor=()=>({})){
  const group=new THREE.Group();
  for(const part of parts) group.add(printedPart(part,materialFor(part)));
  return group;
}

function rotateZ(object,degrees){
  object.rotation.z=THREE.MathUtils.degToRad(degrees);
  return object;
}

function landscape(width,height){
  // Original monochrome illustration used as input by both lithophane modes.
  const canvas=document.createElement('canvas');
  canvas.width=width;
  canvas.height=height;
  const g=canvas.getContext('2d',{willReadFrequently:true});
  g.scale(width/120,height/84);
  const polygon=(shade,points)=>{
    g.fillStyle=shade;
    g.beginPath();
    points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
    g.closePath();
    g.fill();
  };
  g.fillStyle='#eeeeee';
  g.fillRect(0,0,120,84);
  g.fillStyle='#ffffff';
  g.beginPath();
  g.arc(82,25,11,0,Math.PI*2);
  g.fill();
  polygon('#aaaaaa',[[0,62],[38,18],[57,46],[70,34],[100,69],[120,56],[120,84],[0,84]]);
  polygon('#dddddd',[[26,33],[38,18],[50,36],[40,31],[37,35],[35,29]]);
  polygon('#646464',[[0,65],[24,56],[45,62],[60,53],[88,62],[108,53],[120,57],[120,84],[0,84]]);
  polygon('#383838',[[0,76],[19,70],[36,78],[58,71],[79,75],[101,66],[120,72],[120,84],[0,84]]);
  for(const [x,y,size] of [[11,77,21],[25,81,18],[102,75,27],[113,77,23],[91,82,16]]){
    polygon('#282828',[[x-1,y],[x-1,y-size*.17],[x-size*.27,y-size*.17],
      [x-size*.16,y-size*.53],[x-size*.2,y-size*.53],[x,y-size],
      [x+size*.2,y-size*.53],[x+size*.16,y-size*.53],[x+size*.27,y-size*.17],[x+1,y-size*.17],[x+1,y]]);
  }
  const rgba=g.getImageData(0,0,width,height).data;
  return {width,height,pixels:Uint8Array.from({length:width*height},(_,i)=>rgba[i*4])};
}

function transmittingPlastic(){
  const material=new THREE.MeshPhysicalMaterial({
    color:'#563018',roughness:.43,clearcoat:.13,transparent:true,opacity:.97
  });
  // Derive the backlit image from thickness, as in the generator's lamp mode.
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nattribute float thickness; varying float wallThickness;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nwallThickness = thickness;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying float wallThickness;')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        float transmitted = 2.1 * exp(-0.88 * max(0.0, wallThickness - 0.55));
        totalEmissiveRadiance += vec3(1.0,0.66,0.31) * transmitted;`);
  };
  return material;
}

const presets={
  box:{view:[.82,-1.55,1.3],async make(display,wasm,defaults){
    const {buildBox}=await import('../box-geometry.js');
    const p={...defaults,preset:'standard',shape:'rectangle',corner:'round',radius:4,
      width:94,depth:63,height:29,skin:2.4,wall:2.4,lip:7,gap:.35,lid:'snap',lidVariant:'sides',
      rows:2,columns:3,tray:false,insert:false,board:'none',cuts:[]};
    const [base,lid]=buildBox(wasm,p).parts;
    // The dividers are integral to the box mesh. Tint their faces as a demo finish.
    const colorAt=(x,y,z)=>Math.abs(x)<p.width/2-.65&&Math.abs(y)<p.depth/2-.65&&z>p.skin+.1?gold:graphite;
    display.add(printedPart(base,{colorAt}));
    const cover=printedPart(lid,{color:'#353a43'});
    const rear=lid.bounds.max[1];
    const pivot=new THREE.Group();
    cover.position.y=-rear;
    pivot.add(cover);
    pivot.position.set(0,rear+.9,lid.seat+4);
    pivot.rotation.x=-Math.PI*.35;
    display.add(pivot);
  }},
  qr:{view:[.76,-1.85,1.08],async make(display,wasm,defaults){
    const {buildQR}=await import('../qr-geometry.js');
    const model=buildQR(wasm,{...defaults,mount:'stand',body:graphite,border:graphite,ink:'#171920',
      width:77,height:103,heading:'DEXEL 3D',caption:'СКАНИРУЙТЕ',content:'link',
      payload:'https://dexel3d.ru/',pocket:'25.5',relief:.85});
    display.add(partsGroup(model.parts,part=>part.name.includes(' · основа')?{color:'#e4c66d'}:{}));
  }},
  chevron:{view:[.32,-1.35,2.13],async make(display,wasm,defaults){
    const {buildChevron}=await import('../chevron-geometry.js');
    const model=buildChevron(wasm,{...defaults,shape:'octagon',size:'custom',width:100,height:46,
      corner:7,cornerType:'cut',chamfer:'soft',base:3.2,raise:1.6,line1:'СЕВЕР',typeSize1:14,
      icon:'star',iconSlot:'left',iconScale:94,edge:'double',edgeWidth:2.4,edgeInset:1.1,edgeHeight:1.5,
      palette:'custom',body:coyote,border:'#1b1d1b',ink:'#1b1d1b',iconColor:'#1b1d1b'});
    display.add(rotateZ(partsGroup(model.parts),-14));
  }},
  keychain:{view:[.33,-.77,2.3],async make(display,wasm,defaults){
    const {buildKeychain}=await import('../keychain-geometry.js');
    const model=buildKeychain(wasm,{...defaults,size:'large',text:'А123ВС',region:'123',mark:'flag',
      ear:'left',diameter:4.7,base:2.55,relief:1.05,theme:'custom',body:white,border:graphite,ink:'#131418'});
    const plate=partsGroup(model.parts);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(8.7,.76,18,96),
      new THREE.MeshStandardMaterial({color:'#b8b9b6',roughness:.22,metalness:.65}));
    ring.position.set(-43.6,0,2.5);
    ring.rotation.y=.18;
    ring.castShadow=ring.receiveShadow=true;
    plate.add(ring);
    display.add(rotateZ(plate,16));
  }},
  stencil:{view:[.45,-1.29,1.75],async make(display,wasm,defaults){
    const {buildStencilTool}=await import('../stencil-geometry.js');
    const coaster=buildStencilTool(wasm,{...defaults,mode:'coaster',shape:'hex',size:87,
      rounding:3,pattern:'honey',density:5,content:'none',body:graphite,border:gold,ink:gold,raise:1.05},null,[]);
    const stencil=buildStencilTool(wasm,{...defaults,mode:'stencil',width:95,height:44,artText:'DEXEL 3D',
      handle:true,holes:true,ticks:true,thickness:1.6,body:coyote},null,[]);
    const cup=rotateZ(partsGroup(coaster.parts),-8);
    cup.position.set(-48,11,0);
    const sheet=rotateZ(partsGroup(stencil.parts),-17);
    sheet.position.set(48,-17,0);
    display.add(cup,sheet);
  }},
  sign:{view:[.55,-1.62,1.63],async make(display,wasm,defaults){
    const {buildSign,makeLetterLayout}=await import('../sign-geometry.js');
    const p={...defaults,text:'DEXEL',font:'Sans',product:'letters',height:39,spacing:4,cell:0,
      baseline:'natural',base:2.4,wall:'step',wallWidth:1.55,rise:11,cap:'diffuser',top:1.6,
      relief:.6,fit:.25,body:graphite,face:gold,mount:'none',screw:3.2,led:'strip',bed:260,split:'auto'};
    const model=buildSign(wasm,p,await makeLetterLayout(p));
    const letters=partsGroup(model.assembly);
    const lids=model.assembly.map((part,index)=>({part,index})).filter(({part})=>part.color===gold);
    const loose=lids[Math.floor(lids.length/2)];
    if(loose){
      const cover=letters.children[loose.index];
      const bounds=new THREE.Box3().setFromObject(cover);
      cover.position.set(13,-35,-bounds.min.z);
    }
    display.add(rotateZ(letters,-12));
  }},
  lithophane:{view:[.59,-1.68,1.02],async make(display,wasm,defaults,lights){
    const {buildLithophane}=await import('../lithophane-geometry.js');
    const p={...defaults,contrast:105,smoothing:1,invert:false};
    const light=buildLithophane(wasm,{...p,style:'light',panel:'arc',size:98,curve:105,frame:2,
      minThickness:.62,maxThickness:3.65},landscape(132,92));
    const panel=partsGroup(light.parts,()=>({material:transmittingPlastic()}));
    panel.position.set(-25,13,0);
    const relief=buildLithophane(wasm,{...p,style:'relief',size:62,layers:'4',rim:true,
      body:'#eee2c6',color1:'#b69155',color2:'#65724d',color3:graphite,layerHeight:.85},landscape(81,57));
    const tile=rotateZ(partsGroup(relief.parts),-15);
    tile.position.set(46,-26,0);
    const lamp=new THREE.PointLight(0xffa532,465,130,2);
    lamp.position.set(-23,6,20);
    lights.push(lamp);
    display.add(panel,tile);
  }}
};

export async function renderLegacyPreview(id,wasm,defaults){
  const display=new THREE.Group(), lights=[];
  const preset=presets[id];
  await preset.make(display,wasm,defaults,lights);
  renderPreview({display,lights,direction:v(...preset.view).normalize()});
}
