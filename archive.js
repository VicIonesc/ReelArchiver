import {folder} from './folder.js';
const el=id=>document.getElementById(id);
const tabId=Number(location.hash.slice(1));
const local=chrome.storage.local;
const mode={mode:'readwrite'};
let dir,ready=false,busy=false,blocked=false;
function controls(){
  for(const id of ['folder','quality','limit'])el(id).disabled=busy;
  el('start').disabled=busy||!tabId||!ready;
  el('stop').disabled=!busy;
  el('path').textContent=dir?.name||'Choose a folder';
  el('choose').textContent=dir?(ready?'Change':'Reconnect'):'Browse';
}
function render(s){
  busy=!!s?.running;
  controls();
  el('status').textContent=(s?.auto?'Automatic backup · ':'')+(s?.message||'Ready to back up.');
  if(!busy && blocked)el('status').textContent+=' Check Instagram, then start a manual backup to resume.';
  if(!busy && !ready)el('status').textContent=dir?'Reconnect your folder to resume backups.':'Choose a folder to begin.';
  if(!busy && !tabId && !s)el('status').textContent='Open ReelArchiver from a signed-in Instagram tab.';
  el('counts').textContent=s?.added==null?'':(s.time?new Date(s.time).toLocaleString()+' · ':'')+
    s.added+' saved · '+s.skipped+' already here · '+s.failed+' failed · '+s.unavailable+' unavailable';
  el('log').replaceChildren(...(s?.log||[]).map(line=>{
    const li=document.createElement('li');
    li.textContent=line;return li;
  }));
}
async function pick(){
  if(!dir || ready || await dir.requestPermission(mode)!=='granted'){
    const selected=await showDirectoryPicker({mode:'readwrite',id:'reelkeep'});
    await folder(selected);
    dir=selected;
  }
  ready=await dir.queryPermission(mode)==='granted';
  await local.set({blocked:false});
  await chrome.action.setBadgeText({text:''});
  render(null);
}
const prefs=await local.get(['auto','quality','limit','last','blocked']);
blocked=!!prefs.blocked;
el('quality').value=prefs.quality||'best';
el('limit').value=prefs.limit||'';
el('auto').checked=!!prefs.auto;
dir=await folder();
ready=!!dir && await dir.queryPermission(mode)==='granted';
const {state}=await chrome.storage.session.get('state');
if(state?.running && !await chrome.runtime.sendMessage({type:'running'})){
  state.running=false;
  state.message='Interrupted. Start again to check for missing files.';
}
render(state||prefs.last);
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area==='session' && changes.state)render(changes.state.newValue);
  if(area==='local' && changes.blocked)blocked=changes.blocked.newValue;
  if(area==='local' && changes.auto)el('auto').checked=changes.auto.newValue;
});
function error(e){
  if(e.name!=='AbortError')el('status').textContent=e.message;
}
el('folder').onclick=()=>pick().catch(error);
function settings(){
  return local.set({quality:el('quality').value,limit:el('limit').value});
}
el('quality').onchange=settings;
el('limit').oninput=()=>{if(el('limit').checkValidity())void settings()};
el('auto').onchange=async()=>{
  const auto=el('auto').checked;
  try{
    if(auto && !ready)await pick();
    if(auto && !el('limit').reportValidity()){el('auto').checked=false;return}
    await local.set({auto});
    if(!busy && !blocked)el('status').textContent=auto?'Automatic backup is on. Checking for an open Instagram tab.':'Automatic backup is off.';
  }catch(e){el('auto').checked=false;error(e)}
};
el('start').onclick=async()=>{
  if(!el('limit').reportValidity())return;
  await settings();
  await chrome.runtime.sendMessage({type:'start',tabId});
};
el('stop').onclick=()=>chrome.runtime.sendMessage({type:'stop'});

// Reconcile suspended settings tabs and folder access without a page reload.
document.addEventListener('visibilitychange',async()=>{
  if(document.hidden)return;
  dir=await folder();
  ready=!!dir && await dir.queryPermission(mode)==='granted';
  const {state}=await chrome.storage.session.get('state');
  if(state)render(state);
  else controls();
});
