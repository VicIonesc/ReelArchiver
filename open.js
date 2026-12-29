import {run} from './engine.js';
import {folder} from './folder.js';
let active;
const instagram='https://www.instagram.com/';
const recent=new Map();
function visit(tab,force=false){
  if(!tab?.url?.startsWith(instagram)||tab.status==='loading'||tab.discarded)return;
  if(/^\/(accounts\/(login|signup|onetap)|challenge|checkpoint)\b/.test(new URL(tab.url).pathname))return;
  if(!force && Date.now()-(recent.get(tab.id)||0)<2500)return;
  void begin(tab.id,true);
}
async function checkOpen(){
  const tabs=await chrome.tabs.query({url:instagram+'*'});
  visit(tabs.find(t=>t.active&&!t.discarded)||tabs.find(t=>!t.discarded),true);
}
chrome.tabs.onUpdated.addListener((id,change,tab)=>{
  if(change.status==='complete')visit(tab,true);
});
chrome.tabs.onActivated.addListener(({tabId})=>{
  chrome.tabs.get(tabId).then(tab=>visit(tab,true)).catch(()=>{});
});
chrome.tabs.onRemoved.addListener(id=>recent.delete(id));
chrome.runtime.onInstalled.addListener(checkOpen);
chrome.runtime.onStartup.addListener(checkOpen);

const local=chrome.storage.local;
const page=chrome.runtime.getURL('archive.html');
const publish=state=>chrome.storage.session.set({state});
chrome.action.onClicked.addListener(tab=>{
  chrome.tabs.create({url:page+'#'+(tab.url?.startsWith('https://www.instagram.com/')?tab.id:'')});
});
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area==='local' && changes.auto?.newValue===true)void checkOpen();
  if(area==='local' && changes.auto?.newValue===false && active?.auto)active.controller.abort();
});
async function begin(tabId,auto){
  if(active)return;
  const controller=new AbortController();
  active={controller,auto};
  const state={running:true,auto,log:[],message:'Checking folder access…'};
  let heartbeat,started=false;
  try{
    const prefs=await local.get(['auto','quality','limit','blocked']);
    if(auto && (!prefs.auto||prefs.blocked))return;
    if(auto){
      const [check]=await chrome.scripting.executeScript({target:{tabId},func:()=>{
        return location.origin==='https://www.instagram.com' &&
          !document.querySelector('input[name="password"],a[href^="/accounts/login"],form[action*="/accounts/login"]');
      }}).catch(()=>[]);
      if(!check?.result || controller.signal.aborted)return;
      recent.set(tabId,Date.now());
    }
    started=true;
    heartbeat=setInterval(()=>chrome.runtime.getPlatformInfo(),20000);
    await publish(state);
    await chrome.action.setBadgeText({text:'…'});
    const dir=await folder();
    if(!dir || await dir.queryPermission({mode:'readwrite'})!=='granted')
      throw Error('Reconnect your backup folder to continue.');
    if(!tabId)throw Error('Open ReelArchiver from a signed-in Instagram tab.');
    await run({dir,tabId,limit:Number(prefs.limit)||Infinity,quality:prefs.quality||'best',signal:controller.signal,state,publish});
    await local.set({blocked:false});
    await chrome.action.setBadgeText({text:state.failed||state.unavailable?'!':''});
  }catch(e){
    state.message=controller.signal.aborted?'Stopped. Completed videos are safe.':'Backup paused · '+e.message;
    if(!controller.signal.aborted && !/Reconnect your backup folder|Sign in to Instagram|Could not read Saved|No tab with id|Frame .*removed|tab was closed/i.test(e.message))await local.set({blocked:true});
    await chrome.action.setBadgeText({text:controller.signal.aborted?'':'!'});
  }finally{
    clearInterval(heartbeat);
    active=null;
    if(started){
      state.running=false;
      state.time=Date.now();
      await Promise.all([publish(state),local.set({last:{...state,log:[]}})]);
    }
  }
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(msg.type==='visit' && sender.tab?.url?.startsWith('https://www.instagram.com/') && sender.frameId===0){
    visit(sender.tab);
  }
  if(sender.url?.split('#')[0]!==page)return;
  if(msg.type==='start')void begin(msg.tabId,false);
  if(msg.type==='stop')active?.controller.abort();
  if(msg.type==='running')reply(!!active);
});
