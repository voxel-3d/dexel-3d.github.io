const choice=(name,label,options,when)=>({name,label,type:'select',options,when});
const number=(name,label,value,min,max,step=.1,when)=>({name,label,type:'number',value,min,max,step,when});
const slider=(...args)=>({...number(...args),type:'range'});
const color=(name,label,value)=>({name,label,type:'color',value});
const lineFields=(i)=>{
  const when=p=>Number(p.lines)>=i;
  const text=['СЕВЕР','A(II) Rh+','КОМАНДА'][i-1];
  return [
    {name:'line'+i,label:'Надпись',type:'text',maxLength:32,value:text,when},
    number('typeSize'+i,'Размер букв, мм',i===1?10:5,1.5,40,.1,when),
    number('track'+i,'Межбуквенный интервал, мм',.25,0,4,.05,when),
    choice('align'+i,'Выравнивание',{center:'По центру',left:'Влево',right:'Вправо'},when),
    number('x'+i,'Смещение X, мм',0,-110,110,.1,when),
    number('y'+i,'Смещение Y, мм',0,-75,75,.1,when)
  ];
};
export const chevronPalettes = {
  olive:['#60674a','#191c17','#191c17','#191c17'],
  coyote:['#ab8456','#201b17','#201b17','#201b17'],
  sand:['#baa179','#614638','#4b352a','#694f42'],
  gold:['#22252a','#c5a052','#f0d47a','#d4af37'],
  mono:['#201f21','#eeeeea','#ffffff','#eeeeea'],
  white:['#f5f0e2','#202326','#202326','#202326'],
  red:['#a5232e','#fff4e5','#fff4e5','#fff4e5'],
  medical:['#eeede6','#af2732','#9b2228','#c82335']
};
const emblem=p=>p.icon!=='none';

