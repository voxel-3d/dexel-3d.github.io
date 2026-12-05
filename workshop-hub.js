const filters=document.querySelector('.studio-subfilters');
const cards=document.querySelectorAll('#constructors [data-tool-group]');
filters.hidden=false;
filters.addEventListener('click',event=>{
  const selected=event.target.closest('button[data-filter]');
  if(!selected) return;
  for(const button of filters.querySelectorAll('button')){
    button.setAttribute('aria-pressed',String(button===selected));
  }
  for(const card of cards){
    card.hidden=selected.dataset.filter!=='all'&&card.dataset.toolGroup!==selected.dataset.filter;
  }
});
