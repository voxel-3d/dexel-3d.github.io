const filters=document.querySelector('.studio-subfilters');
const cards=document.querySelectorAll('#constructors [data-tool-group]');
filters.hidden=false;
function selectGroup(selected){
  for(const button of filters.querySelectorAll('button')){
    button.setAttribute('aria-pressed',String(button===selected));
  }
  for(const card of cards){
    card.hidden=selected.dataset.filter!=='all'&&card.dataset.toolGroup!==selected.dataset.filter;
  }
}
filters.addEventListener('click',event=>{
  const selected=event.target.closest('button[data-filter]');
  if(selected)selectGroup(selected);
});
const initial=new URLSearchParams(location.search).get('group');
const group=[...filters.querySelectorAll('button[data-filter]')].find(button=>button.dataset.filter===initial);
if(group)selectGroup(group);
