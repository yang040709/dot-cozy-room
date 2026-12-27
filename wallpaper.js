// A passive room display, not a system wallpaper or background application.
export function initWallpaper({onMode,suspend,restore}){
 const root=document.documentElement,stage=document.querySelector('.scene-card'),layer=document.querySelector('#wallpaper-layer'),exit=layer.querySelector('button'),awake=document.querySelector('#wallpaper-awake');
 let active=false,saved=null,timer=0,lock=null,wantNative=false,seq=0,navKey=null,leaving=false;
 awake.disabled=!navigator.wakeLock;const keep=async n=>{if(!active||!awake.checked||document.hidden||!navigator.wakeLock||lock)return;try{const l=await navigator.wakeLock.request('screen');if(n!==seq||!active||document.hidden){await l.release();return}lock=l;l.addEventListener('release',()=>{if(lock===l)lock=null},{once:true})}catch{}};
 function nativeExit(){if(wantNative&&document.fullscreenElement!==stage){wantNative=false;end()}}
 function reveal(){if(!active)return;layer.classList.add('show-exit');clearTimeout(timer);timer=setTimeout(()=>layer.classList.remove('show-exit'),2200)}
 function finish(){clearTimeout(timer);layer.classList.remove('show-exit');layer.hidden=true;root.classList.remove('wallpaper-mode');root.dataset.wallpaper='off';onMode?.(false);restore(saved);saved=null;leaving=false;}
 function end(fromHistory=false){if(!active||leaving)return;leaving=true;active=false;seq++;if(lock){lock.release().catch(()=>{});lock=null}const exitNative=wantNative&&document.fullscreenElement===stage;wantNative=false; if(!fromHistory&&navKey&&history.state?.roomWallpaper===navKey){history.back();} navKey=null;if(exitNative&&document.exitFullscreen){document.exitFullscreen().catch(()=>{}).finally(finish)}else finish();}
 async function enter(){if(active||leaving||root.matches('.immersive,.notebook-open,.object-open'))return;const n=++seq;saved=suspend();active=true;root.classList.add('wallpaper-mode');root.dataset.wallpaper='viewport';layer.hidden=false; layer.tabIndex=-1;layer.focus({preventScroll:true});onMode?.(true);
  try{navKey=Date.now().toString(36)+String(n);history.pushState({...history.state,roomWallpaper:navKey},'',location.href);}catch{navKey=null;}
  if(awake.checked)void keep(n);if(stage.requestFullscreen&&document.fullscreenEnabled){try{await stage.requestFullscreen();if(active&&n===seq&&document.fullscreenElement===stage){wantNative=true;root.dataset.wallpaper='native'}else if(document.fullscreenElement===stage){await document.exitFullscreen()}}catch{}}
 }
 document.querySelector('#wallpaper-enter').addEventListener('click',enter);document.querySelector('#wallpaper-quick').addEventListener('click',enter);exit.addEventListener('click',()=>end());layer.addEventListener('pointermove',reveal);layer.addEventListener('pointerdown',reveal);document.addEventListener('fullscreenchange',nativeExit);
 window.addEventListener('popstate',()=>{if(active&&history.state?.roomWallpaper!==navKey)end(true)});
 window.addEventListener('keydown',e=>{if(!active)return;if(e.key==='Escape'||e.key==='Backspace'){e.preventDefault();e.stopImmediatePropagation();end();return}if(e.key==='Tab'){e.preventDefault();e.stopImmediatePropagation();reveal();exit.focus({preventScroll:true});return}if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopImmediatePropagation();if(document.activeElement===exit)end();else reveal();return}if(!e.ctrlKey&&!e.metaKey&&!e.altKey){e.stopImmediatePropagation();e.preventDefault();}},true);
 document.addEventListener('visibilitychange',()=>{if(active){if(document.hidden&&lock){lock.release().catch(()=>{});lock=null}else if(!document.hidden)void keep(seq)}});
 window.addEventListener('pagehide',()=>{if(lock){lock.release().catch(()=>{});lock=null}});root.dataset.wallpaper='off';
}
