const EPS = .02;
const CELL_GAP = 1.5;

function outline({shape, width, depth, radius, sides}) {
  if (shape !== 'rectangle') {
    const n = shape === 'polygon' ? sides : 96;
    const points = Array.from({length:n}, (_, i) => {
      const angle = 2 * Math.PI * i / n;
      return [Math.cos(angle), Math.sin(angle)];
    });
    const sx = Math.max(...points.map(([x]) => x));
    const sy = Math.max(...points.map(([,y]) => y));
    return points.map(([x,y]) => [x * width / (2*sx), y * depth / (2*sy)]);
  }
  const x = width / 2, y = depth / 2;
  const r = Math.min(radius, x-EPS, y-EPS);
  if (!r) return [[-x,-y],[x,-y],[x,y],[-x,y]];
  return [[x-r,y-r],[-x+r,y-r],[-x+r,-y+r],[x-r,-y+r]].flatMap(([cx,cy], corner) =>
    Array.from({length:9}, (_, i) => {
      const angle = (corner + i/8) * Math.PI/2;
      return [cx+r*Math.cos(angle),cy+r*Math.sin(angle)];
    }));
}

function boardHoles(p) {
  if (p.board === 'none') return [];
  if (p.board === 'uno') return [[13.97,2.54],[66.04,7.62],[66.04,35.56],[15.24,50.8]]
    .map(([x,y]) => [x-34.29,y-26.67]);
  const [x,y] = p.board === 'pi' ? [58,49] : [p.pitchX,p.pitchY];
  return [[-x/2,-y/2],[x/2,-y/2],[x/2,y/2],[-x/2,y/2]];
}

