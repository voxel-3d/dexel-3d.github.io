const API_BASE_URL='https://functions.yandexcloud.net/d4evt0q80matet5dunuk';
function reachMetrikaGoal(goal) {
  if (typeof ym === 'function') {
    try {
      ym(114411857, 'reachGoal', goal);
    } catch {
      // A tracking failure must not interrupt the user's action.
    }
  }
}

document.addEventListener('voxel:stl-loaded', () => reachMetrikaGoal('stl_upload'));

function apiUrl(route,params={}){
  const url=new URL(API_BASE_URL);
  url.searchParams.set('route',route);
  Object.entries(params).forEach(([key,value])=>{
    if(value!==undefined&&value!==null&&value!=='')url.searchParams.set(key,String(value));
  });
  return url.toString();
}

let selectedDelivery=null;
let calculatorApplied=false;
let calculatedItemsTotal=null;
let appliedOrderEstimate=null;
let paymentMode=50;

const filters=document.querySelectorAll('#works [data-filter]');
const gallery=document.getElementById('works-gallery');
const workItems=[...gallery.querySelectorAll('.work-slide')];
const featuredWorks=new Set(workItems.filter(item=>item.classList.contains('is-active')));
const showMoreWorks=document.getElementById('works-more');
let activeFilter='all';
let portfolioExpanded=false;

for (const item of workItems) {
  const image=item.querySelector('.work-main-image');
  if (image) image.style.objectPosition=item.dataset.position || 'center center';
}

function renderPortfolio() {
  for (const item of workItems) {
    const visible=activeFilter === 'all'
      ? portfolioExpanded || featuredWorks.has(item)
      : item.dataset.category === activeFilter;
    item.hidden=!visible;
    item.inert=!visible;
    item.setAttribute('aria-hidden',String(!visible));
  }
  showMoreWorks.hidden=activeFilter !== 'all' || workItems.length <= featuredWorks.size;
  showMoreWorks.setAttribute('aria-expanded',String(portfolioExpanded));
  showMoreWorks.textContent=portfolioExpanded ? 'Показать меньше' : 'Показать ещё (все '+workItems.length+' работ)';
}

for (const button of filters) {
  button.addEventListener('click',()=>{
    activeFilter=button.dataset.filter;
    for (const filter of filters) {
      filter.classList.toggle('active',filter === button);
      filter.setAttribute('aria-pressed',String(filter === button));
    }
    renderPortfolio();
  });
}
showMoreWorks.addEventListener('click',()=>{
  portfolioExpanded=!portfolioExpanded;
  renderPortfolio();
});
renderPortfolio();
const dialog=document.getElementById('lightbox');
const portfolioOrder=document.getElementById('portfolio-order');
let portfolioTitle='', portfolioType='';
portfolioOrder.addEventListener('click',()=>{
  if(!appendOrderDetails('Запрос по образцу из портфолио: '+portfolioTitle))return;
  setOrderType(portfolioType);
  dialog.close();
  goToOrder();
});
document.addEventListener('click',event=>{
  const button=event.target.closest('button[data-image]');
  if(!button)return;
  const img=document.getElementById('large-image');
  img.src=button.dataset.image;
  img.alt=button.querySelector('img')?.alt||button.dataset.title||'';
  document.getElementById('large-caption').textContent=button.dataset.title+(button.dataset.description?' — '+button.dataset.description:'');
  portfolioTitle=button.dataset.title;
  const category=button.closest('.work-slide')?.dataset.category;
  portfolioType=/табличк|бейдж/i.test(portfolioTitle)?'Табличка или бейдж':
    category==='lamp'?'Интерьерный светильник':category==='patch'?'Именной шеврон':category==='lettering'?'Табличка или бейдж':'Печать по моей модели';
  portfolioOrder.hidden=!button.closest('#works-gallery')||!portfolioTitle;
  dialog.showModal();
});
dialog.querySelector('.close').addEventListener('click',()=>dialog.close());dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});

function isValidOrderContact(value){
  const contact=String(value||'').trim();
  if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact))return true;
  if(/^@[A-Za-z0-9_]{5,32}$/.test(contact))return true;
  const digits=contact.replace(/\D/g,'');
  return digits.length>=7&&digits.length<=15&&/^\+?[\d\s().-]+$/.test(contact);
}
const briefForm=document.getElementById('brief-form');
const orderMaterial=document.getElementById('order-material');
const catalogOrder = /^#request\?(.+)$/.exec(window.location.hash);
if (catalogOrder) {
  const params = new URLSearchParams(catalogOrder[1]);
  const value = (key, max) => (params.get(key) || '').trim().slice(0, max);
  const modelName = value('model', 100);
  const details = briefForm.elements.namedItem('details');
  if (modelName && details && !details.value) {
    briefForm.elements.namedItem('type').value = 'Печать по моей модели';
    const quantity = Number(params.get('qty'));
    const color = value('color', 120);
    const estimate = Number(params.get('estimate'));
    const lines = ['Модель из каталога: ' + modelName];
    const modelId = value('modelId', 100);
    if (modelId) lines.push('ID: ' + modelId);
    try {
      const link = new URL(params.get('modelURL'));
      if (link.origin === location.origin && link.pathname === '/catalog/' &&
          modelId && link.searchParams.get('model') === modelId) lines.push('Ссылка: ' + link.href);
    } catch { /* A locally stored model has no public link. */ }
    const material = value('material', 4);
    const strength = value('strength', 80);
    if (['PETG', 'PLA', 'ABS'].includes(material)) {
      orderMaterial.value = material;
      lines.push('Материал: ' + material);
    }
    if (color) {
      briefForm.elements.namedItem('color').value = color;
      lines.push('Цвет: ' + color);
    }
    if (strength) lines.push('Прочность: ' + strength);
    if (Number.isInteger(quantity) && quantity >= 1 && quantity <= 10000) {
      briefForm.elements.namedItem('qty').value = quantity;
      lines.push('Тираж: ' + quantity + ' шт.');
    }
    if (Number.isSafeInteger(estimate) && estimate > 0 && estimate <= 2147483647) {
      lines.push('Ориентир за тираж: ' + estimate + ' ₽');
      appliedOrderEstimate = { item: briefForm.elements.namedItem('type').value, quantity: Number(briefForm.elements.namedItem('qty').value), material: orderMaterial.value, total: estimate };
    }
    details.value = lines.join('\n');
  }
  history.replaceState(history.state, '', '#request');

}

const orderContact=document.getElementById('contact');
const orderStatus=document.getElementById('order-status');
const orderSubmitButton=briefForm.querySelector('button[type="submit"]');
const orderModelInput=document.getElementById('order-stl-file');
const orderModelPanel=document.getElementById('order-stl');
const orderModelName=document.getElementById('order-stl-name');
const projectModelInput=document.getElementById('project-stl');
const ORDER_MODEL_URL='https://voxel-3d-reviews-api.satinhyacinth.chatgpt.site/order-models';
const ORDER_MODEL_LIMIT=15*1024*1024;
let attachedModel=null;
let modelSummary='';
let calculatorSummary='';
let uploadedModel=null;
const discardCADHandoff=()=>briefForm.dispatchEvent(new Event('voxel:discard-cad-draft'));

function appendOrderDetails(line, previousLine){
  const field=document.getElementById('details');
  const current=field.value.trim();
  const existing=previousLine ? current.replace(previousLine,'').trim() : current;
  if(existing.split('\n').includes(line))return true;
  const next=[existing,line].filter(Boolean).join('\n');
  if(next.length>field.maxLength){
    window.alert('В заявке не хватает места. Сократите описание и добавьте параметры повторно.');
    return false;
  }
  field.value=next;
  field.setCustomValidity('');
  return true;
}

function goToOrder(){
  const order=document.getElementById('order-dialog');
  for(const dialog of document.querySelectorAll('.tool-dialog[open]')){
    if(dialog!==order)dialog.close();
  }
  openLegalDialog(order);
  if(attachedModel)document.getElementById('request-extras').open=true;
  document.getElementById('details').focus({preventScroll:true});
}

function removeOrderModel(){
  orderModelInput.value='';
  if(projectModelInput)projectModelInput.value='';
  orderModelPanel.hidden=true;
  attachedModel=null;
  uploadedModel=null;
}

