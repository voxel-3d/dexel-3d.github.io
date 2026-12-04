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

export async function color3MF(parts, groups=[parts.length]) {
  const JSZip = window.JSZip;
  const colors = [...new Set(parts.map(part=>part.color))];
  const objects = parts.map(({positions,color,name,indices},i)=>{
    const points = new Map(), vertices = [], faces = [];
    const vertex = (x,y,z)=>`<vertex x="${x}" y="${y}" z="${z}"/>`;
    const triangle = (a,b,c)=>`<triangle v1="${a}" v2="${b}" v3="${c}"/>`;
    const round=n=>Math.round(n*1e6)/1e6;
    if (indices) {
      for (let j=0;j<positions.length;j+=3) vertices.push(vertex(round(positions[j]),round(positions[j+1]),round(positions[j+2])));
      for (let j=0;j<indices.length;j+=3) faces.push(triangle(indices[j],indices[j+1],indices[j+2]));
    } else {
      let face = [];
      for (let j=0;j<positions.length;j+=3) {
        const x=round(positions[j]),y=round(positions[j+1]),z=round(positions[j+2]);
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
    return `<object id="${i+2}" type="model" pid="1" pindex="${colors.indexOf(color)}"${xmlName(name)}><mesh><vertices>${vertices.join('')}</vertices><triangles>${faces.join('')}</triangles></mesh></object>`;
  });
  const bases = colors.map((color,i)=>`<base name="Color ${i+1}" displaycolor="${color.toUpperCase()}"/>`).join('');
  let nextComponent=2;
  const assemblies=groups.map((count,i)=>{
    const id=parts.length+2+i;
    const components=Array.from({length:count},()=>`<component objectid="${nextComponent++}"/>`).join('');
    return {id,xml:`<object id="${id}" type="model"><components>${components}</components></object>`};
  });
  const items=assemblies.map(({id})=>`<item objectid="${id}"/>`).join('');
  const zip = new JSZip();
  zip.file('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>');
  zip.file('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>');
  zip.file('3D/3dmodel.model',`<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="ru" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><basematerials id="1">${bases}</basematerials>${objects.join('')}${assemblies.map(({xml})=>xml).join('')}</resources><build>${items}</build></model>`);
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
