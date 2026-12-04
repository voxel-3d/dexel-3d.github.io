import {Shape} from 'three';
import {buildPackaging} from './box-special.js';
import {cutBounds,cutExtent,cutProfiles,isFlatCut,usesWidth,wallCoordinate} from './box-cut-shapes.js?v=box-panel-1';

const EPS = .02;
const CELL_GAP = 1.5;

function outline({shape, width, depth, radius, sides, corner}) {
  if(shape==='oval'){
    const profile=new Shape();
    profile.absellipse(0,0,width/2,depth/2,0,Math.PI*2);
    return profile.getPoints(48).slice(0,-1).map(point=>point.toArray());
  }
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
  if(r&&corner==='chamfer') return [[x-r,y],[-x+r,y],[-x,y-r],[-x,-y+r],[-x+r,-y],[x-r,-y],[x,-y+r],[x,y-r]];
  if (!r) return [[-x,-y],[x,-y],[x,y],[-x,y]];
  return [[x-r,y-r],[-x+r,y-r],[-x+r,-y+r],[x-r,-y+r]].flatMap(([cx,cy], corner) =>
    Array.from({length:9}, (_, i) => {
      const angle = (corner + i/8) * Math.PI/2;
      return [cx+r*Math.cos(angle),cy+r*Math.sin(angle)];
    }));
}

function subdivideTambour(positions){
  const curved=[];
  function append(a,b,c){
    // Split long edges crossing the bend so the preview follows the curved rail.
    const distances=[Math.abs(a[1]-b[1]),Math.abs(b[1]-c[1]),Math.abs(c[1]-a[1])];
    const longest=Math.max(...distances);
    if(longest>2.3){
      const vertices=[a,b,c];
      const index=distances.indexOf(longest);
      const start=vertices[index],end=vertices[(index+1)%3],other=vertices[(index+2)%3];
      const mid=start.map((value,axis)=>(value+end[axis])/2);
      append(start,mid,other);
      append(mid,end,other);
      return;
    }
    curved.push(...a,...b,...c);
  }
  for(let i=0;i<positions.length;i+=9) append(positions.subarray(i,i+3),positions.subarray(i+3,i+6),positions.subarray(i+6,i+9));
  return new Float32Array(curved);
}

function boardHoles(p) {
  if (p.board === 'none') return [];
  if (p.board === 'uno') return [[13.97,2.54],[66.04,7.62],[66.04,35.56],[15.24,50.8]]
    .map(([x,y]) => [x-34.29,y-26.67]);
  const [x,y] = p.board === 'pi' ? [58,49] : [p.pitchX,p.pitchY];
  return [[-x/2,-y/2],[x/2,-y/2],[x/2,y/2],[-x/2,y/2]];
}

