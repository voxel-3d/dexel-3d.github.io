import ManifoldModule from 'manifold';

export const engine = ManifoldModule().then(wasm => { wasm.setup(); return wasm; });

const circle = (r,x=0,y=0,n=64) => Array.from({length:n},(_,i)=>{
  const t = i*Math.PI*2/n;
  return [x+r*Math.cos(t),y+r*Math.sin(t)];
});
const rect = (w,h,x=0,y=0) => [[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]];

function shape(w,h,type) {
  if (type === 'round') return circle(w/2);
  if (type === 'shield') return [[0,-h/2],[w*.32,-h*.30],[w/2,-h*.08],[w/2,h*.43],[w*.39,h/2],[-w*.39,h/2],[-w/2,h*.43],[-w/2,-h*.08],[-w*.32,-h*.30]];
  const r = Math.min(3,w/7,h/7);
  return [[w/2-r,h/2-r],[-w/2+r,h/2-r],[-w/2+r,-h/2+r],[w/2-r,-h/2+r]].flatMap(([x,y],corner)=>
    Array.from({length:9},(_,i)=>{
      const a = (corner+i/8)*Math.PI/2;
      return [x+r*Math.cos(a),y+r*Math.sin(a)];
    }));
}

function maskRows(cols,rows,w,h,active) {
  const regions = [];
  const dx = w/cols, dy = h/rows;
  for (let y=0;y<rows;y++) {
    for (let x=0;x<cols;x++) {
      if (!active(x,y)) continue;
      const start = x;
      while (x+1<cols && active(x+1,y)) x++;
      regions.push(rect((x-start+1)*dx,dy,(start+x+1)*dx/2-w/2,h/2-(y+.5)*dy));
    }
  }
  return regions;
}

