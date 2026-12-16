(() => {
  const tabs = [...document.querySelectorAll('[data-studio-tabs] [role="tab"]')];
  function selectTab(selected) {
    for (const tab of tabs) {
      const active = tab === selected;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
    }
  }
  for (const tab of tabs) {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', event => {
      const index = tabs.indexOf(tab);
      const keys = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      const next = tabs[(keys[event.key] + tabs.length) % tabs.length];
      selectTab(next);
      next.focus();
    });
  }

  const form = document.getElementById('model-link-form');
  const link = document.getElementById('model-link');
  const comment = document.getElementById('model-link-comment');
  const supported = ['makerworld.com', 'printables.com', 'thingiverse.com', 'cults3d.com'];
  let previous = '';
  link.addEventListener('input', () => link.setCustomValidity(''));
  form.addEventListener('submit', event => {
    event.preventDefault();
    let url;
    try { url = new URL(link.value.trim()); } catch { /* Show the same field hint for invalid links. */ }
    if (!url || url.protocol !== 'https:' || url.username || url.password ||
        !supported.some(domain => url.hostname === domain || url.hostname === 'www.' + domain)) {
      link.setCustomValidity('Вставьте HTTPS-ссылку на модель с одной из указанных площадок.');
      link.reportValidity();
      return;
    }
    const details = ['Ссылка на модель: ' + url.href, comment.value.trim()].filter(Boolean).join('\n');
    if (!appendOrderDetails(details, previous)) return;
    previous = details;
    const type = document.getElementById('type');
    type.value = 'Печать по моей модели';
    type.dispatchEvent(new Event('change', { bubbles: true }));
    history.replaceState(history.state, '', '#request');
    goToOrder();
  });

  if (new URL(location.href).searchParams.get('from') === 'cad') {
    (async () => {
      const {currentCADOrder,readCADOrder,discardCADOrder} = await import('./cad-order.js?v=order-draft-1');
      const order=currentCADOrder();
      const brief=document.getElementById('brief-form');
      const status=document.getElementById('order-status');
      const discardButton=document.getElementById('cad-draft-discard');
      const cleanURL=()=>{
        const destination=new URL(location.href);
        if(destination.searchParams.get('from')!=='cad')return;
        destination.searchParams.delete('from');
        history.replaceState(history.state,'',destination);
      };
      if(!order?.id){cleanURL();return;}
      if(order.expiresAt&&order.expiresAt<=Date.now()){
        void discardCADOrder(order.id).catch(()=>{});
        cleanURL();status.textContent='Срок хранения черновика истёк. Создайте заявку из генератора ещё раз.';
        goToOrder();return;
      }
      const file=await readCADOrder(order.id);
      if(!file){
        void discardCADOrder(order.id).catch(()=>{});
        cleanURL();status.textContent='Черновик недоступен. Создайте заявку из генератора ещё раз.';
        goToOrder();return;
      }
      const prepared={file,summary:order.description,orderType:order.orderType,cadOrderId:order.id};
      brief.dispatchEvent(new CustomEvent('voxel:prepare-stl',{detail:prepared}));
      if ([1,2,4,5,6,10].includes(order.quantity)) {
        const quantity=document.getElementById('qty');
        quantity.value=order.quantity;
        quantity.dispatchEvent(new Event('input',{bubbles:true}));
      }
      if (['PETG','PLA','ABS'].includes(order.material)) document.getElementById('order-material').value=order.material;
      if (typeof order.contact==='string'&&order.contact.trim()) {
        const field=document.getElementById('contact');
        if (!field.value.trim()) field.value=order.contact.slice(0,field.maxLength);
      }
      const discard=()=>{
        if(currentCADOrder()?.id!==order.id)return;
        void discardCADOrder(order.id).catch(()=>{});
        cleanURL();discardButton.hidden=true;
      };
      brief.addEventListener('voxel:discard-cad-draft',discard,{once:true});
      brief.addEventListener('voxel:order-accepted',discard,{once:true});
      discardButton.hidden=!!prepared.attached;
      discardButton.addEventListener('click',()=>{
        if(document.querySelector('#brief-form button[type=submit]').disabled)return;
        const details=document.getElementById('details');
        if(details.value===prepared.summary||details.value.startsWith(prepared.summary+'\n\n')){
          details.value=details.value.slice(prepared.summary.length).trim();
        }
        status.textContent='';
        discard();
      });
      if (prepared.error) status.textContent=prepared.error;
      goToOrder();
    })().catch(()=>{
      document.getElementById('order-status').textContent='Не удалось прикрепить макет. Вернитесь в генератор и скачайте STL.';
      goToOrder();
    });
  }

  if (new URL(location.href).searchParams.get('from') === 'box') {
    try {
      const storageKey = 'dexel-box-order';
      const order = JSON.parse(sessionStorage.getItem(storageKey));
      if (typeof order?.description === 'string' && appendOrderDetails(order.description)) {
        const type = document.getElementById('type');
        type.value = 'Печать по моей модели';
        type.dispatchEvent(new Event('change', { bubbles: true }));
        const material = document.querySelector('#brief-form select[name="material"]');
        if (material && ['PETG','PLA'].includes(order.material)) material.value = order.material;
        sessionStorage.removeItem(storageKey);
        const destination = new URL(location.href);
        destination.searchParams.delete('from');
        destination.hash = 'request';
        history.replaceState(history.state, '', destination);
        goToOrder();
      }
    } catch { /* The regular order form remains usable without session storage. */ }
  }

  if (location.hash === '#personalizer') {
    const product = document.getElementById('calc-product');
    const chevron = [...product.options].find(option => option.dataset.requestType === 'Именной шеврон');
    if (chevron) {
      product.value = chevron.value;
      product.dispatchEvent(new Event('change', { bubbles: true }));
      document.getElementById('personalizer').scrollIntoView();
    }
  }
})();
