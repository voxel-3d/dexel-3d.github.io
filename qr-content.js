const qrPresets={
  site:'https://dexel3d.ru/',telegram:'@username',vk:'https://vk.com/',max:'https://max.ru/',
  ozon:'https://ozon.ru/s/voxel-3d-5918074',maps:'https://yandex.ru/maps/'
};
export const presetURL = key=>qrPresets[key];

function webURL(value){
  const input=value.trim();
  const url=input.startsWith('@')?'https://t.me/'+input.slice(1):input;
  try {
    const parsed=new URL(url);
    if(!['https:','http:'].includes(parsed.protocol)||!parsed.hostname) throw new Error();
    return parsed.href;
  }catch{throw new Error('Вставьте полную ссылку HTTP(S) или имя Telegram с @.');}
}

function payload(p){
  if(p.content==='wifi'){
    const escape=value=>value.replace(/[\\;,:"]/g,'\\$&');
    if(!p.ssid.trim()||(p.security==='WPA'&&!p.password)) throw new Error('Укажите имя сети и пароль для WPA/WPA2.');
    return `WIFI:T:${p.security};S:${escape(p.ssid)};${p.security==='WPA'?'P:'+escape(p.password)+';':''};`;
  }
  if(p.content==='vcard'){
    const escape=value=>value.trim().replace(/[\\;,]/g,'\\$&').replace(/\r?\n/g,'\\n');
    if(!p.contact.trim()) throw new Error('Укажите имя или бренд для визитки.');
    const name=escape(p.contact);
    return ['BEGIN:VCARD','VERSION:3.0','N:'+name+';;;;','FN:'+name,p.phone&&'TEL:'+escape(p.phone),
      p.website&&'URL:'+webURL(p.website),p.job&&'TITLE:'+escape(p.job),'END:VCARD'].filter(Boolean).join('\r\n');
  }
  return webURL(p.payload);
}

// Reserve finder, timing, format/version and alignment regions when styling a QR.
function alignmentCenters(version){
  if(version===1) return [];
  const count=Math.floor(version/7)+2;
  const step=version===32?26:Math.floor((4*version+count*2+1)/(2*count-2))*2;
  const centers=[6];
  for(let i=count-2;i>=0;i--) centers.push(4*version+10-i*step);
  return centers;
}
export function generateCode(p,central){
  const lib=window.qrcode;
  if(!lib) throw new Error('Библиотека QR недоступна. Обновите страницу.');
  lib.stringToBytes=value=>Array.from(new TextEncoder().encode(value));
  const qr=lib(0,central?'H':'M');
  qr.addData(payload(p),'Byte');
  try{qr.make();}catch{throw new Error('Данные слишком длинные. Сократите текст.');}
  const n=qr.getModuleCount();
  const fixed=(x,y)=>{
    if((x<9&&y<9)||(x>=n-8&&y<9)||(x<9&&y>=n-8)||x===6||y===6) return true;
    if(n>=45&&((x>=n-11&&x<n-8&&y<6)||(y>=n-11&&y<n-8&&x<6))) return true;
    const c=alignmentCenters((n-17)/4);
    return c.some(ax=>c.some(ay=>
      !((ax===6&&ay===6)||(ax===6&&ay===c.at(-1))||(ax===c.at(-1)&&ay===6))&&Math.abs(ax-x)<=2&&Math.abs(ay-y)<=2));
  };
  return {n,dark:(x,y)=>qr.isDark(y,x),fixed,ecc:central?'H':'M'};
}
