import {linkButton,readConfiguration} from './project-link.js';

(async () => {
  const calculator = document.getElementById('gcode-form');
  const fileInput = document.getElementById('gcode-file');
  const status = document.getElementById('gcode-status');
  const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' });
  calculator.addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(calculator);
    const total = Number(data.get('weight')) * Number(data.get('kilogram')) / 1000 +
      Number(data.get('hours')) * Number(data.get('hourRate'));
    document.getElementById('gcode-result').textContent = 'Примерные затраты: ' + money.format(total);
  });
  let readVersion = 0;
  fileInput.addEventListener('change', async () => {
    const version = ++readVersion;
    const file = fileInput.files[0];
    status.textContent = '';
    if (!file) return;
    if (!/\.(gcode|gco|g)$/i.test(file.name)) {
      status.textContent = 'Выберите файл G-code.';
      return;
    }
    try {
      const segment = 256 * 1024;
      const head = await file.slice(0, segment).text();
      const tail = await file.slice(Math.max(segment, file.size - segment)).text();
      if (version !== readVersion) return;
      const text = head + '\n' + tail;
      const seconds = text.match(/^;\s*TIME:\s*(\d+)\s*$/im);
      const duration = text.match(/^;\s*(?:estimated printing time(?: \(normal mode\))?|total estimated time)\s*[:=]\s*((?:\d+\s*[dhms]\s*)+)$/im);
      const grams = text.match(/^;\s*(?:total )?filament used\s*\[g\]\s*[:=]\s*([\d.,\s]+)$/im);
      if (seconds || duration) {
        const unit = { d: 86400, h: 3600, m: 60, s: 1 };
        const time = seconds ? Number(seconds[1]) : [...duration[1].matchAll(/(\d+)\s*([dhms])/gi)]
          .reduce((sum, match) => sum + Number(match[1]) * unit[match[2].toLowerCase()], 0);
        calculator.elements.hours.value = String(Number((time / 3600).toFixed(4)));
      }
      if (grams) calculator.elements.weight.value = String(grams[1].trim().split(/\s*,\s*/).reduce((sum, value) => sum + Number(value), 0));
      status.textContent = seconds || duration || grams
        ? 'Данные слайсера подставлены. Проверьте вес и время.'
        : 'В начале и конце файла нет известных меток. Введите вес и время вручную.';
    } catch {
      if (version === readVersion) status.textContent = 'Не удалось прочитать файл. Введите данные вручную.';
    }
  });

  function svgNode(name, attrs, value) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, val] of Object.entries(attrs)) node.setAttribute(key, val);
    if (value) node.textContent = value;
    return node;
  }
  for (const form of document.querySelectorAll('[data-drawing]')) {
    const target = form.querySelector('.studio-drawing');
    function draw() {
      const data = new FormData(form);
      const label = String(data.get('label')).trim().toUpperCase();
      const mode=data.get('mode');
      const height = Math.max(20, Math.min(200, Number(data.get('height')) || 40));
      const width = mode==='stencil' ? Math.max(100,label.length*22) : height;
      const svg = svgNode('svg', { viewBox: '0 0 ' + width + ' ' + height, width: width + 'mm', height: height + 'mm', role: 'img', 'aria-label': mode==='stencil' ? 'Макет трафарета' : 'Макет костера' });
      const rect = svgNode('rect', { x: 1, y: 1, width: width - 2, height: height - 2, rx: 3, fill: '#fff', stroke: '#171916' });
      const textStyle = { fill: '#171916', 'text-anchor': 'middle', 'font-family': 'sans-serif', 'font-weight': 800 };
      if (mode==='round') svg.append(svgNode('circle',{cx:width/2,cy:height/2,r:width/2-1,fill:'#fff',stroke:'#171916'}));
      else svg.append(rect);
      const size = Math.min(height*.65,(width-10)/Math.max(1,label.length));
      svg.append(svgNode('text',{...textStyle,x:width/2,y:height/2+size*.35,'font-size':size},label));
      if (mode==='stencil') {
        for (const offset of [-.16,.14]) svg.append(svgNode('rect',{x:2,y:height/2+size*offset,width:width-4,height:Math.max(.8,size*.06),fill:'#fff'}));
      }
      target.replaceChildren(svg);
      return svg;
    }
    form.addEventListener('input', draw);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const blob = new Blob([new XMLSerializer().serializeToString(draw())], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      const download = document.createElement('a');
      download.href = url;
      download.download = form.elements.mode.value==='stencil' ? 'dexel-stencil.svg' : 'dexel-coaster.svg';
      download.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    draw();
  }
  const forms = {calculator,stencil:document.querySelector('[data-drawing]')};
  try {
    const data=await readConfiguration();
    if (Object.hasOwn(forms,data?.tool)) {
      const current=forms[data.tool];
      for (const key of Object.keys(data.values||{})) {
        const input=current.elements.namedItem(key);
        const value=data.values[key];
        if ((input instanceof HTMLInputElement||input instanceof HTMLSelectElement)&&input.type!=='file'&&typeof value==='string') {
          input.value=input.maxLength>0?value.slice(0,input.maxLength):value;
        }
      }
      current.dispatchEvent(new Event('input'));
      if (data.tool==='calculator'&&current.checkValidity()) current.requestSubmit();
      current.scrollIntoView();
    }
  } catch { status.textContent='Не удалось открыть сохранённую конфигурацию.'; }
  for (const [tool,form] of Object.entries(forms)) {
    const button=document.createElement('button');
    const message=document.createElement('span');
    button.type='button';
    button.className='button button-outline';
    button.textContent='Скопировать ссылку на макет';
    message.setAttribute('role','status');
    form.append(button,message);
    linkButton(button,message,()=>({tool,values:Object.fromEntries([...new FormData(form)].filter(([,v])=>typeof v==='string'))}));
  }
})();
