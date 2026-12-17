export const triangleCount = ({indices,positions})=>indices?indices.length/3:positions.length/9;

export function binarySTL(parts) {
  const count = parts.reduce((sum,part)=>sum+triangleCount(part),0);
  const bytes = new ArrayBuffer(84+count*50);
  const out = new DataView(bytes);
  out.setUint32(80,count,true);
  let offset = 84;
  for (const {positions:p,indices} of parts) {
    const end=indices?.length ?? p.length/3;
    for (let i=0;i<end;i+=3,offset+=50) {
      const a=indices?indices[i]*3:i*3, b=indices?indices[i+1]*3:a+3, c=indices?indices[i+2]*3:a+6;
      const ax=p[b]-p[a], ay=p[b+1]-p[a+1], az=p[b+2]-p[a+2];
      const bx=p[c]-p[a], by=p[c+1]-p[a+1], bz=p[c+2]-p[a+2];
      const nx=ay*bz-az*by, ny=az*bx-ax*bz, nz=ax*by-ay*bx;
      const length=Math.hypot(nx,ny,nz)||1;
      out.setFloat32(offset,nx/length,true);
      out.setFloat32(offset+4,ny/length,true);
      out.setFloat32(offset+8,nz/length,true);
      for (let j=0;j<3;j++) {
        out.setFloat32(offset+12+j*4,p[a+j],true);
        out.setFloat32(offset+24+j*4,p[b+j],true);
        out.setFloat32(offset+36+j*4,p[c+j],true);
      }
    }
  }
  return new Blob([bytes],{type:'model/stl'});
}

const xmlEscapes={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'};
const xmlName = name => name ? ' name="'+name.replace(/[&<>"']/g,char=>xmlEscapes[char])+'"' : '';

// Plate instances refer to the printable assemblies, not their colour meshes.
function plateSettings(assemblies,count){
  const meta=(key,value)=>`<metadata key="${key}" value="${value}"/>`;
  const objects=assemblies.map(({id,name,first,size})=>{
    const parts=Array.from({length:size},(_,i)=>
      `<part id="${first+i}" subtype="normal_part">${meta('name',name+'_'+(i+1))}</part>`);
    return `<object id="${id}">${meta('name',name)}${parts.join('')}</object>`;
  });
  const plates=Array.from({length:count},(_,index)=>{
    const instances=assemblies.filter(a=>a.plate===index).map(({id})=>
      `<model_instance>${meta('object_id',id)}${meta('instance_id',0)}${meta('identify_id',id)}</model_instance>`);
    return `<plate>${meta('plater_id',index+1)}${meta('plater_name','Стол '+(index+1))}${instances.join('')}</plate>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?><config>${objects.join('')}${plates.join('')}</config>`;
}

export async function color3MF(parts, groups=[parts.length], {plateCount=0,bedSize=260}={}) {
  const JSZip = window.JSZip;
  const colors = [...new Set(parts.map(part=>part.color))];
  const names=parts.map(({plate,name},i)=>plateCount
    ? 'Table_'+String(plate+1).padStart(2,'0')+'_'+(name||'Деталь').replace(/[^а-яёa-z0-9]+/gi,'_')+'_'+(i+1)
    : name);
  const objects = parts.map(({positions,color,indices,angle},i)=>{
    const name=names[i];
    const points = new Map(), vertices = [], faces = [];
    const vertex = (x,y,z)=>`<vertex x="${x}" y="${y}" z="${z}"/>`;
    const triangle = (a,b,c)=>`<triangle v1="${a}" v2="${b}" v3="${c}"/>`;
    const round=n=>Math.round(n*1e6)/1e6;
    // The preview already contains the rotation. Undo it in local space
    // so the build item's matrix applies it exactly once.
    const radians=plateCount&&angle?angle*Math.PI/180:0;
    const c=Math.cos(radians),s=Math.sin(radians);
    const point=j=>[round(c*positions[j]+s*positions[j+1]),
      round(c*positions[j+1]-s*positions[j]),round(positions[j+2])];
    if (indices) {
      for (let j=0;j<positions.length;j+=3) vertices.push(vertex(...point(j)));
      for (let j=0;j<indices.length;j+=3) faces.push(triangle(indices[j],indices[j+1],indices[j+2]));
    } else {
      let face = [];
      for (let j=0;j<positions.length;j+=3) {
        const [x,y,z]=point(j);
        const key = `${x},${y},${z}`;
        if (!points.has(key)) {
          points.set(key,vertices.length);
          vertices.push(vertex(x,y,z));
        }
        face.push(points.get(key));
        if (face.length === 3) {
          if (new Set(face).size === 3) faces.push(triangle(...face));
          face = [];
        }
      }
    }
    return `<object id="${i+2}" type="model" pid="1" pindex="${colors.indexOf(color)}"${xmlName(plateCount?name+'_Mesh':name)}><mesh><vertices>${vertices.join('')}</vertices><triangles>${faces.join('')}</triangles></mesh></object>`;
  });
  const bases = colors.map((color,i)=>`<base name="Color ${i+1}" displaycolor="${color.toUpperCase()}"/>`).join('');
  let nextComponent=2;
  const assemblies=groups.map((count,i)=>{
    const id=parts.length+2+i;
    const first=nextComponent,{plate,angle=0}=parts[first-2];
    const name=plateCount?names[first-2]:null;
    const components=Array.from({length:count},()=>`<component objectid="${nextComponent++}"/>`).join('');
    return {id,plate,angle,name,first,size:count,xml:`<object id="${id}" type="model"${xmlName(name)}><components>${components}</components></object>`};
  });
  const items=assemblies.map(({id,plate,angle})=>{
    // Layout coordinates are centred on each configured bed. Keep mesh
    // coordinates local to preserve precision on distant beds.
    const c=Math.cos(angle*Math.PI/180),s=Math.sin(angle*Math.PI/180);
    const transform=plateCount?` transform="${c} ${s} 0 ${-s} ${c} 0 0 0 1 ${bedSize/2+(bedSize+40)*plate} ${bedSize/2} 0"`:'';
    return `<item objectid="${id}"${transform}/>`;
  }).join('');
  const zip = new JSZip();
  const configType=plateCount?'<Default Extension="config" ContentType="application/xml"/>':'';
  const metadata=plateCount?'<metadata name="Application">DEXEL 3D</metadata><metadata name="OrcaSlicer">2.3.2</metadata>':'';
  if(plateCount)zip.file('Metadata/model_settings.config',plateSettings(assemblies,plateCount));
  zip.file('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>'+configType+'</Types>');
  zip.file('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>');
  zip.file('3D/3dmodel.model',`<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="ru" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">${metadata}<resources><basematerials id="1">${bases}</basematerials>${objects.join('')}${assemblies.map(({xml})=>xml).join('')}</resources><build>${items}</build></model>`);
  return zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'model/3mf'});
}

export function download(blob,name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}
