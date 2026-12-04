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
  const textSpace=Boolean(p.heading||p.caption||(hasArt&&!central));
  const preferred=horizontal&&textSpace?[-w*.19,0]:[0,0];
  const textHeight=textSpace?Math.min(h*.26,25):0;
  const maxSquare=Math.min(w-2*inset,h-2*inset,horizontal?w*(textSpace?.60:.92):h-2*inset-textHeight);
  let length=0, x=preferred[0], y=0;
  const centers=[preferred,[preferred[0]*.85,0],[0,0],[preferred[0]*.8,h*.06],[0,h*.1]];
  for(let size=maxSquare;size>8&&!length;size-=1){
    for(const [cx,cy] of centers){
      const box=m.make([rect(cx,cy,size,size)]);
      if(m.subtract(box,safe).area()<.001){ length=size;x=cx;y=cy;break; }
    }
  }
  const pitch=length/(n+8);
  if(pitch<.6) throw new Error('Для этой формы и данных QR слишком мелкий. Увеличьте табличку или сократите данные.');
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
  function label(value,w,h,cx,cy,caption=false){
    const paths=vectorText(value,w,h,cx,cy,false,caption?{tracking:.8}:{});
    if(!paths.length) return;
    let letters=m.intersect(m.make(paths),outside);
    if(caption){
      const offset=(section,d)=>m.keep(section.offset(d,'Round',2,32));
      // Open the contour at nozzle radius to detect features lost by a 0.4 mm pass.
      const survives=section=>{
        const core=offset(section,-.20);
        return !core.isEmpty()&&m.subtract(section,offset(core,.20)).area()<section.area()*.025;
      };
      if(!survives(letters)){
        letters=m.intersect(offset(letters,.07),outside);
        if(!survives(letters)) captionWarning='Подпись: есть штрихи тоньше 0,4 мм. Сократите текст или увеличьте вставку.';
      }
    }
    push(letters,p.ink,'Надписи');
  }
  const halfText=Math.min(h*.12,9);
  const textX=horizontal?(x+length/2+w/2)/2:0;
  const avail=horizontal?Math.max(3,w/2-x-length/2-2*inset):w-2*inset;
  const above=(y+length/2+h/2)/2, below=(y-length/2-h/2)/2;
  label(p.heading,!horizontal&&hasArt&&!central?avail*.66:avail,halfText,
    !horizontal&&hasArt&&!central?avail*.11:textX,horizontal?h*.23:above);
  label(p.caption,avail,halfText*.78,textX,horizontal?-h*.23:below,true);
  if(hasArt){
    const width=central?maxCenter*.73:Math.min(avail*(horizontal?.42:.22),h*.18);
    const cx=central?x:horizontal?textX:-avail*.36;
    const cy=central?y:horizontal?0:above;
    let region=central?quiet:outside;
    if(central){
      for(let r=0;r<n;r++) for(let c=0;c<n;c++){
        const [px,py]=position(c,r);
        if(code.fixed(c,r)&&Math.abs(px-x)<half+pitch&&Math.abs(py-y)<half+pitch)
          reserved.push(rect(px,py,pitch+.18,pitch+.18));
      }
      const keepClear=[m.keep(qr.offset(pitch*.22))];
      if(reserved.length) keepClear.push(m.make(reserved));
      region=m.subtract(quiet,m.sectionUnion(keepClear));
    } else {
      const lettering=parts.filter(part=>part.name==='Надписи').map(part=>part.section);
      if(lettering.length) region=m.subtract(outside,m.keep(m.sectionUnion(lettering).offset(.6)));
    }
    const contours=icon.groups.map(group=>{
      const paths=group.map(loop=>loop.map(([a,b])=>[a*width+cx,b*width+cy]));
      return icon.evenOdd?m.keep(new m.CrossSection(paths,'EvenOdd')):m.make(paths);
    });
    if(contours.length) push(m.intersect(m.sectionUnion(contours),region),p.logoColor,'Логотип');
  }
  return {parts,pitch,ecc:code.ecc,captionWarning};
}
