// Catch sign-in transitions on pages that don't reload after login.
(()=>{
  let signedIn=false,timer;
  function check(){
    if(!chrome.runtime.id){watch.disconnect();return}
    const now=!!document.querySelector('a[href^="/direct/"],a[href="/accounts/edit/"],a[href="/accounts/activity/"],a[href^="/your_activity/"]')
      && !document.querySelector('input[name="password"],a[href^="/accounts/login"]');
    if(now && !signedIn && !document.hidden)chrome.runtime.sendMessage({type:'visit'}).catch(()=>{});
    signedIn=now;
  }
  const watch=new MutationObserver(()=>{
    if(!timer)timer=setTimeout(()=>{timer=null;check()},1000);
  });
  watch.observe(document.documentElement,{childList:true,subtree:true});
  check();
})();
