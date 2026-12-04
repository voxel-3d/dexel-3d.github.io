const maxShare=72;

export function makeRaster(source,points) {
  const scale=points/Math.max(source.width,source.height);
  const canvas=document.createElement('canvas');
  const width=canvas.width=Math.max(2,Math.round(source.width*scale));
  const height=canvas.height=Math.max(2,Math.round(source.height*scale));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(source,0,0,width,height);
  const rgba=ctx.getImageData(0,0,width,height).data;
  const pixels=new Uint8Array(width*height);
  const alpha=new Uint8Array(pixels.length);
  for (let i=0;i<pixels.length;i++) {
    pixels[i]=Math.round(rgba[i*4]*.2126+rgba[i*4+1]*.7152+rgba[i*4+2]*.0722);
    alpha[i]=rgba[i*4+3];
  }
  return {width,height,pixels,alpha};
}

export function previewSource() {
  const canvas=document.createElement('canvas');
  canvas.width=300;
  canvas.height=200;
  const ctx=canvas.getContext('2d');
  const gradient=ctx.createLinearGradient(0,0,300,200);
  gradient.addColorStop(0,'#fafafa');
  gradient.addColorStop(1,'#575757');
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,300,200);
  ctx.strokeStyle='#242424';
  ctx.lineWidth=7;
  for (let i=0;i<3;i++) {
    ctx.beginPath();
    ctx.ellipse(150,100,36+i*16,24+i*16,-.5,0,Math.PI*2);
    ctx.stroke();
  }
  return canvas;
}

export function openImage(file) {
  return new Promise((resolve,reject)=>{
    const image=new Image();
    const url=URL.createObjectURL(file);
    image.onload=()=>{
      URL.revokeObjectURL(url);
      if (image.width&&image.height) resolve(image);
      else reject(new Error('У изображения нет размеров.'));
    };
    image.onerror=()=>{
      URL.revokeObjectURL(url);
      reject(new Error('Не удалось прочитать изображение.'));
    };
    image.src=url;
  });
}

export function encodeThumbnail(source) {
  const {width,height,pixels,alpha}=makeRaster(source,maxShare);
  const mask=new Uint8Array(Math.ceil(pixels.length/8));
  let transparent=false;
  for(let i=0;i<alpha.length;i++) {
    if (alpha[i]>=128) mask[i>>3]|=1<<(i%8);
    else transparent=true;
  }
  const image={width,height,samples:btoa(String.fromCharCode(...pixels))};
  if (transparent) image.mask=btoa(String.fromCharCode(...mask));
  return image;
}

export function decodeThumbnail(data) {
  const {width,height,samples,mask}=data||{};
  if (!Number.isInteger(width)||!Number.isInteger(height)||width<2||width>maxShare||height<2||height>maxShare||
      typeof samples!=='string'||samples.length>6912||
      (mask!==undefined&&(typeof mask!=='string'||mask.length>864))) return null;
  const gray=atob(samples);
  const alpha=mask?atob(mask):null;
  if (gray.length!==width*height||(alpha&&alpha.length!==Math.ceil(gray.length/8))) return null;
  const canvas=document.createElement('canvas');
  canvas.width=width;
  canvas.height=height;
  const ctx=canvas.getContext('2d');
  const pixels=ctx.createImageData(width,height);
  for(let i=0;i<gray.length;i++) {
    pixels.data[i*4]=pixels.data[i*4+1]=pixels.data[i*4+2]=gray.charCodeAt(i);
    pixels.data[i*4+3]=!alpha||(alpha.charCodeAt(i>>3)&(1<<(i%8)))?255:0;
  }
  ctx.putImageData(pixels,0,0);
  return canvas;
}

export function createLithophaneBuilder() {
  let worker, active, next;
  const send=()=>{
    if (active||!next) return;
    active=next;
    next=undefined;
    worker.postMessage(active.payload);
  };
  return (settings,image)=>new Promise((resolve,reject)=>{
    if (!worker) {
      worker=new Worker(new URL('./lithophane-worker.js',import.meta.url),{type:'module'});
      worker.onmessage=({data})=>{
        if (data.model) active.resolve(data.model);
        else active.reject(new Error(data.error));
        active=undefined;
        send();
      };
      worker.onerror=event=>{
        event.preventDefault();
        const error=new Error('Не удалось запустить построение сетки. Обновите страницу.');
        active?.reject(error);
        next?.reject(error);
        active=next=undefined;
        worker.terminate();
        worker=undefined;
      };
    }
    if (next) next.resolve(null);
    next={resolve,reject,payload:{settings,image}};
    send();
  });
}
