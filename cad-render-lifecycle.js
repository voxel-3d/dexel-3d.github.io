export const viewportPixelRatio=()=>Math.min(window.devicePixelRatio||1,2);

export function renderWhileVisible(render){
  let pending=0;
  function flush(){
    pending=0;
    if(!document.hidden) render();
  }
  function request(){
    if(!pending&&!document.hidden) pending=requestAnimationFrame(flush);
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      cancelAnimationFrame(pending);
      pending=0;
    }else request();
  });
  return request;
}
