import {isSilhouette,silhouetteNames} from './lamp-silhouettes.js?v=refine-six-1';
import {grilleCatalog} from './lamp-grilles.js';

const number=(id,label,value,min,max,step=1,when)=>({id,label,value,min,max,step,when,type:'number'});
const select=(id,label,options,when)=>({id,label,options,when,type:'select',value:Object.keys(options)[0]});
const check=(id,label,value=false,when)=>({id,label,value,when,type:'checkbox'});
const style=(...keys)=>p=>keys.includes(p.style);
const form=options=>select('style','Исполнение',options);
const surface=()=>select('pattern','Поверхность',{smooth:'Гладкая',rib:'Вертикальные рёбра',twist:'Спираль',wave:'Волны',diamond:'Ромбы / оригами',step:'Ступенчатый рельеф',honeycomb:'Соты',gothic:'Стрельчатые арки',modular:'Киберпанк · панели с пазами'});
const profile=()=>select('profile','Профиль',{cylinder:'Цилиндр',tulip:'Тюльпан',amphora:'Амфора',cone:'Конус',barrel:'Бочонок',polygon:'Многогранник'});

const hasWindow=p=>p.architecture!=='bio'&&p.lattice&&!p.manualWall;
const hasGrille=p=>hasWindow(p)&&p.screen!=='clean';
const grilleOptions={auto:'По стилю корпуса',...Object.assign({},...Object.values(grilleCatalog))};
const grilleFields=[
  check('lattice','Переплёт на окнах',true,p=>p.architecture!=='bio'&&!p.manualWall),
  {...select('screen','Узор окна',grilleOptions,hasWindow),groups:grilleCatalog},
  select('grilleMode','Исполнение решётки',{frame:'Единая деталь с рамкой',overlay:'Отдельная накладка',relief:'Рельеф на рассеивателе'},hasGrille),
  number('grilleDensity','Плотность / повторы',4,2,8,1,hasGrille),
  number('grilleBar','Толщина перемычек, мм',1.2,1.2,4,.1,hasGrille),
  number('grilleDepth','Высота рельефа, мм',1.2,.6,4,.1,hasGrille),
  number('grilleCorner','Радиус скругления, мм',.25,0,.6,.05,hasGrille),
  {id:'grilleColor',type:'color',label:'Цвет накладки',value:'#d4af37',when:p=>hasGrille(p)&&p.grilleMode==='overlay'}
];

export const lampSocketSizes={strip:36,usb:50,e27:42,e14:31,candle:38};

const pagodaSpec={architecture:'pagoda',basicPagoda:true,roof:'pagoda',plinth:'facets',profile:'polygon',
  pattern:'smooth',bottom:84,waist:100,top:100,sides:4,wall:1.2,socket:'strip',mount:36,
  trim:true,feet:true,wire:true,lattice:true,body:'#242933',accent:'#fff2d6',grilleBar:1.2,grilleDepth:1.2,
  grilleMode:'frame',grilleColor:'#242933',grilleDensity:5,brightness:78,height:137,tiers:3,screen:'auto'};
export const pagodaPresets=[
  ['Пагода · градиент',{...pagodaSpec,glowMode:'rgb'}],
  ['Пагода · янтарь',{...pagodaSpec,body:'#282629',glowMode:'amber'}],
  ['Пагода · бирюза',{...pagodaSpec,glowMode:'turquoise'}]
];

