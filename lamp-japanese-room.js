import * as THREE from 'three';

export function makeJapaneseRoom(rackHeight){
  const room=new THREE.Group();
  room.name='Japanese inspection room';
  const standard=(color,roughness=.83)=>new THREE.MeshStandardMaterial({color,roughness});
  const oak=standard(0x4b3628),charred=standard(0x2d2320),plaster=standard(0xa58a72);
  function box(w,d,h,x,y,z,material,parent=room){
    const object=new THREE.Mesh(new THREE.BoxGeometry(w,d,h),material);
    object.position.set(x,y,z);parent.add(object);return object;
  }
  function texture(w,h,paint){
    const bitmap=document.createElement('canvas');bitmap.width=w;bitmap.height=h;paint(bitmap.getContext('2d'));
    const map=new THREE.CanvasTexture(bitmap);map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=4;return map;
  }
  const paper=texture(256,512,c=>{
    const shade=c.createLinearGradient(0,0,180,512);
    shade.addColorStop(0,'#e6d9bb');shade.addColorStop(.42,'#eadcc0');shade.addColorStop(1,'#a99070');
    c.fillStyle=shade;c.fillRect(0,0,256,512);
    for(let i=0;i<6200;i++){
      const x=(i*1877)%256,y=(i*2531+Math.floor(i/71)*13)%512;
      c.globalAlpha=.016+(i%7)*.006;c.fillStyle=i%3?'#fff5dc':'#594b3d';
      c.fillRect(x,y,1+i%11,1);
    }
    c.globalAlpha=1;
  });
  const screenPaper=new THREE.MeshStandardMaterial({map:paper,roughness:1,color:0xbdb4a0,emissive:0x9b7856,emissiveMap:paper,emissiveIntensity:.39});
  function shoji(cx,cy,width,height,rotate=0,base=-66){
    const frame=new THREE.Group();frame.position.set(cx,cy,base);frame.rotation.z=rotate;room.add(frame);
    box(width,4,height,0,0,height/2,screenPaper,frame);
    for(const x of [-width/2,0,width/2])box(x===0?9:13,13,height+13,x,-5,height/2,oak,frame);
    for(let i=0;i<=7;i++)box(width+8,12,i===0||i===7?11:3.2,0,-5,height*i/7,charred,frame);
    for(const x of [-width*.25,width*.25])box(3.2,9,height,x,-6,height/2,charred,frame);
    box(width+23,24,16,0,1,-7,oak,frame);
    return frame;
  }
  const ceiling=Math.max(718,rackHeight-22);
  box(2020,36,87,0,152,-60,plaster);
  box(2020,26,15,0,123,ceiling+7,oak);
  shoji(-565,144,350,ceiling-56);
  shoji(796,144,350,ceiling-56);
  // One side return gives the room depth while leaving the orbit path open.
  shoji(-736,-67,420,ceiling-56,Math.PI/2);
  box(16,24,ceiling+50,-391,132,(ceiling-47)/2,oak);
  box(16,24,ceiling+50,611,132,(ceiling-47)/2,oak);
  // Tokonoma with tactile plaster, a low timber deck and a single ink scroll.
  box(300,44,574,459,115,223,plaster);
  box(302,103,23,459,101,-58,oak);
  for(const x of [311,608])box(11,28,575,x,79,224,oak);
  box(306,36,15,459,86,511,oak);
  const scroll=texture(128,286,c=>{
    c.fillStyle='#414239';c.fillRect(0,0,128,286);
    c.fillStyle='#b9aa89';c.fillRect(8,15,112,252);
    c.fillStyle='#d5c5a5';c.fillRect(16,39,96,188);
    c.fillStyle='#9b4b37';c.beginPath();c.arc(81,82,13,0,Math.PI*2);c.fill();
    function peak(p,ink){c.fillStyle=ink;c.beginPath();c.moveTo(...p[0]);for(const pt of p.slice(1))c.lineTo(...pt);c.closePath();c.fill();}
    peak([[16,185],[42,164],[62,131],[78,143],[91,176],[112,191],[112,225],[16,225]],'#938b7c');
    peak([[16,195],[35,176],[49,170],[68,149],[77,164],[85,182],[112,199],[112,225],[16,225]],'#645d54');
    c.strokeStyle='#c2b39a';for(let i=0;i<5;i++){c.beginPath();c.moveTo(20+i*3,200+i*4);c.bezierCurveTo(51,194+i*4,74,224+i*2,108-i*4,204+i*4);c.stroke();}
  });
  const silk=new THREE.MeshStandardMaterial({map:scroll,roughness:.89,color:0xd9cbb7});
  const hanging=new THREE.Mesh(new THREE.PlaneGeometry(134,300),silk);
  hanging.position.set(459,88,316);hanging.rotation.x=Math.PI/2;room.add(hanging);
  for(const z of [166,466])box(150,10,7,459,85,z,charred);
  // Small matte ceramic ikebana off the main table.
  const ceramic=standard(0x414843,.55);
  const pot=new THREE.Mesh(new THREE.LatheGeometry([[0,0],[27,0],[32,9],[33,36],[23,53],[13,62],[12,70],[9,70],[9,63],[19,41],[22,9],[0,2]].map(p=>new THREE.Vector2(...p)),28),ceramic);
  pot.rotation.x=Math.PI/2;pot.position.set(505,73,-46);room.add(pot);
  const branch=standard(0x40342b),leaf=standard(0x4c5136),flower=standard(0xbb8579);
  function stem(a,b,r,material){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),dir=end.clone().sub(start);
    const object=new THREE.Mesh(new THREE.CylinderGeometry(r*.56,r,dir.length(),6),material);
    object.position.copy(start).lerp(end,.5);object.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());room.add(object);
  }
  const points=[[505,73,11],[494,73,57],[474,73,103],[455,74,135]];
  for(let i=1;i<points.length;i++)stem(points[i-1],points[i],3.1-i*.48,branch);
  for(const [a,b] of [[points[1],[541,68,99]],[points[2],[496,66,143]],[points[2],[446,72,114]],[points[1],[471,60,87]]]){
    stem(a,b,1.3,branch);
    for(let i=0;i<3;i++){
      const obj=new THREE.Mesh(new THREE.SphereGeometry(3.2,8,5),i===2?leaf:flower);
      obj.position.set(b[0]+(i-1)*3.1,b[1]-1-i%2,b[2]+(i===1?2:0));obj.scale.set(1,.65,.82);room.add(obj);
    }
  }
  const straw=texture(192,96,c=>{
    c.fillStyle='#9f8c64';c.fillRect(0,0,192,96);
    for(let i=0;i<1200;i++){
      const x=(i*887)%192,y=(i*1381+Math.floor(i/79)*19)%96;
      c.globalAlpha=.08+(i%9)*.018;c.fillStyle=i%3?'#daca9e':'#625537';c.fillRect(x,y,1,3+i%11);
    }
    c.globalAlpha=1;
  });
  const mat=new THREE.MeshStandardMaterial({color:0xbea67d,map:straw,roughness:.98});
  const border=standard(0x414131);
  for(let col=0;col<4;col++)for(let row=0;row<3;row++){
    const x=(col-1.5)*443,y=-850+row*356;
    box(439,352,5,x,y,-101,border);
    const top=new THREE.Mesh(new THREE.PlaneGeometry(420,346),mat);
    top.position.set(x,y,-98.3);top.receiveShadow=true;room.add(top);
  }
  const windowGlow=new THREE.PointLight(0xffdfb7,56000,840,2);
  windowGlow.position.set(-554,-6,318);room.add(windowGlow);
  const nishe=new THREE.PointLight(0xffbd83,12000,330,2);
  nishe.position.set(459,43,485);room.add(nishe);
  room.visible=false;return room;
}
