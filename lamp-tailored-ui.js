import {tailoredCatalog} from './lamp-tailored-catalog.js?v=1';

const sides=[['left','Слева'],['right','Справа']];
function el(tag,text){const node=document.createElement(tag);if(text!=null)node.textContent=text;return node;}
export function setupTailoredAccessories(form,onUpdate){
  const panel=el('fieldset');panel.className='lamp-tailored-accessories';
  panel.append(el('legend','Декор для этой лампы'));
  panel.append(el('p','Выбери до двух дополнений, по одному с каждой стороны. Детали опираются на стол и крепятся к основанию: сначала примерь их, затем приклей.'));
  const state=new Map(),controls={};
  let architecture=null,available=[];
  for(const [side,label] of sides){
    const field=el('label');field.append(el('span',label));
    const select=el('select');select.name='lamp-tailored-'+side;select.setAttribute('aria-label',label);
    select.append(new Option('Без дополнения',''));field.append(select);
    const preview=el('small');preview.setAttribute('aria-live','polite');
    const previewId='lamp-tailored-preview-'+side;preview.id=previewId;
    select.setAttribute('aria-describedby',previewId);
    panel.append(field,preview);controls[side]={select,preview};
    select.addEventListener('change',()=>{
      if(!architecture)return;
      const current=state.get(architecture)??{};
      state.set(architecture,{...current,[side]:select.value});
      updatePreview(side);onUpdate();
    });
  }
  form.append(panel);
  function updatePreview(side){
    const {select,preview}=controls[side];
    const entry=available.find(item=>item.id===select.value);
    preview.textContent=entry?.description??'';preview.hidden=!preview.textContent;
  }
  return p=>{
    const key=p?.architecture??'';
    if(key!==architecture){
      architecture=key;available=Object.hasOwn(tailoredCatalog,key)?tailoredCatalog[key]:[];
      panel.hidden=!available.length;
      const saved=state.get(key)??{};
      for(const [side] of sides){
        const {select}=controls[side];
        select.replaceChildren(new Option('Без дополнения',''),...available.map(item=>new Option(item.label,item.id)));
        select.value=available.some(item=>item.id===saved[side])?saved[side]:'';
        updatePreview(side);
      }
    }
    return sides.flatMap(([side])=>{
      const id=controls[side].select.value;
      return id?[{id,side}]:[];
    });
  };
}