briefForm.addEventListener('voxel:prepare-stl',event=>{
  const prepared=event.detail;
  if(orderSubmitButton.disabled){
    prepared.error='Заявка уже отправляется. Дождитесь завершения и добавьте модель снова.';
    return;
  }
  const details=document.getElementById('details');
  const previous=details.value.trim();
  const remaining=modelSummary&&previous.startsWith(modelSummary)
    ? previous.slice(modelSummary.length).trim()
    : previous;
  const packageSpecs=modelPackage(prepared);
  const packageLine=packageSpecs
    ? '\nПосылка СДЭК с запасом на упаковку: '+packageSpecs.weight+' г, '+packageSpecs.sides.join(' × ')+' см.'
    : '';
  const summary=prepared.summary+packageLine;
  const next=[summary,remaining].filter(Boolean).join('\n\n');
  if(next.length>details.maxLength){
    prepared.error='В заявке не хватает места для параметров модели. Сократите описание и попробуйте снова.';
    return;
  }

  if(!prepared.cadOrderId) discardCADHandoff();
  removeOrderModel();
  details.value=next;
  if(typeof prepared.colorName==='string'&&prepared.colorName.trim()){
    document.getElementById('color').value=prepared.colorName.trim();
  }
  modelSummary=summary;
  appliedOrderEstimate=null;
  if(packageSpecs)applyModelEstimate(prepared,packageSpecs);
  details.setCustomValidity('');
  const orderType=document.getElementById('type');
  const nextType=prepared.orderType==='Интерьерный светильник'?prepared.orderType:'Печать по моей модели';
  if(orderType.value!==nextType){
    orderType.value=nextType;
    orderType.dispatchEvent(new Event('change',{bubbles:true}));
  }
  if(prepared.file.size>ORDER_MODEL_LIMIT){
    prepared.error='STL больше 15 МБ. Параметры добавлены в заявку. Файл можно отправить отдельно.';
    return;
  }
  try{
    const transfer=new DataTransfer();
    transfer.items.add(prepared.file);
    orderModelInput.files=transfer.files;
    if(!orderModelInput.files.length)throw new Error();
  }catch{
    prepared.error='Браузер не смог прикрепить STL. Параметры добавлены в заявку. Скачайте файл для ручной отправки.';
    return;
  }
  attachedModel=prepared.file;
  orderModelName.textContent=prepared.file.name+' · '+(prepared.file.size/1024/1024).toFixed(2)+' МБ · загрузится при отправке заявки';
  orderModelPanel.hidden=false;
  prepared.attached=true;
});

document.getElementById('project-brief-file')?.addEventListener('change',async event=>{
  const input=event.currentTarget,file=input.files[0];
  const hint=document.getElementById('project-brief-hint');
  if(!file)return;
  try{
    if(!/\.(?:txt|md)$/i.test(file.name)||file.size>20000) throw new Error('Выберите текстовый файл TXT или MD до 20 КБ.');
    const contents=(await file.text()).trim();
    if(input.files[0]!==file)return;
    const field=document.getElementById('details');
    const next=[field.value.trim(),contents].filter(Boolean).join('\n\n');
    if(!contents||next.length>field.maxLength) throw new Error('Добавьте непустое ТЗ, которое поместится в описание, или укажите ссылку.');
    field.value=next;
    field.setCustomValidity('');
    hint.textContent='Текст добавлен в описание заявки.';
  }catch(error){
    hint.textContent=error.message||'Не удалось прочитать ТЗ.';
  }finally{
    if(input.files[0]===file)input.value='';
  }
});

projectModelInput?.addEventListener('change',()=>{
  const file=projectModelInput.files[0];
  if(!file)return;
  if(!/\.stl$/i.test(file.name)||!file.size||file.size>ORDER_MODEL_LIMIT){
    orderStatus.textContent='Выберите непустой STL размером до 15 МБ.';
    return;
  }
  discardCADHandoff();
  removeOrderModel();
  attachedModel=file;
  orderModelName.textContent=file.name+' · файл загрузится при отправке заявки';
  orderModelPanel.hidden=false;
  orderStatus.textContent='';
});

document.getElementById('order-stl-remove').addEventListener('click',()=>{
  if(orderSubmitButton.disabled)return;
  discardCADHandoff();
  removeOrderModel();
});
document.getElementById('order-stl-download').addEventListener('click',()=>{
  if(!attachedModel)return;
  const url=URL.createObjectURL(attachedModel);
  const link=document.createElement('a');
  link.href=url;
  link.download=attachedModel.name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
});

async function uploadOrderModel(file){
  if(uploadedModel?.file===file)return uploadedModel.url;
  const body=new FormData();
  body.set('file',file,file.name);
  const response=await fetch(ORDER_MODEL_URL,{method:'POST',body});
  const data=await response.json().catch(()=>null);
  const url=data?.url;
  if(!response.ok||typeof url!=='string'||!url.startsWith(ORDER_MODEL_URL+'/')){
    throw new Error('Не удалось загрузить STL. '+(data?.error||'Попробуйте ещё раз или скачайте файл для отправки через MAX.'));
  }
  uploadedModel={file,url};
  return url;
}

document.getElementById('project-brief-url')?.addEventListener('input',event=>event.target.setCustomValidity(''));

