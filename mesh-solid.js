export function readMesh(solid,color) {
  const {triVerts,vertProperties,numProp} = solid.getMesh();
  const positions = new Float32Array(triVerts.length*3);
  for (let i=0;i<triVerts.length;i++) positions.set(vertProperties.subarray(triVerts[i]*numProp,triVerts[i]*numProp+3),i*3);
  if (!positions.length || positions.some(n=>!Number.isFinite(n))) throw new Error('Не удалось построить замкнутую модель.');
  return {positions,color,volume:solid.volume()};
}

export function context(wasm) {
  const {CrossSection:C,Manifold:M} = wasm;
  const resources=[];
  const keep = resource => { resources.push(resource); return resource; };
  const make = polygons => {
    if(polygons.length) return keep(new C(polygons,'NonZero'));
    const unit=keep(C.square([1,1]));
    return keep(unit.subtract(unit));
  };
  const combine = solids => solids.length===1 ? solids[0] : keep(M.union(solids));
  const sectionUnion = sections => sections.length===1 ? sections[0] : keep(C.union(sections));
  const slice = (section,h,z=0) => {
    const solid = keep(section.extrude(h));
    return z ? keep(solid.translate([0,0,z])) : solid;
  };
  const subtract = (a,b) => keep(a.subtract(b));
  const intersect = (a,b) => keep(a.intersect(b));
  const inner = (section,amount) => keep(section.offset(-amount,'Round',2,48));
  return {CrossSection:C,make,combine,sectionUnion,slice,subtract,intersect,inner,keep,dispose:()=>resources.reverse().forEach(x=>x.delete())};
}
