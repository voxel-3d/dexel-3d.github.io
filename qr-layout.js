import {generateCode} from './qr-content.js';
import {parseSVG} from './chevron-emblems.js';
import {vectorText} from './vector-text.js';

export const rect=(x,y,w,h)=>[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]];
export const circle=(r,x=0,y=0,n=96)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(i*Math.PI*2/n),y+r*Math.sin(i*Math.PI*2/n)]);
export const rounded=(m,x,y,w,h,r)=>{
  r=Math.min(r,w*.48,h*.48);
  const a=m.make([rect(x,y,w-2*r,h-2*r)]);
  return r?m.keep(a.offset(r,'Round',2,96)):a;
};
const pathIcons={
  wifi:'M4 35Q50-6 96 35L88 43Q50 9 12 43ZM19 51Q50 22 81 51L73 59Q50 37 27 59ZM33 66Q50 49 67 66L59 74Q50 64 41 74ZM50 77a8 8 0 1 0 0 16 8 8 0 1 0 0-16Z',
  telegram:'M8 45 93 9 77 91 51 71 37 87 36 62 70 30 26 56Z',
  phone:'M15 7 34 8 45 33 32 43Q40 61 58 67l12-12 24 11-2 20C66 111 1 53 15 7Z',
  ruble:'M32 9h30q27 0 27 24T62 57H44v9h26v12H44v13H32V78H14V66h18v-9H14V45h18Zm12 12v24h17q16 0 16-12T61 21Z',
  star:'M50 5 64 33 96 38 73 60 79 94 50 78 21 94 27 60 4 38 36 33Z'
};
const icons=new Map();
function emblem(name,upload){
  if(upload) return upload;
  if(!icons.has(name)){
    const path=pathIcons[name];
    const groups=path?parseSVG('<svg xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="'+path+'"/></svg>'):
      ['max','nfc'].includes(name)?[vectorText(name.toUpperCase(),1,.46,0,0)]:[];
    icons.set(name,{groups});
  }
  return icons.get(name);
}

export function plaqueOutline(m,p,w,h){
  if(p.shape==='round') return m.make([circle(w/2)]);
  if(p.shape==='octagon'){
    const d=Math.min(w,h)*.17, x=w/2,y=h/2;
    return m.make([[[-x+d,-y],[x-d,-y],[x,-y+d],[x,y-d],[x-d,y],[-x+d,y],[-x,y-d],[-x,-y+d]]]);
  }
  if(p.shape==='shield'){
    const x=w/2,y=h/2;
    return m.make([[[0,-y],[x*.62,-y*.76],[x,-y*.2],[x,y*.78],[x*.75,y],[-x*.75,y],[-x,y*.78],[-x,-y*.2],[-x*.62,-y*.76]]]);
  }
  if(p.shape==='bubble'){
    const cloud=rounded(m,0,h*.07,w,h*.86,Math.max(p.radius,Math.min(w,h)*.15));
    return m.sectionUnion([cloud,m.make([[[-w*.23,-h*.5],[w*.06,-h*.29],[-w*.27,-h*.27]]])]);
  }
  return rounded(m,0,0,w,h,p.radius);
}