briefForm.addEventListener('submit',async event=>{
  event.preventDefault();
  const consent=document.getElementById('legal-consent');
  const detailsField=document.getElementById('details');
  orderContact.setCustomValidity('');
  detailsField.setCustomValidity('');
  if(!detailsField.value.trim()){
    detailsField.setCustomValidity('Опишите вашу идею');
  }
  if(!isValidOrderContact(orderContact.value)){
    orderContact.setCustomValidity('Укажите телефон, Telegram (@имя) или корректный e-mail.');
  }
  if(!consent.checked){
    orderStatus.textContent='Для отправки заявки примите условия оферты и согласие на обработку персональных данных.';
    orderStatus.className='form-note order-status is-error';
    consent.focus();
    return;
  }
  if(!briefForm.reportValidity())return;

  const formData=new FormData(briefForm);
  const item=String(formData.get('type')||'').trim();
  const quantity=Number(formData.get('qty'));
  const color=String(formData.get('color')||'').trim();
  const briefUrl=String(formData.get('brief_url')||'').trim();
  if(briefUrl&&!/^https?:\/\//i.test(briefUrl)){
    const field=document.getElementById('project-brief-url');
    field.setCustomValidity('Введите ссылку, начинающуюся с https:// или http://.');
    field.reportValidity();
    return;
  }
  const description=[String(formData.get('details')||'').trim(),briefUrl&&'ТЗ / референсы: '+briefUrl].filter(Boolean).join('\n');
  const contact=String(formData.get('contact')||'').trim();
  const modelFile=attachedModel;
  const material=String(formData.get('material')||'PETG');
  const estimate=appliedOrderEstimate;
  const orderRecord={
    source:'website',
    customer_name:String(formData.get('customer_name')||'').trim(),
    customer_contact:contact,
    items_summary:['Изделие: '+item,'Количество: '+quantity+' шт.',color&&'Цвет: '+color,description].filter(Boolean).join('\n'),
    material,
    delivery_service:'cdek',
    delivery_address:[selectedDelivery?.city||cdekCity.value.trim(), selectedDelivery?.pvz||cdekDeliveryPoint.value.trim()]
      .filter(Boolean).join(', '),
    total_price:estimate?.item===item&&estimate.quantity===quantity&&estimate.material===material ? estimate.total : 0
  };
  if(modelFile&&description.length>1800){
    detailsField.setCustomValidity('Сократите описание до 1800 символов, чтобы добавить ссылку на STL.');
    detailsField.reportValidity();
    return;
  }
  const total=calculatorApplied&&calculatedItemsTotal!==null
    ? calculatedItemsTotal+Math.round(Number(selectedDelivery?.price||0))
    : null;
  const delivery=selectedDelivery?{
    method:'СДЭК',
    city:selectedDelivery.city,
    pvz:selectedDelivery.pvz,
    tariff:selectedDelivery.tariff,
    price:selectedDelivery.price,
    days:selectedDelivery.days
  }:null;
  const payload={item,quantity,color,description,contact,delivery};
  if(total!==null)payload.total=total;

  const lines=[
    'Здравствуйте! Хочу оформить заказ в DEXEL 3D.',
    'Изделие: '+item,
    'Количество: '+quantity,
    'Цвет: '+(color||'подобрать вместе'),
    'Контакт: '+contact,
    'Задача: '+description
  ];
  if(selectedDelivery){
    lines.push('Доставка СДЭК: '+selectedDelivery.city+', ПВЗ '+selectedDelivery.pvz+', тариф «'+selectedDelivery.tariff+'» ('+rubles.format(selectedDelivery.price)+' ₽, '+selectedDelivery.days+')');
  }
  if(total!==null)lines.push('Ориентировочная итоговая сумма: '+rubles.format(total)+' ₽');
  lines.push('Подскажите, пожалуйста, срок изготовления.');
  let modelLink='';

  const originalButtonMarkup=orderSubmitButton.innerHTML;
  orderSubmitButton.disabled=true;
  orderSubmitButton.textContent='Отправляем...';
  orderStatus.textContent='Отправляем заявку в мастерскую…';
  orderStatus.className='form-note order-status';
  try{
    if(modelFile){
      orderStatus.textContent='Загружаем STL…';
      modelLink=await uploadOrderModel(modelFile);
      payload.description='Скачать STL (ссылка действует 14 дней): '+modelLink+'\n\n'+description;
      orderStatus.textContent='STL загружен. Отправляем заявку в мастерскую…';
    }
    const response=await fetch(apiUrl('api/send-order'),{
      method:'POST',
      headers:{'content-type':'application/json','accept':'application/json'},
      body:JSON.stringify(payload)
    });
    const data=await response.json().catch(()=>({}));
    if(!response.ok||data.ok!==true){
      throw new Error(data.error||'Сервер не подтвердил отправку заявки. Попробуйте ещё раз.');
    }
    // The confirmed notification remains the primary submission result.
    void import('./order-storage.js?v=1')
      .then(({saveWebsiteOrder})=>saveWebsiteOrder(orderRecord))
      .catch(error=>console.error('Не удалось подключить запись заявки в Supabase.',error?.name));
    briefForm.dispatchEvent(new Event('voxel:order-accepted'));
    reachMetrikaGoal('order_submit');
    orderStatus.textContent='Заявка отправлена! Мы получили её на почту и скоро свяжемся с вами.';
    orderStatus.className='form-note order-status is-success';
    document.getElementById('brief-result').hidden=true;
    document.getElementById('copy-status').textContent='';
  }catch(error){
    const message=error instanceof TypeError
      ? 'Не удалось связаться с мастерской. Скопируйте текст заявки и отправьте его вручную.'
      : (error.message||'Не удалось отправить заявку. Скопируйте текст и отправьте его вручную.');
    orderStatus.textContent=message;
    orderStatus.className='form-note order-status is-error';
    document.getElementById('brief-text').value=[...lines,
      modelLink?'STL: '+modelLink:modelFile?'Файл STL отправлю отдельно.':''
    ].filter(Boolean).join('\n');
    document.getElementById('brief-result').hidden=false;
    document.getElementById('copy-status').textContent='Заявку можно отправить вручную по этому тексту.';
  }finally{
    orderSubmitButton.disabled=false;
    orderSubmitButton.innerHTML=originalButtonMarkup;
  }
});
orderContact.addEventListener('input',()=>orderContact.setCustomValidity(''));
document.getElementById('details').addEventListener('input',e=>e.target.setCustomValidity(''));
document.getElementById('copy-brief').addEventListener('click',async()=>{const area=document.getElementById('brief-text');try{await navigator.clipboard.writeText(area.value);document.getElementById('copy-status').textContent='Скопировано. Отправьте текст мастеру удобным способом.'}catch{area.focus();area.select();document.getElementById('copy-status').textContent='Выделили текст. Скопируйте его вручную.'}});