function textPolygons(text,w,h,x,y,font,mirror=false) {
  if (!text.trim()) return [];
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w/.33);
  canvas.height = Math.ceil(h/.33);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.font = `bold ${Math.floor(canvas.height*.94)}px ${font}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(text,canvas.width/2,canvas.height*.51,canvas.width-2);
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  return maskRows(canvas.width,canvas.height,w,h,(i,j)=>pixels[(j*canvas.width+i)*4+3]>127)
    .map(poly=>poly.map(([px,py])=>[x+(mirror?-px:px),y+py]));
}

function readMesh(solid,color) {
  const {triVerts,vertProperties,numProp} = solid.getMesh();
  const positions = new Float32Array(triVerts.length*3);
  for (let i=0;i<triVerts.length;i++) positions.set(vertProperties.subarray(triVerts[i]*numProp,triVerts[i]*numProp+3),i*3);
  if (!positions.length || positions.some(n=>!Number.isFinite(n))) throw new Error('Не удалось построить замкнутую модель.');
  return {positions,color,volume:solid.volume()};
}

function context(wasm) {
  const {CrossSection:C,Manifold:M} = wasm;
  const resources=[];
  const keep = resource => { resources.push(resource); return resource; };
  const make = polygons => keep(new C(polygons,'NonZero'));
  const combine = solids => solids.length===1 ? solids[0] : keep(M.union(solids));
  const sectionUnion = sections => sections.length===1 ? sections[0] : keep(C.union(sections));
  const slice = (section,h,z=0) => {
    const solid = keep(section.extrude(h));
    return z ? keep(solid.translate([0,0,z])) : solid;
  };
  const subtract = (a,b) => keep(a.subtract(b));
  const intersect = (a,b) => keep(a.intersect(b));
  const inner = (section,amount) => keep(section.offset(-amount,'Round',2,48));
  return {make,combine,sectionUnion,slice,subtract,intersect,inner,keep,dispose:()=>resources.reverse().forEach(x=>x.delete())};
}

const fonts={sans:'CadSans',mono:'CadMono',serif:'CadSerif'};
const white = '#f6f1e4';

export function buildModel(wasm,kind,p,image,qrEncoder) {
  const m=context(wasm);
  const parts=[], fused=[], separate=[];
  const add = (solid,color,detached=false)=>{
    if (solid.isEmpty()) return;
    parts.push({solid,color});
    (detached?separate:fused).push(solid);
  };
  const solid = (section,h,z,color,detached=false)=>add(m.slice(section,h,z),color,detached);
  const fitText = (text,w,h,x,y,top,z,color,font=fonts.sans,mirror=false,clip)=>{
    const contours=textPolygons(text,w,h,x,y,font,mirror);
    if (!contours.length) return;
    const section=m.inner(m.make(contours),.035);
    solid(clip?m.intersect(section,clip):section,top,z,color);
  };
  const ear=(face,x,y)=>{
    const outer=m.make([circle(4.5,x,y)]);
    return m.subtract(m.sectionUnion([face,outer]),m.make([circle(2.2,x,y)]));
  };
  const stand=(w,x,y,color)=>{
    const foot=m.slice(m.make([rect(w,22,x,y)]),3);
    const rails=m.slice(m.make([rect(w,3,x,y-4),rect(w,3,x,y+4)]),4,3);
    add(m.combine([foot,rails]),color,true);
  };
  const frame=(face,h,z,color)=>solid(m.subtract(face,m.inner(face,1.35)),h,z,color);
  try {
    if (kind==='chevron') {
      const [w,h0]=p.size.split('x').map(Number), h=p.shape==='round'?w:h0;
      const face=m.make([shape(w,h,p.shape)]);
      solid(face,p.base,0,p.body);
      frame(face,p.rim,p.base,p.border);
      const safe = m.inner(face,2.4);
      const width=w*(p.shape==='shield'?.68:p.shape==='round'?.76:.91);
      const double=p.lines==='2';
      fitText(p.text,width,h*(double?.27:.53),0,double?h*.16:0,p.letters,p.base,p.ink,fonts[p.font],false,safe);
      if (double) fitText(p.second,width,h*.24,0,-h*.14,p.letters,p.base,p.ink,fonts[p.font],false,safe);
    }
    if (kind==='keychain') {
      const pet=p.style==='pet', w=pet?63:75, h=pet?29:19;
      const face=m.make([shape(w,h,'rectangle')]);
      const base = p.ear==='none' ? face : p.ear==='top' ? ear(face,0,h/2+2) :
        ear(face,(p.ear==='right'?1:-1)*(w/2+2),0);
      solid(base,2.7,pet?.65:0,p.body);
      const top=pet?3.35:2.7;
      frame(face,.65,top,p.border);
      const safe=m.inner(face,2);
      fitText(p.text.toUpperCase(),pet?w-7:w-25,h*.68,pet?0:-8,0,.65,top,p.ink,fonts.mono,false,safe);
      if (pet) {
        fitText(p.phone,w-6,h*.47,0,0,.65,0,p.ink,fonts.mono,true,safe);
      } else {
        fitText(p.region,12,p.mark==='none'?11:7,w/2-9,p.mark==='none'?0:3,.65,top,p.ink,fonts.mono);
        solid(m.make([rect(.7,h-3,w/2-17,0)]),.65,top,p.border);
        if (p.mark==='rus') fitText('RUS',10,4,w/2-9,-3.6,.65,top,p.ink,fonts.mono);
        if (p.mark==='flag') ['#ffffff','#1643a0','#cf292d'].forEach((color,i)=>
          solid(m.make([rect(10,1.15,w/2-9,-2.5-i*1.15)]),.45,top,color));
      }
    }
    if (kind==='qr') {
      const escapeWifi = value => value.replace(/[\\;,:"]/g,'\\$&');
      const escapeVcard = value => value.replace(/[\\;,]/g,'\\$&').replace(/\r?\n/g,'\\n');
      let payload = p.payload.trim();
      if (p.content==='link') {
        if (payload.startsWith('@')) payload='https://t.me/'+payload.slice(1);
        let url;
        try { url=new URL(payload); } catch { throw new Error('Введите полную ссылку или @имя в Telegram.'); }
        if (!['https:','http:','tg:'].includes(url.protocol)) throw new Error('Поддерживаются ссылки HTTP, HTTPS и Telegram.');
      }
      if (p.content==='wifi') {
        if (!payload || (p.security!=='nopass' && !p.password)) throw new Error('Укажите имя Wi-Fi и пароль для выбранной защиты.');
        payload=`WIFI:T:${p.security};S:${escapeWifi(payload)};${p.security==='nopass'?'':`P:${escapeWifi(p.password)};`}H:${p.hiddenNetwork?'true':'false'};;`;
      }
      if (p.content==='vcard') {
        if (!payload || !p.phone) throw new Error('Введите имя и телефон для визитки.');
        payload=`BEGIN:VCARD\r\nVERSION:3.0\r\nN:${escapeVcard(payload)};;;;\r\nFN:${escapeVcard(payload)}\r\nTEL:${escapeVcard(p.phone)}\r\nEND:VCARD`;
      }
      const qr=qrEncoder(payload);
      const n=qr.getModuleCount(), pitch=p.size/(n+8);
      if (pitch<.65) throw new Error('Увеличьте размер таблички или сократите данные. Модуль должен быть от 0,65 мм.');
      const w=p.size+6, h=p.size+6+(p.heading?12:0)+(p.caption?10:0);
      const cy=((p.caption?10:0)-(p.heading?12:0))/2;
      const face=m.make([shape(w,h,'rectangle')]);
      let base=p.style==='key' ? ear(face,0,h/2+2) : face;
      if (p.style==='wall') base=m.subtract(base,m.make([circle(1.6,-w/2+3.1,h/2-4),circle(1.6,w/2-3.1,h/2-4)]));
      let board=m.slice(base,3.8);
      if (p.nfc) board=m.subtract(board,m.slice(m.make([circle(12.8)]),1.25,1.25));
      add(board,white);
      const cells=maskRows(n,n,n*pitch,n*pitch,(x,y)=>qr.isDark(y,x))
        .map(poly=>poly.map(([x,y])=>[x,y+cy]));
      solid(m.inner(m.make(cells),.03),.65,3.8,'#141414');
      fitText(p.heading,w-12,9,0,h/2-6,.65,3.8,'#141414');
      fitText(p.caption,w-12,7,0,-h/2+5,.65,3.8,'#141414');
      if (p.style==='desk') stand(w*.68,0,h/2+15,white);
    }
    if (kind==='lithophane') {
      const w=p.size, h=w*image.height/image.width;
      if (h>245 || h<8) throw new Error('Измените ширину. Высота рисунка должна быть от 8 до 245 мм.');
      if (p.style==='light') {
        const panel=lightPanel(image,w,h,Number(p.curve));
        const holderOffset = h/2+16;
        const foot=m.slice(m.make([rect(w*.76,26,0,holderOffset)]),3);
        // A wide channel seats a straight panel or the middle section of a curved panel.
        const rails=m.slice(m.make([rect(w*.29,4,0,holderOffset-4),rect(w*.29,4,0,holderOffset+4)]),6,3);
        const holder=readMesh(m.combine([foot,rails]),white);
        return {parts:[panel,holder],stl:[panel,holder]};
      }
      const backing=m.make([shape(w+4,h+4,'rectangle')]);
      const base=p.relief==='key' ? ear(backing,(w+4)/2+2,0) : backing;
      solid(base,p.base,0,p.body);
      if (p.rim) frame(backing,.7,p.base,p.body);
      const levels=Number(p.layers);
      for (let i=0;i<levels-1;i++) {
        const regions=maskRows(image.width,image.height,w,h,(x,y)=>{
          const pixel=image.pixels[y*image.width+x];
          return Math.floor((255-pixel)*levels/256)===i+1;
        });
        if (regions.length) solid(m.inner(m.make(regions),.035),.45*(i+1),p.base,p['color'+(i+1)]);
      }
      if (p.relief==='stand') stand(w*.7,0,h/2+15,p.body);
    }
    const model = parts.map(({solid:mesh,color})=>readMesh(mesh,color));
    return {parts:model,stl:[...m.combine(fused).decompose().map(piece=>{
      m.keep(piece);
      return readMesh(piece,'#ffffff');
    }),...separate.map(mesh=>readMesh(mesh,white))]};
  } finally { m.dispose(); }
}

function lightPanel(image,w,h,degrees) {
  const cols=image.width, rows=image.height, angle=degrees*Math.PI/180, r=angle?w/angle:0;
  const vertices=[], indices=[];
  let volume=0;
  for (let layer=0;layer<2;layer++) {
    for (let y=0;y<=rows;y++) for (let x=0;x<=cols;x++) {
      const px=(x/cols-.5)*w, py=(y/rows-.5)*h;
      const brightness=image.pixels[Math.min(rows-1,rows-y)*cols+Math.min(cols-1,x)];
      const thickness=layer?.8+2.4*(255-brightness)/255:0;
      const theta=x/cols*angle-angle/2;
      vertices.push(r?(r-thickness)*Math.sin(theta):px,py,r?r*(1-Math.cos(theta))+thickness*Math.cos(theta):thickness);
    }
  }
  const stride=cols+1, plane=stride*(rows+1);
  const quad=(a,b,c,d)=>indices.push(a,b,c,a,c,d);
  for (let y=0;y<rows;y++) for (let x=0;x<cols;x++) {
    const a=y*stride+x, b=a+1, c=b+stride, d=a+stride;
    quad(a,d,c,b);
    quad(a+plane,b+plane,c+plane,d+plane);
  }
  for (let x=0;x<cols;x++) {
    const far=rows*stride+x;
    quad(x,x+1,x+1+plane,x+plane);
    quad(far+1,far,far+plane,far+1+plane);
  }
  for (let y=0;y<rows;y++) {
    const left=y*stride, right=left+cols;
    quad(left+stride,left,left+plane,left+stride+plane);
    quad(right,right+stride,right+stride+plane,right+plane);
  }
  const positions=new Float32Array(indices.length*3);
  indices.forEach((v,i)=>positions.set(vertices.slice(v*3,v*3+3),i*3));
  for (let i=0;i<positions.length;i+=9) {
    const [a,b,c,d,e,f,g,j,k]=positions.subarray(i,i+9);
    volume+=(a*(e*k-f*j)+b*(f*g-d*k)+c*(d*j-e*g))/6;
  }
  return {positions,color:white,volume:Math.abs(volume)};
}
