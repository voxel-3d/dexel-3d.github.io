export const grilleCatalog={
  'Пагода BASIC v5':{'pagoda-waves':'Сёдзи и волны сэйгайха','pagoda-grid':'Архитектурный переплёт','pagoda-kumiko':'Кумико · звёзды и ромбы'},
  'Архитектура и классика':{
    gothic:'Готический стрельчатый витраж',deco:'Арт-деко · веер',classic:'Классический переплёт',
    shoji:'Восточная решётка сёдзи',mashrabiya:'Машрабия · звёзды и ромбы'
  },
  'Природные мотивы':{
    wave:'Морская волна · сэйгайха',tree:'Древесные ветви',honeycomb:'Соты',dunes:'Дюны'
  },
  'Техно и геометрия':{
    cyber:'Киберпанк · техно-слоты',diamond:'Диагональная сетка · 45°',
    vertical:'Вертикальные ламели',portal:'Концентрические порталы',clean:'Минималистичная рамка'
  }
};

const styleGrille={gothic:'gothic',deco:'deco',pagoda:'shoji',cyber:'cyber',modular:'mashrabiya'};
export const resolveGrille=p=>p.screen&&p.screen!=='auto'?p.screen:(styleGrille[p.architecture]||'classic');

export function grillePaths(id,w,h,n,t){
  const paths=[];
  const path=(...pts)=>paths.push(pts);
  const x=w/2,y=h/2,pad=t*2;
  const pitch=Math.max(t*2.7,w/n);
  const sample=(steps,fn)=>paths.push(Array.from({length:steps+1},(_,i)=>fn(i/steps)));
  function pointed(cx,base,a,peak){
    const rise=Math.min(peak-base,a*1.6);
    sample(24,f=>{
      const s=2*f-1;
      return [cx+a*Math.sign(s)*s*s,peak-rise*Math.abs(s)];
    });
    path([cx-a,base],[cx-a,peak-rise]);
    path([cx+a,base],[cx+a,peak-rise]);
  }
  switch(id){
    case 'pagoda-waves': {
      const split=-y+h*.72;
      const r=9;
      for(let j=0,b=-y-r;b+r<split+.2;j++,b+=r*.68){
        for(let a=-x-r+(j%2)*r;a<x+r;a+=r*2){
          for(const inset of [1,.69,.38])sample(18,f=>[a+r*inset*Math.cos(f*Math.PI),b+r*inset*Math.sin(f*Math.PI)]);
        }
        path([-x-pad,b],[x+pad,b]);
      }
      for(const a of [-.25,0,.25])path([a*w,split],[a*w,y+pad]);
      for(const b of [split,(split+y)/2])path([-x-pad,b],[x+pad,b]);
      break;
    }
    case 'pagoda-grid':
      for(const a of [-.32,-.17,.18,.32])path([a*w,-y-pad],[a*w,y+pad]);
      for(const f of [.14,.27,.76,.9])path([-x-pad,-y+f*h],[x+pad,-y+f*h]);
      break;
    case 'pagoda-kumiko': {
      const unit=w/Math.max(3,n);
      for(let row=0,b=-y-unit;b<=y+unit;b+=unit*.75,row++){
        for(let a=-x-unit+(row%2)*unit/2;a<=x+unit;a+=unit){
          const radius=unit*.58;
          const vertices=Array.from({length:6},(_,i)=>[a+radius*Math.cos(i*Math.PI/3),b+radius*Math.sin(i*Math.PI/3)]);
          path(...vertices,vertices[0]);
          for(const pt of vertices)path([a,b],pt);
        }
      }
      break;
    }
    case 'classic':
    case 'shoji': {
      for(let i=1;i<=n;i++){
        const a=w*i/(n+1)-x;
        path([a,-y-pad],[a,y+pad]);
      }
      const rows=Math.min(18,Math.max(2,Math.round(h/pitch)));
      for(let j=1;j<rows;j++){
        const b=h*j/rows-y;
        if(id==='classic')path([-x-pad,b],[x+pad,b]);
        else path([-x-pad,b],[-x+w*.37,b],[-x+w*.37,b+pitch*.2],[x+w*.01,b+pitch*.2]);
      }
      if(id==='shoji')path([-x+w*.37,-y-pad],[-x+w*.37,y+pad], [x+w*.01,y+pad],[x+w*.01,-y-pad]);
      break;
    }
    case 'gothic': {
      const a=x*.87;
      pointed(0,-y-pad,a,y*.83);
      path([0,-y-pad],[0,y+pad]);
      for(let i=0;i<2;i++)pointed((i-.5)*a,-y-pad,a*.5,y*.11);
      const r=Math.min(a*.36,y*.22);
      const cy=y*.39;
      path([-x-pad,cy],[x+pad,cy]);
      sample(48,f=>{const angle=f*Math.PI*2;const radius=r*(.83+.17*Math.cos(angle*Math.max(3,Math.min(n,6))));
        return [radius*Math.sin(angle),cy+radius*Math.cos(angle)];});
      break;
    }
    case 'deco':
      for(const s of [-1,1]){
        const r=Math.min(w*.53,h*.42);
        for(let i=-n;i<=n;i++){
          const a=i/n*1.18;
          path([0,s*(y+pad)],[r*Math.sin(a),s*(y-r*Math.cos(a))]);
        }
        for(const f of [.52,.88]) path([-r*f,s*(y-r*f*.55)],[-r*f*.55,s*(y-r*f*.55)],
          [-r*f*.55,s*(y-r*f)],[r*f*.55,s*(y-r*f)],[r*f*.55,s*(y-r*f*.55)],[r*f,s*(y-r*f*.55)]);
      }
      break;
    case 'diamond':
    case 'mashrabiya':
      for(let a=-x-y-pitch;a<=x+y+pitch;a+=pitch){
        path([a-y-pad,-y-pad],[a+y+pad,y+pad]);
        path([a+y+pad,-y-pad],[a-y-pad,y+pad]);
      }
      if(id==='mashrabiya'){
        for(let a=-x;a<=x;a+=pitch)path([a,-y-pad],[a,y+pad]);
        for(let b=-y;b<=y;b+=pitch)path([-x-pad,b],[x+pad,b]);
      }
      break;
    case 'wave':
      for(let row=0,b=-y-pitch;b<y+pitch;b+=pitch*.5,row++){
        for(let a=-x-pitch+(row%2)*pitch*.5;a<x+pitch;a+=pitch){
          for(const k of [.52,.33])sample(18,f=>[a+pitch*k*Math.cos(f*Math.PI),b+pitch*k*Math.sin(f*Math.PI)]);
        }
        path([-x-pad,b],[x+pad,b]);
      }
      break;
    case 'honeycomb': {
      const r=pitch/1.5;
      const dy=Math.sqrt(3)*r;
      for(let col=0,a=-x-r;a<=x+r;a+=r*1.5,col++){
        for(let b=-y-dy+(col%2)*dy/2;b<=y+dy;b+=dy){
          sample(6,f=>[a+r*Math.cos(f*2*Math.PI),b+r*Math.sin(f*2*Math.PI)]);
        }
      }
      break;
    }
    case 'dunes':
      for(let b=-y;b<=y+pitch;b+=pitch*.67){
        sample(48,f=>[(2*f-1)*(x+pad),b+pitch*.23*Math.sin(f*Math.PI*3+b/pitch)]);
      }
      break;
    case 'tree': {
      path([0,-y-pad],[-x*.13,-y*.44],[x*.11,y*.15],[0,y+pad]);
      for(let j=0;j<n;j++){
        const b=-y*.67+j/n*h*.66;
        for(const s of [-1,1]){
          const end=Math.min(y+pad,b+h*.3);
          sample(16,f=>[s*(x+pad)*f,b+(end-b)*f*f]);
          path([s*x*.54,b+(end-b)*.29],[s*x*.66,b+(end-b)*.63],[s*x*.91,end]);
        }
      }
      break;
    }
    case 'cyber':
      for(const a of [-x*.54,x*.54])path([a,-y-pad],[a,y+pad]);
      for(let b=-y+pitch*.45;b<y;b+=pitch*.64){
        path([-x-pad,b-pitch*.19],[-x*.54,b],[-x*.2,b],[x*.1,b+pitch*.25],[x+pad,b+pitch*.25]);
      }
      break;
    case 'vertical':
      for(let i=1;i<=n;i++){
        const a=w*i/(n+1)-x;
        path([a,-y-pad],[a,y+pad]);
      }
      break;
    case 'portal':
      for(let i=0;i<n;i++){
        const f=1-i/(n+1)*.84;
        pointed(0,-y-pad,x*.93*f,-y+h*.93*f);
      }
      break;
  }
  return paths;
}

