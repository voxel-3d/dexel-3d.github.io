const cycle = document.querySelector('[data-order-cycle]');
if (cycle) {
  const scenes = [...cycle.querySelectorAll('[data-cycle-scene]')];
  const stages = [...cycle.querySelectorAll('[data-cycle-stage]')];
  const toggle = cycle.querySelector('.order-cycle-toggle');
  const label = cycle.querySelector('.order-cycle-title');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let active = 0;
  let remaining = 0;
  let started = 0;
  let timer;
  let paused = motion.matches;

  function schedule() {
    clearTimeout(timer);
    timer = undefined;
    const stopped = paused || document.hidden;
    cycle.classList.toggle('is-paused', stopped);
    if (!stopped) {
      started = performance.now();
      timer = setTimeout(() => {
        timer = undefined;
        select((active + 1) % stages.length);
      }, remaining);
    }
  }

  function freeze() {
    if (timer !== undefined) remaining = Math.max(0, remaining - (performance.now() - started));
  }

  function select(index, first = false) {
    if (!first && index === active) return;
    if (paused) cycle.classList.remove('is-animated');
    const previous = active;
    active = index;
    scenes.forEach((scene, i) => {
      scene.classList.toggle('is-leaving', !first && i === previous);
      scene.classList.toggle('is-active', i === active);
    });
    if (!first) setTimeout(() => scenes[previous].classList.remove('is-leaving'), 350);
    stages.forEach((stage, i) => {
      stage.classList.toggle('is-complete', i < active);
      stage.setAttribute('aria-pressed', String(i === active));
    });
    remaining = Number(stages[active].dataset.duration);
    cycle.style.setProperty('--cycle-duration', remaining + 'ms');
    label.textContent = stages[active].dataset.title;
    schedule();
  }

  function updateToggle() {
    const name = paused ? 'Воспроизвести анимацию' : 'Приостановить анимацию';
    toggle.setAttribute('aria-label', name);
    toggle.setAttribute('aria-pressed', String(paused));
    toggle.title = name;
  }

  toggle.hidden = false;
  scenes.forEach((scene, i) => scene.style.setProperty('--cycle-duration', stages[i].dataset.duration + 'ms'));
  stages.forEach((stage, i) => {
    stage.disabled = false;
    stage.addEventListener('click', () => select(i));
  });
  toggle.addEventListener('click', () => {
    freeze();
    paused = !paused;
    if (!paused) cycle.classList.add('is-animated');
    updateToggle();
    schedule();
  });
  document.addEventListener('visibilitychange', () => {
    freeze();
    schedule();
  });
  motion.addEventListener('change', () => {
    freeze();
    paused = motion.matches;
    cycle.classList.toggle('is-animated', !paused);
    updateToggle();
    schedule();
  });
  cycle.classList.toggle('is-animated', !paused);
  updateToggle();
  select(0, true);
}