export function designLayout(m,p,w,h,safe,logo){
  const activeLogo=p.useLogo?logo:null;
  if(p.useLogo&&!activeLogo) throw new Error('Сначала загрузите логотип.');
  const icon=emblem(p.centerIcon,activeLogo);
  const hasArt=icon.groups.length>0;
  const central=hasArt&&p.logoPlace==='center';
  const code=generateCode(p,central), n=code.n;
  const horizontal=p.shape==='horizontal';
  const inset=Math.max(p.rim+2,3.8);
  const externalArt=hasArt&&!central;
  const textSpace=Boolean(p.heading||p.caption||externalArt);
  const headingHeight=Math.min(h*.12,9)*p.headingSize/100;
  const captionHeight=Math.min(h*.094,7)*p.captionSize/100;
  const reserves=(p.heading?headingHeight+2:0)+(p.caption?captionHeight+2:0);
  const preferred=horizontal&&textSpace?[-w*.19,0]:[0,0];
  const maxSquare=Math.min(w-2*inset,h-2*inset,
    horizontal?w*(textSpace?.60:.92):h-2*inset-Math.min(h*.38,Math.max(reserves,externalArt?h*.16:0)));
  const centers=[preferred,[preferred[0]*.85,0],[0,0],[preferred[0]*.8,h*.06],[0,h*.1]];
  let best=null;
  for(const [x,y] of centers){
    let lo=0, hi=maxSquare;
    for(let i=0;i<12;i++){
      const side=(lo+hi)/2;
      if(m.subtract(m.make([rect(x,y,side,side)]),safe).area()<.001) lo=side;
      else hi=side;
    }
    if(!best||lo>best.length+.5) best={x,y,length:lo};
    if(lo>maxSquare-.2||(horizontal&&lo>maxSquare*.92)) break;
  }
  const {x,y}=best;
  const cells=n+2*p.quietZone;
  const requested=best.length*p.qrSize/100;
  const length=Math.min(best.length,Math.max(requested,.25*cells));
  const pitch=length/cells;
  if(pitch<.2499) throw new Error('QR не помещается с выбранной тихой зоной. Увеличьте табличку или сократите данные.');
  const quiet=m.make([rect(x,y,length,length)]);
  const outside=m.subtract(safe,quiet);
  const position=(c,r)=>[x+(c-(n-1)/2)*pitch,y+((n-1)/2-r)*pitch];
  const maxCenter=n*pitch*p.windowSize/100;
  const half=maxCenter/2;
  const masked=(cx,cy)=>central&&(p.windowShape==='round'?Math.hypot(cx-x,cy-y):Math.max(Math.abs(cx-x),Math.abs(cy-y)))<half;
  const reserved=[];
  const on=(c,r)=> {
    if(!code.dark(c,r)) return false;
    const [cx,cy]=position(c,r);
    return !masked(cx,cy)||code.fixed(c,r);
  };
  const cellW=pitch*.76;
  const runs=[];
  if(p.modules==='dot'){
    for(let r=0;r<n;r++) for(let c=0;c<n;c++) if(on(c,r)){
      const [cx,cy]=position(c,r);
      runs.push(code.fixed(c,r)?rect(cx,cy,pitch,pitch):circle(cellW/2,cx,cy,32));
    }
  } else {
    const vertical=p.modules==='vline';
    for(let row=0;row<n;row++) for(let col=0;col<n;col++){
      const point=k=>vertical?[row,k]:[k,row];
      if(!on(...point(col))) continue;
      const narrow=p.modules!=='square'&&!code.fixed(...point(col));
      const first=col;
      while(col+1<n&&on(...point(col+1))&&(p.modules==='square'||(!code.fixed(...point(col+1)))===narrow)) col++;
      const [ax,ay]=position(...point(first)),[bx,by]=position(...point(col));
      const along=(col-first+1)*pitch, across=narrow?pitch*.80:pitch;
      runs.push(rect((ax+bx)/2,(ay+by)/2,vertical?across:along,vertical?along:across));
    }
  }
  const parts=[];
  const push=(section,color,name)=>{if(!section.isEmpty()) parts.push({section,color,name});};
  // Disconnect matrix corners that would otherwise meet in a zero-width vertical edge.
  const qr=m.inner(m.make(runs),.012);
  push(qr,p.ink,'Модули QR');
  let captionWarning='';
  // Reserve independent rectangles for each item. Fit the full vector, including
  // its counters; intersecting letter outlines with the face would cut glyphs.
  function slot(cx,cy,width,height){
    if(width<=0||height<=0) return null;
    const source=m.make([rect(cx,cy,width,height)]);
    const area=m.intersect(source,safe).area();
    if(area<=.001) return null;
    let lo=0,hi=1;
    for(let i=0;i<10;i++){
      const f=(lo+hi)/2;
      if(m.subtract(m.make([rect(cx,cy,width*f,height*f)]),safe).area()<.001) lo=f;
      else hi=f;
    }
    return {cx,cy,w:width*lo,h:height*lo};
  }
  function label(value,frame,caption=false){
    if(!value.trim()) return;
    if(!frame||frame.h<1.4||frame.w<2) { captionWarning='Для надписей мало места. Уменьшите блок QR или увеличьте табличку.'; return; }
    const {w,h,cx,cy}=frame;
    const paths=vectorText(value,w,h,cx,cy,false,caption?{tracking:.8}:{});
    let letters=m.make(paths);
    if(caption){
      const offset=(section,d)=>m.keep(section.offset(d,'Round',2,32));
      const survives=section=>{
        const core=offset(section,-.20);
        return !core.isEmpty()&&m.subtract(section,offset(core,.20)).area()<section.area()*.025;
      };
      if(!survives(letters)){
        const enlarged=offset(letters,.07);
        if(m.subtract(enlarged,outside).area()<.001) letters=enlarged;
        if(!survives(letters)) captionWarning='Подпись: есть штрихи тоньше 0,4 мм. Сократите текст или увеличьте вставку.';
      }
    }
    push(letters,p.ink,'Надписи');
  }
  const right=x+length/2+1.4, left=-w/2+inset, edge=w/2-inset;
  const sideWidth=edge-right;
  const useSide=horizontal&&sideWidth>5;
  const width=useSide?sideWidth:edge-left;
  const textX=useSide?(right+edge)/2:0;
  const top=h/2-inset, bottom=-top;
  const above=y+length/2+1.4, below=y-length/2-1.4;
  const titleY=useSide?h*.25:(top+above)/2;
  const captionY=useSide?-h*.25:(bottom+below)/2;
  const titleH=Math.min(headingHeight,useSide?h*.19:top-above);
  const captionH=Math.min(captionHeight,useSide?h*.19:below-bottom);
  const logoW=externalArt?Math.min(width*(p.heading&&!useSide?.30:.86),h*.17*p.logoSize/100):0;
  const split=externalArt&&!useSide&&Boolean(p.heading);
  label(p.heading,slot(textX+(split?logoW/2+.5:0),titleY,width-(split?logoW+1:0),titleH));
  label(p.caption,slot(textX,captionY,width,captionH),true);
  if(hasArt){
    const frame=central?null:slot(split?left+logoW/2:textX,useSide?0:titleY,logoW,
      Math.min(logoW,useSide?h*.24:top-above));
    const width=central?maxCenter*Math.min(.85,.70*p.logoSize/100):Math.min(frame?.w??0,frame?.h??0);
    const cx=central?x:frame?.cx??0;
    const cy=central?y:frame?.cy??0;
    let region=central?quiet:outside;
    if(central){
      for(let r=0;r<n;r++) for(let c=0;c<n;c++){
        const [px,py]=position(c,r);
        if(code.fixed(c,r)&&Math.abs(px-x)<half+pitch&&Math.abs(py-y)<half+pitch)
          reserved.push(rect(px,py,pitch+.18,pitch+.18));
      }
      const keepClear=[m.keep(qr.offset(pitch*.22))];
      if(reserved.length) keepClear.push(m.make(reserved));
      const window=m.make([p.windowShape==='round'?circle(half,x,y):rect(x,y,maxCenter,maxCenter)]);
      region=m.subtract(window,m.sectionUnion(keepClear));
    } else {
      const lettering=parts.filter(part=>part.name==='Надписи').map(part=>part.section);
      if(lettering.length) region=m.subtract(outside,m.keep(m.sectionUnion(lettering).offset(.6)));
    }
    const contours=icon.groups.map(group=>{
      const paths=group.map(loop=>loop.map(([a,b])=>[a*width+cx,b*width+cy]));
      return icon.evenOdd?m.keep(new m.CrossSection(paths,'EvenOdd')):m.make(paths);
    });
    if(width>.05&&contours.length) push(m.intersect(m.sectionUnion(contours),region),p.logoColor,'Логотип');
  }
  const moduleFeature=pitch*(p.modules==='dot'?.76:p.modules==='square'?1:.80)-.024;
  const light=color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255)
    .map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
    .reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],0);
  const warning=[
    length>requested+.01?'Размер блока ограничен снизу для построения модели.':'',
    moduleFeature<.8?'Модули мелкие для сопла 0,4 мм. Увеличьте блок QR или сократите данные.':'',
    (light(p.body)+.05)/(light(p.ink)+.05)<3?'Для считывания выберите тёмные модули и светлую основу.':''
  ].filter(Boolean).join(' ');
  return {parts,pitch,ecc:code.ecc,captionWarning,warning};
}
