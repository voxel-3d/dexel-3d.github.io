import {flagshipTools} from './workshop-flagship-fields.js?v=fan-width-1';

const number=(id,label,value,min,max,step=1,when)=>({id,label,value,min,max,step,when,type:'number'});
const select=(id,label,options,when)=>({id,label,options,when,type:'select',value:Object.keys(options)[0]});
const check=(id,label,value=false,when)=>({id,label,value,when,type:'checkbox'});
const text=(id,label,value,when)=>({id,label,value,when,type:'text'});
const is=(...modes)=>p=>modes.includes(p.style);
const form=(options)=>select('style','Исполнение',options);
const grids=(max)=>[number('nx','Ячеек X',2,1,max),number('ny','Ячеек Y',2,1,max)];
const color=(id,label,value)=>({type:'color',id,label,value});

export const commonFields=[
  select('material','Материал',{PETG:'PETG',PLA:'PLA',ABS:'ABS'}),
  color('body','Цвет основы','#38434a'),color('accent','Цвет рельефа','#d4af37')
];

export const tools={
  ...flagshipTools,
  gridfinity:{
    title:'Органайзеры Gridfinity 3D', category:'workshop', fields:[
      form({bin:'Лоток Bin',baseplate:'Базовая сетка Baseplate'}),...grids(5),
      number('units','Высота, U (7 мм на U)',4,2,10,1,is('bin')),
      number('wall','Толщина стенок, мм',1.55,1.2,2,.05),
      number('divX','Продольных перегородок',1,0,5,1,is('bin')),
      number('divY','Поперечных перегородок',0,0,5,1,is('bin')),
      check('light','Облегчённое дно',true),check('scoop','Скругление под палец (Scoop)',false,is('bin')),
      check('lip','Штабелируемый бортик',false,is('bin')),
      check('magnets','Гнёзда под магниты Ø6 × 2 мм',false,is('bin')),
      check('label','Этикетка-козырёк',false,is('bin'))
    ]
  },
  pegboard:{
    title:'Панели и крючки Skadis / Pegboard',category:'workshop',fields:[
      form({panel:'Перфопанель',hook:'Одиночный крючок',double:'Двойной крючок',drivers:'Держатель отвёрток',hex:'Держатель шестигранников',shelf:'Полка с бортиком',cup:'Стаканчик'}),
      select('slot','Формат отверстий',{skadis:'Skadis · 5 × 15 мм',round:'Pegboard · Ø6 мм'}),
      number('pitch','Шаг отверстий, мм',40,16,50),number('reach','Длина вылета, мм',33,12,70,1,is('hook','double','drivers','hex','shelf','cup')),
      number('nx','Столбцов / мест',4,2,5,1,is('panel','drivers','hex')),number('ny','Рядов',3,2,5,1,is('panel')),
      select('joints','Стыковка панелей',{none:'Без стыковки',dovetail:'Ласточкин хвост по периметру',clip:'Пазы под клипсы'},is('panel')),
      number('jointFit','Зазор стыковки на сторону, мм',.22,.20,.25,.01,p=>p.style==='panel'&&p.joints!=='none'),
      check('screws','Крепление к стене · потай Ø4 мм',true,is('panel')),
      number('spacer','Отступ от стены, мм',12,10,12,.5,p=>p.style==='panel'&&p.screws),
      check('pegs' ,'Печатные шипы',true,p=>p.style!=='panel')
    ]
  },
  'battery-sd':{
    title:'Холдеры батареек и карт памяти',category:'workshop',fields:[
      select('format','Типоразмер',{AA:'AA',AAA:'AAA','18650':'18650',CR2032:'CR2032',SD:'SD',microSD:'microSD',USB:'USB-A',combo:'SD + microSD + USB'}),
      ...grids(6),number('wall','Толщина стенок, мм',1.6,1.2,3.2,.1),
      number('seat','Глубина посадки, мм',9,4,30,.5),check('light','Облегчённые боковины и дно',true),
      check('label' ,'Рельефная подпись номинала',true)
    ]
  },
  'cable-spool':{
    title:'Органайзеры проводов и катушки',category:'workshop',fields:[
      form({desk:'Настольный держатель',channel:'Кабель-канал с крышкой',spool:'Разборная шпуля на резьбе'}),
      number('slots','Число слотов',4,1,10,1,is('desk')),number('diameter','Диаметр провода, мм',5,3,10,.1,is('desk','channel')),
      number('length','Длина канала, мм',90,25,210,1,is('channel')),
      number('flange','Диаметр шпули, мм',70,40,130,1,is('spool')),number('drum','Ширина намотки, мм',22,12,55,1,is('spool')),
      check('windows','Облегчающие окна на обоих фланцах',true,is('spool')),
      check('locks','Прорези для начала и конца намотки',true,is('spool'))
    ]
  },
  stand:{
    title:'Подставки для гаджетов и геймпадов',category:'home',fields:[
      form({phone:'Настольная подставка для смартфона / планшета',fold:'Складная из двух деталей в паз',game:'Стойка для геймпада'}),
      number('angle','Угол наклона, °',62,45,75),number('width','Ширина, мм',63,42,155),
      number('device','Толщина устройства с чехлом, мм',12,8,20,.5),
      number('back','Высота спинки, мм',44,25,90,1),number('wall','Толщина стенки, мм',2.4,2.4,3.6,.1),
      check('windows','Облегчить спинку и боковины',true),check('cable','Вырез под кабель',true),
      text('label','Рельефная надпись','DEXEL')
    ]
  },
  'adapter-funnel':{
    title:'Переходники, муфты и воронки 3D',category:'workshop',
    presets:[['Воронка Ø80 → Ø14',{style:'funnel',d1:80,d2:14,wall:1.6,seat1:4,seat2:8,stop:false}],
      ['Переходник Ø34 → Ø20',{style:'adapter'}]],
    fields:[
      form({adapter:'Переходник для труб и шлангов',funnel:'Воронка'}),
      number('d1','Диаметр входа D1, мм',34,10,120,.5),
      number('d2','Диаметр выхода D2, мм',20,8,120,.5),
      number('seat1','Длина входной посадки, мм',10,4,40,.5),
      number('seat2','Длина выходной посадки, мм',12,4,40,.5),
      number('cone','Длина перехода, мм (автоподбор для 45°)',12,3,100,.5),
      number('wall','Толщина стенки, мм',1.8,1.6,2.4,.1),
      number('taper','Конусность посадок, мм на сторону',.4,0,1.5,.1),
      check('stop','Стопорный бортик',true),
      check('handle','Цельная ручка с проушиной',true,is('funnel')),
      check('vent','Воздушный канал вдоль носика',true,is('funnel'))
    ]
  },
  'badge-table':{
    title:'Настольные таблички и бейджи',category:'personal',fields:[
      form({tent:'Треугольная настольная призма',badge:'Нагрудный бейдж'}),
      number('width','Ширина, мм',66,24,175),number('height','Высота / длина, мм',30,24,175),
      text('label','Имя / надпись','РЕЗЕРВ'),text('role','Должность / вторая строка',''),
      number('radius','Скругление углов, мм',3,0,12,.5),check('border','Рамка',true),select('font','Шрифт',{Sans:'Гротеск',Serif:'С засечками',SansMono:'Моноширинный'}),
      check('qr','Место под наклейку QR',false,is('tent')),
      select('mount','Крепление',{pin25:'Ниша под булавку 25 × 5 мм',pin32:'Ниша под булавку 32 × 6 мм',
        magnet8:'Два гнезда под магнит Ø8 × 2 мм',magnet10:'Два гнезда под магнит Ø10 × 2 мм',
        loop:'Проушина под ленту / клипсу',none:'Без крепления'},is('badge'))
    ]
  },
  'cookie-cutter':{
    title:'Формочки для печенья и штампы',category:'home',fields:[
      form({round:'Круг',heart:'Сердце',star:'Звезда',shield:'Щит',hex:'Шестиугольник'}),
      number('width','Ширина формочки, мм',66,32,115),number('rise','Высота вырубки, мм',14,8,24),
      number('edge','Толщина режущей кромки, мм',1,.8,1,.05),
      number('rim','Ширина упорного бортика, мм',5.5,5,6,.5),
      number('relief','Глубина рельефа штампа, мм',1.2,.6,3,.1),
      text('label','Текст штампа','ПРИВЕТ'),{id:'svg',type:'file',label:'Контур SVG (необязательно)'}
    ]
  },
  'maze-box':{
    title:'Шкатулки-головоломки и криптексы',category:'home',
    presets:[['Компактный',{diameter:42,height:48,complexity:4}],['Длинный путь',{diameter:55,height:73,complexity:8}]],
    fields:[
      number('diameter','Диаметр корпуса, мм',48,34,90),number('height','Высота корпуса, мм',58,37,110),
      number('complexity','Уровней лабиринта',5,3,9),
      number('seed','Seed лабиринта',1973,1,2147483647),
      number('fit','Зазор на сторону, мм',.25,.25,.3,.01)
    ]
  },
  'tube-connector':{
    title:'Заглушки и соединители для труб',category:'workshop',fields:[
      form({plug:'Торцевая заглушка',elbow:'Угол 90°',tee:'Т-образный',cross:'Крестовина',clip:'Клипса крепления'}),
      select('section','Сечение',{round:'Круг',square:'Квадрат'}),
      number('diameter','Внешний диаметр / сторона, мм',26,12,58),
      number('bore','Внутренний диаметр / сторона трубы, мм',22,8,56),
      number('wall','Стенка печатной детали, мм',1.8,1.6,3.2,.1),
      number('fit','Зазор на сторону, мм',.25,.15,.4,.01),
      number('reach','Длина посадки, мм',13,8,35,1,p=>p.style!=='clip'),
      number('ribs','Число упругих рёбер',5,2,10,1,is('plug')),
      select('cap','Форма шляпки',{flat:'Плоская',dome:'Сферическая',bevel:'С фаской'},is('plug'))
    ]
  }
};