export const chevronFields=[
  ['Форма и размер',
    choice('shape','Форма',{rectangle:'Прямоугольник',octagon:'Тактический (восьмиугольник)',shield:'Щит классический',varangian:'Щит варяжский',round:'Круг',oval:'Овал',rocker:'Флаг / дуга (рокер)'}),
    choice('size','Размер, мм',{'80x25':'80 × 25','100x25':'100 × 25','120x30':'120 × 30','80x50':'80 × 50','80x80':'Ø80','custom':'Свой размер'}),
    number('width','Ширина, мм',100,24,235,.1,p=>p.size==='custom'),
    number('height','Высота, мм',36,12,175,.1,p=>p.size==='custom'&&p.shape!=='round'),
    slider('corner','Радиус скругления / срез углов, мм',4,0,20,.1,p=>!['round','oval'].includes(p.shape)),
    choice('cornerType','Вид угла',{round:'Скругление',cut:'Прямой тактический срез'},p=>!['round','oval'].includes(p.shape)),
    number('base','Толщина основы, мм',2.4,1.2,6),
    number('raise','Высота рельефа, мм',.8,.4,2),
    choice('chamfer','Фаска на канте и буквах',{off:'Без фаски',soft:'Мягкая фаска до 0,3 мм'},p=>p.reliefMode!=='inlay')],
  ['Компоновка текста',
    choice('lines','Число строк',{'1':'Одна','2':'Две','3':'Три'}),
    choice('font','Шрифт',{sans:'Гротеск',wide:'Широкий',narrow:'Узкий'}),
    choice('divider','Между строками',{none:'Без разделителя',line:'Горизонтальная линия',plate:'Плашка между строками'},p=>Number(p.lines)>1),
    '<div class="suite-actions"><button class="suite-btn" id="badge-center" type="button">Выровнять по центру</button><button class="suite-btn" id="badge-fit" type="button">Автоподбор размера под рамку</button></div>',
    {name:'autoFit',label:'Автоподбор под рамку',type:'checkbox',value:false},
    '<small>Длинные строки автоматически подгоняются по доступной ширине. Смещения X/Y задаются в миллиметрах.</small>'],
  ['Первая строка',...lineFields(1)],
  ['Вторая строка',...lineFields(2)],
  ['Третья строка',...lineFields(3)],
  ['Эмблема',
    choice('icon','Эмблема',{none:'Без иконки',skull:'Череп',shield:'Меч и щит',wings:'Крылья',star:'Звезда',aim:'Прицел',bear:'Медведь',wolf:'Волк',cross:'Медицинский крест',flag:'Флаг РФ',bolt:'Молния',gear:'Шестерня',crown:'Корона',paw:'Лапа',upload:'Свой PNG / JPG / SVG'}),
    choice('iconSlot','Позиция эмблемы',{left:'Рядом с текстом слева',right:'Рядом с текстом справа',center:'По центру над текстом',watermark:'На фоне / под текстом'},emblem),
    slider('iconScale','Размер эмблемы, %',100,25,180,1,emblem),
    number('iconX','Смещение эмблемы X, мм',0,-110,110,.1,emblem),
    number('iconY','Смещение эмблемы Y, мм',0,-75,75,.1,emblem),
    slider('iconAngle','Поворот эмблемы, °',0,-180,180,1,emblem),
    '<label id="badge-logo-field" hidden>Изображение PNG, JPG или SVG <input id="badge-logo" type="file" accept=".svg,.png,.jpg,.jpeg,image/svg+xml,image/png,image/jpeg"></label>',
    slider('traceThreshold','Порог трассировки, %',50,5,95,1,p=>p.icon==='upload'),
    slider('traceDetail','Детализация контура, px',172,80,240,4,p=>p.icon==='upload'),
    '<button class="suite-btn" id="badge-invert" type="button" aria-pressed="false" hidden>Инвертировать</button><small>Порог, детализация и инверсия применяются к загруженному PNG или JPG.</small>',
    {name:'traceInvert',label:'Инверсия',type:'checkbox',value:false,when:()=>false}],
  ['Рамка и кант',
    choice('edge','Стиль рамки',{single:'Сплошная',double:'Двойная с тонкой внутренней линией',tactical:'Тактическая с разрывами по центру',none:'Без рамки',stitch:'Пунктир / строчка'}),
    slider('edgeInset','Отступ рамки от внешнего края, мм',0,0,8,.1,p=>p.edge!=='none'),
    slider('edgeWidth','Ширина канта, мм',1.5,.8,5,.1,p=>p.edge!=='none'),
    slider('edgeHeight','Высота рельефа канта, мм',.8,.4,2,.1,p=>p.edge!=='none'&&p.reliefMode!=='inlay')],
  ['Оборотная сторона',
    choice('mount','Крепление',{velcro:'Гладкая основа (под велкро на клей)',recess:'Утопленная ниша под велкро (0,6 мм)',holes:'Отверстия для пришивания по периметру',magnets:'Гнёзда под круглые магниты',molle:'Прорези под стропу MOLLE (25 мм)'}),
    choice('magnetDiameter','Диаметр магнита, мм',{'6':'6','8':'8','10':'10'},p=>p.mount==='magnets'),
    slider('magnetDepth','Глубина магнита, мм',1.5,.8,3,.1,p=>p.mount==='magnets'),
    '<small>Для MOLLE нужна высота от 33 мм. Глубина гнёзд ограничена толщиной основы.</small>'],
  ['Цвета и тираж',
    choice('palette','Палитра',{olive:'Олива / Чёрный',coyote:'Койот / Чёрный',sand:'Мультикам-песок / Коричневый',gold:'Чёрный / Золото DEXEL',mono:'Чёрный / Белый',white:'Белый / Чёрный',red:'Красный / Белый',medical:'Красный крест / Белый',custom:'Свои цвета'}),
    choice('reliefMode','Режим рельефа',{raised:'Выпуклый рельеф',inlay:'Многоцветный инлей заподлицо (3MF)'}),
    '<small>Для инлея используйте 3MF. Лицевая сторона укладывается на стол, цветные вставки и основа сохраняются отдельными телами.</small>',
    color('body','Основа',chevronPalettes.olive[0]),color('border','Кант',chevronPalettes.olive[1]),
    color('ink','Текст',chevronPalettes.olive[2]),color('iconColor','Эмблема',chevronPalettes.olive[3]),
    choice('quantity','Тираж',{'1':'1 шт.','2':'2 шт.','5':'5 шт.','10':'10 шт.'})]
];
