import * as THREE from 'three';
import {helpers} from '../workshop-solid.js';
import {readMesh} from '../mesh-solid.js';
import {makeLetterLayout} from '../sign-geometry.js';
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
  gridfinity:{view:[.74,-1.52,1.43], async assemble(add,make){
    const [tray]=await make({nx:2,ny:3,divX:1,divY:2,units:4,label:true});
    add(tray,block(42,4.2,.65,gold,0,-59.7,28.25));
  }},
  pegboard:{view:[.78,-1.85,1.12], async assemble(add,make){
    const [panel]=await make({style:'panel',pitch:24,nx:5,ny:4});
    add(posed(panel,0,20,48,90));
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
  'battery-sd':{view:[.5,-1.8,1.7], async assemble(add,make){
    for(const [x,format,nx,ny,color] of [[-59,'AA',2,2,graphite],[-10,'18650',2,2,olive],[52,'SD',2,3,graphite]]){
      const [holder]=await make({format,nx,ny,label:true,body:color});
      add(posed(holder,x,0,0));
      if(format==='SD'){
        for(const [dx,y] of [[-14.35,5],[14.35,11.65],[14.35,-1.65]]){
          const card=block(23,2.1,24,'#25272a',x+dx,y,19);
          add(card,block(19,.12,12,dx<0?'#ab8b45':'#8c2e34',x+dx,y-1.11,21));
        }
      }else{
        const step=format==='AA'?18.9:23.2, r=format==='AA'?6.9:8.9, h=format==='AA'?43:51;
        for(const [dx,dy] of [[-step/2,step/2],[step/2,-step/2]]){
          const y=5+dy;
          add(rod(r,h,format==='AA'?'#9b7a39':'#476147',x+dx,y,2+h/2),
            rod(r*.96,1.55,'#acada7',x+dx,y,2+h,.65),
            rod(r*.35,2.3,'#c7c7c0',x+dx,y,3+h,.65));
        }
      }
    }
  }},
  'cable-spool':{view:[.63,-1.63,1.55], async assemble(add,make){
    const [holder]=await make({style:'desk',slots:3,diameter:5});
    add(posed(holder,-25,10,0,90));
    for(const [i,color] of ['#ad863c','#6a7569','#313943'].entries()){
      const x=-34+i*9;
      add(wire([[x-8,-43,2.4],[x+2,-25,3],[x,-8,5],[x,10,5],[x+4,25,3],[x+10,35,2.4]],2.3,color));
    }
    const [spool,lid]=await make({style:'spool',flange:39,drum:14,body:olive,accent:gold});
    add(posed(spool,31,9,0),posed(lid,61,-12,0));
  }},
  stand:{view:[1.79,.52,1.68], async assemble(add,make){
    const [stand]=await make({style:'phone',width:80,angle:59,cable:true,label:'DEXEL'});
    add(posed(stand,0,0,0,0,0,-9));
  }},
  dogtag:{view:[.36,-1.35,2.2], async assemble(add,make){
    const ringX=-43, ringY=5, width=62;
    const ring=new THREE.TorusGeometry(11,1.2,16,96);
    const metal=new THREE.MeshStandardMaterial({color:'#aaaeb0',metalness:.76,roughness:.24});
    add(object(ring,metal,ringX-10,ringY,1.25),object(ring,metal,ringX-10.15,ringY,2.95));
    for(const [style,text,icon,body,accent,angle,z] of [
      ['rounded','СЕВЕР','star',coyote,graphite,-32,0],
      ['oval','РУБЕЖ','shield',graphite,gold,20,3]
    ]){
      const [tag]=await make({style,width,height:33,line1:text,line2:'',line3:'',eye:true,icon,body,accent});
      const a=rad(angle), offset=width/2+2;
      add(posed(tag,ringX+offset*Math.cos(a),ringY+offset*Math.sin(a),z,0,0,angle));
    }
  }},
  'badge-table':{view:[.67,-1.7,1.25], async assemble(add,make){
    const w=104,h=39,d=h*.65;
    const [frame,plate]=await make({style:'tent',width:w,height:h,label:'РЕЗЕРВ'});
    const slope=Math.atan2(h*.72-4,d/2), tilt=THREE.MathUtils.radToDeg(slope);
    add(posed(frame,-10,8,0),posed(plate,-10,8-d/2+h/2*Math.cos(slope)-.2,4+h/2*Math.sin(slope),tilt));
    const [badge]=await make({style:'badge',width:59,height:23,label:'DEXEL 3D',mount:'none',body:gold,accent:graphite});
    add(posed(badge,22,-31,0,0,0,-14));
  }},
  'cookie-cutter':{view:[.7,-1.38,1.62], async assemble(add,make){
    const [cutter,face,handle]=await make({style:'star',width:62,rise:16,label:'ПРИВЕТ',body:gold,accent:graphite});
    add(posed(cutter,-34,3,0,0,0,13));
    // Assemble the handle below the impression plate and rest it on an edge.
    const stamp=new THREE.Group();
    stamp.add(face,posed(handle,0,0,0,180));
    posed(stamp,36,-6,0,-24,0,-18);
    stamp.position.z-=new THREE.Box3().setFromObject(stamp).min.z;
    add(stamp);
  }},
  'maze-box':{view:[1.45,.95,1.42], async assemble(add,make){
    const [body,cap]=await make({diameter:49,height:57,complexity:4,body:olive,accent:gold});
    add(posed(body,2,-27,0,0,0,-12),posed(cap,-11,32,0,0,0,150));
  }},
  'tube-connector':{view:[.5,-1.8,1.75], async assemble(add,make){
    const [elbow]=await make({style:'elbow',section:'square',diameter:28,body:graphite});
    const [tee]=await make({style:'tee',section:'round',diameter:27,body:olive});
    const [plug]=await make({style:'plug',section:'round',diameter:28,body:gold});
    add(posed(elbow,-49,-17,0,0,0,-20),posed(tee,20,15,0,0,0,11),posed(plug,52,-28,0));
  }}
};

export async function makeComposition(id,wasm,builder,defaults){
  const materialCache=new Map();
  const build=async override=>{
    const params={...defaults,body:graphite,accent:gold,...override};
    const artwork=id==='badge-table'?(await makeLetterLayout({
      text:params.label,font:params.font,height:params.height*.36,spacing:.55
    })).letters:null;
    const m=helpers(wasm);
    try{
      return builder(m,params,artwork,wasm).groups.map(parts=>{
        const group=new THREE.Group();
        for(const {solid,color} of parts){
          if(!materialCache.has(color)) materialCache.set(color,plastic(color));
          group.add(printedPart(readMesh(solid,color),{material:materialCache.get(color)}));
        }
        return group;
      });
    }finally{ m.dispose(); }
  };
  const display=new THREE.Group(), preset=presets[id];
  await preset.assemble((...items)=>display.add(...items),build);
  return {display,direction:v(...preset.view).normalize()};
}
