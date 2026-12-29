import assert from 'node:assert/strict';
import {choices,save} from './core.mjs';
import {readFileSync} from 'node:fs';
const mp4=readFileSync(process.argv[2]);
const video_versions=[1080,480,720].map(width=>({width,height:width*2,url:'https://video.cdninstagram.com/'+width}));
assert.equal(choices(video_versions,'720')[0].width,720);
assert.equal(choices(video_versions,'small')[0].width,480);
assert.equal(choices([{url:'https://video.cdninstagram.com.example.com'}],'best').length,0);
const files=new Map();
const dir={name:'test',async getFileHandle(name,options){
 if(!files.has(name)&&!options?.create)throw new DOMException('missing','NotFoundError');
 return {getFile:()=>files.get(name),createWritable(){
  const chunks=[];
  return new WritableStream({write(c){chunks.push(c)},close(){files.set(name,new Blob(chunks))}})
 }}
}};
const elements={};
globalThis.document={addEventListener(){},getElementById:id=>elements[id]??={checkValidity:()=>true,reportValidity:()=>true,children:[],prepend(){},replaceChildren(){}},createElement:()=>({})};
globalThis.location={hash:'#123',origin:'https://www.instagram.com'};
globalThis.chrome={scripting:{executeScript:async({func,args})=>[{result:await func(...(args||[]))}]}};
globalThis.showDirectoryPicker=()=>dir;
globalThis.setTimeout=f=>queueMicrotask(f);
let denied=false;
globalThis.fetch=async url=>{
 if(denied)return new Response(null,{status:429});
 if(url.startsWith('https:')){
   assert.ok(url.endsWith('/1080'));
   return new Response(mp4);
 }
 if(url.includes('max_id=abc'))return Response.json({items:[{media:{code:'end',media_type:2,video_versions}}]});
 return Response.json({items:[{media:{media_type:1}},{media:{code:'Test',media_type:8,carousel_media:[{media_type:1},{media_type:2,video_versions},{media_type:2,video_versions}]}}],more_available:true,next_max_id:'abc'});
};
let handle,listener,watch,permission='granted',reads=0;
dir.queryPermission=async()=>permission;
globalThis.indexedDB={open(){
 const req={result:{close(){},transaction(){
   const tx={objectStore:()=>({get:()=>({result:handle}),put:x=>({result:handle=x})})};
   queueMicrotask(()=>tx.oncomplete());return tx;
 }}};
 queueMicrotask(()=>req.onsuccess());return req;
}};
const data={},session={},changes=[];
function store(db,area){return {
 get:async()=>db,
 set:async patch=>{
  Object.assign(db,structuredClone(patch));
  const updates=Object.fromEntries(Object.entries(patch).map(([k,newValue])=>[k,{newValue}]));
  changes.forEach(fn=>fn(updates,area));
 }
}}
const ig={tab:{id:123,url:location.origin+'/'},frameId:0};
const page='chrome-extension://test/archive.html';
chrome.action={onClicked:{addListener(){}},setBadgeText:async()=>{}};
chrome.storage={local:store(data,'local'),session:store(session,'session'),onChanged:{addListener(fn){changes.push(fn)}}};
chrome.runtime={id:'test',getURL:()=>page,onMessage:{addListener(fn){listener=fn}},
 sendMessage:async msg=>listener(msg,msg.type==='visit'?ig:{url:page+'#123'},()=>{})};
let loaded,activated,logged=false;
const noop={addListener(){}};
chrome.tabs={onUpdated:{addListener(fn){loaded=fn}},onActivated:{addListener(fn){activated=fn}},onRemoved:noop,
 query:async()=>[ig.tab],get:async()=>ig.tab};
chrome.runtime.onInstalled=noop;
chrome.runtime.onStartup=noop;
const execute=chrome.scripting.executeScript;
chrome.scripting.executeScript=async arg=>{if(arg.args)reads++;return execute(arg)};
const settle=()=>new Promise(resolve=>setImmediate(resolve));
await import('./open.js');
await import('./archive.js');
await elements.folder.onclick();
elements.limit.value='1';
await elements.start.onclick();await settle();
assert.equal(files.size,1);
assert.deepEqual(Buffer.from(await files.get('IG-~Test_2.mp4').arrayBuffer()),mp4);
elements.limit.value='';
await elements.limit.oninput();
changes.pop(); // settings page closed
globalThis.MutationObserver=class{constructor(fn){watch=fn}observe(){}};
document.querySelector=q=>!logged && q.includes('password');
await import('./visit.js');
loaded(123,{status:'complete'},ig.tab);await settle();assert.equal(reads,1);
await chrome.storage.local.set({auto:true});await settle();assert.equal(reads,1);
logged=true;
async function visit(){activated({tabId:123});await settle()}
loaded(123,{status:'complete'},ig.tab);await settle();
assert.equal(files.size,3);assert.equal(session.state.added,2);
await chrome.storage.local.set({auto:false});await settle();
const off=reads;await visit();assert.equal(reads,off);
await chrome.storage.local.set({auto:true});await settle();assert.equal(reads,off+2);
await visit();assert.equal(session.state.skipped,3);assert.equal(session.state.added,0);
files.delete('IG-end_1.mp4');
await visit();assert.equal(session.state.added,1);
permission='prompt';await visit();assert.match(session.state.message,/Reconnect/);
permission='granted';await chrome.storage.local.set({blocked:false});
denied=true;
await visit();assert.match(session.state.message,/429/);
const before=reads;await visit();assert.equal(before,reads);
console.log('Manual cap, signed-out, toggle, blank, paging, dedup, missing file, permissions and rate limit passed');
await assert.rejects(save(dir,'broken',new Response(mp4,{headers:{'content-length':mp4.length+1}}),new AbortController().signal));
assert.equal(files.size,3);
console.log('Passed');
const abort=new AbortController();
abort.abort();
await assert.rejects(save(dir,'cancelled',new Response(mp4),abort.signal));
assert.equal(files.size,3);
console.log('Cancellation passed');