export const lampStyles={
  wave:{architecture:'wave',height:138,bottom:208,wall:1.2,body:'#24484d',accent:'#fffaf0',socket:'strip',mount:36},
  torii:{architecture:'torii',height:146,bottom:182,wall:1.2,body:'#282129',accent:'#fffaf0',socket:'strip',mount:36},
  pagodaLantern:{architecture:'pagodaLantern',height:153,bottom:88,wall:1.2,body:'#202125',accent:'#f5f4ed',sides:6,tiers:2,roof:'pagoda',plinth:'facets',socket:'strip',mount:36},
  decoTower:{architecture:'decoTower',height:191,bottom:94,wall:1.2,body:'#383634',accent:'#fff3db',sides:4,tiers:1,roof:'terrace',plinth:'facets',socket:'strip',mount:36},
  pagoda:pagodaPresets[1][1],
  modular:{wall:1.2,body:'#25272b',socket:'strip',mount:36,tiers:1,architecture:'modular',roof:'terrace',plinth:'facets',profile:'polygon',pattern:'modular',height:164,bottom:79,waist:78,top:78,sides:4,relief:4.8,frequency:12},
  deco:{architecture:'deco',height:137,bottom:268,brightness:82,glowMode:'amber',wall:1.2,body:'#22252a',accent:'#ffe6bd'},
  shoji:{architecture:'shoji',height:189,bottom:388,body:'#312522',wall:1.2},
  noren:{architecture:'noren',height:140,bottom:194,wall:1.2,body:'#512728'},
  fuji:{architecture:'fuji',height:139,bottom:360,wall:1.2,body:'#28272a',accent:'#ffe6bd',glowMode:'amber',brightness:82},
  origami:{architecture:'origami',height:140,bottom:210,wall:1.2},
  bamboo:{architecture:'bamboo',height:185,bottom:106,wall:1.2,body:'#484d2b'},
  tsuki:{architecture:'tsuki',bottom:159,wall:.8},
  gothic:{wall:1.2,body:'#28292e',architecture:'gothic',roof:'spire',plinth:'facets',profile:'barrel',pattern:'gothic',height:164,bottom:82,waist:86,top:78,frequency:8,relief:2,socket:'strip',mount:36,tiers:2},
  bio:{feet:false,trim:false,socket:'strip',mount:36,wall:1.2,sides:4,body:'#29272a',architecture:'bio',roof:'flat',plinth:'round',profile:'cylinder',pattern:'twist',twist:62,tiers:2,height:152,bottom:66,waist:66,top:65,frequency:36,relief:.86},
  cyber:{wall:1.2,body:'#262933',socket:'strip',mount:36,tiers:2,architecture:'cyber',roof:'terrace',plinth:'facets',profile:'polygon',pattern:'modular',height:174,bottom:78,waist:78,top:80,sides:4,frequency:16,relief:6,seed:1931}
};

export const lampExamples=[
  'Высокая спиральная лампа с частыми рёбрами и узкой талией под E27',
  'Низкий модульный киберпанк-ночник с 8 гранями под USB',
  'Волнообразный плафон-тюльпан под LED-ленту',
  'Готическая башня со стрельчатыми арками под E14',
  'Арт-деко с веерной решёткой, ширина 180 мм',
  'Гранёный светильник оригами с матовыми панелями',
  'Ширма Сёдзи с тёплым белым светом'
];

function lampFields(fields){
  const silhouetteFields=new Set(['architecture','height','bottom','wall','glowMode','brightness','feet','wire']);
  return fields.map(field=>silhouetteFields.has(field.id)?field:{
    ...field,when:p=>!isSilhouette(p)&&
      (!['socket','mount'].includes(field.id)||!['pagodaLantern','decoTower'].includes(p.architecture))&&
      (!field.when||field.when(p))
  });
}

