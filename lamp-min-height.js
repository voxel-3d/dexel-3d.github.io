export const minAssembledLampHeight=200;

// The panel parameters describe the body, not the finished lamp. Account
// for the plinth and roof of each native model instead of clamping them
// all to a 200 mm body. Moon height is coupled to its diameter.
export function lampMinDimensions(p={}){
  const feet=p.feet!==false, style=p.architecture, width=Number(p.bottom)||0;
  const industrial=p.socket==='strip'&&Number(p.sides)===4;
  const w=Math.max(52,width), plinth=feet?Math.max(12,w*.18):6;
  let height=200,bottom=0;
  switch(style){
    case 'wave':height=187;break;
    case 'torii':height=197;break;
    case 'shoji':height=feet?189:192;break;
    case 'origami':height=feet?190:192;break;
    case 'noren':height=feet?189:192;break;
    case 'fuji':height=feet?189:194;break;
    case 'bamboo':height=feet?191:194;break;
    case 'deco':height=Math.ceil(197-(feet?Math.max(11,width*.076)-6:0));break;
    case 'tsuki':height=0;bottom=219;break;
    case 'pagoda':
      height=p.basicPagoda&&Number(p.sides)===4&&p.roof==='pagoda'&&!p.customRoof?(width>=75&&feet?137:152):200;
      break;
    case 'pagodaLantern':height=174;break;
    case 'decoTower':height=feet?191:192;break;
    case 'modular':height=industrial?Math.ceil(200-plinth-3.45-Math.max(7,w*.15)-Math.max(7,w*.10)):200;break;
    case 'cyber':height=industrial?Math.ceil(200-plinth-2-(p.trim?1.3+Math.max(5,w*.092)*.97:2.58)):200;break;
    case 'gothic':height=p.roof==='spire'&&!p.customRoof?150:200;break;
    case 'bio':height=190;break;
  }
  return {height,bottom};
}

export function constrainLampDimensions(p){
  const min=lampMinDimensions(p);
  return {...p,
    height:Math.max(Number(p.height)||0,min.height),
    bottom:Math.max(Number(p.bottom)||0,min.bottom)
  };
}

// Guard rendering against an unexpected custom-geometry height. Rebuild only
// when the assembled envelope really falls short; nominal fields aren't enough.
export function assembledLampHeight(view){
  let low=Infinity,high=-Infinity;
  for(const {positions,name} of view??[]){
    if(name?.startsWith('Декор · '))continue;
    for(let i=2;i<(positions?.length??0);i+=3){
      const z=positions[i];
      if(Number.isFinite(z)){if(z<low)low=z;if(z>high)high=z;}
    }
  }
  return high>=low?high-low:NaN;
}
export function growShortLamp(p,view){
  const actual=assembledLampHeight(view),missing=minAssembledLampHeight-actual;
  if(!Number.isFinite(missing)||missing<=.0001)return null;
  if(p.architecture==='tsuki'){
    const bottom=Math.min(230,Number(p.bottom)+Math.ceil((missing+.05)/.90));
    return bottom>p.bottom?{...p,bottom}:null;
  }
  const height=Math.min(230,Number(p.height)+Math.ceil(missing+.05));
  return height>p.height?{...p,height}:null;
}
