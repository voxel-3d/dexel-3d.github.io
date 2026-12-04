const choice = (name,label,options,when) => ({name,label,type:'select',options,when});
const number = (name,label,value,min,max,step=.1,when) => ({name,label,value,min,max,step,when,type:'number'});
const color = (name,label,value,when) => ({name,label,value,when,type:'color'});
const text = (name,label,value,maxLength,when) => ({name,label,value,maxLength,when,type:'text'});
const check = (name,label,when) => ({name,label,value:false,when,type:'checkbox'});
const appearance = [
  color('body','Основа','#efeee6'),color('border','Кант','#292822'),color('ink','Символы','#181916')
];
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
    ['Тип брелока',
      choice('style','Формат',{plate:'Госномер РФ',pet:'Двусторонний адресник'}),
      text('text','Номер или имя','А123ВС',16),
      text('region','Код региона','23',3,p=>p.style==='plate'),
      choice('mark','Оформление региона',{flag:'Флаг РФ',rus:'RUS',none:'Без маркировки'},p=>p.style==='plate'),
      text('phone','Телефон на обратной стороне','+7 900 000-00-00',22,p=>p.style==='pet'),
      choice('ear','Ушко',{left:'Слева',right:'Справа',top:'Сверху',none:'Без ушка'}),
      '<small>Для двустороннего адресника проверьте ориентацию и опоры в слайсере.</small>'],
    ['Цвета брелока',...appearance]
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
    ['Изображение','<label>Файл PNG, JPG или SVG<input id="image" type="file" accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml"></label>',
      '<small>Изображение обрабатывается в браузере. В ссылку включается карта яркости до 72 × 72 точек.</small>',
      choice('style','Тип изделия',{relief:'Многослойный рельеф',light:'Литофания-ночник'}),
      number('size','Ширина изображения, мм',76,26,180,1)],
    ['Параметры рельефа',
      choice('relief','Изделие',{magnet:'Магнит / значок',key:'Брелок с ушком',stand:'Панель с подставкой'},p=>p.style==='relief'),
      number('base','Толщина подложки, мм',2,1,6,.1,p=>p.style==='relief'),
      choice('layers','Число цветов вместе с основой',{'4':'Четыре','3':'Три','2':'Два'},p=>p.style==='relief'),
      check('rim','Добавить бортик',p=>p.style==='relief'),
      color('body','Подложка','#f1e5c4',p=>p.style==='relief'),
      color('color1','Светлый слой','#ba8852',p=>p.style==='relief'),
      color('color2','Средний слой','#7c4c34',p=>p.style==='relief'&&Number(p.layers)>=3),
      color('color3','Тёмный слой','#2c2521',p=>p.style==='relief'&&Number(p.layers)>=4),
      choice('curve','Изгиб панели',{'0':'Плоская','35':'Дуга 35°','60':'Дуга 60°'},p=>p.style==='light'),
      '<small>Литофания: светлые участки 0,8 мм, тёмные 3,2 мм. Цвет белый, подставка включена.</small>']
  ]
};

export function mountFields(form,kind) {
  const fields = [...editors[kind],['Печать',material]];
  const controls = [];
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
      const label=document.createElement('label');
      const input=document.createElement(field.type==='select'?'select':'input');
      input.id=field.name;
      if (field.type==='select') {
        for (const [value,name] of Object.entries(field.options)) input.add(new Option(name,value));
        input.value=Object.keys(field.options)[0];
        if (field.name==='layers') input.value='4';
        if (field.name==='curve') input.value='0';
      } else {
        const {name,when,...attributes}=field;
        Object.assign(input,attributes);
      }
      input.required=field.type==='number';
      label.append(field.label,input);
      fieldset.append(label);
      controls.push({field,input,label});
    }
    form.append(fieldset);
  }
  function values() {
    return Object.fromEntries(controls.map(({input,field})=>[field.name,
      field.type==='checkbox'?input.checked:field.type==='number'?input.valueAsNumber:input.value]));
  }
  function refresh(values) {
    for (const {input,field,label} of controls) input.disabled=label.hidden=Boolean(field.when&&!field.when(values));
  }
  function restore(data) {
    for (const {input,field} of controls) {
      const value=data[field.name];
      if (field.type==='checkbox') input.checked=value===true;
      else if (field.type==='select'&&Object.hasOwn(field.options,value)) input.value=value;
      else if (field.type==='number'&&Number.isFinite(value)&&value>=field.min&&value<=field.max) input.value=value;
      else if (field.type==='text'&&typeof value==='string') input.value=value.slice(0,field.maxLength);
      else if (field.type==='color'&&/^#[a-f0-9]{6}$/i.test(value)) input.value=value;
    }
  }
  return {values,refresh,restore};
}
