import {binarySTL,color3MF,download} from './cad-export.js?v=qr-kit-1';

export function downloadSVG(graphic){
  download(new Blob([graphic.svg()],{type:'image/svg+xml;charset=utf-8'}),'dexel-qr.svg');
}

export async function downloadPNG(graphic,background){
  const svg=new Blob([graphic.svg(background==='white'?'#ffffff':'')],{type:'image/svg+xml;charset=utf-8'});
  const url=URL.createObjectURL(svg);
  try{
    const img=new Image();
    img.src=url;
    await img.decode();
    const canvas=document.createElement('canvas'), scale=2048/Math.max(graphic.width,graphic.height);
    canvas.width=Math.round(graphic.width*scale);
    canvas.height=Math.round(graphic.height*scale);
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
    const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!png) throw new Error('Не удалось создать PNG.');
    download(png,'dexel-qr-2048.png');
  }finally{URL.revokeObjectURL(url);}
}

export async function downloadQRStl(model){
  if(!model.zip){
    download(binarySTL(model.stl),'plaque.stl');
    return;
  }
  const zip=new window.JSZip();
  for(const [index,part] of model.componentStl.entries()){
    zip.file(model.printNames[index],await binarySTL([part]).arrayBuffer());
  }
  if(model.kit) zip.file('inserts-color.3mf',await (await color3MF(model.insertPrintParts,model.insertGroups)).arrayBuffer());
  download(await zip.generateAsync({type:'blob',compression:'DEFLATE'}),'dexel-qr-stl.zip');
}