const toolHashes=new Map([
  ['#viewer','stl-viewer-dialog'], ['#stl','stl-viewer-dialog'], ['#stl-viewer','stl-viewer-dialog'],
  ['#cdek-delivery','cdek-dialog'], ['#pricing-details','pricing-dialog'], ['#quick-quote','quick-quote-dialog'],
  ['#request','order-dialog'], ['#ask-question','question-dialog'], ['#print-link','print-link-dialog']
]);
let hashDialog;
function openLegalDialog(dialog) {
  if (!dialog || dialog.open) return;
  dialog.showModal();
  dialog.dispatchEvent(new Event('voxel:dialog-open'));
}
function followHomeHash() {
  const hash=window.location.hash;
  const dialogId=toolHashes.get(hash);
  const target=dialogId ? document.getElementById(dialogId) : null;
  if (hashDialog && hashDialog !== target && hashDialog.open) hashDialog.close();
  hashDialog=target;
  if(hash==='#request')setOrderType(new URLSearchParams(location.search).get('type'));
  if (target) {
    openLegalDialog(target);
  } else if (hash === '#process' || hash === '#materials') {
    document.getElementById(hash.slice(1)).open=true;
  }
}
window.addEventListener('hashchange',followHomeHash);
window.addEventListener('DOMContentLoaded',followHomeHash,{once:true});
document.querySelectorAll('[data-legal-dialog]').forEach(link=>link.addEventListener('click',event=>{
  if (event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if(link.closest('#quick-quote-dialog')&&link.dataset.legalDialog!=='quick-quote-dialog')link.closest('dialog').close();
  openLegalDialog(document.getElementById(link.dataset.legalDialog));
}));
function setOrderType(value){
  const field=briefForm.elements.type;
  if(value&&field.value!==value&&[...field.options].some(option=>option.value===value)){
    field.value=value;
    field.dispatchEvent(new Event('change',{bubbles:true}));
  }
}
document.addEventListener('click',event=>{
  const link=event.target.closest('a[href^="#"]');
  if(!link||event.defaultPrevented||event.button>0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const dialogId=toolHashes.get(link.getAttribute('href'));
  if(!['order-dialog','question-dialog','print-link-dialog'].includes(dialogId))return;
  event.preventDefault();
  if(dialogId==='order-dialog'){
    setOrderType(link.dataset.orderType);
    if(link.id==='calc-order-link'){
      link.closest('#quick-quote-dialog')?.close();
      document.getElementById('request-extras').open=calcProduct.selectedOptions[0].dataset.minimum==='true';
    }
  }
  openLegalDialog(document.getElementById(dialogId));
});
document.querySelectorAll('.legal-dialog').forEach(dialog=>{
  dialog.querySelector('.legal-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{
    if (event.target !== dialog) return;
    if (!dialog.classList.contains('tool-dialog')) {
      dialog.close();
      return;
    }
    const rect=dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  if (dialog.classList.contains('tool-dialog')) {
    dialog.addEventListener('close',()=>{
      if (!dialog.open && toolHashes.get(window.location.hash) === dialog.id) {
        history.replaceState(history.state,'',window.location.pathname+window.location.search);
      }
    });
    dialog.querySelectorAll('a[href="#request"]:not(#calc-order-link)').forEach(link=>link.addEventListener('click',event=>{if(!event.defaultPrevented)dialog.close();}));
  }
});

const calcProduct=document.getElementById('calc-product');
const calcQuantity=document.getElementById('calc-quantity');
const calcTotal=document.getElementById('calc-total');
const calcNote=document.getElementById('calc-note');
const calcFormula=document.getElementById('calc-formula');
const calcOrderLink=document.getElementById('calc-order-link');
const calcMaterial=document.getElementById('calc-material');
const calcDimensions=document.getElementById('calc-dimensions');
const calcDimensionInputs=['calc-length','calc-width','calc-height'].map(id=>document.getElementById(id));
const rubles=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:0});
const calcResultLabel=document.getElementById('calc-result-label');
const calcOrderCaption=document.getElementById('calc-order-caption');
const calcMore=document.getElementById('quick-quote-more');
const calcLampField=document.getElementById('calc-lamp-field');
const calcLampStyle=document.getElementById('calc-lamp-style');
document.querySelectorAll('[data-quote-step]').forEach(button=>button.addEventListener('click',()=>{
  const count=Number(calcQuantity.value)||1;
  calcQuantity.value=String(Math.max(1,Math.min(10000,count+Number(button.dataset.quoteStep))));
  calcQuantity.dispatchEvent(new Event('input',{bubbles:true}));
}));
function updatePriceEstimate(){
  const option=calcProduct.selectedOptions[0];
  const startsFrom=option.dataset.minimum==='true';
  const isLamp=option.dataset.quoteOnly==='true';
  const requestQuote=startsFrom||isLamp;
  calcLampField.hidden=!isLamp;
  calcDimensions.hidden=!requestQuote;
  calcTotal.toggleAttribute('data-unpriced',isLamp);
  calcOrderCaption.textContent=requestQuote?'Запросить точную цену':'Перенести в заявку';
  calcResultLabel.textContent=isLamp?'Смета на светильник':startsFrom?'Стартовая цена':'Ориентир за заказ';
  const count=Number(calcQuantity.value);
  if(!Number.isInteger(count)||count<1){
    calcTotal.textContent='—';
    calcFormula.textContent='';
    calcNote.textContent='Введите количество от 1 до 10 000.';
    calcOrderLink.setAttribute('aria-disabled','true');
    return;
  }
  const quantity=Math.min(count,10000);
  if(quantity!==count)calcQuantity.value=String(quantity);
  const factor=requestQuote?1:Number(calcMaterial.value);
  const basePrice=isLamp?0:Number(option.value);
  const unitPrice=Math.round(basePrice*factor);
  calcTotal.textContent=isLamp?'По запросу':(startsFrom?'от ':'')+rubles.format(unitPrice*quantity)+' ₽';
  const material=calcMaterial.selectedOptions[0].dataset.material;
  const unit=option.dataset.priceUnit==='набор'?'набор':'шт.';
  calcFormula.textContent=requestQuote
    ? rubles.format(quantity)+' '+unit+' · '+material
    : rubles.format(unitPrice)+' ₽ / '+unit+' · '+rubles.format(quantity)+' '+unit+' · '+material;
  calcNote.textContent=isLamp?'Стоимость зависит от модели, размера и комплектации. Уточним после заявки.':startsFrom
    ? 'Цена зависит от модели. Опишите задачу или приложите STL в заявке.'
    : 'Точную цену подтвердим до печати.';
  calcOrderLink.removeAttribute('aria-disabled');
}
calcProduct.addEventListener('change',updatePriceEstimate);
calcQuantity.addEventListener('input',updatePriceEstimate);
calcMaterial.addEventListener('change',updatePriceEstimate);
calcDimensionInputs.forEach(input=>input.addEventListener('input',updatePriceEstimate));
[calcProduct,calcQuantity,calcMaterial,...calcDimensionInputs,document.getElementById('type'),document.getElementById('qty')].forEach(field=>field.addEventListener(field.tagName==='SELECT'?'change':'input',()=>clearCalculatedOrderTotal()));
calcOrderLink.addEventListener('click',event=>{
  const count=Number(calcQuantity.value);
  if(!Number.isInteger(count)||count<1){event.preventDefault();calcQuantity.focus();return}
  const option=calcProduct.selectedOptions[0];
  const quantity=Math.min(count,10000);
  const startsFrom=option.dataset.minimum==='true';
  const isLamp=option.dataset.quoteOnly==='true';
  const requestQuote=startsFrom||isLamp;
  const dimensions=calcDimensionInputs.map(input=>input.value.trim());
  const hasDimensions=requestQuote&&dimensions.some(Boolean);
  if(hasDimensions && !calcDimensionInputs.every(input=>input.value&&input.checkValidity())){
    event.preventDefault();calcMore.open=true;
    const invalid=calcDimensionInputs.find(input=>!input.value||!input.checkValidity());
    if(invalid.value)invalid.reportValidity();
    else{calcNote.textContent='Укажите все три размера или оставьте поля пустыми.';invalid.focus();}
    return;
  }
  const typeSelect=document.getElementById('type');
  typeSelect.value=option.dataset.requestType;
  document.getElementById('qty').value=String(quantity);
  const factor=requestQuote?1:Number(calcMaterial.value);
  const unitPrice=isLamp?0:Math.round(Number(option.value)*factor);
  const itemsTotal=unitPrice*quantity;
  const amount=isLamp?'стоимость по запросу':'ориентир '+(startsFrom?'от ':'')+rubles.format(itemsTotal)+' ₽';
  const lampChoice=isLamp&&calcLampStyle.value?', модель «'+calcLampStyle.value+'»':'';
  const materialText=', пластик '+calcMaterial.selectedOptions[0].dataset.material;
  const dimensionsText=hasDimensions?', размеры '+dimensions.join(' × ')+' см':'';
  const estimateLine='Расчёт в калькуляторе: '+option.textContent.split(' — ')[0]+', количество '+quantity+materialText+lampChoice+dimensionsText+'; '+amount+'. Прошу подтвердить итоговую стоимость.';
  const line=[estimateLine,personalizationLine()].filter(Boolean).join('\n');
  if(!appendOrderDetails(line,calculatorSummary)){event.preventDefault();return}
  calculatorSummary=line;
  orderMaterial.value=calcMaterial.selectedOptions[0].dataset.material;
  appliedOrderEstimate=requestQuote?null:{item:typeSelect.value,quantity,material:orderMaterial.value,total:itemsTotal};
  calculatorApplied=true;
  calculatedItemsTotal=requestQuote?null:itemsTotal;
  const paymentAmountField=document.getElementById('payment-amount');
  if(paymentAmountField){
    paymentAmountField.readOnly=!requestQuote;
    paymentAmountField.value=requestQuote?'':String(itemsTotal+(selectedDelivery?selectedDelivery.price:0));
    const hint=document.getElementById('payment-base-hint');
    if(hint)hint.textContent=requestQuote?'Введите согласованную с мастером стоимость заказа.':'Полная стоимость подставлена из калькулятора и включает выбранную доставку СДЭК.';
    syncPaymentSummary();
  }
});
const materialHints={
  PETG:'Оптимальный выбор: прочный, не боится воды и солнца — подходит для шевронов, брелоков, авто и улицы.',
  ABS:'Ударопрочный и термостойкий (до 100 °C) — для деталей под нагрузку и в салон автомобиля.',
  PLA:'Максимальная детализация и гладкая поверхность — для фигурок, декора и подарков в помещении.'
};
for(const select of [calcMaterial,document.getElementById('stl-material')]){
  const hint=document.getElementById(select.id+'-hint');
  const update=()=>{hint.textContent=materialHints[select.selectedOptions[0]?.dataset.material||select.value]||''};
  select.addEventListener('change',update);
  update();
}

const personalizer=document.getElementById('personalizer');
const personalText=document.getElementById('personal-text');
const personalBase=document.getElementById('personal-base');
const personalLetters=document.getElementById('personal-letters');
const personalColors={
  'Чёрный':'#19191b','Оливковый':'#556b2f','Койот':'#8b7355','Белый':'#f2f2f2',
  'Золотой':'#d4af37','Красный':'#c92a2a','Синий ультрамарин':'#1b3f8b',
  'Ярко-зелёный':'#2ecc40','Жёлтый':'#f5c518','Белый мрамор':'#e6e4df'
};
for(const select of [personalBase,personalLetters]){
  for(const name of Object.keys(personalColors)){
    const option=document.createElement('option');
    option.value=name;
    option.textContent=name;
    select.append(option);
  }
}
personalLetters.value='Белый';
function updatePersonalizer(){
  const kind=calcProduct.selectedOptions[0]?.dataset.requestType;
  const keyring=kind==='Брелок';
  personalizer.hidden=!keyring&&kind!=='Именной шеврон';
  const shape=document.getElementById('personal-shape');
  const preview=document.getElementById('personal-preview');
  shape.setAttribute('rx',keyring?'30':'11');
  if(keyring)shape.setAttribute('mask','url(#keyring-mask)');
  else shape.removeAttribute('mask');
  shape.setAttribute('fill',personalColors[personalBase.value]);
  shape.setAttribute('stroke',personalColors[personalLetters.value]);
  preview.setAttribute('x',keyring?'193':'180');
  preview.setAttribute('fill',personalColors[personalLetters.value]);
  preview.textContent=personalText.value.trim().slice(0,18)||'ВАША НАДПИСЬ';
  // Long, wide glyphs still fit on small screens.
  const maxWidth=keyring?250:300;
  preview.removeAttribute('textLength');
  if(preview.getComputedTextLength?.()>maxWidth)preview.setAttribute('textLength',String(maxWidth));
}
function personalizationLine(){
  if(personalizer.hidden||!calcMore?.open)return '';
  const text=personalText.value.trim().slice(0,18);
  return 'Персонализация: '+[text&&'надпись «'+text+'»','основа — '+personalBase.value,'буквы — '+personalLetters.value].filter(Boolean).join(', ')+'.';
}
calcProduct.addEventListener('change',updatePersonalizer);
personalText.addEventListener('input',updatePersonalizer);
personalBase.addEventListener('change',updatePersonalizer);
personalLetters.addEventListener('change',updatePersonalizer);
updatePersonalizer();
updatePriceEstimate();

function modelPackage({sizeMm,weightGrams}){
  if(!Array.isArray(sizeMm)||sizeMm.length!==3||!sizeMm.every(side=>Number.isFinite(side)&&side>=0)||
     !Number.isFinite(weightGrams)||weightGrams<0)return null;
  return {
    weight:Math.ceil(weightGrams+30),
    sides:sizeMm.map(side=>Math.ceil(side/10+2))
  };
}

function applyModelEstimate(model,specs){
  const custom=Array.from(calcProduct.options).find(option=>option.dataset.minimum==='true');
  calcProduct.value=custom.value;
  const plastic=Array.from(calcMaterial.options).find(option=>option.dataset.material===model.material);
  if(plastic){
    calcMaterial.value=plastic.value;
    orderMaterial.value=model.material;
  }
  calcDimensionInputs.forEach((input,index)=>{
    input.value=String(Math.max(0.1,Math.round(model.sizeMm[index])/10));
  });
  calcMaterial.dispatchEvent(new Event('change'));
  updatePersonalizer();

  const fields=['weight','length','width','height'].map(key=>document.getElementById('cdek-'+key));
  const values=[specs.weight,...specs.sides];
  const withinLimits=fields.every((input,index)=>values[index]<=Number(input.getAttribute('max')));
  fields.forEach((input,index)=>{input.value=withinLimits?String(values[index]):''});
  cdekRatesController?.abort();
  cdekRates.hidden=true;
  selectedDelivery=null;
  refreshCalculatedPaymentTotal();
  cdekStatus.textContent=withinLimits
    ? 'Вес и размеры с запасом на упаковку подставлены. Выберите город и рассчитайте тариф.'
    : 'Ориентировочные размеры или вес выходят за пределы калькулятора. Уточните упаковку у мастерской.';
  document.getElementById('model-delivery-link').hidden=false;
}

const cdekForm=document.getElementById('cdek-form');
const cdekCity=document.getElementById('cdek-city');
const cdekCityCode=document.getElementById('cdek-city-code');
const cdekSuggestions=document.getElementById('cdek-city-suggestions');
const cdekStatus=document.getElementById('cdek-status');
const cdekRates=document.getElementById('cdek-rates');
const cdekPvz=document.getElementById('cdek-pvz');
const cdekPvzList=document.getElementById('cdek-pvz-list');
const cdekPvzStatus=document.getElementById('cdek-pvz-status');
const cdekDeliveryPoint=document.getElementById('cdek-delivery-point');
let selectedPvzLabel='';
let cdekSearchTimer;
let cdekSearchController;
let cdekPvzController;
let cdekRatesController;

async function cdekRequest(route,{params,signal,body}={}){
  const headers={accept:'application/json'};
  const options={headers,signal};
  if(body){
    options.method='POST';
    headers['content-type']='application/json';
    options.body=JSON.stringify(body);
  }
  let response, raw;
  try{
    response=await fetch(apiUrl('api/cdek/'+route,params),options);
    raw=await response.text();
  }catch(error){
    if(error.name==='AbortError')throw error;
    throw new Error('Нет связи с сервером СДЭК.',{cause:error});
  }
  const status='HTTP '+response.status;
  let data;
  if(raw.trim()){
    try{data=JSON.parse(raw)}
    catch{
      if(response.ok)throw new Error('Сервер вернул ответ не в формате JSON ('+status+').');
    }
  }
  const jsonError=[data?.error,data?.message].find(value=>typeof value==='string'&&value.trim());
  if(!response.ok || data?.ok===false || data?.error){
    const textError=!data&&!raw.trimStart().startsWith('<')?raw.trim().slice(0,300):'';
    const detail=jsonError || textError || (!raw.trim()?'пустой ответ сервера':'сервер не сообщил причину ошибки');
    throw new Error(status+' — '+detail);
  }
  if(!raw.trim())throw new Error('Сервер вернул пустой ответ ('+status+').');
  if(!data || typeof data!=='object')throw new Error('Сервер вернул ответ неожиданного формата ('+status+').');
  return data;
}

function cdekList(data,...keys){
  for(const key of keys){
    if(Array.isArray(data[key]))return data[key];
  }
  throw new Error('В ответе сервера нет ожидаемого списка ('+keys[0]+').');
}

function showCdekError(error,action,status=cdekStatus){
  if(error.name==='AbortError')return;
  console.error('[СДЭК] '+action,error);
  if(status)status.textContent=action+': '+error.message;
}

document.getElementById('cdek-dialog').addEventListener('voxel:dialog-open',()=>{
  const cdekCheckingStatus=cdekStatus.textContent;
  cdekRequest('status').then(data=>{
    if(cdekStatus.textContent!==cdekCheckingStatus)return;
    cdekStatus.textContent=(data.cdekConfigured??data.ready)
      ? 'Введите город получения и укажите вес упакованного заказа.'
      : 'Расчёт доставки пока недоступен. Оставьте заявку — уточним условия.';
  }).catch(error=>{
    showCdekError(error,'Не удалось проверить подключение',cdekStatus.textContent===cdekCheckingStatus?cdekStatus:null);
  });
},{once:true});

function hideCdekSuggestions(){cdekSuggestions.hidden=true;cdekCity.setAttribute('aria-expanded','false')}
function showCdekSuggestions(){cdekSuggestions.hidden=false;cdekCity.setAttribute('aria-expanded','true')}

function cancelCdekCitySearch(){
  clearTimeout(cdekSearchTimer);
  cdekSearchController?.abort();
  cdekSuggestions.replaceChildren();
  hideCdekSuggestions();
}

async function findCdekCities(query,signal){
  const data=await cdekRequest('cities',{params:{q:query},signal});
  const cities=cdekList(data,'cities');
  const suggestions=cities.map(city=>({
    code:Number(city?.code),
    name:city?.fullName||city?.name||[city?.city,city?.region].filter(Boolean).join(', ')
  })).filter(city=>Number.isInteger(city.code)&&city.code>0&&city.name);
  if(cities.length&&!suggestions.length)throw new Error('В ответе сервера нет городов с кодом и названием.');
  return suggestions;
}

function chooseCdekCity(city){
  cancelCdekCitySearch();
  cdekCity.value=city.name;
  cdekCityCode.value=String(city.code);
  loadCdekPvz(city.code);
}

async function loadCdekPvz(cityCode){
  cdekPvzController?.abort();
  const controller=cdekPvzController=new AbortController();
  cdekPvz.hidden=false;
  cdekDeliveryPoint.value='';
  selectedPvzLabel='';
  cdekPvzList.replaceChildren();
  cdekPvzStatus.textContent='Загружаем пункты выдачи…';
  try{
    const data=await cdekRequest('delivery-points',{params:{city_code:cityCode},signal:controller.signal});
    if(controller.signal.aborted)return;
    const points=cdekList(data,'points','deliveryPoints');
    if(!points.length){cdekPvzStatus.textContent='В этом городе пункты выдачи не найдены.';return}
    cdekPvzStatus.textContent='Выберите пункт выдачи ('+points.length+'), если нужен самовывоз.';
    points.forEach((point)=>{
      const label=document.createElement('label');label.className='cdek-pvz-card';
      const radio=document.createElement('input');radio.type='radio';radio.name='cdek-pvz-choice';radio.value=point.code;
      radio.addEventListener('change',()=>{
        cdekDeliveryPoint.value=point.code;
        selectedPvzLabel=point.name+' ('+point.address+')';
        if(selectedDelivery)selectedDelivery.pvz=selectedPvzLabel;
        cdekPvzStatus.textContent='Пункт выдачи выбран.';
      });
      const details=document.createElement('span');details.className='cdek-pvz-details';
      const name=document.createElement('strong');name.textContent=point.name;
      const address=document.createElement('span');address.textContent=point.address;
      const hours=document.createElement('small');hours.textContent=point.workTime;
      details.append(name,address);if(point.workTime)details.append(hours);label.append(radio,details);cdekPvzList.append(label);
    });
  }catch(error){
    if(!controller.signal.aborted)showCdekError(error,'Не удалось загрузить пункты выдачи',cdekPvzStatus);
  }
}

// A quote is valid only for the parcel parameters used to obtain it.
function invalidateCdekParcelQuote(){
  cdekRatesController?.abort();
  selectedDelivery=null;
  cdekRates.replaceChildren();
  cdekRates.hidden=true;
  refreshCalculatedPaymentTotal();
  cdekStatus.textContent='Параметры посылки изменены. Рассчитайте доставку заново.';
}
for(const key of ['weight','length','width','height']){
  document.getElementById('cdek-'+key).addEventListener('input',invalidateCdekParcelQuote);
}

const cdekNoCity='Город не найден. Проверьте полное название.';
cdekCity.addEventListener('input',()=>{
  cancelCdekCitySearch();
  cdekPvzController?.abort();
  cdekRatesController?.abort();
  cdekCityCode.value='';
  cdekDeliveryPoint.value='';
  selectedPvzLabel='';
  selectedDelivery=null;
  refreshCalculatedPaymentTotal();
  cdekPvz.hidden=true;
  cdekPvzList.replaceChildren();
  cdekRates.hidden=true;
  const query=cdekCity.value.trim();
  if(query.length<2){
    cdekStatus.textContent='Введите название города получения.';
    return;
  }
  cdekStatus.textContent='Ищем город в справочнике СДЭК…';
  cdekSearchTimer=setTimeout(async()=>{
    const controller=cdekSearchController=new AbortController();
    try{
      const cities=await findCdekCities(query,controller.signal);
      if(controller.signal.aborted)return;
      if(!cities.length){
        cdekStatus.textContent=cdekNoCity;
        return;
      }
      for(const city of cities){
        const option=document.createElement('button');
        option.type='button';
        option.className='cdek-suggestion';
        option.setAttribute('role','option');
        option.textContent=city.name;
        option.addEventListener('click',()=>{
          chooseCdekCity(city);
          cdekStatus.textContent='Город выбран. Можно рассчитать тарифы.';
        });
        cdekSuggestions.append(option);
      }
      showCdekSuggestions();
      cdekStatus.textContent='Выберите город из списка или нажмите «Узнать тарифы СДЭК».';
    }catch(error){
      if(!controller.signal.aborted)showCdekError(error,'Не удалось найти город');
    }
  },300);
});
cdekCity.addEventListener('keydown',event=>{if(event.key==='Escape')hideCdekSuggestions()});
document.addEventListener('click',event=>{if(!event.target.closest('.cdek-city-field'))hideCdekSuggestions()});
function deliveryDays(min,max){
  if(!min&&!max)return '';
  if(min===max)return min+' раб. дн.';
  return 'от '+(min||max)+' до '+(max||min)+' раб. дн.';
}
function selectTariff(tariff,cardElement){
  document.querySelectorAll('.cdek-rate-card').forEach(el=>{
    el.style.outline='';
    el.setAttribute('aria-pressed','false');
  });
  cardElement.setAttribute('aria-pressed','true');
  cardElement.style.outline='2px solid #d4a359';
  const days=deliveryDays(tariff.daysMin,tariff.daysMax);
  selectedDelivery={
    city:cdekCity.value.trim(),
    pvz:selectedPvzLabel||cdekDeliveryPoint.value,
    tariff:tariff.name,
    price:Number(tariff.price||0),
    days:days
  };
  refreshCalculatedPaymentTotal();
  cdekStatus.textContent='Выбран тариф «'+tariff.name+'» ('+rubles.format(selectedDelivery.price)+' ₽) — прикрепится к вашей заявке ниже.';
}
function renderCdekRates(tariffs){
  cdekRates.replaceChildren();
  if(!tariffs.length){
    cdekStatus.textContent='Для этого направления тарифы не найдены.';
    return;
  }
  const heading=document.createElement('h4');heading.textContent='Доступные тарифы (нажмите на нужный, чтобы добавить в заявку)';cdekRates.append(heading);
  const list=document.createElement('div');list.className='cdek-rate-list';
  tariffs.forEach((tariff,idx)=>{
    const card=document.createElement('article');card.className='cdek-rate-card';card.style.cursor='pointer';
    card.tabIndex=0;
    card.setAttribute('role','button');
    card.setAttribute('aria-pressed','false');
    card.addEventListener('keydown',event=>{
      if(event.key==='Enter'||event.key===' '){
        event.preventDefault();
        selectTariff(tariff,card);
      }
    });
    const name=document.createElement('h5');name.textContent=tariff.name;
    const period=document.createElement('p');period.textContent=deliveryDays(tariff.daysMin,tariff.daysMax);
    const price=document.createElement('strong');price.textContent=rubles.format(tariff.price)+' ₽';
    card.append(name,period,price);
    card.addEventListener('click',()=>selectTariff(tariff,card));
    list.append(card);
    if(idx===0)selectTariff(tariff,card);
  });
  cdekRates.append(list);cdekRates.hidden=false;
}
cdekForm.addEventListener('submit',async event=>{
  event.preventDefault();
  const button=cdekForm.querySelector('button[type="submit"]');
  if(button.disabled)return;
  const query=cdekCity.value.trim();
  if(query.length<2){
    cdekStatus.textContent='Введите название города получения.';
    cdekCity.focus();
    return;
  }
  const weightField=document.getElementById('cdek-weight');
  const weight=Number(weightField.value);
  if(!Number.isInteger(weight)||weight<1){
    cdekStatus.textContent='Укажите вес посылки в граммах.';
    weightField.focus();
    return;
  }
  const dimensions=['length','width','height'].map(key=>document.getElementById('cdek-'+key).value.trim());
  const hasDimensions=dimensions.some(Boolean);
  if(hasDimensions&&dimensions.some(value=>!value||!Number.isInteger(Number(value))||Number(value)<1)){
    cdekStatus.textContent='Заполните все три размера в сантиметрах или оставьте их пустыми.';
    return;
  }

  cancelCdekCitySearch();
  const controller=cdekRatesController=new AbortController();
  const originalMarkup=button.innerHTML;
  button.disabled=true;
  button.textContent='Считаем тарифы…';
  cdekRates.hidden=true;
  selectedDelivery=null;
  refreshCalculatedPaymentTotal();
  let errorAction='Не удалось найти город';
  try{
    if(!cdekCityCode.value){
      cdekStatus.textContent='Ищем город в справочнике СДЭК…';
      const cities=await findCdekCities(query,controller.signal);
      if(controller.signal.aborted)return;
      if(!cities.length){
        cdekStatus.textContent=cdekNoCity;
        cdekCity.focus();
        return;
      }
      chooseCdekCity(cities[0]);
    }
    errorAction='Не удалось рассчитать доставку';
    cdekStatus.textContent='Запрашиваем стоимость и срок доставки у СДЭК…';
    const body={cityCode:Number(cdekCityCode.value),weight};
    if(hasDimensions)[body.length,body.width,body.height]=dimensions.map(Number);
    const data=await cdekRequest('rates',{body,signal:controller.signal});
    if(controller.signal.aborted)return;
    const tariffs=cdekList(data,'tariffs').map(tariff=>({
      name:tariff?.tariff_name??tariff?.name,
      price:tariff?.delivery_sum??tariff?.price,
      daysMin:tariff?.period_min??tariff?.daysMin,
      daysMax:tariff?.period_max??tariff?.daysMax
    }));
    if(tariffs.some(tariff=>!tariff.name||tariff.price==null||String(tariff.price).trim()===''||!Number.isFinite(Number(tariff.price))||Number(tariff.price)<0)){
      throw new Error('Сервер вернул тариф без названия или стоимости.');
    }
    renderCdekRates(tariffs);
  }catch(error){
    if(!controller.signal.aborted)showCdekError(error,errorAction);
  }finally{
    button.disabled=false;
    button.innerHTML=originalMarkup;
  }
});

const paymentButton=document.getElementById('create-payment');
const paymentStatus=document.getElementById('payment-status');
const paymentForm=document.getElementById('brief-form');
const paymentEmail=document.getElementById('payment-email');
const yookassaDialog=document.getElementById('yookassa-dialog');
const yookassaPayForm=document.getElementById('yookassa-pay-form');
const yookassaHostedPayForm=document.getElementById('yk-hosted-pay-form');
const yookassaAmount=document.getElementById('yk-sum-input');
const paymentAmountField=document.getElementById('payment-amount');
const paymentModeSummary=document.getElementById('payment-mode-summary');
const yookassaOrderTotal=document.getElementById('yk-order-total');
const yookassaAmountSummary=document.getElementById('yk-amount-summary');
const yookassaOrderSummary=document.getElementById('yk-order-summary');
const yookassaFormStatus=document.getElementById('yookassa-form-status');
const yookassaSubmitButton=document.getElementById('yk-payment-submit');
let yookassaOrderReference='';

function makeYookassaOrderReference(){
  const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return 'V3D-'+Array.from({length:4},()=>chars[Math.floor(Math.random()*chars.length)]).join('');
}
function paymentDeliveryDetails(){
  return selectedDelivery?{
    method:'СДЭК',
    city:selectedDelivery.city||'',
    pvz:selectedDelivery.pvz||'',
    tariff:selectedDelivery.tariff||'',
    price:Number(selectedDelivery.price||0),
    days:selectedDelivery.days||''
  }:{method:'не выбран'};
}
function paymentDescription(orderId,contact,item,quantity,amount,total,mode){
  const modeLabel=mode===50?'Оплата 50%':'Оплата 100%';
  const ratio=' ('+amount+'/'+total+' ₽)';
  return ('Заказ #'+orderId+' | '+modeLabel+ratio+' | Контакт: '+contact+' | '+item+' × '+quantity).slice(0,128);
}
function validatePaymentContact(){
  document.getElementById('request-extras').open=true;
  const paymentSection=paymentEmail.closest('details');
  if(paymentSection)paymentSection.open=true;
  const validContact=isValidOrderContact(orderContact.value);
  const emailValue=paymentEmail.value.trim();
  const validEmail=Boolean(emailValue)&&paymentEmail.checkValidity();
  orderContact.setCustomValidity(validContact?'':'Укажите телефон, Telegram (@имя) или e-mail для связи.');
  paymentEmail.setCustomValidity(validEmail?'':'Укажите корректный e-mail для чека.');
  orderContact.classList.toggle('payment-field-invalid',!validContact);
  paymentEmail.classList.toggle('payment-field-invalid',!validEmail);
  orderContact.setAttribute('aria-invalid',String(!validContact));
  paymentEmail.setAttribute('aria-invalid',String(!validEmail));
  if(!validContact){orderContact.reportValidity();orderContact.focus();return false}
  if(!validEmail){paymentEmail.reportValidity();paymentEmail.focus();return false}
  return paymentForm.reportValidity();
}
[orderContact,paymentEmail].forEach(field=>field.addEventListener('input',()=>{
  field.setCustomValidity('');
  field.classList.remove('payment-field-invalid');
  field.setAttribute('aria-invalid','false');
}));
document.getElementById('payment-amount').addEventListener('input',event=>event.target.classList.remove('payment-field-invalid'));
yookassaAmount.addEventListener('input',()=>yookassaAmount.classList.remove('payment-field-invalid'));
function selectedPaymentMode(){
  const selected=document.querySelector('input[name="payment-mode-main"]:checked');
  return selected?Number(selected.value):paymentMode;
}
function currentOrderTotal(){
  const total=Number(paymentAmountField.value);
  return Number.isFinite(total)&&total>=1&&total<=300000?Math.round(total):null;
}
function paymentAmountFor(total,mode){
  return mode===50?Math.round(total*0.5):total;
}
function paymentModeText(total,mode,amount){
  return mode===50
    ? 'К оплате: '+rubles.format(amount)+' ₽ (Предоплата 50% от '+rubles.format(total)+' ₽)'
    : 'К оплате: '+rubles.format(amount)+' ₽ (Полная оплата 100%)';
}
function syncPaymentSummary(){
  paymentMode=selectedPaymentMode();
  const total=currentOrderTotal();
  const amount=total===null?null:paymentAmountFor(total,paymentMode);
  if(paymentModeSummary)paymentModeSummary.textContent=total===null
    ? 'Укажите полную согласованную стоимость заказа, чтобы рассчитать сумму к оплате.'
    : paymentModeText(total,paymentMode,amount);
  if(yookassaOrderTotal)yookassaOrderTotal.textContent=total===null
    ? 'Полная стоимость заказа не указана.'
    : 'Полная стоимость заказа: '+rubles.format(total)+' ₽';
  if(yookassaAmount)yookassaAmount.value=amount===null?'':String(amount);
  if(yookassaAmountSummary)yookassaAmountSummary.textContent=total===null
    ? 'Сумма появится после ввода полной стоимости заказа.'
    : paymentModeText(total,paymentMode,amount);
}
function clearCalculatedOrderTotal(){
  calculatorApplied=false;
  calculatedItemsTotal=null;
  paymentAmountField.readOnly=false;
  paymentAmountField.value='';
  const hint=document.getElementById('payment-base-hint');
  if(hint)hint.textContent='Введите согласованную стоимость заказа вручную или примените точный расчёт в калькуляторе.';
  syncPaymentSummary();
}
function refreshCalculatedPaymentTotal(){
  if(calculatorApplied&&calculatedItemsTotal!==null){
    paymentAmountField.value=String(calculatedItemsTotal+(selectedDelivery?selectedDelivery.price:0));
    syncPaymentSummary();
  }
}
document.querySelectorAll('input[name="payment-mode-main"],input[name="payment-mode-dialog"]').forEach(radio=>{
  radio.addEventListener('change',()=>{
    if(!radio.checked)return;
    paymentMode=Number(radio.value);
    document.querySelectorAll('input[name="payment-mode-main"],input[name="payment-mode-dialog"]').forEach(peer=>{
      peer.checked=Number(peer.value)===paymentMode;
    });
    syncPaymentSummary();
  });
});
paymentAmountField.addEventListener('input',()=>{
  calculatorApplied=false;
  calculatedItemsTotal=null;
  paymentAmountField.readOnly=false;
  paymentAmountField.classList.remove('payment-field-invalid');
  syncPaymentSummary();
});
function syncYookassaAmount(){
  const total=currentOrderTotal();
  if(total===null)return false;
  yookassaAmount.value=String(paymentAmountFor(total,paymentMode));
  return true;
}
syncPaymentSummary();
if(paymentButton&&yookassaDialog&&yookassaPayForm){
  paymentButton.addEventListener('click',()=>{
    paymentStatus.textContent='';
    if(!validatePaymentContact())return;
    const amountField=paymentAmountField;
    const total=currentOrderTotal();
    if(total===null){
      paymentStatus.textContent='Укажите полную согласованную стоимость заказа от 1 до 300 000 ₽.';
      amountField.classList.add('payment-field-invalid');
      amountField.focus();
      return;
    }
    paymentMode=selectedPaymentMode();
    if(!document.getElementById('legal-consent').checked){
      paymentStatus.textContent='Для оплаты примите условия оферты и согласие на обработку персональных данных.';
      document.getElementById('legal-consent').focus();
      return;
    }
    yookassaOrderReference=makeYookassaOrderReference();
    syncYookassaAmount();
    document.querySelectorAll('input[name="payment-mode-dialog"]').forEach(radio=>{radio.checked=Number(radio.value)===paymentMode});
    syncPaymentSummary();
    yookassaOrderSummary.textContent='Заказ #'+yookassaOrderReference+' · '+document.getElementById('type').value+' × '+document.getElementById('qty').value;
    yookassaFormStatus.textContent='';
    yookassaDialog.showModal();
  });
  yookassaPayForm.addEventListener('submit',async event=>{
    event.preventDefault();
    if(!validatePaymentContact()){
      yookassaDialog.close();
      return;
    }
    paymentMode=Number(document.querySelector('input[name="payment-mode-dialog"]:checked')?.value||paymentMode);
    const total=currentOrderTotal();
    const amount=total===null?NaN:paymentAmountFor(total,paymentMode);
    if(!Number.isFinite(amount)||amount<1||amount>300000){
      yookassaFormStatus.textContent='Укажите полную согласованную стоимость заказа от 1 до 300 000 ₽.';
      paymentAmountField.classList.add('payment-field-invalid');
      yookassaDialog.close();
      paymentAmountField.focus();
      return;
    }
    if(!document.getElementById('legal-consent').checked){
      yookassaFormStatus.textContent='Для оплаты примите условия оферты и согласие на обработку персональных данных.';
      return;
    }

    const contact=orderContact.value.trim();
    const email=paymentEmail.value.trim();
    const item=document.getElementById('type').value.trim();
    const quantity=Number(document.getElementById('qty').value);
    const color=document.getElementById('color').value.trim();
    const taskDescription=document.getElementById('details').value.trim();
    const delivery=paymentDeliveryDetails();
    const orderId=yookassaOrderReference||makeYookassaOrderReference();
    const description=paymentDescription(orderId,contact,item,quantity,amount,total,paymentMode);
    const paymentLabel=paymentMode===50?'Оплата 50%':'Оплата 100%';
    const metadata={
      order_id:orderId,
      contact,
      email,
      item,
      quantity:String(quantity),
      color,
      delivery:JSON.stringify(delivery),
      description:taskDescription,
      payment_mode:paymentMode,
      payment_amount:String(amount),
      total:String(total)
    };
    const noticeDescription=(description+' | '+taskDescription).slice(0,1000);
    const orderNotice={
      order_id:orderId,
      item,
      quantity,
      color,
      description:noticeDescription,
      contact,
      email,
      customer_email:email,
      delivery,
      payment_mode:paymentMode,
      payment_amount:amount,
      total
    };
    yookassaSubmitButton.disabled=true;
    reachMetrikaGoal('yookassa_pay');
    yookassaFormStatus.textContent='Отправляем карточку заказа и создаём платёж…';
    try{
      const noticeResponse=await fetch(apiUrl('api/send-order'),{
        method:'POST',
        headers:{'content-type':'application/json','accept':'application/json'},
        body:JSON.stringify(orderNotice)
      });
      const noticeData=await noticeResponse.json().catch(()=>({}));
      if(!noticeResponse.ok||noticeData.ok!==true){
        throw new Error(noticeData.error||'Не удалось отправить карточку заказа в мастерскую. Платёж не создан.');
      }
      const returnUrl=new URL('/?payment=return',window.location.origin).toString();
      const paymentResponse=await fetch(apiUrl('api/create-payment'),{
        method:'POST',
        headers:{'content-type':'application/json','accept':'application/json'},
        body:JSON.stringify({
          amount_rub:amount,
          customer_email:email,
          description,
          return_url:returnUrl,
          legal_consent:true,
          metadata
        })
      });
      const paymentData=await paymentResponse.json().catch(()=>({}));
      // Use the hosted form only when the API explicitly rejects payment before creation.
      if(yookassaHostedPayForm && paymentResponse.status === 503 &&
          /ожидает\s+активации\s+боевых\s+ключей/iu.test(paymentData.error||'')){
        yookassaHostedPayForm.elements.namedItem('sum').value=amount.toFixed(2);
        yookassaHostedPayForm.elements.namedItem('customerNumber').value=description;
        yookassaFormStatus.textContent='Карточка заказа отправлена. Переходим к оплате…';
        yookassaHostedPayForm.submit();
        return;
      }
      if(!paymentResponse.ok)throw new Error(paymentData.error||'Не удалось создать платёж ЮKassa.');
      if(typeof paymentData.confirmation_url!=='string'||!paymentData.confirmation_url.startsWith('https://')){
        throw new Error('ЮKassa не вернула ссылку для оплаты.');
      }
      yookassaFormStatus.textContent='Карточка заказа отправлена. Переходим к оплате…';
      window.location.assign(paymentData.confirmation_url);
    }catch(error){
      const serverMessage=String(error&&error.message||'');
      yookassaFormStatus.textContent=/актив|ключ/i.test(serverMessage)
        ? 'Не удалось подготовить оплату. Свяжитесь с мастером, чтобы уточнить способ оплаты.'
        : (serverMessage||'Не удалось создать платёж. Попробуйте ещё раз.');
      yookassaSubmitButton.disabled=false;
    }
  });
  yookassaDialog.querySelector('.legal-close').addEventListener('click',()=>yookassaDialog.close());
  yookassaDialog.addEventListener('click',event=>{
    if(event.target===yookassaDialog){
      const rect=yookassaDialog.getBoundingClientRect();
      if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)yookassaDialog.close();
    }
  });
}
if(new URLSearchParams(window.location.search).get('payment')==='return'&&paymentStatus){
  paymentStatus.textContent='Вы вернулись со страницы оплаты. Статус платежа подтверждается ЮKassa; для самозанятого не забудьте зарегистрировать доход и чек в «Мой налог».';
}

