const choice=(name,label,options,when)=>({name,label,type:'select',options,when});
const number=(name,label,value,min,max,step=.1,when)=>({name,label,type:'number',value,min,max,step,when});
const text=(name,label,value,when)=>({name,label,type:'text',value,maxLength:32,when});
const color=(name,label,value)=>({name,label,type:'color',value});
const check=(name,label,when)=>({name,label,type:'checkbox',value:false,when});
const coaster=p=>p.mode==='coaster';
const stencil=p=>p.mode==='stencil';
const hasHolder=p=>coaster(p)&&p.holder!=='none';
const trays=p=>hasHolder(p)&&['tray','airy'].includes(p.holderType);
const rimmed=p=>coaster(p)&&p.rim==='on';
const patterned=p=>coaster(p)&&p.pattern!=='plain';
export const stencilPalettes={
  gold:['#25262c','#d4af37','#f3d784'],
  aqua:['#242d32','#2f878f','#64ccc6'],
  flag:['#f5f4ed','#2452ab','#bd2939'],
  olive:['#465342','#9f865f','#d2ba92']
};
export const stencilFields=[
  ['Режим',
    choice('mode','Тип изделия',{coaster:'Дизайнерские костеры 3D',stencil:'Инженерный трафарет'}),
    {...choice('bed','Размер стола, мм',{'180':'180 × 180','220':'220 × 220','256':'256 × 256'}),value:'220'}],
  ['Корпус костера',
    choice('shape','Форма',{circle:'Круг',square:'Квадрат со скруглением',hex:'Шестиугольник (сота)',oct:'Восьмиугольник'},coaster),
    number('size','Внешний размер, мм',96,80,130,.5,coaster),
    number('bottom','Толщина дна, мм',3,2,4.5,.1,coaster),
    number('rounding','Скругление углов, мм',5,0,20,.5,p=>coaster(p)&&p.shape!=='circle'),
    choice('rim','Бортик от конденсата',{on:'С бортиком',off:'Плоский без бортика'},coaster),
    number('rimHeight','Высота бортика, мм',2.4,1.5,4.5,.1,rimmed),
    number('rimWidth','Ширина бортика, мм',3,2,4,.1,rimmed),
    choice('holder','Подставка-держатель',{none:'Без подставки',on:'С подставкой'},coaster)],
  ['Параметры подставки-держателя',
    choice('holderType','Конструкция',{tray:'Классический стакан-лоток',airy:'Ажурный лоток с боковыми окнами',frame:'Открытый каркас на стойках',rack:'Вертикальная витрина с пазами'},hasHolder),
    {...choice('holderCount','Вместимость',{'2':'2 костера','4':'4 костера','6':'6 костеров','8':'8 костеров'},hasHolder),value:'4'},
    {...choice('pylonCount','Число стоек',{'3':'3 стойки','4':'4 стойки'},p=>hasHolder(p)&&p.holderType==='frame'),value:'4'},
    {...choice('holderGap','Зазор на сторону, мм',{'0.4':'0,4 мм','0.6':'0,6 мм','0.8':'0,8 мм'},hasHolder),value:'0.6'},
    number('holderWall','Толщина стенки и дна, мм',2,1.6,3.2,.1,hasHolder),
    choice('grip','Вырез под пальцы',{front:'Спереди',both:'Спереди и сзади',none:'Без выреза'},trays),
    {...color('holderColor','Цвет подставки','#303239'),when:hasHolder}],
  ['Узор и надпись',
    choice('pattern','Узор',{plain:'Гладкое дно',honey:'Пчелиные соты',knot:'Кельтская плетёнка',sun:'Радиальные лучи / солнце',rings:'Концентрические кольца',maze:'Геометрический лабиринт',carbon:'Карбон-сетка'},coaster),
    number('density','Плотность узора',5,2,9,1,patterned),
    number('raise','Высота узора и надписи, мм',.65,.4,1.2,.05,coaster),
    choice('finish','Режим рельефа',{raised:'Выпуклый многоцветный рельеф',engrave:'Утопленная гравировка'},coaster)],
  ['Пластина трафарета',
    choice('plate','Форма',{rect:'Прямоугольник со скруглением',round:'Круг',contour:'По контуру надписи'},stencil),
    number('width','Ширина, мм',148,40,240,1,stencil),
    number('height','Высота, мм',62,20,240,1,p=>stencil(p)&&p.plate!=='round'),
    number('thickness','Толщина пластины, мм',1.2,.6,2.4,.1,stencil),
    number('margin','Отступ от краёв, мм',8,3,28,.5,stencil),
    check('handle','Язычок-ручка сбоку',stencil),
    check('holes','Отверстия под крепление',stencil),
    check('ticks','Риски центровки по X/Y',stencil),
    number('bridge','Ширина новой перемычки, мм',1.5,1,3,.1,stencil),
    choice('bridgeDirection','Направление перемычки',{horizontal:'Горизонтально',vertical:'Вертикально'},stencil)],
  ['Текст и логотип',
    choice('content','Содержимое',{text:'Текст',logo:'Логотип SVG / PNG',none:'Без надписи'},coaster),
    choice('stencilContent','Содержимое трафарета',{text:'Текст с автоматическими перемычками',logo:'Логотип SVG / PNG'},stencil),
    choice('lines','Число строк',{'1':'Одна','2':'Две','3':'Три'},p=>coaster(p)?p.content==='text':p.stencilContent==='text'),
    text('artText','Первая строка','DEXEL 3D',p=>coaster(p)?p.content==='text':p.stencilContent==='text'),
    text('line2','Вторая строка','',p=>(coaster(p)?p.content==='text':p.stencilContent==='text')&&Number(p.lines)>1),
    text('line3','Третья строка','',p=>stencil(p)&&p.stencilContent==='text'&&p.lines==='3'),
    '<label id="stencil-logo-field" hidden>Логотип SVG / PNG<input id="stencil-logo" type="file" accept=".svg,.png,image/svg+xml,image/png"></label><small>Контрастный PNG обводится по контуру. Для точных очертаний используйте SVG.</small>'],
  ['Цвета и комплект',
    choice('palette','Цветовой пресет',{gold:'Чёрный / Золото DEXEL',aqua:'Графит / Бирюза',flag:'Белый / Синий / Красный',olive:'Олива / Койот',custom:'Свои цвета'}),
    color('body','Основа',stencilPalettes.gold[0]),
    color('border','Бортик / кант',stencilPalettes.gold[1]),
    color('ink','Узор и текст',stencilPalettes.gold[2]),
    choice('quantity','Количество в комплекте',{'1':'1 шт.','4':'4 шт.','6':'6 шт.'})]
];
