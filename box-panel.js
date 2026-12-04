export const profiles={
  basic:{title:'Стандартный бокс',values:{width:100,depth:70,height:35,radius:0,lid:'flush',corner:'square'}},
  tools:{title:'Кейс на защёлках',values:{width:114,depth:72,height:30,radius:4,lid:'snap',columns:3,rows:2,lip:6}},
  electronics:{title:'Корпус под плату (ESP32/Arduino)',values:{width:90,depth:68,height:34,radius:3,lid:'overlap',board:'uno'}},
  slide:{title:'Пенал со сдвижной крышкой',values:{width:105,depth:67,height:27,radius:0,lid:'slide',corner:'square'}},
  tambour:{title:'Шторка (тамбур)',values:{width:108,depth:76,height:52,wall:3.2,skin:2.4,radius:0,lid:'tambour',corner:'square'}},
  tray:{title:'Органайзер',values:{width:79.1,depth:79.1,height:23,radius:3,lid:'none',columns:2,rows:2,grid:'2x2'}},
  jewelry:{values:{width:92,depth:66,height:31,radius:6,lid:'hinge',insert:'yes'}},
  packaging:{values:{width:80,depth:54,height:23,wall:1,skin:1,radius:0,lid:'overlap',material:'PETG'}}
};

export function mountBoxPanel(form,{select,restore}){
  const $=id=>document.getElementById(id);
  const tabs=[...form.querySelectorAll('[role=tab]')];
  let draft;
  const key='dexel-box-last-draft-v1';
  try{draft=JSON.parse(localStorage.getItem(key));}catch{}

  function choose(tab,focus=false){
    for(const other of tabs){
      const active=other===tab;
      other.setAttribute('aria-selected',String(active));
      other.tabIndex=active?0:-1;
      $(other.getAttribute('aria-controls')).hidden=!active;
    }
    if(focus) tab.focus();
    form.dispatchEvent(new Event('box-tab-change'));
  }
  tabs.forEach((tab,i)=>{
    tab.addEventListener('click',()=>choose(tab));
    tab.addEventListener('keydown',event=>{
      const destination={ArrowLeft:(i+2)%3,ArrowRight:(i+1)%3,Home:0,End:2}[event.key];
      if(destination===undefined) return;
      event.preventDefault();
      choose(tabs[destination],true);
    });
  });
  const chips=Object.entries(profiles).filter(([,profile])=>profile.title).map(([id,profile])=>{
    const button=document.createElement('button');
    button.type='button';
    button.dataset.profile=id;
    button.textContent=profile.title;
    button.addEventListener('click',()=>select(id));
    $('box-profiles').append(button);
    return button;
  });
  function reflectProfile(){
    for(const chip of chips) chip.setAttribute('aria-pressed',String(chip.dataset.profile===$('preset').value));
  }
  function showDraft(){
    $('box-resume').hidden=!draft?.configuration;
    if(draft?.configuration) $('box-resume').textContent='↻ Продолжить: '+draft.label;
  }
  $('box-resume').addEventListener('click',()=>{
    if(!draft?.configuration) return;
    restore(draft.configuration);
    reflectProfile();
    choose(tabs[0]);
  });
  $('box-help').addEventListener('click',()=>$('box-help-dialog').showModal());
  $('box-help-close').addEventListener('click',()=>$('box-help-dialog').close());
  for(const button of form.querySelectorAll('[data-box-action]')){
    button.addEventListener('click',()=>$(button.dataset.boxAction).click());
  }
  choose(tabs[0]);
  reflectProfile();
  showDraft();
  return {reflectProfile,save(configuration,label){
    draft={configuration,label};
    try{localStorage.setItem(key,JSON.stringify(draft));}catch{}
    showDraft();
  }};
}