export const flagshipTools={
  'vase-planter':{
    title:'Кашпо и вазы 3D',category:'home',
    presets:[['Тюльпан',{profile:'tulip',pattern:'wave',height:126,bottom:72,waist:60,top:98}],
      ['Кашпо с поддоном',{style:'planter',profile:'polygon',pattern:'rib',height:82,bottom:76,waist:96,top:108}],
      ['Спиральная ваза',{style:'vase',spiral:true,pattern:'twist',twist:100,height:140,wall:.8}]],
    fields:[
      form({vase:'Декоративная ваза',planter:'Кашпо с поддоном'}),
      check('spiral','Vase Mode · одна стенка (включается в слайсере)',false,style('vase')),
      profile(),surface(),number('height','Высота, мм',110,35,250),
      number('bottom','Диаметр низа, мм',72,26,220),number('waist','Диаметр талии, мм',90,26,230),
      number('top','Диаметр верха, мм',92,26,240),
      number('wall','Стенка, мм',1.8,.8,3.2,.1),number('floor','Толщина дна, мм',2.4,1.2,5,.1),
      number('sides','Грани, шт.',8,4,12,1,p=>p.profile==='polygon'),
      number('frequency','Повторы узора',12,4,36,1,p=>p.pattern!=='smooth'),
      number('relief','Глубина узора, мм',2,0,9,.1,p=>p.pattern!=='smooth'),
      number('twist','Скручивание, °',60,-220,220,1,p=>p.pattern==='twist'||p.profile==='polygon'),
      number('drainage','Дренажные отверстия, шт.',5,1,12,1,style('planter'))
    ]
  },
  lamp:{
    title:'Лампы и ночники 3D',category:'home',
    presets:[...pagodaPresets,['Спираль E27',{architecture:'bio',profile:'amphora',pattern:'twist',socket:'e27',mount:42,height:142,waist:78}],
      ['Панели USB',{architecture:'modular',profile:'polygon',pattern:'modular',socket:'usb',mount:50,height:76,sides:8}],
      ['Волна',{architecture:'bio',profile:'tulip',pattern:'wave',socket:'usb',mount:50,height:116}]],
    fields:lampFields([
      select('architecture','Архитектура корпуса',{...silhouetteNames,pagoda:'Пагода',modular:'Модульная башня',gothic:'Готика',bio:'Биоморф',cyber:'Киберпанк',pagodaLantern:'Пагода · фонарь',decoTower:'Арт-деко · башня'}),
      check('basicPagoda','Квадратная пагода',false,p=>p.architecture==='pagoda'&&p.sides===4),
      select('roof','Форма крышки',{terrace:'Ступенчатая',spire:'Скатная',pagoda:'Ярусная пагода',flat:'Плоский козырёк'}),
      check('stepped','Ступенчатая крышка',true,p=>!p.customRoof),
      check('customRoof','Настроить геометрию крыши вручную'),
      number('roofLevels','Ярусы крыши',2,1,5,1,p=>p.customRoof),
      number('roofOverhang','Вынос крыши на сторону, мм',8,0,45,.5,p=>p.customRoof),
      number('roofRise','Минимальный шаг яруса, мм',14,5,40,.5,p=>p.customRoof),
      select('roofSlope','Профиль скатов',{straight:'Прямой',stepped:'Ступенчатый',concave:'Вогнутый / пагода',convex:'Выпуклый'},p=>p.customRoof),
      number('roofTwist','Поворот на ярус, °',0,-15,15,1,p=>p.customRoof),
      number('roofShift','Сдвиг на ярус, мм',0,-12,12,.5,p=>p.customRoof),
      select('plinth','Форма основания',{facets:'Гранёное',round:'Круглое'}),
      {...number('tiers','Количество ярусов',1,1,4),type:'range'},
      check('trim','Угловые накладки',true),
      check('feet','Ножки с нижней подсветкой',true),
      select('glowMode','Режим свечения',{amber:'Тёплый янтарь',sunset:'Мягкий закат / градиент',neutral:'Тёплый белый 3000K',rgb:'Градиент RGB',turquoise:'Бирюза',off:'Выключено (дневной свет)'}),
      {...number('brightness','Яркость свечения, %',72,0,100,1,p=>p.glowMode!=='off'),type:'range'},
      select('socket','Посадка под источник света',{strip:'LED-лента',usb:'Плоский USB-модуль',e27:'Патрон E27',e14:'Патрон E14',candle:'LED-свеча'}),
      number('mount','Диаметр посадки, мм',50,10,105,.5,p=>p.socket!=='strip'),
      check('wire','Вырез под провод',true),profile(),surface(),number('height','Высота корпуса, мм',146,45,230,1,p=>p.architecture!=='tsuki'),
      number('bottom','Ширина корпуса, мм',90,48,210),number('waist','Диаметр талии, мм',105,35,215),
      number('top','Диаметр верха, мм',92,36,220),number('wall','Стенка рассеивателя, мм',1.4,.8,2.8,.1),
      number('sides','Грани каркаса, шт.',6,4,8,2),
      number('frequency','Повторы узора',14,4,36,1,p=>p.pattern!=='smooth'),
      number('relief','Глубина узора, мм',2.4,0,7,.1,p=>p.pattern!=='smooth'),
      number('twist','Скручивание, °',66,-180,180,1,p=>p.pattern==='twist'||p.profile==='polygon'),
      number('seed','Seed формы',1,1,2147483647),...grilleFields
    ])
  },
  'drawer-cabinet':{
    title:'Тумбочки и модульные ящики',category:'workshop',
    presets:[['Один ящик',{columns:1,rows:1,width:92,depth:108,height:36}],
      ['Комод 2 × 2',{columns:2,rows:2,width:72,depth:86,height:32}],
      ['Сортировка',{columns:2,rows:1,width:100,depth:110,height:40,divX:1,divY:1}]],
    fields:[
      number('columns','Столбцы',2,1,3),number('rows','Ряды',2,1,4),number('width','Ширина ящика, мм',72,46,200),
      number('depth','Глубина ящика, мм',82,48,216),number('height','Высота ящика, мм',32,24,100),
      number('wall','Стенка, мм',1.8,1.6,2.2,.1),
      number('fit','Зазор на сторону, мм',.3,.2,.6,.05),
      select('handle','Ручка',{notch:'Вырез под палец',pull:'Скоба со скосом 45°',label:'Карман для этикетки'}),
      number('divX','Продольные перегородки',0,0,4),number('divY','Поперечные перегородки',0,0,4),
      check('stop','Съёмный ограничитель выпадания',true)
    ]
  },
  'headphone-stand':{
    title:'Подставки под наушники',category:'desk',
    presets:[['Настольная',{style:'desk',tray:true,hook:true}],['Скоба с винтом',{style:'clamp',table:28,fix:'screw'}],
      ['На стену',{style:'wall',wallFix:'screws'}],['Под Skadis',{style:'skadis'}]],
    fields:[
      form({desk:'Настольная сборная',clamp:'На край стола',wall:'Настенная',skadis:'Под Skadis'}),
      number('height','Высота стойки, мм',145,90,220,1,style('desk')),
      number('table','Толщина столешницы, мм',28,16,45,.5,style('clamp')),
      number('span','Ширина площадки оголовья, мм',54,30,85),
      number('radius','Радиус площадки, мм',45,28,95),number('wall','Стенка, мм',2.4,1.6,2.8,.1),
      select('fix','Крепление скобы',{screw:'Печатный прижимной винт',screws:'Под скотч / саморезы'},style('clamp')),
      select('wallFix','Монтаж к стене',{screws:'Два отверстия с потаем Ø4 мм',tape:'Гладкая площадка под скотч'},style('wall')),
      check('hook','Крючок для провода',true),check('tray','Лоток для мелочей',false,style('desk'))
    ]
  },
  'universal-stand':{
    title:'Универсальные подставки 3D',category:'desk',
    presets:[['Ноутбук',{style:'laptop'}],['Монитор',{style:'monitor'}],['Колонки',{style:'speaker'}],
      ['Катушка 608ZZ',{style:'spool',bearing:'metal'}],['Телефон',{style:'phone'}],['Книга',{style:'book'}]],
    fields:[
      form({laptop:'Ноутбук',monitor:'Монитор',speaker:'Колонки',spool:'Катушка филамента',
        phone:'Телефон',tablet:'Планшет',game:'Геймпад',book:'Книга'}),
      number('width','Ширина стойки, мм',224,110,440,1,style('laptop','monitor','speaker')),
      number('depth','Глубина, мм',164,90,240,1,style('laptop','monitor','speaker')),
      number('monitorHeight','Просвет для клавиатуры, мм',65,35,105,1,style('monitor')),
      number('monitorBed','Ширина зоны печати, мм',245,160,260,1,style('monitor')),
      number('laptopAngle','Угол ноутбука, °',17,10,35,1,style('laptop')),
      number('speakerAngle','Угол колонок, °',9,5,15,1,style('speaker')),
      number('spoolWidth','Ширина катушки, мм',65,50,85,1,style('spool')),
      select('bearing','Ролики',{metal:'Под подшипники 608ZZ',printed:'На печатной оси'},style('spool')),
      number('smallWidth','Ширина опоры, мм',52,36,115,1,style('phone','tablet','game','book')),
      number('angle','Угол опоры, °',61,45,75,1,style('phone','tablet','game','book')),
      number('device','Толщина устройства / корешка, мм',13,8,35,.5,p=>!['monitor','spool'].includes(p.style)),
      number('wall','Стенка, мм',2.4,1.6,2.8,.1),
      check('lip','Передний упор',true,style('laptop','speaker')),
      check('cable','Вырез под зарядный кабель',true,style('phone','tablet','game'))
    ]
  }
};