export function buildBox(wasm, p, relief = []) {
  if(p.preset==='packaging') return buildPackaging(wasm,p);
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
  const shift = (section, amount) => keep(section.offset(amount,p.shape === 'polygon' || !p.radius || p.corner==='chamfer' ? 'Miter' : 'Round',2,96));
  const {width:w,depth:d,height:h,wall:t,skin:b,gap:g,lip:l} = p;
  const top = b+h;
  const tambour=p.lid==='tambour';
  const hinged=p.lid==='hinge';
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
    const outlinePolygons = outer.toPolygons();
    const stock = extrude(outer, top);
    let base = stock;
    const cavity = extrude(inner,h+EPS,b);
    const cavityCuts = [];
    const partitions = p.columns*p.rows > 1;
    const dividerHeight = h-stop;
    if (p.tray || partitions) {
      // Cut each pocket from the shared inner outline; the material between
      // pockets forms continuous dividers fused to the floor and walls.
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
          slices.push(extrude(cell,EPS,top-stop));
          cavityCuts.push(keep(Manifold.hull(slices)));
        } else {
          cavityCuts.push(extrude(cell,dividerHeight+EPS,b));
        }
      }
      if (stop) cavityCuts.push(extrude(inner,stop+EPS,top-stop));
    } else {
      cavityCuts.push(cavity);
    }
    base = subtract(base,cavityCuts);

    const wallCuts = [], bottomCuts = [], lidCuts = [];
    function cutter(cut) {
      const {side,offset,z} = cut;
      const flat = isFlatCut(side);
      const bounds = cutBounds(p,side);
      const [x,y] = cutExtent(cut);
      if (offset-x < bounds.left-EPS || offset+x > bounds.right+EPS ||
          z-y < bounds.bottom-EPS || z+y > bounds.top+EPS) {
        throw new Error('Вырез или массив выходит за рабочую область. Проверьте его размеры и координаты.');
      }
      if ((cut.n > 1 || cut.m > 1) && cut.step < Math.max(cut.n > 1 ? cut.width : 0,
          cut.m > 1 ? cutExtent({...cut,n:1,m:1})[1]*2 : 0)+.6) {
        throw new Error('Увеличьте шаг массива, чтобы между отверстиями осталось не менее 0,6 мм.');
      }
      if (cut.shape === 'keyhole' && cut.height < cut.width*1.1) throw new Error('Замочная скважина должна быть выше своего диаметра.');
      const profile = keep(new CrossSection(cutProfiles(cut)));
      if (flat) {
        const safe = keep(inner.offset(-1));
        if (keep(profile.subtract(safe)).area() > .001) throw new Error('Вырез слишком близко к краю или скруглению.');
        const bore = extrude(profile,b+1,-EPS);
        if (cut.shape !== 'chamfer') return bore;
        const bevels = [];
        for (let i=0;i<cut.n;i++) for (let j=0;j<cut.m;j++) {
          const u = offset+(i-(cut.n-1)/2)*cut.step, v = z+(j-(cut.m-1)/2)*cut.step;
          const depth = Math.min(1,b*.65), r = cut.width/2;
          const cone = side === 'lid' ? Manifold.cylinder(depth+EPS,r,r+depth,32) : Manifold.cylinder(depth+EPS,r+depth,r,32);
          bevels.push(keep(keep(cone).translate([u,v,side === 'lid' ? b-depth : -EPS])));
        }
        return union([bore,...bevels]);
      }
      const horizontal = usesWidth(side);
      const front = side === 'front' || side === 'left';
      const reach = (horizontal ? d : w)/2+t+1;
      const rotate = horizontal ? [90,0,0] : [90,0,90];
      // The XY profile maps to (X,Z) or (Y,Z). Its extrusion points -Y or +X.
      const outward = side === 'front' || side === 'right';
      const start = outward ? 0 : (horizontal ? reach : -reach);
      const oriented = solid => keep(keep(solid.rotate(rotate)).translate(horizontal ? [0,start,0] : [start,0,0]));
      const bore = oriented(extrude(profile,reach));
      if (cut.shape !== 'chamfer') return bore;
      const bevels = [];
      for (let i=0;i<cut.n;i++) for (let j=0;j<cut.m;j++) {
        const u = offset+(i-(cut.n-1)/2)*cut.step, v = z+(j-(cut.m-1)/2)*cut.step;
        const wall = wallCoordinate(outlinePolygons,side,u);
        if (wall === undefined) continue;
        const depth = Math.min(1,t*.65), radius = cut.width/2;
        const bevel = keep(keep(Manifold.cylinder(depth+.2,radius,radius+depth,32)).rotate(horizontal ? [front ? 90 : -90,0,0] : [0,front ? -90 : 90,0]));
        bevels.push(keep(bevel.translate(horizontal ? [u,wall+(front ? depth : -depth),v] : [wall+(front ? depth : -depth),u,v])));
      }
      return union([bore,...bevels]);
    }
    for (const cut of p.cuts) {
      if (cut.side === 'lid' && p.lid === 'none') continue;
      const solid = cutter(cut);
      if(!isFlatCut(cut.side)&&intersect(solid,cavity).volume()<.02){
        throw new Error('Вырез не доходит до полости. Переместите его ближе к середине стенки.');
      }
      if (cut.side === 'lid') lidCuts.push(solid);
      else if (cut.side === 'bottom') bottomCuts.push(solid);
      else wallCuts.push(solid);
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
      const shell = subtract(stock,[cavity]);
      base = subtract(base,[intersect(union(wallCuts),shell)]);
    }

    let contourFoot=false;
    if(p.tray&&p.lid==='none'){
      const [nx,ny]=(p.grid??'').split('x').map(Number);
      const gridFits=p.shape==='rectangle'&&Number.isInteger(nx)&&Number.isInteger(ny)&&nx>0&&ny>0&&
        Math.abs(w+2*t-(42*nx-.4))<.06&&Math.abs(d+2*t-(42*ny-.4))<.06;
      const footPads=[];
      if(gridFits){
        for(let x=0;x<nx;x++) for(let y=0;y<ny;y++){
          const cx=(x-(nx-1)/2)*42, cy=(y-(ny-1)/2)*42;
          const pad=(size,r)=>{
            const square=sectionRect(cx-size/2+r,cy-size/2+r,size-2*r,size-2*r);
            return keep(square.offset(r,'Round',2,48));
          };
          footPads.push([pad(35.6,1.6),pad(37.2,2.4),pad(41.5,4)]);
        }
      }
      if(footPads.length&&footPads.every(([, ,top])=>keep(top.subtract(outer)).area()<.001)){
        const feet=[];
        for(const [bottom,mid,top] of footPads){
          const foot=[extrude(bottom,EPS,-4.75),extrude(mid,EPS,-3.95),extrude(mid,EPS,-2.15),extrude(top,EPS)];
          for(let index=1;index<foot.length;index++) feet.push(keep(Manifold.hull([foot[index-1],foot[index]])));
        }
        base=union([base,...feet]);
      }else{
        contourFoot=gridFits;
        const stackProfile=keep(shift(inner,-.25).subtract(shift(inner,-1.7)));
        base=union([base,extrude(stackProfile,1.3,-1.24)]);
      }
    }
    let lid, pin, lidSeat = top, tambourPath, hingeAxis, openingAngle=100, slideTravel;
    const variant=p.lidVariant;
    let decoration;
    if(tambour){
      if(p.shape!=='rectangle'||p.radius) throw new Error('Для шторки нужен прямоугольник с прямыми углами.');
      const track=Math.min(t*.52,1.8);
      const width=w+track*2;
      const bend=Math.min(13,d*.24,h*.28);
      const web=.75, rib=1.1, thickness=web+rib;
      const landing=.35;
      const stopY=-d/2-landing-g;
      const closedStart=stopY+g;
      const back=d/2-thickness-g-.25;
      lidSeat=top-thickness-g-.95;
      const center=[back-bend,lidSeat-bend];
      const bottom=b+.35;
      const straight=center[0]-stopY;
      const arcLength=bend*Math.PI/2;
      const drop=center[1]-bottom;
      if(drop<.25) throw new Error('Для дуговой направляющей увеличьте высоту коробки.');
      const trackLength=straight+arcLength+drop;
      // The leading edge seats inside the front wall; the tail sits beneath the rear header.
      const closedEnd=center[0]+landing;
      const length=closedEnd-closedStart;
      const arc=Array.from({length:49},(_,i)=>i*Math.PI/96);
      const innerRadius=bend-g, outerRadius=bend+thickness+g;
      const point=(a,r)=>[center[0]+r*Math.cos(a),center[1]+r*Math.sin(a)];
      const trackOutline=[[stopY,lidSeat-g],...arc.slice().reverse().map(a=>point(a,innerRadius)),
        [back-g,bottom],[back+thickness+g,bottom],...arc.map(a=>point(a,outerRadius)),
        [stopY,lidSeat+thickness+g]];
      const curve=extrude(keep(new CrossSection([trackOutline])),width);
      const channel=keep(keep(curve.rotate([90,0,90])).translate([-width/2,0,0]));
      const headerStart=center[0],headerEnd=d/2+t-EPS;
      base=union([base,block(width,headerEnd-headerStart,.95,0,(headerStart+headerEnd)/2,top-.95)]);
      base=subtract(base,[channel]);
      const travel=Math.max(0,Math.min(length*.82,trackLength-(closedEnd-stopY)-g));
      tambourPath={center,bend,back,seat:lidSeat,travel};
      const panelWidth=width-2*g;
      const skin=block(panelWidth,length,web,0,closedStart+length/2,0);
      const gap=.2;
      const count=Math.max(1,Math.round(length/3.8));
      const pitch=length/count;
      const ribs=Array.from({length:count},(_,i)=>block(panelWidth-.2,pitch-gap,rib+EPS,0,
        closedStart+(i+.5)*pitch,web-EPS));
      if(variant==='flex'){
        lid=subtract(skin,[block(panelWidth+EPS,1.3,.28,0,closedStart+length*.62,web-.24)]);
      }
      else if(variant==='grip'){
        const grip=block(panelWidth*.42,Math.min(3.2,pitch-gap),rib+EPS,0,closedStart+pitch*.5,web-EPS);
        lid=union([skin,grip,...ribs.slice(1)]);
      }else lid=union([skin,...ribs]);
      decoration=keep(inner.offset(-g-1));
    } else if (sliding) {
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
      if(variant==='stop'){
        const catchY=d/2-2.8;
        const catchW=Math.min(8,w*.3);
        const tabDepth=1.6;
        lid=union([lid,block(catchW,tabDepth,g+.55+EPS,0,catchY,-g-.55)]);
        slideTravel=catchY+d/2-tabDepth/2-g;
      }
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
      if(variant==='center'&&['flush','overlap'].includes(p.lid)){
        const inset=p.lid==='flush'?g+Math.min(t,2)-.45:Math.min(g,.25);
        const lipOuter=shift(inner,-inset);
        const lipInner=shift(lipOuter,-Math.min(t*.7,1.05));
        const ring=keep(lipOuter.subtract(lipInner));
        lid=union([lid,extrude(ring,Math.min(l,1.2)+EPS,-Math.min(l,1.2))]);
      }
      if (snap) {
        const sides=variant==='sides';
        const across=sides?d:w,along=sides?w:d;
        const snapBlock=(width,depth,height,x,y,z)=>sides?block(depth,width,height,y,x,z):block(width,depth,height,x,y,z);
        const tabW = Math.min(across*.22,12);
        const split = 1.2;
        const skirtY = along/2+t+g+t/2;
        const slots = [], catches = [], pockets = [];
        for (const s of [-1,1]) {
          for (const x of [-tabW/2-split/2,tabW/2+split/2]) {
            slots.push(snapBlock(split,t+g+2,l*.75,x,s*skirtY,-l-EPS));
          }
          catches.push(snapBlock(tabW,t+g+.45,1.1,0,s*(along/2+t+(t+g-.45)/2),-l+.6));
          pockets.push(snapBlock(tabW+2*g,Math.min(1.4,t),1.1+2*g,0,s*(along/2+t),top-l+.6-g));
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
          const hidden=variant==='hidden';
          const cover=.55;
          const pocketZ=top-padHeight-g-magnetDepth-(hidden?cover:0);
          if(pocketZ<b) throw new Error('Для кармана магнитов увеличьте высоту коробки.');
          if(hidden&&magnetDepth+2*cover>padHeight+b) throw new Error('Для скрытого кармана увеличьте глубину крышки.');
          holes.push(cylinder(r,magnetDepth+(hidden?0:EPS),x,y,pocketZ));
          lidHoles.push(cylinder(r,magnetDepth+(hidden?0:EPS),x,y,-padHeight+(hidden?cover:-EPS)));
        }
        base = subtract(union([base,...posts]),holes);
        lid = subtract(union([lid,...caps]),lidHoles);
      }
    }

    if(hinged&&lid){
      if(p.shape!=='rectangle') throw new Error('Для петли выберите прямоугольник.');
      const axisY=d/2+t+2.1, axisZ=top+1.25, rad=2;
      hingeAxis=[axisY,axisZ];
      const barrel=(a,c,z,r)=>keep(keep(Manifold.cylinder(c,r,r,48).rotate([0,90,0])).translate([a,axisY,z]));
      const span=Math.min(w*.68,62), segment=span/3, hingeGap=Math.max(g,.2);
      const printed=variant==='printed', limited=variant==='limit';
      const bore=(printed?1.18:1)+g/2;
      if(limited) openingAngle=95;
      const baseEar=(x)=>block(segment-hingeGap,4.2,.79,x,axisY-1.6,axisZ-2.1);
      const root=union([base,baseEar(-segment),baseEar(segment),
        barrel(-span/2+hingeGap/2,segment-hingeGap,axisZ,rad),
        barrel(segment/2+hingeGap/2,segment-hingeGap,axisZ,rad)]);
      base=subtract(root,[barrel(-span/2-.4,span+.8,axisZ,bore)]);
      if(printed){
        pin=union([barrel(-span/2-.7,span+1.6,axisZ,bore-g/2),
          barrel(-span/2-1.6,1,axisZ,bore+.65)]);
      }
      if(limited){
        const bracket=block(segment*.55,6.1,1.3,0,axisY+.7,top-2.25);
        const stopBlock=block(segment*.55,1.4,2.12,0,axisY+2.8,top-1.6);
        base=union([base,bracket,stopBlock]);
      }
      const localZ=axisZ-lidSeat;
      const hingeParts=[lid,block(segment-hingeGap,4.3,b,0,axisY-1.5,0),
        barrel(-segment/2+hingeGap/2,segment-hingeGap,localZ,rad)];
      if(limited) hingeParts.push(block(segment*.45,.8,2.2,0,axisY,localZ+1.5));
      lid=subtract(union(hingeParts),[barrel(-span/2-.4,span+.8,localZ,bore)]);
    }
    if (lid && relief.length && !tambour) {
      const marks = keep(CrossSection.union(relief));
      const safe = keep(marks.intersect(decoration));
      if (!safe.isEmpty()) lid = union([lid,extrude(safe,.8+EPS,b-EPS)]);
    }
    if (bottomCuts.length) base = subtract(base,[intersect(union(bottomCuts),extrude(outer,b+EPS,-EPS))]);
    if (lid && lidCuts.length) lid = subtract(lid,lidCuts);
    if (lid && intersect(base,keep(lid.translate([0,0,lidSeat]))).volume() > .02) {
      throw new Error('В закрытом положении детали пересекаются. Увеличьте зазор или измените размеры посадки.');
    }
    const liner = p.insert ? extrude(shift(inner,-Math.max(g,.6)),1.6) : null;
    const solids = [['box.stl',base,0],['lid.stl',lid,lidSeat],['insert.stl',liner,b],['pin.stl',pin,0]];
    const parts = solids.filter(([,solid]) => solid).map(([name,raw,seat]) => {
      const solid=keep(tambour||hinged||p.tray||partitions?raw.simplify(.002):raw.setTolerance(.002));
      const components = solid.decompose();
      try {
        if (solid.status() !== 'NoError' || solid.isEmpty() || (variant==='hidden'?components.filter(part=>part.volume()>0).length:components.length) !== 1) {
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
    const cover=parts.find(part=>part.name==='lid.stl');
    const tambourPositions=tambourPath?subdivideTambour(cover.positions):undefined;
    return {parts,hingeAxis,openingAngle,slideTravel,contourFoot,tambourPath,tambourPositions,inner:[w,d,h],outlinePolygons};
  } finally { resources.reverse().forEach(item => item.delete()); }
}