/* Decorative ambient particles; kept independent from storefront interactions. */
(()=>{
  const canvas=document.getElementById('sparks-canvas');
  if(!canvas||!canvas.getContext)return;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const motionQuery=window.matchMedia('(prefers-reduced-motion: reduce)');
  const colors=['#f5b942','#ff8c24','#ffd97d'];
  let particles=[];
  let width=0,height=0,dpr=1,frameId=0,lastFrame=0,resizeTimer=0;
  let reduced=motionQuery.matches;
  let count=window.innerWidth<768?13:24;

  const random=(min,max)=>min+Math.random()*(max-min);
  function makeParticle(fromBottom=false){
    return {
      x:0,
      baseX:random(0,width),
      y:fromBottom?height+random(0,height*.08):random(height*.25,height*.98),
      size:random(1.2,2.8),
      speed:random(8,22),
      sway:random(4,13),
      phase:random(0,Math.PI*2),
      swayRate:random(.00025,.00055),
      alpha:random(.25,.65),
      color:colors[Math.floor(Math.random()*colors.length)]
    };
  }
  function resize(){
    width=window.innerWidth;
    height=window.innerHeight;
    dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.round(width*dpr);
    canvas.height=Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    count=width<768?13:24;
    particles=Array.from({length:count},()=>makeParticle());
    ctx.clearRect(0,0,width,height);
  }
  function stop(){
    if(frameId)cancelAnimationFrame(frameId);
    frameId=0;
    lastFrame=0;
    ctx.clearRect(0,0,width,height);
  }
  function draw(time){
    frameId=0;
    if(reduced||document.hidden)return;
    const delta=lastFrame?Math.min((time-lastFrame)/1000,.05):0;
    lastFrame=time;
    ctx.clearRect(0,0,width,height);
    for(const spark of particles){
      spark.y-=spark.speed*delta;
      spark.x=spark.baseX+Math.sin(time*spark.swayRate+spark.phase)*spark.sway;
      if(spark.y<height*.24){
        Object.assign(spark,makeParticle(true));
        continue;
      }
      const fade=Math.max(0,Math.min(1,(spark.y-height*.24)/(height*.48)));
      ctx.globalAlpha=spark.alpha*fade;
      ctx.fillStyle=spark.color;
      ctx.shadowColor=spark.color;
      ctx.shadowBlur=spark.size*3;
      ctx.beginPath();
      ctx.arc(spark.x,spark.y,spark.size,0,Math.PI*2);
      ctx.fill();
    }
    ctx.globalAlpha=1;
    ctx.shadowBlur=0;
    frameId=requestAnimationFrame(draw);
  }
  function start(){
    if(reduced||document.hidden||frameId)return;
    lastFrame=0;
    frameId=requestAnimationFrame(draw);
  }
  function handleMotionChange(event){
    reduced=event.matches;
    if(reduced)stop();else start();
  }
  resize();
  if(motionQuery.addEventListener)motionQuery.addEventListener('change',handleMotionChange);
  else if(motionQuery.addListener)motionQuery.addListener(handleMotionChange);
  document.addEventListener('visibilitychange',()=>document.hidden?stop():start());
  window.addEventListener('resize',()=>{
    clearTimeout(resizeTimer);
    resizeTimer=setTimeout(()=>{resize();start()},140);
  });
  start();
})();

import('./workshop-portfolio.js').then(({setupPortfolio})=>{
  setupPortfolio(gallery,filters,workItems,items=>{
    workItems.splice(0,workItems.length,...items);
    featuredWorks.clear();
    items.slice(0,4).forEach(item=>featuredWorks.add(item));
    document.querySelector('#works [data-filter="all"] span').textContent=items.length;
    renderPortfolio();
  });
});
