// Lazy, local workshop. The room itself is paused while a separate toy is open.
const loaders={sticker:()=>import('./toy-sticker.js'),shadow:()=>import('./toy-shadow.js'),echo:()=>import('./toy-echo.js')};
const names={sticker:'贴纸工坊',shadow:'影子谜',echo:'分身接力'};
export function initToyWorkshop(api){
 const dialog=document.querySelector('#toys-dialog'),entry=document.querySelector('#toys-open'),close=document.querySelector('#toys-close'),target=document.querySelector('#toy-mount'),notice=document.querySelector('#toy-notice');if(!dialog||!entry)return;
 const tabs=[...dialog.querySelectorAll('[data-toy]')];let selected='sticker',dispose=null,open=false,seq=0;
 function release(){seq++;if(typeof dispose==='function'){try{dispose()}catch(e){console.warn('Toy cleanup',e)}}dispose=null;target.replaceChildren();}
 async function select(id){
  if(!open||!loaders[id])return;release();selected=id;const token=seq;
  for(const b of tabs){const yes=b.dataset.toy===id;b.setAttribute('aria-selected',String(yes));b.tabIndex=yes?0:-1;}
  document.documentElement.dataset.toy=id;document.documentElement.dataset.toyReady='loading';target.setAttribute('aria-label',names[id]);notice.textContent='';const l=document.createElement('p');l.className='mini-note';l.textContent='正在开启 '+names[id]+'…';target.append(l);
  try{const mod=await loaders[id]();if(!open||seq!==token)return;target.replaceChildren();
   dispose=mod.mount(target,{renderSticker:api.renderSticker,onComplete:x=>{if(x?.toy==='shadow')notice.textContent='完成 '+x.title+'，漂亮的影子！';}});
   document.documentElement.dataset.toyReady='true';
  }catch(e){if(!open||seq!==token)return;target.replaceChildren();const p=document.createElement('p');p.className='mini-note';p.textContent='这个玩具暂时无法打开：'+(e?.message||'请重试');const retry=document.createElement('button');retry.type='button';retry.className='action-secondary';retry.textContent='重试';retry.onclick=()=>select(id);target.append(p,retry);document.documentElement.dataset.toyReady='error';}
 }
 function show(){
  if(open)return;open=true;document.documentElement.classList.add('toy-open');api.onMode?.(true);
  try{dialog.showModal()}catch{dialog.setAttribute('open','');dialog.classList.add('toy-fallback');}
  close.focus({preventScroll:true});void select(selected);
 }
 function finish(){
  if(!open)return;open=false;release();dialog.classList.remove('toy-fallback');dialog.removeAttribute('open');document.documentElement.classList.remove('toy-open');document.documentElement.dataset.toy='closed';document.documentElement.dataset.toyReady='false';api.onMode?.(false);entry.focus({preventScroll:true});
 }
 function dismiss(){if(!open)return;try{if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');}catch{}finish();}
 entry.addEventListener('click',show);close.addEventListener('click',dismiss);dialog.addEventListener('close',finish);dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
 document.addEventListener('keydown',e=>{if(open&&e.key==='Escape'){e.preventDefault();dismiss()}});
 for(const b of tabs){b.addEventListener('click',()=>select(b.dataset.toy));b.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();const i=tabs.indexOf(b),next=tabs[(i+(e.key==='ArrowRight'?1:tabs.length-1))%tabs.length];select(next.dataset.toy);next.focus();}})}
 document.documentElement.dataset.toy='closed';document.documentElement.dataset.toyReady='false';
}
