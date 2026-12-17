const gap=4,defaultArea=250;
const size=({min,max})=>max.map((v,i)=>v-min[i]);

// STL simplification can shave a fraction of a millimetre off a rounded
// corner. Reserve the full envelope of the STL and every 3MF colour mesh.
function envelope(solid,group){
  const bounds=solid.boundingBox();
  for(const part of group){
    if(part.solid.isEmpty())continue;
    const {min,max}=part.solid.boundingBox();
    for(let i=0;i<3;i++){
      bounds.min[i]=Math.min(bounds.min[i],min[i]);
      bounds.max[i]=Math.max(bounds.max[i],max[i]);
    }
  }
  return bounds;
}

function transform(entry,operation){
  const solid=operation(entry.solid);
  const group=entry.group.map(part=>({...part,solid:operation(part.solid)}));
  return {solid,group,bounds:envelope(solid,group)};
}

// Intersect the actual footprint with the seam. Put steps only where there
// is material, so a hollow frame gets a key on each rail.
function joint(m,solid,axis,at){
  const other=1-axis;
  const {min,max}=solid.boundingBox();
  const projection=m.keep(solid.project());
  const hits=[];
  for(const polygon of projection.toPolygons()){
    polygon.forEach((a,i)=>{
      const b=polygon[(i+1)%polygon.length];
      if((a[axis]<at)===(b[axis]<at))return;
      hits.push(a[other]+(at-a[axis])*(b[other]-a[other])/(b[axis]-a[axis]));
    });
  }
  hits.sort((a,b)=>a-b);
  const start=min[other]-5,end=max[other]+5;
  const path=[[min[axis]-5,start],[at,start]];
  for(let i=1;i<hits.length;i+=2){
    const width=hits[i]-hits[i-1],mid=(hits[i]+hits[i-1])/2;
    const reach=Math.min(5,width*.55);
    if(width<1.15)continue;
    const half=Math.min(width*.22,7);
    if(width<5){
      path.push([at,mid],[at+reach,mid],[at+reach,hits[i]+.1],[at,hits[i]+.1]);
    }else{
      path.push([at,mid-half],[at+reach,mid-half-.45],[at+reach,mid+half+.45],[at,mid+half]);
    }
  }
  path.push([at,end],[min[axis]-5,end]);
  const profile=m.section(axis?path.map(([x,y])=>[y,x]):path);
  return [profile,m.offset(profile,.2)].map(section=>m.slice(section,max[2]-min[2]+2,min[2]-1));
}

// A rectangle has the same square envelope at +45° and -45°.
// Use the stock dimensions even for parts with chamfered or rounded ends.
function placement(w,h,area=defaultArea){
  if(Math.max(w,h)<=area)return 'straight';
  return (w+h)/Math.SQRT2<=area?'diagonal':'joint';
}

export function needsJoint(solid){
  const [w,h]=size(solid.boundingBox());
  return placement(w,h)==='joint';
}

function divide(m,entry,result,area){
  const [w,h]=size(entry.bounds);
  const fit=placement(w,h,area);
  if(fit==='straight'){
    result.push(entry);
    return;
  }
  if(fit==='diagonal'){
    const angle=w>=h?45:-45;
    const rotated=transform(entry,s=>m.rotate(s,[0,0,angle]));
    result.push({...rotated,angle});
    return;
  }
  const axis=w>=h?0:1;
  const {min,max}=entry.bounds;
  // Stagger face trim relative to structural seams. Keep the centre
  // cable port and its underside notch wholly in one base section.
  const shift=entry.group[0].seamOffset??0;
  const center=(min[axis]+max[axis])/2+shift;
  const [male,female]=joint(m,entry.solid,axis,center);
  for(const [suffix,clip] of [['А',s=>m.intersect(s,male)],['Б',s=>m.subtract(s,female)]]){
    const half=transform(entry,clip);
    half.group=half.group.filter(part=>!part.solid.isEmpty());
    if(!half.group.length||half.solid.isEmpty()||half.solid.status()!=='NoError')throw Error('Не удалось разделить '+entry.group[0].name);
    for(const part of half.group)part.name+=' · '+suffix;
    divide(m,half,result,area);
  }
}

// Keep maximal free rectangles. The trailing gap belongs to the occupied
// rectangle, with a matching allowance at the outside of the packing area.
function reserve(free,x,y,w,h){
  const right=x+w+gap,top=y+h+gap;
  const next=[];
  for(const r of free){
    if(x>=r.right||right<=r.x||y>=r.top||top<=r.y){next.push(r);continue;}
    if(x>r.x)next.push({...r,right:x});
    if(y>r.y)next.push({...r,top:y});
    if(right<r.right)next.push({...r,x:right});
    if(top<r.top)next.push({...r,y:top});
  }
  return next.filter((a,i)=>!next.some((b,j)=>i!==j&&a.x>=b.x&&a.y>=b.y&&a.top<=b.top&&a.right<=b.right&&
    (j<i||a.x>b.x||a.y>b.y||a.top<b.top||a.right<b.right)));
}

export function packLamp(m,entries,area=defaultArea){
  const pieces=[],plates=[];
  for(const entry of entries)divide(m,{...entry,bounds:envelope(entry.solid,entry.group)},pieces,area);
  const longest=e=>Math.max(...size(e.bounds).slice(0,2));
  pieces.sort((a,b)=>longest(b)-longest(a));
  for(const [index,piece] of pieces.entries()){
    const [width,height]=size(piece.bounds);
    let best;
    for(let n=0;n<=plates.length;n++){
      if(!plates[n])plates.push([{x:0,y:0,right:area+gap,top:area+gap}]);
      for(const {x,y,right,top} of plates[n]){
        for(const turn of piece.angle?[false]:[false,true]){
          const [w,h]=turn?[height,width]:[width,height];
          const dx=right-x-w-gap,dy=top-y-h-gap;
          if(Math.min(dx,dy)<0)continue;
          const score=Math.min(dx,dy)*1000+Math.max(dx,dy);
          if(!best||score<best.score)best={score,x,y,w,h,turn,n};
        }
      }
      if(best)break;
      if(Math.max(width,height)>area)throw Error('Деталь выходит за границы стола');
    }
    const {x,y,w,h,turn,n}=best;
    plates[n]=reserve(plates[n],x,y,w,h);
    const item=turn?transform(piece,s=>m.rotate(s,[0,0,90])):piece;
    pieces[index]={...item,origin:[x,y],plate:n};
  }
  return pieces.sort((a,b)=>a.plate-b.plate);
}
