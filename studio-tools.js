(() => {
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
    const plate = form.dataset.drawing === 'plate';
    const target = form.querySelector('.studio-drawing');
    function draw() {
      const data = new FormData(form);
      const label = String(data.get('label')).trim().toUpperCase();
      const width = plate ? 100 : Math.max(100, label.length * 22);
      const height = plate ? 28 : Math.max(20, Math.min(200, Number(data.get('height')) || 40));
      const svg = svgNode('svg', { viewBox: '0 0 ' + width + ' ' + height, width: width + 'mm', height: height + 'mm', role: 'img', 'aria-label': plate ? 'Макет брелока' : 'Макет трафарета' });
      const rect = svgNode('rect', { x: 1, y: 1, width: width - 2, height: height - 2, rx: 3, fill: '#fff', stroke: '#171916' });
      const textStyle = { fill: '#171916', 'text-anchor': 'middle', 'font-family': 'sans-serif', 'font-weight': 800 };
      svg.append(rect);
      if (plate) {
        svg.append(svgNode('circle', { cx: 7, cy: 14, r: 2, fill: 'none', stroke: '#171916' }));
        svg.append(svgNode('line', { x1: 77, x2: 77, y1: 2, y2: 26, stroke: '#171916' }));
        svg.append(svgNode('text', { ...textStyle, x: 44, y: 18, 'font-size': label.length > 6 ? 9 : 12 }, label));
        svg.append(svgNode('text', { ...textStyle, x: 88, y: 18, 'font-size': 9 }, String(data.get('region'))));
      } else {
        const size = Math.min(height * .65, (width - 10) / Math.max(1, label.length));
        svg.append(svgNode('text', { ...textStyle, x: width / 2, y: height / 2 + size * .35, 'font-size': size }, label));
        for (const offset of [-.16, .14]) {
          svg.append(svgNode('rect', { x: 2, y: height / 2 + size * offset, width: width - 4, height: Math.max(.8, size * .06), fill: '#fff' }));
        }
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
      download.download = plate ? 'dexel-number-plate.svg' : 'dexel-stencil.svg';
      download.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    draw();
  }
})();
