export async function folder(handle){
  const db=await new Promise((resolve,reject)=>{
    const r=indexedDB.open('reelarchiver',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('settings');
    r.onsuccess=()=>resolve(r.result);
    r.onerror=()=>reject(r.error);
  });
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('settings',handle?'readwrite':'readonly');
      const store=tx.objectStore('settings');
      const req=handle?store.put(handle,'folder'):store.get('folder');
      tx.oncomplete=()=>resolve(req.result);
      tx.onabort=()=>reject(tx.error);
    });
  }finally{db.close()}
}
