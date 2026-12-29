import {savedPage,choices,exists,save} from './core.mjs';
export async function run({dir,tabId,limit,quality,signal,state,publish,delay=1500}){
  const seen=new Set(), pages=new Set();
  let cursor='',added=0,skipped=0,failed=0,unavailable=0;
  function note(line){state.log.unshift(line);state.log.length=Math.min(state.log.length,50)}
  const count=()=>Object.assign(state,{added,skipped,failed,unavailable});
  async function update(){count();await publish(state)}
  async function pause(){await update();await new Promise(resolve=>setTimeout(resolve,delay))}
  try{
    outer: do{
      signal.throwIfAborted();
      if(pages.has(cursor))throw Error('Repeated Instagram page. Stopped to avoid a loop.');
      pages.add(cursor);
      state.message='Reading Saved · page '+pages.size;
      await update();
      const [response]=await chrome.scripting.executeScript({target:{tabId},func:savedPage,args:[cursor]});
      signal.throwIfAborted();
      const page=response?.result;
      if(!page || page.error)throw Error(page?.error||'Reopen from your Instagram tab.');
      unavailable+=page.missing;
      for(const {key,versions} of page.clips){
        signal.throwIfAborted();
        if(seen.has(key))continue;
        seen.add(key);
        // Preserve case-sensitive shortcodes on case-insensitive Mac volumes.
        const name='IG-'+key.replace(/[A-Z]/g,c=>'~'+c)+'.mp4';
        if(await exists(dir,name)){skipped++;continue}
        const options=choices(versions,quality);
        if(!options.length){unavailable++;note('No direct video · '+key);continue}
        state.message='Saving '+key;
        let ok=false;
        for(const v of options){
          signal.throwIfAborted();
          await update();
          const r=await fetch(v.url,{credentials:'omit',redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(180000)])});
          if(r.status===404){await r.body?.cancel();continue}
          if(r.status!==200 || !r.body)throw Error('Media request stopped ('+r.status+'). Try again later.');
          await save(dir,name,r,signal);
          added++;
          note('Saved · '+key+(v.width?' · '+v.width+' × '+v.height:''));
          ok=true;
          break;
        }
        if(!ok){failed++;note('Unavailable link · '+key)}
        
        if(added>=limit)break outer;
        await pause();
      }
      if(page.more && !page.next)throw Error('Instagram omitted the next page. Backup incomplete.');
      cursor=page.next;
      if(cursor)await pause();
    }while(cursor);
    signal.throwIfAborted();
    state.message=added>=limit?'Video limit reached.':'Reached the end of Saved.';
  }finally{count()}
}
