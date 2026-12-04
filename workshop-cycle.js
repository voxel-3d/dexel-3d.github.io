const cycle=document.querySelector('[data-order-cycle]');
if(cycle){
  const video=cycle.querySelector('video');
  const toggle=cycle.querySelector('button');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let enabled=!motion.matches;
  let visible=true, pendingPlay=null;

  function updateButton(){
    const label=enabled?'Приостановить видео':'Воспроизвести видео';
    toggle.setAttribute('aria-label',label);
    toggle.setAttribute('aria-pressed',String(!enabled));
    toggle.title=label;
  }

  function sync(){
    if(!enabled||!visible||document.hidden){
      video.pause();
      return;
    }
    if(!video.paused||pendingPlay) return;
    const request=video.play();
    pendingPlay=request;
    request.catch(error=>{
      if(error.name==='AbortError'||!enabled||!visible||document.hidden) return;
      enabled=false;
      updateButton();
    }).finally(()=>{
      pendingPlay=null;
      if(enabled&&visible&&!document.hidden&&video.paused) sync();
    });
  }

  video.autoplay=enabled;
  video.addEventListener('canplay',sync);
  video.addEventListener('playing',()=>{
    if(!enabled||!visible||document.hidden){video.pause();return;}
    cycle.classList.add('is-playing');
  });
  function fallback(){
    enabled=false;
    video.pause();
    cycle.classList.remove('is-playing');
    toggle.hidden=true;
  }
  video.addEventListener('error',fallback);
  video.querySelector('source').addEventListener('error',fallback);
  toggle.addEventListener('click',()=>{
    enabled=!enabled;
    updateButton();
    sync();
  });
  motion.addEventListener('change',()=>{
    enabled=!motion.matches;
    video.autoplay=enabled;
    updateButton();
    sync();
  });
  document.addEventListener('visibilitychange',sync);
  if('IntersectionObserver' in window){
    new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      sync();
    }).observe(cycle);
  }
  toggle.hidden=false;
  updateButton();
  sync();
}
