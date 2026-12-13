import {loadSupabase,SUPABASE_URL,SUPABASE_ANON_KEY} from './catalog/catalog-data.js?v=1';

const owner='igorkruk747@gmail.com';
const backup='dexel-portfolio-v1';

async function resizePhoto(file){
  if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Выберите PNG, JPEG или WebP.');
  const bitmap=await createImageBitmap(file);
  const scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));
  canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/webp',.84);
}

export async function setupPortfolio(gallery,filters,items,refresh){
  const get=id=>document.getElementById(id);
  const modal=get('works-editor'),login=get('works-login'),form=get('works-form');
  const status=get('works-status'),fields=form.elements;
  const template=items[0].cloneNode(true);
  const categories=new Map([...filters].slice(1).map(b=>[b.dataset.filter,b.textContent]));
  for(const [key,label] of categories)fields.category.add(new Option(label,key));
  let works=items.slice().sort((a,b)=>a.dataset.workIndex-b.dataset.workIndex).map(item=>{
    const button=item.querySelector('[data-image]');
    return {title:item.querySelector('h3').textContent,description:button.dataset.description||'',
      category:item.dataset.category,photo:button.dataset.image,position:item.dataset.position};
  });
  let client,revision,admin=false,busy=false;
  function show(next){
    works=next;
    const slot=document.createElement('div');
    slot.className='work-slot';
    const nodes=works.map((work,i)=>{
      const item=template.cloneNode(true),button=item.querySelector('button'),img=button.querySelector('img');
      item.dataset.category=work.category;
      item.dataset.workIndex=i;
      item.querySelector('h3').textContent=work.title;
      item.querySelector('.image-tag').textContent=categories.get(work.category);
      Object.assign(button.dataset,{image:work.photo,title:work.title,description:work.description});
      button.setAttribute('aria-label','Увеличить фото: '+work.title);
      img.src=work.photo;
      img.alt=work.title;
      img.style.objectPosition=work.position||'center';
      slot.append(item);
      return item;
    });
    gallery.replaceChildren(slot);
    refresh(nodes);
  }
  function selectWork(){
    const i=Number(fields.entry.value);
    const work=works[i];
    fields.title.value=work?.title||'';
    fields.description.value=work?.description||'';
    fields.category.value=work?.category||'lamp';
    fields.rank.max=works.length+(work?0:1);
    fields.rank.value=work?i+1:1;
    fields.photo.value='';
    fields.photo.required=!work;
    get('work-remove').hidden=!work;
  }
  function choices(){
    fields.entry.replaceChildren(new Option('Добавить новую работу','-1'));
    works.forEach((work,i)=>fields.entry.add(new Option(work.title,i)));
    selectWork();
  }
  function session(user){
    admin=user?.email?.toLowerCase()===owner&&!!user.email_confirmed_at;
    login.hidden=admin;
    form.hidden=!admin;
    if(admin)choices();
    login.reset();
  }
  async function save(next){
    let published=false;
    if(revision){
      const update={revision:crypto.randomUUID(),works:next};
      const {data,error}=await client.from('workshop_portfolio').update(update).eq('id',1)
        .eq('revision',revision).select('revision').maybeSingle();
      if(!error&&!data)throw Error('Версия изменилась или нет прав. Обновите страницу.');
      if(data){
        revision=data.revision;
        published=true;
      }
    }
    try{
      localStorage.setItem(backup,JSON.stringify({revision,works:next,pending:!published}));
    }catch{
      if(!published)throw Error('Нет связи и места для локальной копии. Уменьшите фото.');
    }
    show(next);
    choices();
    status.textContent=published?'Работы опубликованы.':'Сохранено только в этом браузере. Для публикации проверьте подключение к таблице портфолио.';
  }
  async function run(action){
    if(busy)return;
    busy=true;
    status.textContent='Подождите…';
    form.inert=login.inert=true;
    try{await action()}catch(error){status.textContent=error.message}
    finally{busy=false;form.inert=login.inert=false}
  }
  get('manage-works').onclick=()=>modal.showModal();
  modal.addEventListener('close',()=>login.reset());
  fields.entry.onchange=selectWork;
  login.onsubmit=event=>{
    event.preventDefault();
    run(async()=>{
      if(!client)throw Error('Сервис входа недоступен. Обновите страницу.');
      const email=login.elements.email.value.trim().toLowerCase();
      if(email!==owner)throw Error('Доступ только для владельца мастерской.');
      const {data,error}=await client.auth.signInWithPassword({email,password:login.elements.password.value});
      login.reset();
      if(error||!data.session)throw Error('Проверьте почту и пароль.');
      session(data.session.user);
      status.textContent=admin?'Вы вошли в кабинет.':'Подтвердите адрес электронной почты.';
    });
  };
  get('works-logout').onclick=()=>run(async()=>{
    const {error}=await client.auth.signOut({scope:'local'});
    if(error)throw Error('Не удалось выйти из кабинета.');
    session(null);
    status.textContent='';
  });
  form.onsubmit=event=>{
    event.preventDefault();
    if(!admin)return;
    run(async()=>{
      const i=Number(fields.entry.value);
      const title=fields.title.value.trim();
      if(!title)throw Error('Введите название работы.');
      const file=fields.photo.files[0];
      const photo=file?await resizePhoto(file):works[i].photo;
      const next=works.filter((_,index)=>index!==i);
      next.splice(fields.rank.valueAsNumber-1,0,{title,photo,category:fields.category.value,
        description:fields.description.value.trim(),position:file?'center':works[i]?.position});
      await save(next);
    });
  };
  get('work-remove').onclick=()=>{
    const i=Number(fields.entry.value);
    if(admin&&works[i]&&confirm('Удалить работу «'+works[i].title+'»?'))run(()=>save(works.filter((_,j)=>i!==j)));
  };
  let local;
  try{local=JSON.parse(localStorage.getItem(backup))}catch{}
  try{
    const {createClient}=await loadSupabase();
    client=createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{storageKey:'dexel-library-session',detectSessionInUrl:false}});
    const {data}=await client.auth.getSession();
    session(data.session?.user);
    client.auth.onAuthStateChange((event,current)=>{
      if(event==='SIGNED_OUT')session(null);
      if(event==='SIGNED_IN'&&!admin)session(current?.user);
    });
    const result=await client.from('workshop_portfolio').select('revision,works').eq('id',1).maybeSingle();
    if(result.data){
      revision=result.data.revision;
      if(result.data.works)show(result.data.works);
    }
  }catch{status.textContent='Сервер недоступен.'}
  if(local?.works){
    if(!revision&&!local.pending)show(local.works);
    if(local.pending&&admin&&(!local.revision||local.revision===revision)){
      show(local.works);
      status.textContent='Открыта локальная копия. Сохраните работу для повторной публикации.';
    }
  }
  if(admin)choices();
}
