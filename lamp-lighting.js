import * as THREE from 'three';

export function showWinding(group,p,view,color,power){
  const floor=(p.feet?6:0)+9.5-.95;
  const exploded=view==='exploded';
  const base=p.winding==='base';
  const source=new THREE.MeshStandardMaterial({color:'#fff1ce',emissive:color,emissiveIntensity:power*1.6});
  function add(shape,x,y,z,rotation=0){
    const mesh=new THREE.Mesh(shape,source);
    mesh.name='Подсветка · демонстрация';
    mesh.position.set(x,y,floor+z);
    mesh.rotation.z=rotation;
    group.add(mesh);
  }
  if(base){
    const socket=p.socket.startsWith('e');
    const height=socket?24:p.socket==='rod'?p.height*.7:9;
    const z=exploded?16:0;
    const body=new THREE.CylinderGeometry(p.mount/2,p.mount/2,height,56);
    add(body.rotateX(Math.PI/2),0,0,z+height/2);
    if(socket)add(new THREE.SphereGeometry(Math.min(17,p.mount*.46),32,24),0,0,z+height+8);
    return;
  }
  const shift=exploded?14:0;
  const radius=exploded?20:15;
  if(p.winding==='vertical'){
    const length=p.height-18;
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2;
      add(new THREE.BoxGeometry(1,8,length),(radius+.5)*Math.cos(a),(radius+.5)*Math.sin(a),shift+5+length/2,a);
    }
    return;
  }
  // Wrap a continuous 8 mm ribbon around the four flat faces and their diagonals.
  const positions=[],indices=[];
  const path=[[radius,0],[radius,5],[5,radius],[0,radius],[-5,radius],[-radius,5],
    [-radius,0],[-radius,-5],[-5,-radius],[0,-radius],[5,-radius],[radius,-5]];
  for(let i=0;11+i+8<=p.height-10;i++){
    const [x,y]=path[i%path.length];
    const z=shift+11+i;
    positions.push(x,y,z,x,y,z+8);
    const v=i*2;
    if(i)indices.push(v-2,v,v+1,v-2,v+1,v-1);
  }
  const strip=new THREE.BufferGeometry();
  strip.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  strip.setIndex(indices);
  strip.computeVertexNormals();
  source.side=THREE.DoubleSide;
  add(strip,0,0,0);
}
