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

export async function sendCADOrder(description,material,file,quantity,contact,orderType) {
  const id = crypto.randomUUID();
  await transaction('readwrite',store=>store.put(file,id));
  try {
    sessionStorage.setItem('dexel-cad-order',JSON.stringify({id,description,material,quantity,contact,orderType}));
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
