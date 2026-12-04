const icons=[
  'M4 20V9q0-5 5-5h6q5 0 5 5v11H4Zm0-8h14M4 15h13M4 18h12',
  'M3 8h18v12H3zM3 11h18M10 11v9m5-9v9M5 4h14l2 4H3z',
  'M3 11h18v9H3zM3 11l2-7h14l2 7M10 13h4v3h-4z',
  'M4 5h16v14H4zM8 9h8v6H8zM1 8h3m-3 4h3m-3 4h3m16-8h3m-3 4h3m-3 4h3',
  'M3 8h18l-2 12H5zM4 4h16l1 4M9 8v12m6-12v12',
  'M8 8h8v8H8zM8 8V3h8v5m0 0h5v8h-5m0 0v5H8v-5m0 0H3V8h5',
  'M5 7h14M5 12h14M5 17h14M8 5v4m8 1v4m-6 1v4'
];

export const scenarios={
  tambour:{title:'Коробка со шторкой',intro:'Сундук, хлебница или бюро. Шторка уходит внутрь.',values:{width:108,depth:76,height:52,wall:3.2,skin:2.4,radius:0,lid:'tambour'}},
  tools:{title:'Мелочи и инструменты',intro:'Метизы, биты, бусины. Ячейки и крышка на защёлках.',values:{width:114,depth:72,height:30,radius:4,lid:'snap',columns:3,rows:2,lip:6}},
  jewelry:{title:'Украшения и подарок',intro:'Шкатулка для колец и серёг, съёмный ложемент.',values:{width:92,depth:66,height:31,radius:6,lid:'hinge',insert:'yes'}},
  electronics:{title:'Электроника и провода',intro:'Arduino и ESP32, монтажные стойки и вырезы.',values:{width:90,depth:68,height:34,radius:3,lid:'overlap',board:'uno'}},
  tray:{title:'Лоток-органайзер',intro:'Штабелируемые ячейки. Шаг 42 мм или свой размер.',values:{width:79.1,depth:79.1,height:23,radius:3,lid:'none',columns:2,rows:2,grid:'2x2'}},
  packaging:{title:'Упаковка',intro:'Плоская развёртка PETG с петлями и замками.',values:{width:80,depth:54,height:23,wall:1,skin:1,radius:0,lid:'overlap',material:'PETG'}}
};

export function mountWizard(form,{select,restore}){
  const $=id=>document.getElementById(id);
  const title=['Что будете хранить?','Габариты и форма','Крышка и закрывание',
    'Внутреннее устройство и отверстия','Проверка и экспорт'];
  let step=1,expert=false,visited=1;
  let draft;
  const key='dexel-box-last-draft-v1';
  try{draft=JSON.parse(localStorage.getItem(key));}catch{}
  const grid=$('box-scenarios');
  [...Object.entries(scenarios),['custom',{title:'Соберу сам',intro:'Сразу все параметры CAD.'}]].forEach(([id,entry],i)=>{
    const button=document.createElement('button');
    button.type='button';
    button.dataset.scenario=id;
    button.setAttribute('aria-pressed','false');
    button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[i]+'"/></svg>';
    for(const text of [entry.title,entry.intro]){
      const el=document.createElement(text===entry.title?'strong':'span');
      el.textContent=text;
      button.append(el);
    }
    grid.append(button);
    button.addEventListener('click',()=>{
      if(id==='custom') return openExpert();
      select(id);
      for(const card of grid.children) card.setAttribute('aria-pressed',String(card===button));
    });
  });
  const panels=[...form.querySelectorAll('[data-box-step]')];
  const steps=[...form.querySelectorAll('[data-step-link]')];
  function paint(focus=false){
    for(const panel of panels) panel.hidden=expert?panel.dataset.boxStep==='1' || panel.dataset.boxStep==='5':
      !panel.dataset.boxStep.split(' ').includes(String(step));
    for(const button of steps){
      const n=Number(button.dataset.stepLink);
      if(n===step) button.setAttribute('aria-current','step');
      else button.removeAttribute('aria-current');
      button.classList.toggle('completed',n<=visited);
    }
    $('box-step-title').textContent=expert?'Все настройки':title[step-1];
    $('box-steps').hidden=$('box-nav').hidden=expert;
    $('box-wizard-return').hidden=!expert;
    $('box-previous').disabled=step===1;
    $('box-next').hidden=step===5;
    if(focus){
      $('box-step-title').focus({preventScroll:true});
      form.scrollTop=0;
    }
  }
  function go(n){
    expert=false;
    step=Math.max(1,Math.min(5,n));
    visited=Math.max(visited,step);
    paint(true);
  }
  function openExpert(){expert=true;paint(true);}
  steps.forEach(button=>button.addEventListener('click',()=>go(Number(button.dataset.stepLink))));
  $('box-next').addEventListener('click',()=>go(step+1));
  $('box-previous').addEventListener('click',()=>go(step-1));
  $('box-expert').addEventListener('click',openExpert);
  $('box-wizard-return').addEventListener('click',()=>go(step));
  $('box-help').addEventListener('click',()=>$('box-help-dialog').showModal());
  $('box-help-close').addEventListener('click',()=>$('box-help-dialog').close());
  $('box-resume').addEventListener('click',()=>{
    if(!draft?.configuration) return;
    restore(draft.configuration);
    for(const card of grid.children) card.setAttribute('aria-pressed',String(card.dataset.scenario===draft.configuration.preset));
    go(2);
  });
  for (const button of form.querySelectorAll('[data-box-action]')) {
    button.addEventListener('click',() => $(button.dataset.boxAction).click());
  }
  function showDraft(){
    $('box-resume').hidden=!draft?.configuration;
    if(draft?.configuration) $('box-resume').textContent='↻ Продолжить: '+draft.label;
  }
  showDraft();
  paint();
  return {save(configuration,label){
    draft={configuration,label};
    try{localStorage.setItem(key,JSON.stringify(draft));}catch{}
    showDraft();
  }};
}
