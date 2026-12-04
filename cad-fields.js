const choice = (name,label,options,when) => ({name,label,type:'select',options,when});
const number = (name,label,value,min,max,step=.1,when) => ({name,label,value,min,max,step,when,type:'number'});
const color = (name,label,value,when) => ({name,label,value,when,type:'color'});
const text = (name,label,value,maxLength,when) => ({name,label,value,maxLength,when,type:'text'});
const check = (name,label,when) => ({name,label,value:false,when,type:'checkbox'});
const keyColors = {
  'Белый':'#f4f3eb','Чёрный':'#161719','Золотой':'#c6a147','Серебро':'#bfc4cb',
  'Красный':'#c53438','Синий':'#224f9a','Олива':'#575d37','Койот':'#a5855e'
};
const range = (...args) => ({...number(...args),type:'range'});
const swatch = (...args) => ({...color(...args),type:'swatch'});
const isNumber = p => p.style!=='pet';
const customPalette = p => p.style==='pet'||p.theme==='custom';
const material = choice('material','Материал для оценки массы',{PETG:'PETG',PLA:'PLA',ABS:'ABS'});

export const editors = {
  chevron:[
    ['Форма и надпись',
      choice('shape','Форма',{rectangle:'Прямоугольник',shield:'Щит',round:'Круг'}),
      choice('size','Размер, мм',{'80x25':'80 × 25','100x25':'100 × 25','120x30':'120 × 30','80x50':'80 × 50'}),
      '<small>У круга первое число задаёт диаметр.</small>',
      choice('lines','Число строк',{'1':'Одна','2':'Две'}),
      text('text','Первая строка','СЕВЕР',20),
      text('second','Вторая строка','КОМАНДА',24,p=>p.lines==='2'),
      choice('font','Шрифт',{sans:'Гротеск',mono:'Моноширинный',serif:'С засечками'})],
    ['Толщины и цвета',number('base','Толщина основы, мм',2.4,1,6),number('rim','Высота канта, мм',.8,.4,3),
      number('letters','Высота букв, мм',.8,.4,3),
      color('body','Основа','#303d30'),color('border','Кант','#bda957'),color('ink','Буквы','#e9dfbc')]
  ],
  keychain:[
    ['Формат и надписи',
      choice('style','Формат',{plate:'Автомобильный госномер РФ',moto:'Мотономер',pet:'Двусторонний адресник / жетон'}),
      {...text('text','Госномер','А123ВС',12,p=>p.style==='plate'),placeholder:'А123ВС'},
      {...text('motoNumber','Мотономер','1234 АВ',12,p=>p.style==='moto'),placeholder:'1234 АВ'},
      {...text('region','Код региона','23',3,isNumber),inputMode:'numeric'},
      choice('mark','Флаг РФ',{flag:'С флагом',rus:'Без флага'},isNumber),
      text('petName','Имя, марка автомобиля или позывной','БАРС',24,p=>p.style==='pet'),
      choice('backLines','Число строк на обороте',{'1':'Одна','2':'Две'},p=>p.style==='pet'),
      {...text('phone','Телефон на обороте','+7 900 000-00-00',24,p=>p.style==='pet'),inputMode:'tel'},
      {...text('phone2','Вторая строка на обороте','',24,p=>p.style==='pet'&&p.backLines==='2'),inputMode:'tel'}],
    ['Габариты и крепление',
      choice('size','Размер брелока',{standard:'Стандарт 52 × 11,2 мм',large:'Крупный 65 × 14 мм',custom:'Свой размер'}),
      number('width','Ширина корпуса, мм',52,32,115,.1,p=>p.size==='custom'),
      number('height','Высота корпуса, мм',11.2,10,75,.1,p=>p.size==='custom'),
      choice('ear','Ушко',{left:'Слева по центру',top:'Сверху по центру',corner:'В углу корпуса (внутреннее отверстие)',none:'Без ушка'}),
      range('diameter','Диаметр отверстия, мм',3.5,3,6,.1,p=>p.ear!=='none'),
      range('base','Толщина базы, мм',2,1.6,3,.1),
      range('relief','Высота букв и канта, мм',.6,.4,1.2,.1),
      '<small>Рельеф 0,6 мм соответствует трём слоям по 0,2 мм.</small>'],
    ['Цвет пластика',
      choice('theme','Тип номера',{white:'Стандартный белый',black:'Чёрный военный / дип',yellow:'Жёлтый такси',blue:'Синий МВД',custom:'Свои цвета'},isNumber),
      swatch('body','Основа','#f4f3eb',customPalette),
      swatch('border','Кант','#161719',customPalette),
      swatch('ink','Символы','#161719',customPalette)]
  ],
  qr:[
    ['Данные для QR',
      choice('content','Тип',{link:'Ссылка или Telegram',wifi:'Гостевой Wi-Fi',vcard:'Визитка vCard'}),
      text('payload','Ссылка / имя сети / имя контакта','https://dexel3d.ru/',180),
      choice('security','Защита Wi-Fi',{WPA:'WPA / WPA2',WEP:'WEP',nopass:'Открытая сеть'},p=>p.content==='wifi'),
      text('password','Пароль Wi-Fi','',80,p=>p.content==='wifi'&&p.security!=='nopass'),
      check('hiddenNetwork','Скрытая сеть',p=>p.content==='wifi'),
      text('phone','Телефон','',32,p=>p.content==='vcard'),
      '<small>Ссылка на макет QR содержит введённые данные. Для Wi-Fi делитесь ей только с теми, кому можно дать пароль.</small>'],
    ['Табличка',choice('style','Формат',{desk:'Настольная с подставкой',wall:'Настенная',key:'Брелок'}),
      number('size','Поле QR, мм',57,31,150,1),
      text('heading','Заголовок','DEXEL 3D',24),text('caption','Подпись','',24),
      check('nfc','Скрытый карман под NFC Ø25 мм'),
      '<small>Карман Ø25,6 × 1,25 мм. Для закладки метки поставьте печать на паузу перед закрывающими слоями (уровень 2,5 мм). QR имеет свободное поле в четыре модуля; проверьте считывание готовой детали.</small>']
  ],
  lithophane:[
    ['Изображение и сетка','<label>Файл PNG, JPG или SVG<input id="image" type="file" accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml"></label>',
      '<small>Экспорт использует выбранную сетку. Ссылка хранит миниатюру до 72 × 72: для восстановления исходной детализации загрузите оригинал.</small>',
      choice('style','Тип изделия',{relief:'Многослойный цветной рельеф',light:'Литофания-ночник'}),
      choice('quality','Качество / детализация сетки',{'100':'100 · Черновик','180':'180 · Стандарт','280':'280 · Высокое','400':'400 · Ультра HD'}),
      number('size','Ширина изображения, мм',76,20,250,1),
      range('contrast','Контраст, %',100,25,200,5),
      range('smoothing','Сглаживание рельефа',0,0,5,1),
      check('invert','Негатив (инверсия яркости)')],
    ['Литофания',
      choice('panel','Форма панели',{flat:'Плоская панель',arc:'Изогнутая дуга',stand:'С подставкой-ножкой'},p=>p.style==='light'),
      choice('arcPreset','Пресеты дуги',{'120':'120°','180':'180°',custom:'Свой угол'},p=>p.style==='light'&&p.panel==='arc'),
      range('curve','Угол изгиба, °',120,25,180,1,p=>p.style==='light'&&p.panel==='arc'),
      range('minThickness','Мин. толщина (светлый участок), мм',.8,.4,4,.1,p=>p.style==='light'),
      range('maxThickness','Макс. толщина (тёмный участок), мм',3.2,.4,8,.1,p=>p.style==='light'),
      range('frame','Ширина рамки по краям, мм',0,0,6,.1,p=>p.style==='light')],
    ['Цветной рельеф',
      choice('outline','Контур основы',{rectangle:'Прямоугольник со скруглением',alpha:'По контуру картинки / альфа-каналу',circle:'Круг',shield:'Щит'},p=>p.style==='relief'),
      choice('ear','Ушко под кольцо',{none:'Без ушка',top:'Сверху',left:'Слева'},p=>p.style==='relief'),
      number('base','Толщина подложки, мм',2,1,6,.1,p=>p.style==='relief'),
      range('layerHeight','Высота цветового слоя, мм',.6,.4,1,.1,p=>p.style==='relief'),
      choice('layers','Число цветов вместе с основой',{'4':'Четыре','3':'Три','2':'Два'},p=>p.style==='relief'),
      check('rim','Добавить бортик',p=>p.style==='relief'),
      color('body','Подложка','#f1e5c4',p=>p.style==='relief'),
      color('color1','Светлый слой','#ba8852',p=>p.style==='relief'),
      color('color2','Средний слой','#7c4c34',p=>p.style==='relief'&&Number(p.layers)>=3),
      color('color3','Тёмный слой','#2c2521',p=>p.style==='relief'&&Number(p.layers)>=4)]
  ]
};

