import {createServer} from 'node:http';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const output=resolve(root,'assets/previews');
const names=['gridfinity','pegboard','battery-sd','cable-spool','stand','adapter-funnel','badge-table','cookie-cutter','maze-box','tube-connector',
  'vase-planter','lamp','drawer-cabinet','headphone-stand','universal-stand',
  'box','qr','chevron','keychain','stencil','lithophane','sign'];
const lampVariants={'lamp-tower':'modular','lamp-deco':'deco','lamp-spire':'gothic','lamp-organic':'bio','lamp-cyber':'cyber'};
names.push(...Object.keys(lampVariants));
const selected=process.argv.slice(2);
if(selected.some(name=>!names.includes(name))) throw new Error('Неизвестный генератор: '+selected.join(', '));

const {chromium}=await import(process.env.PREVIEW_PLAYWRIGHT?pathToFileURL(resolve(process.env.PREVIEW_PLAYWRIGHT)).href:'playwright');
const mime={
  '.html':'text/html;charset=utf-8','.js':'text/javascript','.css':'text/css',
  '.json':'application/json','.png':'image/png','.webp':'image/webp','.wasm':'application/wasm'
};

const server=createServer(async (req,res)=>{
  try{
    const url=new URL(req.url,'http://127.0.0.1');
    const path=resolve(root,'.'+decodeURIComponent(url.pathname));
    if(!path.startsWith(resolve(root)+sep)){res.writeHead(403).end();return;}
    const contents=await readFile(path);
    res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream'}).end(contents);
  }catch{
    res.writeHead(404).end();
  }
});
await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
  await mkdir(output,{recursive:true});
  browser=await chromium.launch({
    executablePath:process.env.PREVIEW_CHROMIUM||undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  const context=await browser.newContext({viewport:{width:800,height:520},deviceScaleFactor:1});
  // Typography is built from local vector outlines and doesn't use web fonts.
  await context.route('https://fonts.googleapis.com/**',route=>route.fulfill({contentType:'text/css',body:''}));
  if(process.env.PREVIEW_VENDOR){
    await context.route('https://cdn.jsdelivr.net/npm/**',async route=>{
      const path=new URL(route.request().url()).pathname;
      const match=/^\/npm\/(three|manifold-3d|jszip|qrcode-generator)@[^/]+\/(.+)$/.exec(path);
      if(!match){await route.continue();return;}
      const file=resolve(process.env.PREVIEW_VENDOR,match[1],match[2]);
      await route.fulfill({body:await readFile(file),contentType:mime[extname(file)],
        headers:{'Access-Control-Allow-Origin':'*'}});
    });
  }
  for(const name of selected.length?selected:names){
    const page=await context.newPage();
    try{
      const errors=[];
      page.on('pageerror',error=>errors.push(String(error)));
      page.on('console',message=>{if(message.type()==='error') errors.push(message.text()+' '+message.location().url);});
      const variant=lampVariants[name];
      const route=variant?'lamp-generator.html?preview=1&style='+variant:name+'-generator.html?preview=1';
      const response=await page.goto(origin+'/'+route);
      if(!response?.ok()) throw new Error('Не удалось открыть '+name);
      await page.waitForFunction(()=>document.querySelector('canvas[data-preview="ready"]')||
        document.body.dataset.previewError,{},{timeout:30000});
      const result=await page.evaluate(()=>{
        const canvas=document.querySelector('canvas[data-preview="ready"]');
        if(!canvas) throw new Error(document.body.dataset.previewError);
        return {width:canvas.width,height:canvas.height,data:canvas.toDataURL('image/webp',.9)};
      });
      if(errors.length) throw new Error(errors.join('\n'));
      if(result.width!==800||result.height!==520||!result.data.startsWith('data:image/webp;base64,')){
        throw new Error('Некорректный размер или формат превью '+name);
      }
      const bytes=Buffer.from(result.data.split(',')[1],'base64');
      if(bytes.length<1024) throw new Error('Пустое превью '+name);
      await writeFile(resolve(output,name+'.webp'),bytes);
      console.log(name+' · '+bytes.length+' bytes');
    }finally{ await page.close(); }
  }
}finally{
  await browser?.close();
  server.close();
}
