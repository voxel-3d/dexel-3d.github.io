const choice=(name,label,options,when)=>({name,label,type:'select',options,when});
const number=(name,label,value,min,max,step=.1,when)=>({name,label,type:'number',value,min,max,step,when});
const range=(...args)=>({...number(...args),type:'range'});
const input=(name,label,value='',when,maxLength=180)=>({name,label,type:'text',value,maxLength,when});
const color=(name,label,value)=>({name,label,type:'color',value});
const url=p=>p.content==='link'||p.content==='payment';
const wifi=p=>p.content==='wifi';
const contact=p=>p.content==='vcard';
const central=p=>p.logoPlace==='center'&&(p.centerIcon!=='none'||p.useLogo);
const insert=p=>['stand','tent','l','car'].includes(p.mount);

export const qrFields=[
  ['Данные QR',
    choice('content','Шаблон',{link:'Ссылка / соцсети',wifi:'Гостевой Wi-Fi',vcard:'Электронная визитка',payment:'Оплата / СБП / чаевые'}),
    choice('preset','Быстрый шаблон ссылки',{site:'Сайт',telegram:'Telegram @username',vk:'VK',max:'MAX',ozon:'Отзыв на Ozon',maps:'Отзыв на Яндекс Картах'},p=>p.content==='link'),
    input('payload','URL или @username','https://dexel3d.ru/',url),
    input('ssid','Имя сети (SSID)','DEXEL Guest',wifi,64),
    choice('security','Тип шифрования',{WPA:'WPA/WPA2',nopass:'Без пароля'},wifi),
    input('password','Пароль Wi-Fi','',p=>wifi(p)&&p.security==='WPA',100),
    input('contact','Имя / бренд','DEXEL 3D',contact,80),
    input('phone','Телефон','',contact,40),
    input('website','Telegram / сайт','',contact,120),
    input('job','Должность','',contact,80),
    '<small>Ссылка на макет содержит данные QR, включая пароль Wi-Fi, если он задан.</small>'],
  ['Форма и размеры',
    choice('shape','Форма',{vertical:'Прямоугольник вертикальный',horizontal:'Прямоугольник горизонтальный',square:'Квадрат со скруглением',round:'Круг',octagon:'Восьмиугольник',shield:'Щит',bubble:'Облако-выноска'}),
    number('width','Ширина, мм',90,45,230,1),
    number('height','Высота, мм',116,45,230,1,p=>insert(p)||!['round','square'].includes(p.shape)),
    range('scale','Общий масштаб, %',100,50,200,1),
    number('holderDepth','Глубина подставки, мм',36,24,110,1,p=>insert(p)&&p.mount!=='tent'),
    number('tentDepth','Глубина домика, мм',0,0,500,1,p=>p.mount==='tent'),
    '<small>Ширина и высота задают размер лицевой пластины до масштабирования. У домика глубина 0 означает автоматический расчёт. Итоговые габариты сборки видны под сценой. Слишком малая глубина увеличивается для устойчивой посадки.</small>',
    {...number('radius','Радиус скругления, мм',9,0,20,.5,p=>p.shape!=='round'),type:'range'},
    {...number('rim','Ширина канта, мм',1.5,0,5,.1),type:'range'},
    {...number('base','Толщина основы, мм',3,2,4,.1,p=>!insert(p)),type:'range'},
    {...number('relief','Высота рельефа, мм',.4,.4,1.2,.05),type:'range'},
    range('qrSize','Размер блока QR, %',100,45,100,1),
    range('quietZone','Тихая зона, модулей',4,4,10,1),
    '<small id="qr-layout-note" aria-live="polite"></small>',
    choice('modules','Стиль модулей',{square:'Классические квадраты',dot:'Скруглённые точки',hline:'Горизонтальные линии',vline:'Вертикальные линии'}),
    input('heading','Заголовок','DEXEL 3D',undefined,24),
    range('headingSize','Размер заголовка, %',100,40,180,5,p=>Boolean(p.heading)),
    input('caption','Подпись','Сканируйте камерой',undefined,32),
    range('captionSize','Размер подписи, %',100,40,180,5,p=>Boolean(p.caption)),
    color('body','Основа / светлое поле','#f1e7d2'),
    color('ink','Модули и текст','#182024'),
    {...color('border','Кант','#3e534b'),when:p=>!insert(p)},
    {...color('logoColor','Логотип и иконка','#182024'),when:p=>!insert(p)},
    '<small>Контраст и свободное поле в четыре модуля помогают считыванию. Проверьте код камерой перед тиражом.</small>'],
  ['Крепление и NFC',
    choice('mount','Исполнение',{stand:'Настольная, съёмная подставка-паз 78°',l:'Настольный L-образный уголок',tent:'Двусторонний настольный домик',tape:'Настенная под скотч',screws:'Настенная с потайными отверстиями',keyhole:'Настенная со скрытыми пазами Keyhole',magnet:'Магнитное крепление',hang:'Подвесная с двумя ушками',car:'Автовизитка с ножкой-упором',tag:'Брелок / бирка'}),
    choice('screws','Число потайных отверстий',{'2':'Два по бокам','4':'Четыре по углам'},p=>p.mount==='screws'),
    choice('magnet','Размер магнитов',{'6':'Ø6 × 2 мм','8':'Ø8 × 2 мм'},p=>p.mount==='magnet'),
    choice('ear','Ушко брелока',{left:'Слева',top:'Сверху'},p=>p.mount==='tag'),
    {...choice('pocket','Карман NFC',{none:'Без кармана','25.5':'Ø25,5 × 1,2 мм','30':'Ø30 × 1,2 мм'}),value:'none'},
    {...number('insertThickness','Толщина вставки, мм',2,1.8,2.2,.1,insert),type:'range'},
    {...number('fit','Зазор паза на сторону, мм',.25,.15,.4,.05,insert),type:'range'},
    number('holderWall','Толщина стенок держателя, мм',2.1,1.6,6,.1,insert),
    number('holderFloor','Толщина дна держателя, мм',3,2,8,.1,insert),
    '<small>Для стоячих моделей вставка прямоугольная. Её графика печатается одним цветом. Зазор и диаметр NFC не масштабируются. При малом масштабе сохраняется минимальная толщина для печати.</small>'],
  ['Логотип и изображение',
    choice('logoPlace','Позиция изображения',{header:'В шапке / сбоку',center:'В центре QR'}),
    {name:'useLogo',label:'Использовать загруженный логотип',type:'checkbox',value:false},
    '<label>Логотип SVG, PNG или JPG<input type="file" id="qr-logo" accept=".svg,.png,.jpg,.jpeg,image/svg+xml,image/png,image/jpeg"></label><small>Фото преобразуется в контрастный векторный силуэт.</small>',
    choice('centerIcon','Готовая иконка',{none:'Без иконки',wifi:'Wi-Fi',telegram:'Telegram',max:'MAX',phone:'Телефон',ruble:'Рубль ₽',nfc:'NFC',star:'Звезда отзыва'}),
    range('logoSize','Размер логотипа / иконки, %',100,30,150,5,p=>p.useLogo||p.centerIcon!=='none'),
    choice('windowShape','Форма окна QR',{square:'Квадрат',round:'Круг'},central),
    {...number('windowSize','Размер окна QR, %',15,9,20,1,central),type:'range'},
    choice('imageBg','Фон PNG',{clear:'Прозрачный',white:'Белый'})]
];