export function grilleSection(m,id,w,h,n,t,r,cy){
  const bars=[];
  r=Math.min(r,t/2-.01);
  const count=Math.max(2,Math.min(n,Math.floor(w/(t*2.7))));
  for(const path of grillePaths(id,w,h,count,t)){
    for(let i=1;i<path.length;i++){
      const [x,y]=path[i-1],[u,v]=path[i];
      const length=Math.hypot(u-x,v-y);
      if(length<.00001)continue;
      const dx=(u-x)/length,dy=(v-y)/length;
      const corners=[
        [-t/2+r,-t/2+r],[length+t/2-r,-t/2+r],
        [length+t/2-r,t/2-r],[-t/2+r,t/2-r]
      ];
      const contour=corners.flatMap(([a,b],corner)=>Array.from({length:r>0?4:1},(_,j)=>{
        const angle=(corner+2+j/3)*Math.PI/2;
        const along=a+r*Math.cos(angle),across=b+r*Math.sin(angle);
        return [x+dx*along-dy*across,y+cy+dy*along+dx*across];
      }));
      bars.push(m.section(contour));
    }
  }
  return bars.length?m.sectionUnion(bars):m.make([]);
}

export function grillePreview(key,svg){
  const ns='http://www.w3.org/2000/svg';
  svg.replaceChildren();
  svg.setAttribute('viewBox','-32 -22 64 44');
  const d=grillePaths(key==='auto'?'shoji':key,58,38,4,1.3)
    .map(points=>'M'+points.map(([x,y])=>x.toFixed(2)+','+(-y).toFixed(2)).join('L')).join('');
  const lines=document.createElementNS(ns,'path');
  lines.setAttribute('d',d);
  const frame=document.createElementNS(ns,'rect');
  Object.entries({x:-30,y:-20,width:60,height:40,rx:1}).forEach(([k,v])=>frame.setAttribute(k,v));
  svg.append(lines,frame);
}
