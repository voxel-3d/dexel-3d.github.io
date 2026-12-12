import {lampStyles} from '../workshop-flagship-fields.js';
import * as THREE from 'three';
import {helpers} from '../workshop-solid.js';
import {readMesh} from '../mesh-solid.js';
import {badgeArtwork} from '../workshop-products.js';
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';

const graphite='#1e2229', gold='#d4af37', coyote='#9c8462', olive='#556144';
const rad=THREE.MathUtils.degToRad;
const v=(x,y,z)=>new THREE.Vector3(x,y,z);

function plastic(color){
  const material=new THREE.MeshPhysicalMaterial({
    color, roughness:.38, clearcoat:.15, clearcoatRoughness:.35, metalness:0
  });
  // Z in the mesh's print orientation stays fixed when posing a part.
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying float printHeight;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nprintHeight = position.z;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying float printHeight;')
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        float layers = (0.5 + 0.5 * cos(printHeight * 31.416)) * (1.0 - smoothstep(0.18, 0.36, fwidth(printHeight)));
        roughnessFactor += layers * 0.08;
        diffuseColor.rgb *= 1.0 - layers * 0.12;`);
  };
  return material;
}

function object(geometry,material,x=0,y=0,z=0){
  const mesh=new THREE.Mesh(geometry,material);
  mesh.position.set(x,y,z);
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}
export function printedPart(part,{color=part.color,material,colorAt}={}){
  const source=new THREE.BufferGeometry();
  source.setAttribute('position',new THREE.BufferAttribute(part.positions,3));
  if(part.indices) source.setIndex(new THREE.BufferAttribute(part.indices,1));
  if(part.light) source.setAttribute('thickness',new THREE.BufferAttribute(part.light,1));
  if(colorAt){
    const colors=new Float32Array(part.positions.length);
    const tint=new THREE.Color();
    for(let i=0;i<part.positions.length;i+=9){
      tint.set(colorAt(
        (part.positions[i]+part.positions[i+3]+part.positions[i+6])/3,
        (part.positions[i+1]+part.positions[i+4]+part.positions[i+7])/3,
        (part.positions[i+2]+part.positions[i+5]+part.positions[i+8])/3
      ));
      for(let j=0;j<9;j+=3) tint.toArray(colors,i+j);
    }
    source.setAttribute('color',new THREE.BufferAttribute(colors,3));
  }
  let geometry=source;
  if(part.light) source.computeVertexNormals();
  else {
    geometry=toCreasedNormals(source,Math.PI/5);
    if(geometry!==source) source.dispose();
  }
  const surface=material??plastic(colorAt?'#ffffff':color);
  surface.vertexColors=Boolean(colorAt);
  return object(geometry,surface);
}

function posed(obj,x,y,z,rx=0,ry=0,rz=0){
  obj.position.set(x,y,z);
  obj.rotation.set(rad(rx),rad(ry),rad(rz));
  return obj;
}
function block(w,d,h,color,x,y,z){
  return object(new THREE.BoxGeometry(w,d,h),new THREE.MeshStandardMaterial({color,roughness:.43}),x,y,z);
}
function rod(radius,length,color,x,y,z,metalness=.1){
  const geometry=new THREE.CylinderGeometry(radius,radius,length,48);
  geometry.rotateX(Math.PI/2);
  return object(geometry,new THREE.MeshStandardMaterial({color,metalness,roughness:.32}),x,y,z);
}
function wire(points,r,color){
  const curve=new THREE.CatmullRomCurve3(points.map(point=>v(...point)));
  return object(new THREE.TubeGeometry(curve,64,r,18),new THREE.MeshPhysicalMaterial({color,roughness:.5,clearcoat:.15}));
}

const presets={
  'vase-planter':{view:[.59,-1.4,1.05],async assemble(add,make){
    const [planter]=await make({style:'planter',profile:'polygon',pattern:'rib',height:85,top:103,bottom:72,
      wall:1.55,accent:'#75603e',body:'#9c8462'},true);
    add(posed(planter,-45,6,0));
    const [vase]=await make({style:'vase',profile:'amphora',pattern:'twist',twist:100,height:140,
      bottom:53,waist:49,top:66,body:'#686c73'});
    add(posed(vase,37,8,0));
  }},
  lamp:{view:[.64,-1.3,.99],async assemble(add,make){
    const [lit]=await make({profile:'tulip',pattern:'twist',twist:96,height:132,bottom:78,waist:71,
      top:98,body:'#26292e',accent:'#f2ca89'},true);
    add(lit);
  }},
  'drawer-cabinet':{view:[.67,-1.69,.99],async assemble(add,make){
    const [cabinet]=await make({width:53,depth:64,height:27,columns:2,rows:2,divX:1,
      body:'#343941',accent:'#9c8462'},true);
    for(const mesh of cabinet.children) if(mesh.userData.travel&&mesh.geometry.boundingBox.min.z<33){
      mesh.position.y-=mesh.userData.travel*.61;
    }
    add(cabinet);
  }},
  'headphone-stand':{view:[.65,-1.34,.83],async assemble(add,make){
    const [stand]=await make({height:129,span:62,radius:66,tray:true,body:'#30383b',accent:'#c9a754'},true);
    add(stand);
  }},
  'universal-stand':{view:[.76,-1.52,1.24],async assemble(add,make){
    const [stand]=await make({style:'laptop',width:165,depth:124,laptopAngle:23,body:'#343941',accent:'#c6a147'},true);
    add(stand);
  }},
  gridfinity:{view:[.74,-1.52,1.43], async assemble(add,make){
    const [tray]=await make({nx:2,ny:3,divX:1,divY:2,units:4,label:true,lip:true,scoop:true});
    add(tray,block(42,4.2,.65,gold,0,-59.7,28.25));
  }},
  pegboard:{view:[.78,-1.85,1.12], async assemble(add,make){
    const [panel]=await make({style:'panel',pitch:24,nx:5,ny:4,joints:'dovetail'},true);
    add(posed(panel,0,20,48));
    const [shelf]=await make({style:'drivers',nx:3,pitch:24,reach:35,body:gold});
    add(posed(shelf,-12,6,43));
    // The rear fittings are in the same row of slots as the shelf.
    for(const x of [-36,12]) add(block(4.4,6,4.7,gold,x,18,45.5));
    for(const [x,length,color] of [[-28,72,'#d7ad4a'],[-12,62,'#393e44'],[4,66,'#454e37']]){
      add(rod(2.2,length-19,'#9b9e9d',x,4,43,.62),rod(4.65,22,color,x,4,43+(length-13)/2));
    }
    const [hook]=await make({style:'hook',reach:28,body:gold});
    hook.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v(0,-1,0),v(0,0,1),v(-1,0,0)));
    hook.position.set(26.3,15,37);
    add(hook);
  }},
  'battery-sd':{view:[.5,-1.7,1.8],async assemble(add,make){
    const [combo]=await make({format:'combo',nx:2,ny:1,seat:9});
    add(combo);
    // Props sit in the SD, microSD and USB pockets.
    for(const [x,y,width,thickness,height,color] of [
      [-14.75,20.125,23,2.1,20,'#a8663b'],[14.75,20.125,23,2.1,19,'#464c54'],
      [-8.15,5.225,10.7,1.3,15,'#af443a'], [8.15,5.225,10.7,1.3,13,'#4e5944'],
      [-8.72,-10.9,11.9,4.6,18,'#747f89'],[8.72,-10.9,11.9,4.6,18,'#d0a966']
    ]) add(block(width,thickness,height,color,x,y,2+height/2));
  }},
  'cable-spool':{view:[.63,-1.63,1.55], async assemble(add,make){
    const [holder]=await make({style:'desk',slots:3,diameter:5});
    add(posed(holder,-25,10,0,90));
    for(const [i,color] of ['#ad863c','#6a7569','#313943'].entries()){
      const x=-34+i*9;
      add(wire([[x-8,-43,2.4],[x+2,-25,3],[x,-8,5],[x,10,5],[x+4,25,3],[x+10,35,2.4]],2.3,color));
    }
    const [spool,lid]=await make({style:'spool',flange:53,drum:15,body:olive,accent:gold});
    add(posed(spool,32,14,0),posed(lid,72,-23,0));
  }},
  stand:{view:[1.79,.52,1.68], async assemble(add,make){
    const [stand]=await make({style:'phone',width:80,angle:59,cable:true,label:'DEXEL'});
    add(posed(stand,0,0,0,0,0,-9));
  }},
  'adapter-funnel':{view:[.57,-1.5,1.6],async assemble(add,make){
    const [adapter]=await make({style:'adapter',d1:38,d2:25,body:graphite});
    const [funnel]=await make({style:'funnel',d1:80,d2:14,wall:1.6,seat1:4,seat2:8,stop:false,body:gold},true);
    add(posed(adapter,-48,-12,0),posed(funnel,23,8,0,0,0,-18));
  }},
  'badge-table':{view:[.67,-1.7,1.25], async assemble(add,make){
    const [tent]=await make({style:'tent',width:104,height:39,label:'РЕЗЕРВ'},true);
    add(posed(tent,-10,8,0));
    const [badge]=await make({style:'badge',width:59,height:26,label:'DEXEL 3D',role:'МАСТЕРСКАЯ',mount:'none',body:gold,accent:graphite});
    add(posed(badge,22,-31,0,0,0,-14));
  }},
  'cookie-cutter':{view:[.7,-1.38,1.62], async assemble(add,make){
    const [cutter,face,handle]=await make({style:'star',width:62,rise:16,rim:5.5,label:'ПРИВЕТ',body:gold,accent:graphite});
    add(posed(cutter,-34,3,0,0,0,13));
    // Assemble the handle below the impression plate and rest it on an edge.
    const stamp=new THREE.Group();
    stamp.add(face,posed(handle,0,0,-9.15));
    posed(stamp,36,-6,0,-24,0,-18);
    stamp.position.z-=new THREE.Box3().setFromObject(stamp).min.z;
    add(stamp);
  }},
  'maze-box':{view:[1.45,.95,1.42], async assemble(add,make){
    const [body,cap]=await make({diameter:49,height:57,complexity:6,seed:1973,body:olive,accent:gold});
    add(posed(body,2,-27,0,0,0,-12),posed(cap,-11,32,0,0,0,150));
  }},
  'tube-connector':{view:[.5,-1.7,1.64],async assemble(add,make){
    const [elbow,,pipe1,pipe2]=await make({style:'elbow',section:'round',diameter:28,bore:24,body:graphite,accent:olive});
    const [tee,lid]=await make({style:'tee',section:'square',diameter:26,bore:22,body:olive});
    const [plug]=await make({style:'plug',section:'round',diameter:28,bore:24,body:gold});
    add(posed(elbow,-42,5,0,0,0,10),posed(tee,14,13,0,0,0,-15),posed(lid,31,-22,0,0,0,-11),
      posed(pipe1,-20,-34,0),posed(pipe2,-53,-31,0));
    posed(plug,51,13,0,0,110,-12);
    plug.position.z-=new THREE.Box3().setFromObject(plug).min.z;
    add(plug);
  }}

};

export async function makeComposition(id,wasm,builder,defaults,variant){
  const materialCache=new Map();
  const build=async (override,assembled=false)=>{
    const params={...defaults,body:graphite,accent:gold,...override};
    const artwork=id==='badge-table'?await badgeArtwork(params):null;
    const m=helpers(wasm);
    try{
      const result=builder(m,params,artwork,wasm);
      const partsToDraw=assembled&&result.view?[result.view]:result.groups;
      return partsToDraw.map(parts=>{
        const group=new THREE.Group();
        for(const {solid,color,glow,travel} of parts){
          if(!materialCache.has(color)) materialCache.set(color,plastic(color));
          const material=glow?plastic(color):materialCache.get(color);
          if(glow){material.emissive.set('#e99131');material.emissiveIntensity=.30;}
          const mesh=printedPart(readMesh(solid,color),{material});
          mesh.userData.travel=travel;
          mesh.geometry.computeBoundingBox();
          group.add(mesh);
        }
        return group;
      });
    }finally{ m.dispose(); }
  };
  const display=new THREE.Group(), preset=presets[id];
  if(id==='lamp'&&Object.hasOwn(lampStyles,variant)){
    const [lit]=await build({...lampStyles[variant],body:'#26252a',accent:'#ffcf87'},true);
    display.add(lit);
  }else await preset.assemble((...items)=>display.add(...items),build);
  return {display,direction:v(...preset.view).normalize()};
}
