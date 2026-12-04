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
    choice('chamfer','Фаска на канте и буквах',{off:'Без фаски',soft:'Мягкая фаска до 0,3 мм'})],
  ['Компоновка текста',
    choice('lines','Число строк',{'1':'Одна','2':'Две','3':'Три'}),
    choice('font','Шрифт',{sans:'Гротеск',wide:'Широкий',narrow:'Узкий'}),
    '<small>Длинные строки автоматически подгоняются по доступной ширине. Смещения X/Y задаются в миллиметрах.</small>'],
  ['Первая строка',...lineFields(1)],
  ['Вторая строка',...lineFields(2)],
  ['Третья строка',...lineFields(3)],
  ['Эмблема',
    choice('icon','Эмблема',{none:'Без иконки',skull:'Череп',shield:'Меч и щит',wings:'Крылья',star:'Звезда',aim:'Прицел',bear:'Медведь',wolf:'Волк',cross:'Медицинский крест',flag:'Флаг РФ',upload:'Свой SVG / PNG'}),
    choice('iconSlot','Позиция эмблемы',{left:'Слева',right:'Справа',center:'По центру над текстом',watermark:'На фоне'},emblem),
    slider('iconScale','Размер эмблемы, %',100,25,180,1,emblem),
    number('iconX','Смещение эмблемы X, мм',0,-110,110,.1,emblem),
    number('iconY','Смещение эмблемы Y, мм',0,-75,75,.1,emblem),
    '<label id="badge-logo-field" hidden>Свой SVG или контрастный PNG <input id="badge-logo" type="file" accept=".svg,.png,image/svg+xml,image/png"></label><small>Для PNG редактор автоматически обводит силуэт. Лучше всего подходят логотипы с прозрачным фоном.</small>'],
  ['Кант и крепление',
    choice('edge','Стиль канта',{single:'Одинарный кант',double:'Двойной кант',stitch:'Пунктир / строчка',none:'Без канта'}),
    slider('edgeWidth','Ширина канта, мм',1.5,1,4,.1,p=>p.edge!=='none'),
    choice('mount','Крепление',{velcro:'Гладкая основа под липучку Velcro',holes:'Отверстия под пришивание',molle:'Прорези под стропу MOLLE (25 мм)'}),
    '<small>Для MOLLE нужна высота от 33 мм. Прорези сквозные, 25 × 3,2 мм.</small>'],
  ['Цвета и тираж',
    choice('palette','Палитра',{olive:'Олива / Чёрный',coyote:'Койот / Чёрный',sand:'Мультикам-песок / Коричневый',gold:'Чёрный / Золото DEXEL',mono:'Чёрный / Белый',medical:'Красный крест / Белый',custom:'Свои цвета'}),
    color('body','Основа',chevronPalettes.olive[0]),color('border','Кант',chevronPalettes.olive[1]),
    color('ink','Текст',chevronPalettes.olive[2]),color('iconColor','Эмблема',chevronPalettes.olive[3]),
    choice('quantity','Тираж',{'1':'1 шт.','2':'2 шт.','5':'5 шт.','10':'10 шт.'})]
];
