function database() {
  return new Promise((resolve,reject)=>{
    const request = indexedDB.open('dexel-cad',1);
    request.onupgradeneeded = () => request.result.createObjectStore('draft');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transaction(mode,action) {
  const db = await database();
  try {
    return await new Promise((resolve,reject)=>{
      const tx = db.transaction('draft',mode);
      const request = action(tx.objectStore('draft'));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = tx.onabort = () => reject(tx.error || new Error('Не удалось передать файл.'));
    });
  } finally { db.close(); }
}

const DRAFT_KEY='dexel-cad-order';
const DRAFT_TTL=24*60*60*1000;

export function currentCADOrder() {
  try {return JSON.parse(sessionStorage.getItem(DRAFT_KEY));}
  catch {return null;}
}

export async function discardCADOrder(id) {
  // Clear the session pointer synchronously, but never clear a newer draft.
  if (currentCADOrder()?.id===id) sessionStorage.removeItem(DRAFT_KEY);
  await transaction('readwrite',store=>store.delete(id));
}

export async function readCADOrder(id) {
  return transaction('readonly',store=>store.get(id));
}

export async function sendCADOrder(description,material,file,quantity,contact,orderType) {
  const now=Date.now();
  const id = 'draft-'+now+'-'+crypto.randomUUID();
  const previous=currentCADOrder();
  // Remove expired files even when their tab was closed before submission.
  await transaction('readwrite',store=>store.delete(IDBKeyRange.bound('draft-','draft-'+(now-DRAFT_TTL)+'-')));
  await transaction('readwrite',store=>store.put(file,id));
  try {
    sessionStorage.setItem(DRAFT_KEY,JSON.stringify({id,description,material,quantity,contact,orderType,expiresAt:now+DRAFT_TTL}));
    if(previous?.id) void discardCADOrder(previous.id).catch(()=>{});
    location.href='./?from=cad#request';
  } catch (error) {
    await transaction('readwrite',store=>store.delete(id));
    throw error;
  }
}

export async function takeCADOrder(id) {
  return transaction('readwrite',store=>{
    const file = store.get(id);
    file.onsuccess = () => store.delete(id);
    return file;
  });
}
