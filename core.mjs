// Serialized into Chrome's isolated world in the selected Instagram tab.
export async function savedPage(cursor) {
  if(location.origin !== 'https://www.instagram.com') return {error:'Reopen ReelArchiver from www.instagram.com.'};
  const params = new URLSearchParams({count:'24'});
  if(cursor) params.set('max_id',cursor);
  try {
    const r=await fetch('/api/v1/feed/saved/posts/?'+params,{
      headers:{'X-IG-App-ID':'936619743392459','X-Requested-With':'XMLHttpRequest'},
      cache:'no-store',signal:AbortSignal.timeout(30000)
    });
    if(r.status===401 || r.url.includes('/accounts/login'))return {error:'Sign in to Instagram to resume.'};
    if(!r.ok || r.redirected) return {error:'Instagram declined the request ('+r.status+'). Check sign-in or limits before trying later.'};
    const data=await r.json();
    if(data.message==='login_required')return {error:'Sign in to Instagram to resume.'};
    if(data.status==='fail'||!Array.isArray(data.items)) return {error:'Saved feed unavailable. Check Instagram for account prompts or a changed feed.'};
    const clips=[];
    let missing=0;
    for(const row of data.items){
      const post=row?.media??row;
      if(!post || post.media_type===8 && !post.carousel_media?.length){missing++;continue}
      for(const [i,v] of (post.carousel_media??[post]).entries()){
        if(!v || !(v.media_type===2 || v.video_versions || v.video_url || v.is_video)) continue;
        const code=post.code||post.shortcode;
        const key=code ? code+'_'+(i+1) : String(v.id||v.pk||'');
        if(!/^[a-zA-Z0-9_-]{1,90}$/.test(key)){missing++;continue}
        const versions=(v.video_versions||[]).map(({url,width,height})=>({url,width,height}));
        if(!versions.length && v.video_url) versions.push({url:v.video_url});
        clips.push({key,versions});
      }
    }
    return {clips,missing,next:data.more_available===false?'':String(data.next_max_id??''),more:!!data.more_available};
  } catch {return {error:'Could not read Saved. Check your connection and sign-in. The feed may have changed.'}}
}
export function choices(versions,quality){
  const safe=versions.filter(v=>{
    try {
      const u=new URL(v.url);
      return u.protocol==='https:' && !u.port && !u.username && !u.password && /\.(cdninstagram\.com|fbcdn\.net)$/.test(u.hostname)
    }catch{return false}
  });
  const pixels=v=>(v.width*v.height)||0;
  safe.sort((a,b)=>pixels(b)-pixels(a));
  if(quality==='best')return safe;
  const known=safe.filter(pixels), unknown=safe.filter(v=>!pixels(v));
  if(quality==='small')return known.reverse().concat(unknown);
  const fits=v=>Math.min(v.width,v.height)<=720;
  return known.filter(fits).concat(known.filter(v=>!fits(v)).reverse(),unknown);
}
export async function exists(dir,name){
  try{
    const f=await (await dir.getFileHandle(name)).getFile();
    if(!f.size)return false;
    if(await f.slice(4,8).text()!=='ftyp')throw Error('Unexpected file in backup folder: '+name);
    return true;
  }catch(e){if(e.name==='NotFoundError')return false;throw e}
}
export async function save(dir,name,res,signal){
  const file=await (await dir.getFileHandle(name,{create:true})).createWritable();
  let bytes=0, prefix=new Uint8Array(8);
  const length=Number(res.headers.get('content-length'));
  const check=new TransformStream({
    transform(chunk,out){
      if(bytes<8)prefix.set(chunk.subarray(0,8-bytes),bytes);
      bytes+=chunk.length;
      if(bytes>=8 && prefix){
        if(new TextDecoder().decode(prefix.slice(4))!=='ftyp')throw Error('Unexpected media format');
        prefix=null;
      }
      out.enqueue(chunk)
    },
    flush(){if(bytes<32 || (length && bytes!==length))throw Error('Incomplete video')}
  });
  await res.body.pipeThrough(check).pipeTo(file,{signal});
}
