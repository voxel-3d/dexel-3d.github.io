import * as THREE from 'three';

const displayVertex=`
  varying vec2 uvSurface;
  varying vec3 worldPoint;
  void main(){
    uvSurface=uv;
    worldPoint=(modelMatrix*vec4(position,1.0)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(worldPoint,1.0);
  }
`;
const displayFragment=`
  uniform sampler2D reflected;
  uniform sampler2D occlusion;
  uniform mat4 mirrorProject;
  uniform mat4 contactProject;
  uniform vec2 mirrorPixel;
  uniform vec2 contactPixel;
  uniform vec4 footprint;
  uniform float strength;
  varying vec2 uvSurface;
  varying vec3 worldPoint;
  vec4 getMirror(vec2 p){
    vec2 edge=min(p,1.0-p);
    float gate=smoothstep(0.0,0.025,min(edge.x,edge.y));
    return texture2D(reflected,clamp(p,0.001,0.999))*gate;
  }
  float getContact(vec2 p){
    if(any(lessThan(p,vec2(0.0)))||any(greaterThan(p,vec2(1.0))))return 0.0;
    return texture2D(occlusion,p).r;
  }
  void main(){
    vec4 reflectedPoint=mirrorProject*vec4(worldPoint,1.0);
    vec4 shadowPoint=contactProject*vec4(worldPoint,1.0);
    vec2 ru=reflectedPoint.xy/max(reflectedPoint.w,0.001)*0.5+0.5;
    vec2 su=shadowPoint.xy*0.5+0.5;
    vec2 beyond=max(max(footprint.xy-worldPoint.xy,worldPoint.xy-footprint.zw),vec2(0.0));
    float distanceToBase=length(beyond);
    float slope=abs(normalize(cameraPosition-worldPoint).z);
    // Mip-independent blur gets wider away from the contact line.
    vec2 r=mirrorPixel*mix(2.4,8.0,smoothstep(5.0,160.0,distanceToBase));
    vec4 reflection=getMirror(ru)*0.24;
    reflection+=(getMirror(ru+vec2(r.x,0.0))+getMirror(ru-vec2(r.x,0.0))
                +getMirror(ru+vec2(0.0,r.y))+getMirror(ru-vec2(0.0,r.y)))*0.105;
    reflection+=(getMirror(ru+r)+getMirror(ru-r)+getMirror(ru+vec2(-r.x,r.y))
                +getMirror(ru+vec2(r.x,-r.y)))*0.085;
    vec2 s=contactPixel*4.9;
    float shade=getContact(su)*0.31;
    shade+=(getContact(su+vec2(s.x,0.0))+getContact(su-vec2(s.x,0.0))
           +getContact(su+vec2(0.0,s.y))+getContact(su-vec2(0.0,s.y)))*0.10;
    shade+=(getContact(su+s)+getContact(su-s)+getContact(su+vec2(-s.x,s.y))
           +getContact(su+vec2(s.x,-s.y)))*0.0725;
    float reflectedAlpha=reflection.a*strength*(0.15+0.29*pow(1.0-slope,1.6))
      *exp(-distanceToBase/141.0)*step(0.0,reflectedPoint.w);
    float darkAlpha=shade*0.46;
    float a=reflectedAlpha+darkAlpha*(1.0-reflectedAlpha);
    vec3 bounced=reflection.rgb/max(reflection.a,0.001)*vec3(1.0,0.88,0.73);
    vec3 col=(bounced*reflectedAlpha+vec3(0.022,0.012,0.008)*darkAlpha*(1.0-reflectedAlpha))/max(a,0.001);
    float border=min(min(uvSurface.x,1.0-uvSurface.x),min(uvSurface.y,1.0-uvSurface.y));
    gl_FragColor=vec4(col,a*smoothstep(0.0,0.021,border));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const contactMaterial=()=>new THREE.ShaderMaterial({
  uniforms:{tableLevel:{value:0}},
  vertexShader:`
    varying float worldHeight;
    void main(){
      worldHeight=(modelMatrix*vec4(position,1.0)).z;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    }
  `,
  fragmentShader:`
    uniform float tableLevel;
    varying float worldHeight;
    void main(){gl_FragColor=vec4(exp(-max(0.0,worldHeight-tableLevel)/28.0),0.0,0.0,1.0);}
  `,
  side:THREE.DoubleSide
});

export function makeLampSurfaceFx(renderer,scene,group,{
  meshes=null,maxWidth=640,relativeStrength=1
}={}){
  // Separate scenes intentionally exclude the table, scenery, guides and
  // gizmos. Clones reuse actual model geometry/materials but never export.
  const mirrorScene=new THREE.Scene(),contactScene=new THREE.Scene();
  mirrorScene.add(new THREE.HemisphereLight(0xffefd9,0x524234,.75));
  for(const [color,power,position] of [[0xffe6ce,1.12,[260,-255,420]],[0xd8e7ff,.27,[-230,105,250]]]){
    const light=new THREE.DirectionalLight(color,power);
    light.position.set(...position);mirrorScene.add(light);
  }
  const mirrorCamera=new THREE.PerspectiveCamera(),contactCamera=new THREE.OrthographicCamera();
  const mirror=new THREE.WebGLRenderTarget(1,1,{depthBuffer:true});
  // A fixed small shadow buffer avoids re-rendering geometry on camera orbit.
  const contact=new THREE.WebGLRenderTarget(256,256,{depthBuffer:true});
  contactScene.overrideMaterial=contactMaterial();
  const uniforms={
    reflected:{value:mirror.texture},occlusion:{value:contact.texture},
    mirrorProject:{value:new THREE.Matrix4()},contactProject:{value:new THREE.Matrix4()},
    mirrorPixel:{value:new THREE.Vector2(1,1)},contactPixel:{value:new THREE.Vector2(1/256,1/256)},
    footprint:{value:new THREE.Vector4()},strength:{value:1}
  };
  const display=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({
    uniforms,vertexShader:displayVertex,fragmentShader:displayFragment,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  }));
  display.name='Lamp tabletop reflections and soft contact shadows';
  // Draw effects above the opaque table but before transparent diffusers.
  display.renderOrder=-15;display.visible=false;scene.add(display);
  const links=new Map(),footprint=new THREE.Box3(),box=new THREE.Box3(),vecSize=new THREE.Vector3();
  const pos=new THREE.Vector3(),dir=new THREE.Vector3(),up=new THREE.Vector3(),rotation=new THREE.Quaternion();
  const bufferSize=new THREE.Vector2(),oldColor=new THREE.Color();
  let shadowKey='';
  function sources(){
    const keep=new Set();
    footprint.makeEmpty();
    group?.updateWorldMatrix(true,true);
    const parts=meshes?meshes():group.children.filter(mesh=>mesh.isMesh&&mesh.userData.partKey);
    for(const mesh of parts){
      if(meshes)mesh.updateWorldMatrix(true,false);
      keep.add(mesh);
      if(!links.has(mesh)){
        const reflection=new THREE.Mesh(mesh.geometry,mesh.material),shadow=new THREE.Mesh(mesh.geometry,mesh.material);
        for(const [copy,dest] of [[reflection,mirrorScene],[shadow,contactScene]]){
          copy.matrixAutoUpdate=false;dest.add(copy);
        }
        links.set(mesh,[reflection,shadow]);
      }
      for(const copy of links.get(mesh)){
        copy.visible=mesh.visible;copy.matrix.copy(mesh.matrixWorld);copy.matrixWorldNeedsUpdate=true;
      }
      if(!mesh.visible)continue;
      if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
      box.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
      footprint.union(box);
    }
    for(const [source,[reflection,shadow]] of links)if(!keep.has(source)){
      mirrorScene.remove(reflection);contactScene.remove(shadow);links.delete(source);
    }
  }
  function fitShadow(level){
    footprint.getSize(vecSize);
    const cx=(footprint.min.x+footprint.max.x)/2,cy=(footprint.min.y+footprint.max.y)/2;
    const hx=Math.max(42,vecSize.x/2+24),hy=Math.max(38,vecSize.y/2+24);
    Object.assign(contactCamera,{left:-hx,right:hx,top:hy,bottom:-hy,near:.1,far:Math.max(500,footprint.max.z-level+34)});
    contactCamera.position.set(cx,cy,level-22);
    contactCamera.up.set(0,1,0);contactCamera.lookAt(cx,cy,level);
    contactCamera.updateProjectionMatrix();contactCamera.updateMatrixWorld();
    contactScene.overrideMaterial.uniforms.tableLevel.value=level;
    uniforms.contactProject.value.multiplyMatrices(contactCamera.projectionMatrix,contactCamera.matrixWorldInverse);
  }
  function offscreen(dest,camera,target){
    renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear(true,true,true);
    renderer.render(dest,camera);
  }
  return {mesh:display,update(camera,surface,photo){
    if(!surface||!surface.visible){display.visible=false;return;}
    surface.updateWorldMatrix(true,false);
    const {width,height,depth}=surface.geometry.parameters;
    const isBox=!!depth;
    surface.localToWorld(pos.set(0,0,isBox?depth/2:0)); // box parameters are width, height, depth (Z)
    const level=pos.z+.017;
    if(camera.position.z<level+1){display.visible=false;return;}
    sources();
    if(footprint.isEmpty()){display.visible=false;return;}
    display.visible=true;display.position.set(pos.x,pos.y,level);
    surface.getWorldQuaternion(display.quaternion);
    display.scale.set(photo?width-.52:Math.max(930,footprint.max.x-footprint.min.x+580),
      photo?height-.52:Math.max(700,footprint.max.y-footprint.min.y+450),1);
    uniforms.strength.value=(photo?1.32:1)*relativeStrength;
    uniforms.footprint.value.set(footprint.min.x,footprint.min.y,footprint.max.x,footprint.max.y);
    renderer.getDrawingBufferSize(bufferSize);
    const cap=Math.min(maxWidth,bufferSize.x>720?640:384);
    const rw=Math.max(160,Math.min(cap,Math.ceil(bufferSize.x*.53)));
    const rh=Math.max(150,Math.min(576,Math.round(rw*bufferSize.y/Math.max(bufferSize.x,1))));
    if(rw!==mirror.width||rh!==mirror.height)mirror.setSize(rw,rh);
    uniforms.mirrorPixel.value.set(1/rw,1/rh);
    camera.getWorldPosition(pos);camera.getWorldQuaternion(rotation);camera.getWorldDirection(dir);
    pos.z=2*level-pos.z;dir.z=-dir.z;
    up.set(0,1,0).applyQuaternion(rotation);up.z=-up.z;
    mirrorCamera.position.copy(pos);mirrorCamera.up.copy(up);
    mirrorCamera.lookAt(pos.add(dir));mirrorCamera.updateMatrixWorld();
    mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
    uniforms.mirrorProject.value.multiplyMatrices(mirrorCamera.projectionMatrix,mirrorCamera.matrixWorldInverse);
    mirrorScene.environment=scene.environment;mirrorScene.environmentIntensity=scene.environmentIntensity;
    // Keep the main viewport state intact even if a material fails to render.
    const target=renderer.getRenderTarget(),alpha=renderer.getClearAlpha(),auto=renderer.autoClear;
    const shadows=renderer.shadowMap.autoUpdate,key=level+'|'+[...links.keys()].filter(m=>m.visible)
      .map(m=>m.id+':'+m.matrixWorld.elements.join(',')).join('|');
    renderer.getClearColor(oldColor);
    renderer.autoClear=false;renderer.shadowMap.autoUpdate=false;
    try{
      if(key!==shadowKey){
        fitShadow(level);offscreen(contactScene,contactCamera,contact);shadowKey=key;
      }
      offscreen(mirrorScene,mirrorCamera,mirror);
    }finally{
      renderer.setRenderTarget(target);renderer.setClearColor(oldColor,alpha);
      renderer.autoClear=auto;renderer.shadowMap.autoUpdate=shadows;
    }
  }};
}