function mountSwatches(input,parent,label) {
  input.type='text';
  input.pattern='#[0-9a-fA-F]{6}';
  input.maxLength=7;
  input.required=true;
  input.spellcheck=false;
  input.setAttribute('aria-label',label+' — свой HEX-цвет');
  const swatches=document.createElement('div');
  swatches.className='key-swatches';
  swatches.setAttribute('role','group');
  swatches.setAttribute('aria-label',label+' — палитра');
  const buttons=Object.entries(keyColors).map(([name,value])=>{
    const button=document.createElement('button');
    button.type='button';
    button.title=name;
    button.setAttribute('aria-label',name);
    button.style.setProperty('--swatch',value);
    button.addEventListener('click',()=>{
      input.value=value;
      input.dispatchEvent(new Event('input',{bubbles:true}));
    });
    swatches.append(button);
    return [button,value];
  });
  const title=document.createElement('label');
  title.htmlFor=input.id;
  title.textContent=label;
  parent.append(title,swatches,input);
  return ()=>{
    for (const [button,value] of buttons) {
      button.disabled=input.disabled;
      button.setAttribute('aria-pressed',String(input.value.toLowerCase()===value));
    }
  };
}

export function mountFields(form,kind) {
  const fields = [...editors[kind],['Печать',material]];
  const controls = [];
  const groups = [];
  for (const [heading,...group] of fields) {
    const fieldset=document.createElement('fieldset');
    const legend=document.createElement('legend');
    legend.textContent=heading;
    fieldset.append(legend);
    for (const field of group) {
      if (typeof field==='string') {
        fieldset.insertAdjacentHTML('beforeend',field);
        continue;
      }
      const label=document.createElement(field.type==='swatch'?'div':'label');
      const input=document.createElement(field.type==='select'?'select':'input');
      input.id=field.name;
      if (field.type==='select') {
        for (const [value,name] of Object.entries(field.options)) input.add(new Option(name,value));
        input.value=Object.keys(field.options)[0];
        if (field.name==='layers') input.value='4';
        if (field.name==='quality') input.value='180';
        if (field.name==='arcPreset') input.value='120';
      } else {
        const {name,when,type,...attributes}=field;
        input.type=type==='swatch'?'text':type;
        // Set range bounds first so the browser does not clamp its initial value to the default range.
        const {value,...rest}=attributes;
        Object.assign(input,rest);
        input.value=value;
      }
      input.required=field.type==='number';
      let sync;
      if (field.type==='swatch') sync=mountSwatches(input,label,field.label);
      else if (field.type==='range') {
        label.className='key-range';
        const value=document.createElement('output');
        value.htmlFor=input.id;
        const caption=document.createElement('span');
        caption.append(field.label,value);
        label.append(caption,input);
        sync=()=>value.textContent=input.value.replace('.',',');
      } else label.append(field.label,input);
      fieldset.append(label);
      controls.push({field,input,label,sync});
    }
    form.append(fieldset);
    groups.push(fieldset);
  }
  function values() {
    return Object.fromEntries(controls.map(({input,field})=>[field.name,
      field.type==='checkbox'?input.checked:['number','range'].includes(field.type)?input.valueAsNumber:input.value]));
  }
  function refresh(values) {
    for (const {input,field,label,sync} of controls) {
      input.disabled=label.hidden=Boolean(field.when&&!field.when(values));
      sync?.();
    }
    for (const group of groups) group.hidden=!group.querySelector('input:not(:disabled), select:not(:disabled)');
    if (kind==='keychain') {
      const size=document.getElementById('size');
      const [regular,large]={
        plate:['52 × 11,2','65 × 14'],moto:['40 × 31','48 × 37'],pet:['55 × 27','65 × 32']
      }[values.style];
      size.options[0].textContent='Стандарт '+regular+' мм';
      size.options[1].textContent='Крупный '+large+' мм';
    }
  }
  function restore(data) {
    for (const {input,field} of controls) {
      const value=data[field.name];
      if (field.type==='checkbox') input.checked=value===true;
      else if (field.type==='select'&&Object.hasOwn(field.options,value)) input.value=value;
      else if (['number','range'].includes(field.type)&&Number.isFinite(value)&&value>=field.min&&value<=field.max) input.value=value;
      else if (field.type==='text'&&typeof value==='string') input.value=value.slice(0,field.maxLength);
      else if (['color','swatch'].includes(field.type)&&/^#[a-f0-9]{6}$/i.test(value)) input.value=value;
    }
  }
  return {values,refresh,restore};
}