export function buildBox(wasm, p, relief = []) {
  const {CrossSection,Manifold} = wasm;
  const resources = [];
  const keep = item => { resources.push(item); return item; };
  const extrude = (section, height, z = 0) => {
    const solid = keep(section.extrude(height));
    return z ? keep(solid.translate([0,0,z])) : solid;
  };
  const block = (w,d,h,x,y,z) => keep(keep(Manifold.cube([w,d,h]))
    .translate([x-w/2,y-d/2,z]));
  const cylinder = (r,h,x,y,z) => keep(keep(Manifold.cylinder(h,r,r,40)).translate([x,y,z]));
  const union = solids => solids.length === 1 ? solids[0] : keep(Manifold.union(solids));
  const subtract = (solid, cuts) => cuts.length ? keep(Manifold.difference([solid,...cuts])) : solid;
  const intersect = (a,b) => keep(Manifold.intersection(a,b));
  const sectionRect = (x,y,w,d) => keep(new CrossSection([[[x,y],[x+w,y],[x+w,y+d],[x,y+d]]]));
  const shift = (section, amount) => keep(section.offset(amount,p.shape === 'polygon' || !p.radius ? 'Miter' : 'Round',2,96));
  const {width:w,depth:d,height:h,wall:t,skin:b,gap:g,lip:l} = p;
  const top = b+h;
  const sliding = p.lid === 'slide';
  const snap = p.lid === 'snap';
  const magnetic = p.lid === 'magnet';
  const overlap = p.lid === 'overlap' || snap;
  const plug = p.lid === 'flush' || magnetic;
  const stop = sliding ? b+2*g+.7 : plug ? l+g : 0;
  if (sliding && (p.shape !== 'rectangle' || p.radius !== 0)) throw new Error('Для крышки-пенала выберите прямоугольник без скругления.');
  if (stop >= h-1) throw new Error('Уменьшите глубину посадки или увеличьте высоту коробки.');
  if (snap && (p.shape !== 'rectangle' || p.radius > Math.min(w,d)/4 || l < 4 || l >= h-1)) {
    throw new Error('Для защёлок нужен прямоугольник и глубина крышки от 4 мм, меньше высоты коробки.');
  }
  if (p.insert && p.columns*p.rows > 1) throw new Error('Для цельного вкладыша установите одну ячейку.');
  if (p.board !== 'none' && (p.columns*p.rows > 1 || p.insert || p.tray)) throw new Error('Для платы нужна одна ячейка без вкладыша.');
  if (p.lid !== 'none' && !sliding && l >= h) throw new Error('Глубина крышки должна быть меньше внутренней высоты.');
  if (p.lid !== 'none' && g >= Math.min(w,d)/4) throw new Error('Слишком большой зазор для выбранного размера.');
  try {
    const inner = keep(new CrossSection([outline(p)]));
    const outer = shift(inner,t);
    let base = extrude(outer, top);
    const cavity = extrude(inner,h+EPS,b);
    const cavityCuts = [];
    const partitions = p.columns*p.rows > 1;
    const dividerHeight = h-stop;
    if (p.tray || partitions) {
      // Carve individual pockets, leaving structural divider material between them.
      const cw = (w-(p.columns-1)*CELL_GAP)/p.columns;
      const cd = (d-(p.rows-1)*CELL_GAP)/p.rows;
      if (cw < 4 || cd < 4) throw new Error('Ячейки слишком узкие. Уменьшите их количество.');
      for (let x=0;x<p.columns;x++) for (let y=0;y<p.rows;y++) {
        const cell = keep(inner.intersect(sectionRect(-w/2+x*(cw+CELL_GAP),-d/2+y*(cd+CELL_GAP),cw,cd)));
        if (cell.isEmpty()) continue;
        if (p.tray) {
          const rounding = Math.min(3, cw*.22, cd*.22, dividerHeight*.35);
          const slices = [];
          // Convex hull of offset slices approximates a continuous floor fillet.
          for (let i=0;i<=6;i++) {
            const a = i*Math.PI/12;
            const shrunk = keep(cell.offset(-rounding*(1-Math.sin(a)),'Round',2,48));
            if (!shrunk.isEmpty()) slices.push(extrude(shrunk,EPS,b+rounding*(1-Math.cos(a))));
          }
          slices.push(extrude(cell,EPS,top+EPS));
          cavityCuts.push(keep(Manifold.hull(slices)));
        } else {
          cavityCuts.push(extrude(cell,h+EPS,b));
        }
      }
      if (stop) cavityCuts.push(extrude(inner,stop+EPS,top-stop));
    } else {
      cavityCuts.push(cavity);
    }
    base = subtract(base,cavityCuts);

    const wallCuts = [];
    for (const cut of p.cuts) {
      const horizontal = cut.side === 'front' || cut.side === 'back';
      const span = horizontal ? w : d;
      const wallEdge = horizontal ? d/2 : w/2;
      const side = cut.side === 'front' || cut.side === 'left' ? -1 : 1;
      const height = cut.shape === 'circle' ? cut.width : cut.height;
      if (Math.abs(cut.offset)+cut.width/2 > span/2-2 || cut.z-height/2 < b+.8 || cut.z+height/2 > top-Math.max(2,stop+.8)) {
        throw new Error('Вырез должен оставаться выше дна, ниже посадки крышки и вдали от углов.');
      }
      const thickness = wallEdge+t+EPS;
      const cutZ = cut.z-height/2;
      const near = side*thickness/2;
      if (cut.shape === 'circle') {
        const bore = keep(Manifold.cylinder(thickness,cut.width/2,cut.width/2,48,true));
        const turned = keep(bore.rotate(horizontal ? [90,0,0] : [0,90,0]));
        wallCuts.push(keep(turned.translate(horizontal ? [cut.offset,near,cut.z] : [near,cut.offset,cut.z])));
      } else {
        wallCuts.push(horizontal
          ? block(cut.width,thickness,height,cut.offset,near,cutZ)
          : block(thickness,cut.width,height,near,cut.offset,cutZ));
      }
    }

    const mounts = boardHoles(p);
    if (mounts.length) {
      const bossHeight = Math.min(6,h-stop-.4);
      const posts = [];
      const holes = [];
      for (const [x,y] of mounts) {
        const post = cylinder(3,bossHeight+EPS,x,y,b-EPS);
        if (Math.abs(intersect(post,cavity).volume()-post.volume()) > Math.PI*9*EPS + .05) {
          throw new Error('Монтажные стойки не помещаются. Увеличьте размер или измените шаг отверстий ESP32.');
        }
        posts.push(post);
        holes.push(cylinder(p.board === 'esp' ? 1.15 : 1.35,bossHeight+.1,x,y,b+.5));
      }
      base = subtract(union([base,...posts]),holes);
    }
    if (wallCuts.length) {
      const shell = subtract(extrude(outer,top),[cavity]);
      base = subtract(base,wallCuts.map(cut => intersect(cut,shell)));
    }

    let lid, lidSeat = top;
    let decoration;
    if (sliding) {
      const rail = Math.min(t*.52,1.8);
      const lip = Math.min(l,h*.3);
      lidSeat = top-lip-b-g;
      if (lidSeat <= b+.5) throw new Error('Уменьшите глубину направляющей крышки.');
      if (partitions || p.tray) {
        // Clear the upper tracks of internal dividers for the sliding panel.
        base = subtract(base,[extrude(inner,top-lidSeat+EPS,lidSeat)]);
      }
      const trackW = w+rail*2;
      const trackY = -d/2-t-EPS;
      const trackEnd = d/2+Math.min(t*.4,.7);
      base = subtract(base,[block(trackW,trackEnd-trackY,b+2*g,0,(trackY+trackEnd)/2,lidSeat-g)]);
      lid = block(trackW-2*g,trackEnd-trackY-g,b,0,(trackY+EPS+trackEnd-g)/2,0);
      decoration = keep(inner.offset(-g-1));
    } else if (p.lid !== 'none') {
      const cap = overlap ? shift(outer,t+g) : outer;
      lid = extrude(cap,b);
      decoration = keep(inner.offset(-g-1));
      if (overlap || plug) {
        const ringOuter = overlap ? cap : shift(inner,-g);
        const ringInner = overlap ? shift(outer,g) : shift(ringOuter,-Math.min(t,2));
        const ring = keep(ringOuter.subtract(ringInner));
        lid = union([lid,extrude(ring,l+EPS,-l)]);
      }
      if (snap) {
        const tabW = Math.min(w*.22,12);
        const split = 1.2;
        const skirtY = d/2+t+g+t/2;
        const slots = [], catches = [], pockets = [];
        for (const s of [-1,1]) {
          for (const x of [-tabW/2-split/2,tabW/2+split/2]) {
            slots.push(block(split,t+g+2,l*.75,x,s*skirtY,-l-EPS));
          }
          catches.push(block(tabW,t+g+.45,1.1,0,s*(d/2+t+(t+g-.45)/2),-l+.6));
          pockets.push(block(tabW+2*g,Math.min(1.4,t),1.1+2*g,0,s*(d/2+t),top-l+.6-g));
        }
        base = subtract(base,pockets);
        lid = union([subtract(lid,slots),...catches]);
      }
      if (magnetic) {
        const r = p.magnetDiameter/2+g/2;
        const magnetDepth = p.magnetDepth;
        const pad = r+1.3;
        const spans = [[-.27,-.27],[.27,-.27],[.27,.27],[-.27,.27]];
        const posts = [], caps = [], holes = [], lidHoles = [];
        if (magnetDepth+.8 > l+b) throw new Error('Увеличьте глубину крышки или уменьшите толщину магнита.');
        for (const [a,c] of spans) {
          const x = a*w, y = c*d;
          const post = cylinder(pad,h+EPS,x,y,b-EPS);
          if (Math.abs(intersect(post,cavity).volume()-post.volume()) > Math.PI*pad*pad*EPS+.1 ||
              w*.54 < pad*2+.5 || d*.54 < pad*2+.5) throw new Error('Магниты не помещаются вдоль углов. Увеличьте коробку или уменьшите диаметр.');
          // The lid pads enter a shallow counterbore in each base boss.
          const padHeight = Math.max(1,magnetDepth-b+.8);
          posts.push(post);
          caps.push(cylinder(pad,padHeight+EPS,x,y,-padHeight));
          holes.push(cylinder(pad+g,padHeight+g+EPS,x,y,top-padHeight-g));
          holes.push(cylinder(r,magnetDepth+EPS,x,y,top-padHeight-g-magnetDepth));
          lidHoles.push(cylinder(r,magnetDepth+EPS,x,y,-padHeight-EPS));
        }
        base = subtract(union([base,...posts]),holes);
        lid = subtract(union([lid,...caps]),lidHoles);
      }
    }

    if (lid && relief.length) {
      const marks = keep(CrossSection.union(relief));
      const safe = keep(marks.intersect(decoration));
      if (!safe.isEmpty()) lid = union([lid,extrude(safe,.8+EPS,b-EPS)]);
    }
    if (lid && intersect(base,keep(lid.translate([0,0,lidSeat]))).volume() > .02) {
      throw new Error('В закрытом положении детали пересекаются. Увеличьте зазор или измените размеры посадки.');
    }
    const liner = p.insert ? extrude(shift(inner,-Math.max(g,.6)),1.6) : null;
    const solids = [['box.stl',base,0],['lid.stl',lid,lidSeat],['insert.stl',liner,b]];
    const parts = solids.filter(([,solid]) => solid).map(([name,raw,seat]) => {
      const solid = keep(raw.setTolerance(.002));
      const components = solid.decompose();
      try {
        if (solid.status() !== 'NoError' || solid.isEmpty() || components.length !== 1) {
          throw new Error(name + ': параметры образуют пустую или разъединённую деталь. Проверьте вырезы и посадку.');
        }
      } finally { components.forEach(component => component.delete()); }
      const {vertProperties,triVerts,numProp} = solid.getMesh();
      const bounds = solid.boundingBox();
      const positions = new Float32Array(triVerts.length*3);
      for (let i=0;i<triVerts.length;i++) {
        const offset = triVerts[i]*numProp;
        positions.set(vertProperties.subarray(offset,offset+3),i*3);
      }
      if (!positions.length || !positions.every(Number.isFinite)) throw new Error('Геометрия содержит недопустимые координаты.');
      return {name,positions,bounds,seat,volume:solid.volume()};
    });
    return {parts,inner:[w,d,h]};
  } finally { resources.reverse().forEach(item => item.delete()); }
}
