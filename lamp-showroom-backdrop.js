import * as THREE from 'three';

export function makeShowroomBackdrop(rackTop,centers,rackWidth){
  const room=new THREE.Group();
  room.name='Daylight showroom backdrop';
  const mat=(color,options={})=>new THREE.MeshStandardMaterial({color,roughness:.89,...options});
  const texture=(w,h,paint)=>{
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    paint(canvas.getContext('2d'));
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
    return map;
  };
  const limewash=texture(384,384,c=>{
    c.fillStyle='#ddcdb6';c.fillRect(0,0,384,384);
    let r=721;
    const random=()=>{r=(1664525*r+1013904223)>>>0;return r/4294967296;};
    for(let i=0;i<12000;i++){
      c.globalAlpha=.015+random()*.08;c.fillStyle=i%2?'#fff5e3':'#9e886e';
      c.fillRect(random()*384,random()*384,random()*3+1,random()*2+1);
    }
  });
  const rice=texture(256,512,c=>{
    const g=c.createLinearGradient(10,0,210,512);
    g.addColorStop(0,'#fffae7');g.addColorStop(.55,'#eedfc2');g.addColorStop(1,'#c7af86');
    c.fillStyle=g;c.fillRect(0,0,256,512);
    for(let i=0;i<5500;i++){
      c.globalAlpha=.021+(i%11)*.003;c.fillStyle=i%4?'#fff8e4':'#715937';
      c.fillRect((i*177)%256,(i*391+Math.floor(i/31)*9)%512,1+i%8,1);
    }
  });
  const plaster=mat(0xe4cfb5,{map:limewash}),niche=mat(0xcbb89d,{map:limewash});
  const walnut=mat(0x77533a),frame=mat(0x644731),cedar=mat(0x92755a);
  const paper=mat(0xf6e2bf,{map:rice,emissive:0xffe6b8,emissiveMap:rice,emissiveIntensity:.29});
  function block(w,d,h,x,y,z,material,parent=room){
    const object=new THREE.Mesh(new THREE.BoxGeometry(w,d,h),material);
    object.position.set(x,y,z);parent.add(object);return object;
  }
  const roomWidth=centers.at(-1)-centers[0]+3400,midX=(centers.at(-1)+centers[0])/2;
  block(roomWidth,25,rackTop+420,midX,323,(rackTop+156)/2,plaster);
  block(roomWidth,1700,20,midX,-380,-90,mat(0xad9a7d,{map:limewash}));
  block(roomWidth,33,23,midX,296,-62,walnut);
  block(roomWidth,32,20,midX,297,rackTop+52,cedar);
  // A quieter light plaster backing makes dark lamp frames readable.
  for(const center of centers){
    block(rackWidth,13,rackTop+8,center,226,rackTop/2-9,niche);
    for(const x of [-rackWidth*.47,-rackWidth*.23,0,rackWidth*.23,rackWidth*.47])
      block(5,5,rackTop-15,center+x,217,rackTop/2-9,cedar);
  }
  for(const center of centers.slice(1)){
    const x=center-(centers[1]-centers[0])/2;
    block(18,36,rackTop+120,x,289,(rackTop-22)/2,walnut);
  }
  // Shoji windows bring the impression of daylight without changing lamp emissions.
  for(const x of [-1020,-772,-524].map(offset=>centers[0]+offset)){
    const tall=rackTop+71,base=-55;
    block(244,5,tall,x,288,base+tall/2,paper);
    for(const dx of [-123,123])block(14,18,tall+16,x+dx,278,base+tall/2,walnut);
    for(const dx of [-61,0,61])block(4.5,12,tall,x+dx,280,base+tall/2,frame);
    for(let i=0;i<=11;i++)block(245,13,i===0||i===11?14:4.7,x,279,base+i*tall/11,walnut);
  }
  // Opposite the shoji, a recessed alcove with a single ink landscape.
  const art=texture(180,420,c=>{
    c.fillStyle='#817453';c.fillRect(0,0,180,420);
    c.fillStyle='#d2bd96';c.fillRect(13,15,154,389);
    c.fillStyle='#eadcbc';c.fillRect(22,66,136,260);
    c.fillStyle='#a95d46';c.beginPath();c.arc(117,125,24,0,Math.PI*2);c.fill();
    function peak(points,color){
      c.fillStyle=color;c.beginPath();c.moveTo(...points[0]);points.slice(1).forEach(p=>c.lineTo(...p));c.closePath();c.fill();
    }
    peak([[22,249],[51,228],[85,177],[116,213],[158,246],[158,325],[22,325]],'#afa890');
    peak([[22,290],[48,263],[76,242],[100,261],[126,254],[158,285],[158,325],[22,325]],'#696f5d');
    c.strokeStyle='#cfc3a2';c.lineWidth=2;
    for(let i=0;i<4;i++){c.beginPath();c.moveTo(33+i*7,289+i*7);c.quadraticCurveTo(89,283+i*8,149-i*3,294+i*7);c.stroke();}
  });
  const cx=centers.at(-1)+667;
  block(392,9,rackTop-36,cx,299,rackTop/2-7,niche);
  for(const x of [cx-199,cx+199])block(13,48,rackTop-38,x,276,rackTop/2-6,frame);
  block(411,54,18,cx,278,rackTop-18,walnut);
  block(410,110,24,cx,252,11,walnut);
  const scroll=new THREE.Mesh(new THREE.PlaneGeometry(146,339),mat(0xdac6a0,{map:art}));
  const mid=rackTop*.57;
  scroll.rotation.x=Math.PI/2;scroll.position.set(cx-20,287,mid);room.add(scroll);
  for(const z of [mid-171,mid+171])block(168,14,9,cx-20,281,z,frame);
  const vase=new THREE.Mesh(new THREE.LatheGeometry([[0,0],[22,0],[31,8],[36,27],[32,52],[19,66],[15,75],[15,84],[11,84],[11,70],[16,61],[0,9]].map(p=>new THREE.Vector2(...p)),28),mat(0x6e7563,{roughness:.54}));
  vase.rotation.x=Math.PI/2;vase.position.set(cx+83,231,23);room.add(vase);
  const blossom=mat(0xc99783),branch=mat(0x705142);
  function stem(a,b,r){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),dir=end.clone().sub(start);
    const item=new THREE.Mesh(new THREE.CylinderGeometry(r*.55,r,dir.length(),6),branch);
    item.position.copy(start).lerp(end,.5);item.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());room.add(item);
  }
  const fork=[cx+85,234,159];
  stem([cx+83,231,103],fork,3.8);
  for(const p of [[cx+47,230,212],[cx+120,238,207],[cx+112,233,167],[cx+67,218,180]]){
    stem(fork,p,2.4);
    for(let i=0;i<3;i++){
      const flower=new THREE.Mesh(new THREE.SphereGeometry(4.6,8,6),blossom);
      flower.position.set(p[0]+(i-1)*5,p[1]-1-i%2,p[2]+(i===1?4:0));flower.scale.set(1,.68,.85);room.add(flower);
    }
  }
  const key=new THREE.DirectionalLight(0xffeed9,1.67);
  key.position.set(-530,-450,820);key.target.position.set(0,110,rackTop*.51);
  const fill=new THREE.DirectionalLight(0xf4f5ff,.76);
  fill.position.set(640,-360,520);fill.target.position.set(0,120,rackTop*.46);
  room.add(key,key.target,fill,fill.target);
  return room;
}