export function lampFromPrompt(source){
  const text=source.trim().toLocaleLowerCase('ru');
  if(!text) return null;
  let hash=2166136261;
  for(const char of text) hash=Math.imul(hash^char.codePointAt(0),16777619)>>>0;
  const seed=(hash&0x7fffffff)||1;
  const test=rule=>rule.test(text);
  const pattern=test(/готик|готическ|стрельчат|арк/)?'gothic':test(/арт.деко/)?'step':test(/сот/)?'honeycomb':test(/кибер|модул|панел/)?'modular':test(/спирал|скруч|круч|вит[аыу]|twist/)?'twist':
    test(/вол[нх]/)?'wave':test(/ромб|оригами/)?'diamond':test(/ступен/)?'step':test(/рёбр|реб[ер]/)?'rib':'smooth';
  const face=text.match(/(?:^|\s)(\d{1,2})\s*(?:гран|угл)/u);
  const twist=text.match(/([+-]?\d{1,3})\s*°/u);
  const profile=pattern==='gothic'?'barrel':test(/гран|кибер|оригами|модул/)?'polygon':test(/тюльпан/)?'tulip':test(/амфор/)?'amphora':
    test(/боч/)?'barrel':test(/конус|конич/)?'cone':'cylinder';
  const socket=test(/[еe]27/)?'e27':test(/[еe]14/)?'e14':test(/свеч/)?'candle':test(/лент/)?'strip':'usb';
  const high=test(/высок|башн|колон/), low=test(/низк|компакт/), narrow=test(/узк/);
  const length=(match,min,max,fallback)=>{
    if(!match)return fallback;
    const value=Number(match[1].replace(',','.'))*(match[2]==='см'?10:1);
    return Math.max(min,Math.min(max,Math.round(value)));
  };
  const heightInput=text.match(/высот[аой]*\s*(\d+(?:[.,]\d+)?)\s*(мм|см)/u);
  const widthInput=text.match(/(?:диаметр[аом]*|ширин[аой]*)\s*(\d+(?:[.,]\d+)?)\s*(мм|см)/u);
  const height=length(heightInput,45,230,(high?150:low?61:104)+seed%21);
  const bottom=length(widthInput,48,210,(low?82:92)+seed%11);
  const architecture=[
    [/пагод/,'pagoda'],[/арт?.деко|веер/,'deco'],[/сёдзи|седзи|сёджи|ширм/,'shoji'],[/норен|подвесн.*полотн/,'noren'],
    [/фудзи|горн.*контур/,'fuji'],[/оригами/,'origami'],[/бамбук/,'bamboo'],[/цуки|лун|полумесяц/,'tsuki'],
    [/кибер|индустриал/,'cyber'],[/готик|стрельчат/,'gothic'],[/биоморф|волно|тюльпан|органич/,'bio']
  ].find(([rule])=>test(rule))?.[1]??'modular';
  if(isSilhouette({architecture})||architecture==='pagoda'){
    const style=lampStyles[architecture];
    return {...style,
      height:length(heightInput,45,230,style.height??146),
      bottom:length(widthInput,48,architecture==='fuji'?400:210,style.bottom),
      glowMode:lampGlowMode(test)};
  }
  const roof=test(/плоск|козыр/)?'flat':test(/скат|шпил|остроконеч/)?'spire':lampStyles[architecture].roof;
  return {seed,pattern,profile,socket,mount:lampSocketSizes[socket],architecture,roof,glowMode:lampGlowMode(test),
    plinth:test(/кругл.*основан/)?'round':lampStyles[architecture].plinth,
    trim:!test(/без наклад/),feet:!test(/без ножек/),
    height,bottom,waist:narrow?Math.round(bottom*.73):bottom+7+seed%9,
    top:profile==='tulip'?bottom+12:narrow?bottom-4:bottom+seed%8,
    frequency:test(/част|мелк/)?22+seed%9:9+seed%10,
    sides:face?Math.min(8,Math.max(4,2*Math.round(+face[1]/2))):4+2*(seed%3),
    twist:twist?Math.min(180,Math.max(-180,+twist[1])):50+seed%75,relief:1.6+seed%15*.15};
}

function lampGlowMode(test){
  if(test(/выключ|дневн|без свеч/))return 'off';
  if(test(/rgb|ргб/))return 'rgb';
  if(test(/бирюз/))return 'turquoise';
  if(test(/закат|градиент/))return 'sunset';
  return test(/нейтрал|белым светом|белый свет/)?'neutral':'amber';
}
