import * as THREE from 'three';

function mapCanvas(width,height,paint){
  const sheet=document.createElement('canvas');sheet.width=width;sheet.height=height;
  paint(sheet.getContext('2d',{alpha:false}),width,height);
  const texture=new THREE.CanvasTexture(sheet);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;
  return texture;
}
function sampler(seed){
  let state=seed;
  const src=Float32Array.from({length:4096},()=>{
    state=(1664525*state+1013904223)>>>0;return state/4294967296;
  });
  const phase=(v,p)=>((v%p+p)%p)&63;
  return (x,y,px=64,py=64)=>{
    const val=(i,j)=>src[(phase(j,py)<<6)+phase(i,px)];
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
    const u=a*a*(3-2*a),v=b*b*(3-2*b);
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(val(i,j),val(i+1,j),u),THREE.MathUtils.lerp(val(i,j+1),val(i+1,j+1),u),v);
  };
}
let cached;
function surfaces(){
  if(cached)return cached;
  const n=sampler(741),mix=THREE.MathUtils.lerp;
  const walnut=mapCanvas(1024,512,(c,w,h)=>{
    const pixels=c.createImageData(w,h),data=pixels.data;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const board=Math.floor(y/128),v=(y%128)/128,u=x/w;
      const seam=Math.min(y%128,127-y%128);
      const knotX=[.32,.68,.50,.81][board],knotY=[.60,.39,.66,.29][board];
      const dx=(u-knotX)*5,dy=v-knotY,r=Math.hypot(dx,dy*3);
      const knot=Math.exp(-r*r*1.6),warp=n(u*5+board*11,v*3)*.52+n(u*13+3,v*7)*.15;
      const grain=v*13+warp*4+knot*dy*8+board*2.35;
      const ring=Math.pow(.5+.5*Math.sin(grain*6.283),6);
      const pore=Math.pow(n(u*25+board*7,v*546),5);
      const tone=(n(u*6+board*9,v*8)-.5)*30+(n(u*3,v*41)-.5)*18-
        ring*22-pore*35-knot*Math.exp(-r*r*8)*14-(seam<1?24:seam<2?8:0);
      const i=(y*w+x)*4,color=[164,139,145,155][board]+tone;
      data[i]=color+17;data[i+1]=color*.71+13;data[i+2]=color*.50+16;data[i+3]=255;
    }
    c.putImageData(pixels,0,0);
  });
  const limewash=mapCanvas(512,512,(c,w,h)=>{
    const pixels=c.createImageData(w,h),data=pixels.data;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const u=x/w,v=y/h;
      const mottling=(n(u*8,v*8,8,8)-.5)*15+(n(u*19+5,v*21,19,21)-.5)*12+(n(u*47,v*45,47,45)-.5)*8;
      const speckle=(n(u*320,v*320,320,320)-.5)*10-Math.pow(n(u*448+8,v*448,448,448),8)*24;
      const tone=mottling+speckle,i=(y*w+x)*4;
      data[i]=mix(221,232,.55)+tone;data[i+1]=213+tone*.92;data[i+2]=193+tone*.88;data[i+3]=255;
    }
    c.putImageData(pixels,0,0);
  });
  const walnutRelief=walnut.clone(),limeRelief=limewash.clone();
  walnutRelief.colorSpace=limeRelief.colorSpace=THREE.NoColorSpace;
  cached={walnut,walnutRelief,limewash,limeRelief};
  return cached;
}
export function showroomWood(color,roughness=.53){
  const {walnut:map,walnutRelief:bumpMap}=surfaces();
  return new THREE.MeshStandardMaterial({color,map,bumpMap,bumpScale:.42,roughness});
}
export function showroomPlaster(color){
  const {limewash:map,limeRelief:bumpMap}=surfaces();
  return new THREE.MeshStandardMaterial({color,map,bumpMap,bumpScale:.66,roughness:.94});
}
export function showroomBox(w,d,h,material,origin=[0,0,0]){
  const geo=new THREE.BoxGeometry(w,d,h);
  const {position,normal,uv}=geo.attributes;
  const wood=material.map===cached?.walnut&&!!cached,plaster=material.map===cached?.limewash&&!!cached;
  if(!wood&&!plaster)return geo;
  const vertical=h>Math.max(w,d)*1.12;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const nx=Math.abs(normal.getX(i)),ny=Math.abs(normal.getY(i)),nz=Math.abs(normal.getZ(i));
    let u=nx?y:x,v=nz?y:z;
    if(wood){
      if(vertical&&!nz)[u,v]=[z,u];
      uv.setXY(i,u/940+origin[0]*.00043+.32,v/460+origin[2]*.0017+.31);
    }else{
      uv.setXY(i,(u+(nx?origin[1]:origin[0]))/510,(v+(nz?origin[1]:origin[2]))/510);
    }
  }
  return geo;
}
