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

// A photographic set around the CAD origin (z=0 is the display surface).
// It rotates to each preset's viewing axis, never with the model itself.
export function makeJapanesePhotoSet(){
  const set=new THREE.Group(),rack=new THREE.Group();
  set.name='Japanese photo set';
  set.visible=false;
  function painted(w,h,paint){
    const sheet=document.createElement('canvas');sheet.width=w;sheet.height=h;
    paint(sheet.getContext('2d'));
    const map=new THREE.CanvasTexture(sheet);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
    return map;
  }
  function random(seed){
    let state=seed;
    return ()=>{state=(1664525*state+1013904223)>>>0;return state/4294967296;};
  }
  function material(color,settings={}){
    return new THREE.MeshStandardMaterial({color,roughness:.82,...settings});
  }
  function box(w,d,h,x,y,z,mat,parent=set){
    const part=new THREE.Mesh(new THREE.BoxGeometry(w,d,h),mat);
    part.position.set(x,y,z);parent.add(part);return part;
  }
  const grain=painted(1024,512,c=>{
    const rand=random(77);
    c.fillStyle='#ab704a';c.fillRect(0,0,1024,512);
    for(let i=0;i<1100;i++){
      const y=rand()*512,a=1+rand()*2.2,s=(rand()-.5)*8;
      c.strokeStyle=rand()<.52?'#4b291d':'#eec18f';c.globalAlpha=.04+rand()*.16;
      c.lineWidth=.25+rand()*2;
      c.beginPath();c.moveTo(-2,y);c.bezierCurveTo(240,y+a*2,600,y+s,1025,y+a);c.stroke();
    }
    c.globalAlpha=.21;c.strokeStyle='#4b291d';c.lineWidth=1;
    for(const y of [125,253,379]){c.beginPath();c.moveTo(0,y);c.lineTo(1024,y);c.stroke();}
  });
  const clay=painted(384,384,c=>{
    const rand=random(96);
    c.fillStyle='#d2bea3';c.fillRect(0,0,384,384);
    for(let i=0;i<17000;i++){
      c.globalAlpha=.025+rand()*.075;c.fillStyle=rand()>.5?'#fff5df':'#8c7863';
      c.fillRect(rand()*384,rand()*384,.5+rand()*3,.5+rand()*2);
    }
  });
  const paper=painted(512,512,c=>{
    const rand=random(307),grad=c.createLinearGradient(0,0,510,475);
    grad.addColorStop(0,'#fff4d9');grad.addColorStop(.52,'#f4e3bf');grad.addColorStop(1,'#c19d75');
    c.fillStyle=grad;c.fillRect(0,0,512,512);
    for(let i=0;i<9500;i++){
      c.globalAlpha=.018+rand()*.05;c.fillStyle=rand()<.7?'#fffdf4':'#775f42';
      c.fillRect(rand()*512,rand()*512,1+rand()*6,.7+rand()*.8);
    }
  });
  const walnut=material(0x9e775b,{map:grain,roughness:.5}),trim=material(0x4c3226);
  const wood=material(0x62402d),wall=material(0xa58d75,{map:clay});
  const rice=material(0xb9a382,{map:paper,emissive:0xf0cd91,emissiveMap:paper,emissiveIntensity:.39});
  box(1800,26,830,0,327,268,wall);
  box(1800,32,14,0,305,-100,trim);
  box(1800,40,18,0,300,465,trim);
  box(1800,1580,16,0,-260,-123,material(0x635b46));
  const top=box(940,420,22,0,-47,-11.18,walnut);
  top.receiveShadow=true;
  box(938,414,3,0,-47,-22.7,wood);
  box(872,18,32,0,-240,-40,trim);
  for(const x of [-421,421])for(const y of [-226,131])box(38,39,86,x,y,-69,trim);

  // The screens sit on tracks, with heavier rails around the fine kumiko lattice.
  for(const cx of [-456,-278]){
    box(172,4,451,cx,304,168,rice);
    for(const dx of [-87,87])box(10,18,459,cx+dx,296,168,wood);
    for(const dx of [-43.5,0,43.5])box(3.2,9,443,cx+dx,298,169,wood);
    for(let i=0;i<=9;i++)box(171,13,i===0||i===9?10:3.3,cx,297,-56+i*50,wood);
    box(15,4,5,cx+66,288,118,trim);
  }
  for(const z of [-64,398])box(368,39,10,-367,298,z,trim);

  // Tokonoma: recessed ink painting with a small branch, not more table clutter.
  const niche=-117;
  box(143,5,320,niche,308,170,material(0x937961,{map:clay}));
  for(const x of [niche-73,niche+73])box(9,43,329,x,286,168,trim);
  box(154,44,12,niche,284,334,trim);
  box(156,66,13,niche,279,3,wood);
  const ink=painted(192,400,c=>{
    c.fillStyle='#756f53';c.fillRect(0,0,192,400);
    c.fillStyle='#c2b08b';c.fillRect(13,16,166,360);
    c.fillStyle='#e3d3ad';c.fillRect(23,62,146,265);
    c.fillStyle='#ae6251';c.beginPath();c.arc(119,126,21,0,Math.PI*2);c.fill();
    function mountain(points,color){
      c.fillStyle=color;c.beginPath();c.moveTo(...points[0]);points.slice(1).forEach(p=>c.lineTo(...p));c.closePath();c.fill();
    }
    mountain([[23,243],[55,229],[93,178],[116,212],[143,226],[169,247],[169,326],[23,326]],'#aba58d');
    mountain([[23,281],[59,258],[81,240],[108,271],[132,247],[169,277],[169,326],[23,326]],'#777963');
    c.strokeStyle='#d8ccab';c.lineWidth=2;
    for(let i=0;i<4;i++){c.beginPath();c.moveTo(35+i*6,290+i*6);c.quadraticCurveTo(94,276+i*10,159-i*4,301+i*4);c.stroke();}
  });
  const scroll=new THREE.Mesh(new THREE.PlaneGeometry(77,169),material(0xdac6a6,{map:ink}));
  scroll.rotation.x=Math.PI/2;scroll.position.set(niche-6,303,211);set.add(scroll);
  for(const z of [126,297])box(89,7,5,niche-6,299,z,trim);
  const jar=new THREE.Mesh(new THREE.LatheGeometry([[0,0],[12,0],[17,5],[18,18],[13,30],[7,35],[6,42],[4.8,42],[4.8,32],[8,25],[0,11]].map(p=>new THREE.Vector2(...p)),24),material(0x626051,{roughness:.57}));
  jar.rotation.x=Math.PI/2;jar.position.set(niche+30,270,9.5);set.add(jar);
  const branch=material(0x59402d),bud=material(0xd4a08c);
  function stem(a,b,r){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),dir=end.clone().sub(start);
    const twig=new THREE.Mesh(new THREE.CylinderGeometry(r*.56,r,dir.length(),6),branch);
    twig.position.copy(start).lerp(end,.5);twig.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());set.add(twig);
  }
  const n=niche+30,root=[n,270,48],fork=[n+1,268,82],tip=[n-17,277,113];
  stem(root,fork,1.7);stem(fork,tip,1.2);
  for(const p of [[n+22,271,105],[n-25,268,93],tip]){
    if(p!==tip)stem(fork,p,.9);
    const petal=new THREE.Mesh(new THREE.SphereGeometry(3,8,6),bud);
    petal.position.set(...p);petal.scale.set(1.3,.73,.85);set.add(petal);
  }

  // Recessed, lamp-lit joinery instead of a freestanding empty rack.
  rack.position.set(269,65,0);set.add(rack);
  const lining=material(0x725542,{map:clay});
  const bar=new THREE.MeshBasicMaterial({color:0xffbf79});
  box(422,12,339,0,247,172,lining,rack);
  for(let x=-199;x<=199;x+=16)box(2.4,3,322,x,239,172,wood,rack);
  for(const z of [54,184,302]){
    box(419,71,11,0,207,z,wood,rack);
    box(421,5,10,0,174,z,trim,rack);
    if(z!==54){
      box(399,4,1.6,0,181,z-6,bar,rack);
      const light=new THREE.PointLight(0xffbb75,3500,200,2);
      light.position.set(-23,194,z-8);rack.add(light);
    }
  }
  for(const x of [-208,208])box(11,74,341,x,206,171,trim,rack);
  box(425,72,16,0,207,341,wood,rack);
  const windowKey=new THREE.DirectionalLight(0xffe6c6,.49);
  windowKey.position.set(-285,20,390);windowKey.target.position.set(0,0,95);
  set.add(windowKey,windowKey.target);
  const wallWash=new THREE.PointLight(0xffcf9a,4600,315,2);
  wallWash.position.set(niche,223,295);set.add(wallWash);
  return {set,rack,table:top};
}
