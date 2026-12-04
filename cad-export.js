export function binarySTL(parts) {
  const count = parts.reduce((sum,part)=>sum+part.positions.length/9,0);
  const bytes = new ArrayBuffer(84+count*50);
  const out = new DataView(bytes);
  out.setUint32(80,count,true);
  let offset = 84;
  for (const {positions:p} of parts) {
    for (let i=0;i<p.length;i+=9,offset+=50) {
      const ax=p[i+3]-p[i], ay=p[i+4]-p[i+1], az=p[i+5]-p[i+2];
      const bx=p[i+6]-p[i], by=p[i+7]-p[i+1], bz=p[i+8]-p[i+2];
      const normal=[ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx];
      const length=Math.hypot(...normal)||1;
      normal.forEach((value,j)=>out.setFloat32(offset+j*4,value/length,true));
      for (let j=0;j<9;j++) out.setFloat32(offset+12+j*4,p[i+j],true);
    }
  }
  return new Blob([bytes],{type:'model/stl'});
}

const xmlEscapes={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'};
const xmlName = name => name ? ' name="'+name.replace(/[&<>"']/g,char=>xmlEscapes[char])+'"' : '';

export async function color3MF(parts) {
  const JSZip = window.JSZip;
  const colors = [...new Set(parts.map(part=>part.color))];
  const objects = parts.map(({positions,color,name},i)=>{
    const points = new Map(), vertices = [], faces = [];
    let face = [];
    for (let j=0;j<positions.length;j+=3) {
      const coordinates = [...positions.subarray(j,j+3)].map(v=>Math.round(v*1e6)/1e6);
      const key = coordinates.join(',');
      if (!points.has(key)) {
        points.set(key,vertices.length);
        const [x,y,z] = coordinates;
        vertices.push(`<vertex x="${x}" y="${y}" z="${z}"/>`);
      }
      face.push(points.get(key));
      if (face.length === 3) {
        if (new Set(face).size === 3) faces.push(`<triangle v1="${face[0]}" v2="${face[1]}" v3="${face[2]}"/>`);
        face = [];
      }
    }
    return `<object id="${i+2}" type="model" pid="1" pindex="${colors.indexOf(color)}"${xmlName(name)}><mesh><vertices>${vertices.join('')}</vertices><triangles>${faces.join('')}</triangles></mesh></object>`;
  });
  const bases = colors.map((color,i)=>`<base name="Color ${i+1}" displaycolor="${color.toUpperCase()}"/>`).join('');
  const components = parts.map((_,i)=>`<component objectid="${i+2}"/>`).join('');
  const zip = new JSZip();
  zip.file('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>');
  zip.file('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>');
  zip.file('3D/3dmodel.model',`<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="ru" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><basematerials id="1">${bases}</basematerials>${objects.join('')}<object id="${parts.length+2}" type="model"><components>${components}</components></object></resources><build><item objectid="${parts.length+2}"/></build></model>`);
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
