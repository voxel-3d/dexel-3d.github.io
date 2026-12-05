const number=(id,label,value,min,max,step=1,when)=>({id,label,value,min,max,step,when,type:'number'});
const select=(id,label,options,when)=>({id,label,options,when,type:'select',value:Object.keys(options)[0]});
const check=(id,label,value=false,when)=>({id,label,value,when,type:'checkbox'});
const text=(id,label,value,when)=>({id,label,value,when,type:'text'});
const is=(...modes)=>p=>modes.includes(p.style);
const form=(options)=>select('style','Исполнение',options);
const dimensions=(min,max)=>[
  number('width','Ширина, мм',72,min,max),number('height','Высота / длина, мм',45,min,max)
];
const grids=(max)=>[number('nx','Ячеек X',2,1,max),number('ny','Ячеек Y',2,1,max)];
const color=(id,label,value)=>({type:'color',id,label,value});

export const commonFields=[
  select('material','Материал',{PETG:'PETG',PLA:'PLA',ABS:'ABS'}),
  color('body','Цвет основы','#38434a'),color('accent','Цвет рельефа','#d4af37')
];

export const tools={
  gridfinity:{
    title:'Органайзеры Gridfinity 3D', category:'workshop', fields:[
      ...grids(5),number('units','Высота, U (7 мм на U)',4,2,10),
      number('divX','Продольных перегородок',1,0,5),number('divY','Поперечных перегородок',0,0,5),
      check('magnets','Гнёзда под магниты Ø6 × 2 мм'),check('label','Этикетка-козырёк')
    ]
  },
  pegboard:{
    title:'Панели и крючки Skadis / Pegboard',category:'workshop',fields:[
      form({panel:'Перфопанель',hook:'Одиночный крючок',double:'Двойной крючок',drivers:'Держатель отвёрток',cup:'Стаканчик'}),
      select('slot','Формат отверстий',{skadis:'Skadis · 5 × 15 мм',round:'Pegboard · Ø6 мм'}),
      number('pitch','Шаг отверстий, мм',40,16,50),number('reach','Длина вылета, мм',33,12,70,1,is('hook','double','drivers','cup')),
      number('nx','Столбцов / мест',4,2,5,1,is('panel','drivers')),number('ny','Рядов',3,2,5,1,is('panel')),
      check('pegs','Печатные шипы',true,p=>p.style!=='panel')
    ]
  },
  'battery-sd':{
    title:'Холдеры батареек и карт памяти',category:'workshop',fields:[
      select('format','Типоразмер',{AA:'AA',AAA:'AAA','18650':'18650',CR2032:'CR2032',SD:'SD',microSD:'microSD',USB:'USB-A'}),
      ...grids(6),check('label','Рельефная подпись номинала',true)
    ]
  },
  'cable-spool':{
    title:'Органайзеры проводов и катушки',category:'workshop',fields:[
      form({desk:'Настольный держатель',channel:'Кабель-канал с крышкой',spool:'Разборная шпуля на резьбе'}),
      number('slots','Число слотов',4,1,10,1,is('desk')),number('diameter','Диаметр провода, мм',5,3,10,.1,is('desk','channel')),
      number('length','Длина канала, мм',90,25,210,1,is('channel')),
      number('flange','Диаметр шпули, мм',70,40,130,1,is('spool')),number('drum','Ширина намотки, мм',22,12,55,1,is('spool'))
    ]
  },
  stand:{
    title:'Подставки для гаджетов и геймпадов',category:'home',fields:[
      form({phone:'Настольная подставка для смартфона / планшета',fold:'Разборная складная подставка',game:'Стойка для геймпада'}),
      number('angle','Угол наклона, °',62,45,76),number('width','Ширина, мм',70,42,155),
      check('cable','Вырез под кабель',true),text('label','Рельефная надпись','DEXEL')
    ]
  },
  dogtag:{
    title:'Тактические жетоны и бирки',category:'personal',fields:[
      form({rounded:'Скруглённый жетон',oval:'Овал',shield:'Щит'}),...dimensions(22,120),
      check('eye','Ушко под кольцо',true),text('line1','Строка 1 · позывной','СЕВЕР'),
      text('line2','Строка 2 · группа крови','A(II) Rh+'),text('line3','Строка 3 · телефон',''),
      select('icon','Контурная иконка',{none:'Без иконки',shield:'Щит',star:'Звезда',cross:'Медицинский крест',wings:'Крылья'})
    ]
  },
  'badge-table':{
    title:'Настольные таблички и бейджи',category:'personal',fields:[
      form({tent:'Треугольная настольная призма',badge:'Нагрудный бейдж'}),...dimensions(24,175),
      text('label','Текст','РЕЗЕРВ'),select('font','Шрифт',{Sans:'Гротеск',Serif:'С засечками',SansMono:'Моноширинный'}),
      check('qr','Место под наклейку QR',false,is('tent')),
      select('mount','Ниша на обороте',{magnet:'Под магнит Ø8 × 2 мм',pin:'Под булавку 25 мм',none:'Без ниши'},is('badge'))
    ]
  },
  'cookie-cutter':{
    title:'Формочки для печенья и штампы',category:'home',fields:[
      form({round:'Круг',heart:'Сердце',star:'Звезда',shield:'Щит',hex:'Шестиугольник'}),
      number('width','Ширина формочки, мм',66,32,115),number('rise','Высота вырубки, мм',14,8,24),
      text('label','Текст штампа','ПРИВЕТ'),{id:'svg',type:'file',label:'Контур SVG (необязательно)'}
    ]
  },
  'maze-box':{
    title:'Шкатулки-головоломки и криптексы',category:'home',fields:[
      number('diameter','Диаметр корпуса, мм',48,34,90),number('height','Высота корпуса, мм',58,37,110),
      number('complexity','Уровней лабиринта',3,2,7),
      number('fit','Зазор на сторону, мм',.25,.25,.3,.01)
    ]
  },
  'tube-connector':{
    title:'Заглушки и соединители для труб',category:'workshop',fields:[
      form({plug:'Торцевая заглушка',elbow:'Угол 90°',tee:'Т-образный',cross:'Крестовина',clip:'Клипса крепления'}),
      select('section','Сечение',{round:'Круг',square:'Квадрат'}),
      number('diameter','Внешний диаметр / сторона, мм',26,12,58),
      number('wall','Толщина стенки трубы, мм',2,1,6,.1),
      number('reach','Длина посадки, мм',17,8,35)
    ]
  }
};
