import {OWNER_KEY,GUEST_KEY,DECOR,availableDecor,readStorage,defaultState,normalizeDecor,guestLink,remaining,tick,timerAction,care,setDecoration,levelFor,formatCountdown,safeStudyLink} from './companion-core.js';
import {RoomMusic,TRACKS} from './music.js';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const setText=(el,v)=>{if(el&&el.textContent!==String(v))el.textContent=String(v)};
const setVal=(el,v)=>{if(el&&document.activeElement!==el&&el.value!==String(v))el.value=String(v)};
const roomDoc=document.documentElement;
export function initImmersive(){
 const scene=$('.scene-card'),screenIcon=$('#immersive-enter'),screenButton=$('#screen-fullscreen-enter'),webButton=$('#web-fullscreen-enter'),exit=$('#immersive-exit'),note=$('#fullscreen-mode-note');if(!scene||!screenIcon||!exit)return;
 let immersed=false,native=false,prior=null,kind='off',seq=0;
 const siblings=[$('.top'),$('.panel'),$('.app footer')].filter(Boolean);
 function show(on){immersed=on;roomDoc.classList.toggle('immersive',on);roomDoc.dataset.immersive=on?'true':'false';for(const b of [screenIcon,screenButton])b?.setAttribute('aria-pressed',String(on&&kind==='screen'));webButton?.setAttribute('aria-pressed',String(on&&kind==='web'));exit.hidden=!on;siblings.forEach(e=>{if('inert'in e)e.inert=on;});if(!on&&note){note.hidden=true;note.textContent='';}}
 function fallback(){roomDoc.dataset.fullscreen='screen-fallback';if(note){note.textContent='屏幕全屏不可用，已改用网页全屏';note.hidden=false;}exit.title='退出网页回退全屏（Esc）';}
 async function close(){
  if(!immersed)return;seq++;show(false);kind='off';native=false;roomDoc.dataset.fullscreen='off';
  if(document.fullscreenElement===scene&&document.exitFullscreen){try{await document.exitFullscreen()}catch{}}
  (prior?.isConnected?prior:screenIcon).focus({preventScroll:true});
 }
 async function open(which){
  if(immersed||roomDoc.classList.contains('toy-open')||roomDoc.classList.contains('notebook-open'))return;const token=++seq;kind=which;prior=document.activeElement;native=false;show(true);exit.focus({preventScroll:true});
  if(which==='web'){roomDoc.dataset.fullscreen='web';exit.title='退出网页全屏（Esc）';return;} // Never call native Fullscreen API in the explicit webpage mode.
  roomDoc.dataset.fullscreen='screen-pending';exit.title='退出屏幕全屏（Esc）';
  if(!scene.requestFullscreen||!document.fullscreenEnabled){fallback();return;}
  try{await scene.requestFullscreen();if(immersed&&token===seq&&document.fullscreenElement===scene){native=true;roomDoc.dataset.fullscreen='native';}else if(document.fullscreenElement===scene){await document.exitFullscreen();}else if(immersed&&token===seq){fallback();}}
  catch{if(immersed&&token===seq)fallback();}
 }
 screenIcon.addEventListener('click',()=>open('screen'));screenButton?.addEventListener('click',()=>open('screen'));webButton?.addEventListener('click',()=>open('web'));exit.addEventListener('click',close);
 document.addEventListener('fullscreenchange',()=>{if(native&&document.fullscreenElement!==scene){native=false;if(immersed)close();}});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&immersed){e.preventDefault();close();return}if(roomDoc.classList.contains('toy-open')||roomDoc.classList.contains('notebook-open'))return;if(e.key.toLowerCase()==='f'&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!['INPUT','TEXTAREA','SELECT','BUTTON','A'].includes(e.target?.tagName)){e.preventDefault();if(immersed)close();else open(e.shiftKey?'web':'screen')}});
 show(false);roomDoc.dataset.fullscreen='off';
}
export function initCompanion(api){
 const guest=Boolean(api.guest),key=guest?GUEST_KEY:OWNER_KEY;roomDoc.dataset.visit=guest?'guest':'owner';
 let local=null,stored=true;try{local=window.localStorage;const test=key+'-probe';local.setItem(test,'1');local.removeItem(test)}catch{stored=false;local=null}
 let state=local?readStorage(local,key):defaultState(),activeTab=guest?'visit':'study',lastDecor='',generated=false,customSelected=false;
 if(!stored)setText($('#companion-badge'),'仅本次');
 function write(s){state=s;if(local)try{local.setItem(key,JSON.stringify(s))}catch{stored=false;local=null;setText($('#companion-badge'),'仅本次');}}
 function mutate(fn){const next=local?readStorage(local,key):state;const result=fn(next);write(next);render();return result;}
 function refresh(){if(local)state=readStorage(local,key);render();}
 const music=new RoomMusic(renderAudio);music.track=state.audio.track;music.setVolume(state.audio.volume);
 function renderAudio(s){const tr=TRACKS.find(t=>t.id===s.track)||TRACKS[0];setText($('#music-summary'),s.playing?'播放中':s.busy?'正在生成…':'未播放');setText($('#music-description'),tr.detail);setText($('#music-play'),s.playing?'暂停':s.busy?'准备中…':'播放');$('#music-play').disabled=s.busy;$('#music-play').setAttribute('aria-pressed',String(s.playing));setVal($('#music-track'),s.track);setVal($('#music-volume'),s.volume);setText($('#music-volume-value'),s.volume+'%');setText($('#music-status'),s.error||'');roomDoc.dataset.audio=s.playing?'playing':s.busy?'loading':'off';roomDoc.dataset.track=s.track;roomDoc.dataset.volume=String(s.volume);}
 $('#music-play').addEventListener('click',()=>music.playing?music.pause():music.play());
 $('#music-track').addEventListener('change',e=>{const id=e.target.value;mutate(s=>s.audio.track=id);music.select(id)});
 $('#music-volume').addEventListener('input',e=>{const n=Number(e.target.value);mutate(s=>s.audio.volume=n);music.setVolume(n);});
 window.addEventListener('pagehide',()=>music.stop());
 function tab(name){activeTab=guest?'visit':name;for(const b of $$('[data-companion-tab]')){const active=b.dataset.companionTab===activeTab;b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;}for(const p of ['study','growth','visit'])$('#pane-'+p).hidden=p!==activeTab;}
 for(const b of $$('[data-companion-tab]')){b.addEventListener('click',()=>tab(b.dataset.companionTab));b.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key)||guest)return;e.preventDefault();const order=['study','growth','visit'];const name=order[(order.indexOf(activeTab)+(e.key==='ArrowRight'?1:2))%3];tab(name);$('#tab-'+name).focus();});}
 if(guest){$('#tab-study').hidden=true;$('#tab-growth').hidden=true;$('#visit-owner').hidden=true;$('#visit-guest').hidden=false;setText($('#companion-title'),'欢迎来访');setText($('#companion-badge'),'访客 · 本机');}
 tab(activeTab);
 function event(result){
  if(guest)return;
  if(result==='focus-start')api.state('working');
  else if(result==='break-start'||result==='pause'||result==='reset')api.state('idle');
  else if(result==='focus-complete'){api.state('idle');api.message('这段陪学计时结束了，先休息一下吧。');$('#reflection-wrap')?.closest('details')?.setAttribute('open','');}
  else if(result==='break-complete'){api.message('休息计时结束，可以开始新的学习啦。');}
 }
 function doTimer(action){if(guest)return;const result=mutate(s=>timerAction(s,action,Date.now()));event(result);}
 function timerUpdate(){
  if(guest)return;
  if(state.timer.status==='running'&&remaining(state.timer)<=0){const result=mutate(s=>tick(s,Date.now()));event(result);}
  const t=state.timer;setText($('#timer-countdown'),formatCountdown(remaining(t)));
  roomDoc.dataset.studyPhase=t.mode+':'+t.status;
 }
 function renderTimer(){
  const t=state.timer,isIdle=t.status==='idle',isRunning=t.status==='running';
  setText($('#timer-status'),isRunning?(t.mode==='focus'?'专注中':'休息中'):t.status==='paused'?'计时暂停':t.mode==='focus'?'准备专注':'准备休息');
  setText($('#timer-start'),isRunning?'暂停计时':t.status==='paused'?'继续计时':t.mode==='focus'?'开始专注':'开始休息');
  $('#timer-reset').disabled=isIdle;
  $('#mode-focus').setAttribute('aria-pressed',String(t.mode==='focus'));$('#mode-break').setAttribute('aria-pressed',String(t.mode==='break'));
  for(const id of ['mode-focus','mode-break','focus-preset','focus-custom','break-minutes','study-goal'])$('#'+id).disabled=!isIdle;
  setVal($('#study-goal'),t.goal);setVal($('#study-link'),t.studyLink);$('#study-open').disabled=!safeStudyLink(t.studyLink);
  const preset=customSelected?'custom':t.focusMinutes===25||t.focusMinutes===50?String(t.focusMinutes):'custom';
  if(document.activeElement!==$('#focus-preset'))setVal($('#focus-preset'),preset);
  setVal($('#focus-custom'),t.focusMinutes);$('#focus-custom-wrap').hidden=$('#focus-preset').value!=='custom';setVal($('#break-minutes'),t.breakMinutes);
  const row=state.history.find(h=>h.id===t.lastCompletedId);$('#reflection-wrap').hidden=!row;
  if(row){setText($('#reflection-title'),'刚完成 '+row.minutes+' 分钟'+(row.goal?' · '+row.goal:''));setVal($('#study-reflection'),row.reflection);}
  const list=$('#study-history');list.replaceChildren();const headline=document.createElement('b');headline.textContent='本机记录 · '+state.focusCount+' 次 / '+state.focusMinutes+' 分钟';list.append(headline);
  for(const h of state.history.slice(0,3)){const p=document.createElement('p');p.textContent=(h.goal||'未命名学习')+' · '+h.minutes+' 分钟';list.append(p)}
  setText($('#growth-stats'),'已完成 '+state.focusCount+' 次陪学计时 · '+state.focusMinutes+' 分钟');
  setText($('#timer-countdown'),formatCountdown(remaining(t)));roomDoc.dataset.studyPhase=t.mode+':'+t.status;
 }
 $('#timer-start').addEventListener('click',()=>doTimer({type:state.timer.status==='running'?'pause':'start'}));
 $('#timer-reset').addEventListener('click',()=>doTimer({type:'reset'}));
 $('#mode-focus').addEventListener('click',()=>doTimer({type:'switch',mode:'focus'}));
 $('#mode-break').addEventListener('click',()=>doTimer({type:'switch',mode:'break'}));
 $('#focus-preset').addEventListener('change',e=>{const custom=e.target.value==='custom';customSelected=custom;$('#focus-custom-wrap').hidden=!custom;if(custom){$('#focus-custom').focus()}else doTimer({type:'configure',focusMinutes:Number(e.target.value)})});
 $('#focus-custom').addEventListener('change',e=>doTimer({type:'configure',focusMinutes:Number(e.target.value)}));
 $('#break-minutes').addEventListener('change',e=>doTimer({type:'configure',breakMinutes:Number(e.target.value)}));
 $('#study-goal').addEventListener('change',e=>doTimer({type:'configure',goal:e.target.value}));
 // The goal can be typed just before clicking Start: browser change fires first.
 $('#study-link').addEventListener('change',e=>{if(guest)return;mutate(s=>s.timer.studyLink=e.target.value.slice(0,300));});
 $('#study-open').addEventListener('click',()=>{const url=safeStudyLink($('#study-link').value);if(url)window.open(url,'_blank','noopener,noreferrer');});
 $('#reflection-save').addEventListener('click',()=>{doTimer({type:'reflection',id:state.timer.lastCompletedId,note:$('#study-reflection').value});setText($('#reflection-status'),'已在本机保存');});
 function renderGrowth(){
  const level=levelFor(state.xp);setText($('#growth-level'),level.name);setText($('#growth-xp'),state.xp);$('#growth-progress').max=level.next-level.start;$('#growth-progress').value=Math.max(0,state.xp-level.start);
  const allowed=availableDecor(state.xp);const list=$('#decor-list'),previousFocus=document.activeElement?.id;list.replaceChildren();
  for(const d of DECOR){const l=document.createElement('label'),inpt=document.createElement('input'),tx=document.createElement('span'),note=document.createElement('small');l.className='decor-item';inpt.type='checkbox';inpt.id='decor-'+d.id;inpt.checked=state.decor.includes(d.id);inpt.disabled=!allowed.includes(d.id);tx.textContent=d.name;note.textContent=inpt.disabled?d.xp+' 星光解锁':'可选房间装饰';inpt.addEventListener('change',()=>mutate(s=>setDecoration(s,d.id,inpt.checked)));l.append(inpt,tx,note);list.append(l);}
  if(previousFocus?.startsWith('decor-'))document.getElementById(previousFocus)?.focus({preventScroll:true});
  const chips=$('#achievements');chips.replaceChildren();for(const title of [state.careCount>0?'第一次互动':'',state.focusCount>0?'第一次专注':'',state.xp>=15?'悄悄长大':'',state.focusCount>=5?'专注五次':''].filter(Boolean)){const x=document.createElement('span');x.textContent='✓ '+title;chips.append(x)}
  roomDoc.dataset.xp=String(state.xp);roomDoc.dataset.focusCount=String(state.focusCount);
  const current=normalizeDecor(state.decor).join(',');if(current!==lastDecor){lastDecor=current;api.decor(state.decor);}
 }
 for(const b of $$('[data-care]'))b.addEventListener('click',()=>api.care(b.dataset.care));
 window.addEventListener('dot-care',e=>{if(!guest)mutate(s=>care(s,e.detail?.kind,Date.now()));});
 async function copy(value,input,status,done){try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(value);setText(status,done);return true}}catch{}if(input){input.focus();input.select();try{if(document.execCommand('copy')){setText(status,done);return true}}catch{}}setText(status,'请长按或选中文字手动复制。');return false;}
 function generateVisit(){if(guest)return;const link=guestLink(api.cosmetics(),$('#visit-style').checked);$('#visit-link').value=link;$('#visit-open').href=link;$('#visit-output').hidden=false;generated=true;setText($('#visit-status'),'链接仅含访客入口和所选外观选项。');}
 $('#visit-generate').addEventListener('click',generateVisit);$('#visit-style').addEventListener('change',()=>{if(generated)generateVisit()});
 $('#visit-copy').addEventListener('click',()=>copy($('#visit-link').value,$('#visit-link'),$('#visit-status'),'访客链接已复制。'));
 $('#guest-greet').addEventListener('click',()=>api.visitor());
 $('#postcard-save').addEventListener('click',()=>{mutate(s=>s.postcard=$('#guest-postcard').value.slice(0,400));setText($('#postcard-status'),'明信片已保存在本机，未发送给任何人。');});
 $('#postcard-copy').addEventListener('click',()=>copy($('#guest-postcard').value,$('#guest-postcard'),$('#postcard-status'),'文字已复制。没有自动发送。'));
 function render(){if(!guest){renderTimer();renderGrowth()}else setVal($('#guest-postcard'),state.postcard);}
 if(!guest){
  const end=mutate(s=>tick(s,Date.now()));event(end);
  if(state.timer.status==='running')event(state.timer.mode==='focus'?'focus-start':'break-start');
  setInterval(timerUpdate,250);document.addEventListener('visibilitychange',timerUpdate);
 }else render();
 window.addEventListener('storage',e=>{if(e.key===key){refresh();if(!guest)timerUpdate();}});
 renderAudio({track:music.track,volume:music.volume,playing:false,busy:false,error:''});
}
