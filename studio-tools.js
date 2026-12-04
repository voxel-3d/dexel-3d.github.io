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

  const forms = {calculator};
  try {
    const data=await readConfiguration();
    if (data?.tool==='stencil') { location.replace('stencil-generator.html'+location.search);return; }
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
