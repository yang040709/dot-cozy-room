/* Point & Play — offline, dependency-free room object surfaces.
 * The host owns the <dialog>, its accessible name, outer close control and
 * focus return. Call dispose() from every dismissal path before unmounting.
 */
const TALES=[
 ['late-window','窗边的第四道光','散文','teal','窗边',[
 '点点在纸上画了三条竖线，代表清晨照进来的三道光。它把纸放在桌角，打算第二天看看太阳是不是还会照在同样的地方。',
 '午后再来，线还在，光却早已绕到了杯底。杯柄弯弯地投下一个小岛。点点没有擦掉早晨的线，只拿铅笔在旁边又添了一个圆。']],
 ['paper-key','纸做的钥匙','短篇','clay','纸艺',[
 '旧本子的夹层里藏着一把纸钥匙，没有齿口，也开不了锁。点点把它塞进抽屉缝里试了试，纸尖软软地弯了。它笑起来，把钥匙摊平。',
 '后来每次读到舍不得合上的一页，点点就把钥匙放进去。下次打开时，那天中断的故事还在等它。一把打不开抽屉的钥匙，竟然找到了自己的门。']],
 ['rain-index','雨声索引','观察札记','navy','声响',[
 '第一种雨声敲在铁皮上，短短两下就滑走了。第二种落进花盆的泥土，几乎听不见。第三种藏在书页里，是窗边的人给刚才两种雨配上的字。',
 '雨停了，纸上只剩三行小字。点点从头默读了一遍，屋檐似乎又响了三秒。它在末尾加了一个空行，给下一场雨留位置。']],
 ['sleepy-map','午睡地图','小故事','gold','地图',[
 '猫把折起来的毯子当作一座山，在最高处安了家。点点把书当路标，沿着床边画出一条弯路，尽量不打扰山顶的居民。',
 '过了一会儿，山顶露出一只耳朵。点点低头把地图上的一个小点改成两个：原来山上的居民愿意和路过的人一起晒太阳。']],
 ['thread-light','线头与灯','手作笔记','mauve','针线',[
 '窗帘边上垂着一小段线头。点点原想把它藏起来，却看见白灯亮起时，细线在墙上画了一道长长的弧。',
 '它用透明小夹子把线固定好，留下刚好能晃动的一截。下雨天窗户没有影子，打开那盏灯，墙上仍有一支细细的钟摆。']],
 ['slow-letter','寄给星期天','书信','olive','信件',[
 '星期天你好：我没有特别要紧的事情。书刚刚读到半页，茶已经放凉，桌角的夹子从早晨起就一直没有掉下来。这些小事好像也可以告诉你。',
 '点点写到这里停了笔。信封没有地址，它就把信夹进书架最上面那本书。下一个星期天再打开，也许收信的人恰好就是自己。']]
];
export const OBJECT_BOOKS=Object.freeze(TALES.map(([id,title,genre,color])=>Object.freeze({id,title,genre,color})));
const ITEMS=[
 ['key','备用钥匙','key','brass'],['tape','纸胶带','tape','rose'],['clip','长尾夹','clip','olive'],
 ['pencil','短铅笔','pen','gold'],['ruler','小木尺','ruler','clay'],['card','空白卡片','card','teal']
];
const VECTORS={
 moon:'<path d="M17 4a8 8 0 1 0 3 13A9 9 0 0 1 17 4z"/>',
 clock:'<circle cx="12" cy="13" r="8"/><path d="M9 2h6m-3 3v2m0 3v4l3 2"/>',
 notebook:'<path d="M5 4h13a1 1 0 0 1 1 1v15H6a2 2 0 0 1-2-2V6a2 2 0 0 1 1-2zm3 0v16m3-12h5m-5 4h4"/>',
 list:'<path d="m3 7 2 2 3-4m3 2h10M3 15l2 2 3-4m3 2h10"/>',
 key:'<circle cx="8" cy="9" r="4"/><path d="m11 12 8 8m-4-4 3-3m-1 5 3-3"/>',
 tape:'<ellipse cx="12" cy="9" rx="8" ry="5"/><ellipse cx="12" cy="9" rx="3" ry="2"/><path d="M4 9v5c0 3 5 5 9 4l7 1-1-5"/>',
 clip:'<path d="m5 13 10-9a3 3 0 0 1 4 4L8 19a4 4 0 0 1-5-6l9-9m4 3-9 9"/>',
 pen:'<path d="m4 16 12-12 4 4L8 20l-5 1zm10-10 4 4M5 15l4 4"/>',
 ruler:'<path d="m3 14 12-12 7 7-12 12zM7 11l3 3m0-6 2 2m1-5 3 3"/>',
 card:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',
 done:'<path d="m5 12 4 4L19 6"/>',back:'<path d="m14 5-7 7 7 7"/>',
 cross:'<path d="m7 7 10 10M17 7 7 17"/>',box:'<path d="m3 9 3-5h12l3 5v10H3zM3 9h6l1 3h4l1-3h6"/>'
};
function svg(k){const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('fill','none');s.setAttribute('stroke','currentColor');s.setAttribute('stroke-width','1.65');s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');s.setAttribute('aria-hidden','true');s.innerHTML=VECTORS[k]||'';return s;}
function el(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;}
function button(cls,label,icon){const b=el('button',cls);b.type='button';if(icon)b.append(svg(icon));if(label)b.append(el('span','',label));return b;}
const buffers={owner:new Map(),guest:new Map()};
function storage(kind,guest){const key='diandian.room.v7.'+kind, mem=guest?buffers.guest:buffers.owner;
 let transient=!!guest;
 return {load(){if(mem.has(key))return JSON.parse(mem.get(key));if(guest)return null;try{return JSON.parse(window.localStorage.getItem(key))}catch{transient=true;return null;}},
 save(data){const raw=JSON.stringify(data);mem.set(key,raw);if(guest)return;try{window.localStorage.setItem(key,raw);transient=false}catch{transient=true;}},
 note(){return guest?'访客临时体验 · 刷新后清空':transient?'存储不可用 · 本次打开期间保留':'仅保存在当前浏览器'}};
}
function children(root,...nodes){root.replaceChildren(...nodes);}
function note(parent,s){const p=el('small','oe-note',s);parent.append(p);return p;}
function safeFocus(n){if(n?.isConnected&&!n.disabled){try{n.focus({preventScroll:true})}catch{n.focus()}}}
export function mountObjectExtra(container,kind,api={}){
 if(!container||!['desktop','drawer','bookshelf'].includes(kind))throw new TypeError('Unknown room object');
 const guest=api.guest===true, section=el('section','oe oe-'+kind);section.dataset.objectExtra=kind;
 const alive=el('span','oe-vh');alive.setAttribute('role','status');alive.setAttribute('aria-live','polite');
 const content=el('div','oe-surface');section.append(content,alive);container.append(section);
 let disposed=false,drawerOpen=false,tick=null,gameSession=null,gameVersion=0;
 const stopGame=()=>{++gameVersion;gameSession?.dispose();gameSession=null;};
 const announce=s=>{alive.textContent=s};
 const clean=()=>{if(tick!==null){clearInterval(tick);tick=null}};
 const exit=()=>{if(api.close)api.close();else dispose()};
 function dispose(){if(disposed)return;disposed=true;stopGame();clean();if(drawerOpen){drawerOpen=false;api.onDrawer?.(false)}section.remove();}
 const header=(a,b)=>{const h=el('div','oe-kicker');h.append(el('span','',a),el('span','',b));return h};
 if(kind==='desktop'){
  const db=storage('tasks',guest),raw=db.load();let seq=0;
  let tasks=Array.isArray(raw)?raw.filter(r=>r&&typeof r.label==='string'&&r.label.trim()).slice(0,40).map(r=>({id:++seq,label:r.label.slice(0,96),done:r.done===true})):[];
  let active=null,minimized=false,maximized=false,filter='all',editing=0,launcherOpen=false,clockOpen=false;
  const apps=['list','focus','notebook','mines','2048'];
  const iconPaths={
   mines:'<path d="M3 19h18M6 18V5l11 3-11 4" stroke="#2f6762" stroke-width="1.6" fill="none"/><path d="m7 6 8 2-8 3" fill="#ffa16d" stroke="none"/>',
   '2048':'<rect x="3" y="3" width="18" height="18" rx="4" stroke="#af6b39" stroke-width="1.4" fill="#ffda9c"/><path d="M7 9c1-3 6-2 5 1-.2 1-1.7 2.6-4.6 5h5m1.5-4h4m-2-2v4" stroke="#77472d" stroke-width="1.6" fill="none"/>',
   list:'<path d="M7 6.5h11M7 12h11M7 17.5h11" stroke="#526b53" stroke-width="1.65"/><path d="m3 6.3 1.3 1.3 2.1-2.6m-3.4 6.8 1.3 1.3 2.1-2.6m-3.4 6.8 1.3 1.3 2.1-2.6" stroke="#c79842" stroke-width="1.35"/>',
   focus:'<circle cx="12" cy="13" r="7.1" fill="#fff3d8" stroke="#9c6538" stroke-width="1.25"/><path d="M9 3h6m-3 1v2m0 2.8V13l2.6 1.8" stroke="#9c6538" stroke-width="1.55"/>',
   notebook:'<rect x="5.5" y="4" width="13" height="16" rx="1.5" fill="#fcf2dc" stroke="#87694e" stroke-width="1.2"/><path d="M8.7 4v16m2.6-11h4.8m-4.8 3.3h4.8m-4.8 3.3h3.2" stroke="#b58c68" stroke-width="1.2"/><path d="M4 8h3m-3 4h3m-3 4h3" stroke="#594d3b" stroke-width="1.4"/>',
   home:'<path d="m3.2 11.7 8.8-7.3 8.8 7.3V19a1.4 1.4 0 0 1-1.4 1.4h-4.6v-5.8H9.2v5.8H4.6A1.4 1.4 0 0 1 3.2 19z" fill="#f7eee2" stroke="#61756a" stroke-width="1.4"/>',
   start:'<path d="M12 4c4.8 0 7.5 3.2 7.5 8.6 0 3.9-2.4 6.4-7.5 6.4S4.5 16.5 4.5 12.6C4.5 7.2 7.2 4 12 4Z" fill="#fef1dd" stroke="#8a7860" stroke-width="1.15"/><ellipse cx="9.6" cy="12" rx="1" ry="1.45" fill="#675746" stroke="none"/><ellipse cx="14.4" cy="12" rx="1" ry="1.45" fill="#675746" stroke="none"/>'
  };
  function tile(key){const outer=el('span','ddesk-icon ddesk-icon-'+key);const s=svg('');s.innerHTML=iconPaths[key]||'';outer.append(s);return outer;}
  const labels={list:'任务清单',focus:'陪学钟',notebook:'纸笔记',mines:'林地扫雷','2048':'灯火 2048'};
  const aliases={list:'TO DO',focus:'FOCUS',notebook:'JOURNAL'};
  const screen=el('div','ddesk');
  const wallpaper=el('div','ddesk-bg');wallpaper.setAttribute('aria-hidden','true');
  wallpaper.innerHTML=`<svg viewBox="0 0 1500 960" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs>
  <linearGradient id="ddbg" x2=".98" y2="1"><stop stop-color="#eee6d8"/><stop offset=".49" stop-color="#d3dbc9"/><stop offset="1" stop-color="#9caf9c"/></linearGradient>
  <linearGradient id="ddarch" x1=".18" y1=".12" x2=".91" y2=".99"><stop stop-color="#f9edce"/><stop offset=".48" stop-color="#f3cba6"/><stop offset="1" stop-color="#c99474"/></linearGradient>
  <linearGradient id="ddglass" x1=".1" y1="0" x2=".88" y2="1"><stop stop-color="#f6eede"/><stop offset=".54" stop-color="#d7e1d6"/><stop offset="1" stop-color="#a9bdb0"/></linearGradient>
  <linearGradient id="ddfold" x1=".3" y1=".16" x2=".9" y2=".99"><stop stop-color="#fce9cb"/><stop offset=".41" stop-color="#e9c6aa"/><stop offset=".72" stop-color="#ddab91"/><stop offset="1" stop-color="#bf876e"/></linearGradient>
  <linearGradient id="ddleaf" x1=".15" y1=".02" x2=".91" y2=".98"><stop stop-color="#dce2ca"/><stop offset=".40" stop-color="#abba9c"/><stop offset=".72" stop-color="#8ca085"/><stop offset="1" stop-color="#617c6b"/></linearGradient>
  <linearGradient id="ddgreen" x1="0" y1=".15" x2="1" y2=".78"><stop stop-color="#a9bca7"/><stop offset=".37" stop-color="#92aa9a"/><stop offset=".74" stop-color="#718c78"/><stop offset="1" stop-color="#506d65"/></linearGradient>
  <linearGradient id="ddridge" x1=".04" y1=".22" x2=".93" y2=".92"><stop stop-color="#edf0d3"/><stop offset=".25" stop-color="#d3d9b8"/><stop offset="1" stop-color="#829b83"/></linearGradient>
  <radialGradient id="ddsun"><stop stop-color="#fff6dd"/><stop offset=".65" stop-color="#fce2ae"/><stop offset="1" stop-color="#e4ac7c"/></radialGradient>
  <radialGradient id="ddglow" cx=".2" cy=".05" r=".88"><stop stop-color="#fff9e9" stop-opacity=".95"/><stop offset="1" stop-color="#fff2c8" stop-opacity="0"/></radialGradient>
  <filter id="dds"><feDropShadow dx="10" dy="20" stdDeviation="23" flood-color="#334f43" flood-opacity=".21"/></filter>
  <filter id="ddss"><feDropShadow dx="6" dy="11" stdDeviation="9" flood-color="#4f6857" flood-opacity=".19"/></filter>
  <filter id="ddgrain"><feTurbulence type="fractalNoise" baseFrequency=".71" numOctaves="3" stitchTiles="stitch"/></filter>
  <clipPath id="ddarchclip"><path d="M763 556V313C763 167 872 53 1010 53s247 114 247 260v243z"/></clipPath>
  </defs>
  <rect width="1500" height="960" fill="url(#ddbg)"/><rect width="1500" height="960" fill="url(#ddglow)"/>
  <path d="M-166 780C112 751 254 470 440 266 599 91 756 17 971 24c219 7 405 105 639 82v1110H-166z" fill="#e6e4d0" opacity=".55"/>
  <g filter="url(#dds)"><path d="M728 573V313C728 148 852 19 1010 19s282 129 282 294v260z" fill="#e4cdb4"/><path d="M743 568V313C743 156 863 35 1010 35s266 121 266 278v255z" fill="url(#ddarch)"/><path d="M763 556V313C763 167 872 53 1010 53s247 114 247 260v243z" fill="url(#ddglass)"/></g>
  <g clip-path="url(#ddarchclip)"><circle cx="1084" cy="209" r="81" fill="url(#ddsun)"/><path d="M722 536c103-81 157-207 283-210 94-3 164 91 279 47v230H721z" fill="#adc6b6"/><path d="M734 563c148-49 250-156 348-117 69 28 132 38 195-9v190H734z" fill="#84a698"/><path d="M732 588c151-71 280-43 392-110 52-31 100-39 174-21v152z" fill="#64877a"/></g>
  <g filter="url(#dds)"><path d="M-95 695C87 532 280 562 437 408c94-92 185-157 289-117 151 59 180 256 346 278 131 18 220-115 530-4v480H-100z" fill="url(#ddfold)"/><path d="M-95 720C90 556 286 584 446 431c98-93 183-151 281-111 149 60 176 253 343 275 139 18 238-109 531 5" stroke="#ffe9cc" stroke-opacity=".74" stroke-width="3" fill="none"/></g>
  <g filter="url(#dds)"><path d="M-90 1040V796c233-63 302-212 487-219 150-6 217 124 370 139 270 26 372-240 834-94v418z" fill="url(#ddleaf)"/><path d="M-90 796c233-63 302-212 487-219 150-6 217 124 370 139 270 26 372-240 834-94" fill="none" stroke="#e7ecd2" stroke-opacity=".7" stroke-width="3"/></g>
  <g filter="url(#ddss)"><path d="M-35 980V914c173-52 277-254 448-212 133 33 173 177 354 157 227-25 332-187 769-89v210z" fill="url(#ddridge)"/><path d="M-35 914c173-52 277-254 448-212 133 33 173 177 354 157 227-25 332-187 769-89" stroke="#f1e9c9" stroke-opacity=".5" stroke-width="2" fill="none"/></g>
  <g filter="url(#ddss)"><path d="M300 980c232-6 331-108 473-119 167-13 211 56 380 21 149-31 215-99 433-72v170z" fill="url(#ddgreen)"/></g>
  <rect width="1500" height="960" opacity=".042" filter="url(#ddgrain)" style="mix-blend-mode:multiply"/>
  </svg>`;
  const top=el('div','ddesk-top');const brand=button('ddesk-brand','点点桌面');brand.prepend(tile('start'));brand.setAttribute('aria-label','打开应用菜单');brand.setAttribute('aria-expanded','false');
  const deskMode=el('span','ddesk-mode',guest?'访客 · 临时桌面':'个人空间 · 本机');
  const system=el('div','ddesk-system'),local=el('span','ddesk-local','本地');local.title='仅本机模拟，不连接真实电脑';
  const timeBtn=button('ddesk-time',''),timeText=el('span',''),dateText=el('span','');timeBtn.append(dateText,timeText);timeBtn.setAttribute('aria-label','显示日历');timeBtn.setAttribute('aria-expanded','false');
  system.append(local,timeBtn);top.append(brand,deskMode,system);
  const desktopIcons=el('nav','ddesk-desktopicons');desktopIcons.setAttribute('aria-label','桌面应用');
  const iconButtons={};
  function appButton(kind,style){const b=button(style,'');b.append(tile(kind),el('span','ddesk-applabel',labels[kind]));b.title=labels[kind];b.setAttribute('aria-label',style==='ddesk-dockapp'?'任务栏：'+labels[kind]:labels[kind]);b.onclick=()=>openApp(kind);return b;}
  for(const key of apps){const b=appButton(key,'ddesk-desktopicon');iconButtons[key]=b;desktopIcons.append(b);}
  const area=el('div','ddesk-workspace');
  const widget=el('div','ddesk-widget');const widgetTop=el('div','ddesk-widget-top'),week=el('span',''),widgetDay=el('span','ddesk-day'),widgetMonth=el('span','ddesk-month');widgetTop.append(widgetDay,el('div','', '' ));widgetTop.lastChild.append(week,widgetMonth);const widgetStatus=el('div','ddesk-widget-status'),widgetProgress=el('span','ddesk-progress'),widgetText=el('span','');widgetProgress.append(el('i',''));widgetStatus.append(widgetProgress,widgetText);widget.append(widgetTop,widgetStatus);
  const windowEl=el('section','ddesk-window');windowEl.hidden=true;windowEl.setAttribute('aria-label','应用窗口');
  const dock=el('nav','ddesk-dock');dock.setAttribute('aria-label','任务栏');
  const dockStart=button('ddesk-dock-start','');dockStart.append(tile('start'));dockStart.setAttribute('aria-label','应用启动器');dockStart.setAttribute('aria-expanded','false');dockStart.title='应用启动器';
  dock.append(dockStart,el('span','ddesk-separator'));
  const dockButtons={};for(const key of apps){const b=appButton(key,'ddesk-dockapp');b.onclick=()=>{if(active===key&&!minimized){minimizeApp()}else openApp(key)};dockButtons[key]=b;dock.append(b);}
  const home=button('ddesk-dock-home','');home.append(tile('home'));home.setAttribute('aria-label','回到房间');home.title='回到房间';home.onclick=exit;dock.append(el('span','ddesk-separator'),home);
  const popovers=el('div','ddesk-popovers');
  screen.append(wallpaper,top,desktopIcons,area,widget,dock,popovers);area.append(windowEl);children(content,screen);
  function fmtDay(now){const pad=n=>String(n).padStart(2,'0');return pad(now.getMonth()+1)+'/'+pad(now.getDate());}
  function refreshTime(){
   const now=new Date();timeText.textContent=now.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});dateText.textContent=fmtDay(now);widgetDay.textContent=now.getDate();week.textContent=now.toLocaleDateString('zh-CN',{weekday:'long'});widgetMonth.textContent=(now.getMonth()+1)+'月 / '+now.getFullYear();
  }
  refreshTime();tick=setInterval(refreshTime,1000*15);
  function refreshWidget(){const completed=tasks.filter(t=>t.done).length;widgetText.textContent=tasks.length?completed+' / '+tasks.length+' 待办已完成':'今天的清单';widgetProgress.firstChild.style.width=tasks.length?(100*completed/tasks.length)+'%':'0%';}
  function syncDock(){for(const key of Object.keys(dockButtons)){const opened=key===active;dockButtons[key].classList.toggle('is-running',opened);dockButtons[key].classList.toggle('is-active',opened&&!minimized);dockButtons[key].setAttribute('aria-pressed',String(opened&&!minimized));}}
  function closePopovers(){launcherOpen=false;clockOpen=false;popovers.replaceChildren();brand.setAttribute('aria-expanded','false');dockStart.setAttribute('aria-expanded','false');timeBtn.setAttribute('aria-expanded','false');}
  function minimizeApp(){minimized=true;windowEl.hidden=true;screen.classList.remove('ddesk-max');syncDock();safeFocus(dockButtons[active]);}
  function closeApp(){stopGame();const prev=active;active=null;minimized=false;editing=0;maximized=false;windowEl.hidden=true;screen.classList.remove('ddesk-max');windowEl.replaceChildren();syncDock();safeFocus(dockButtons[prev]);}
  function openApp(kind){if(!labels[kind])return;closePopovers();if(active===kind&&['mines','2048'].includes(kind)&&windowEl.dataset.app===kind){minimized=false;windowEl.hidden=false;screen.classList.toggle('ddesk-max',maximized);syncDock();safeFocus(windowEl.querySelector('.ddesk-gamehost button')||windowEl.querySelector('button'));return;}if(active!==kind){stopGame();active=kind;maximized=['mines','2048'].includes(kind);filter='all';editing=0;}minimized=false;renderWindow(true);}
  function toggleMax(){maximized=!maximized;screen.classList.toggle('ddesk-max',maximized);const b=windowEl.querySelector('[data-window-action=max]');if(b){b.setAttribute('aria-label',maximized?'还原窗口':'最大化窗口');b.title=maximized?'还原窗口':'最大化窗口';b.textContent=maximized?'❐':'□';} }
  function showLauncher(){const toggle=!launcherOpen;closePopovers();if(!toggle){safeFocus(dockStart);return;}launcherOpen=true;brand.setAttribute('aria-expanded','true');dockStart.setAttribute('aria-expanded','true');
   const menu=el('div','ddesk-launcher'),caption=el('div','ddesk-launcher-cap');caption.append(tile('start'),el('div','', '应用程序'));menu.append(caption);
   for(const key of apps){const b=appButton(key,'ddesk-launch-item');menu.append(b);}
   const back=button('ddesk-launch-item','回到房间');back.prepend(tile('home'));back.onclick=exit;menu.append(back);popovers.append(menu);safeFocus(menu.querySelector('button'));
  }
  brand.onclick=showLauncher;dockStart.onclick=showLauncher;
  function showCalendar(){const toggle=!clockOpen;closePopovers();if(!toggle){safeFocus(timeBtn);return;}clockOpen=true;timeBtn.setAttribute('aria-expanded','true');const month=el('div','ddesk-calendar'),now=new Date(),yy=now.getFullYear(),mm=now.getMonth();
   month.append(el('b','',yy+'年 '+(mm+1)+'月'));const grid=el('div','ddesk-calendar-grid');for(const d of ['一','二','三','四','五','六','日'])grid.append(el('small','',d));for(let i=0;i<(new Date(yy,mm,1).getDay()+6)%7;i++)grid.append(el('span','',''));
   for(let d=1;d<=new Date(yy,mm+1,0).getDate();d++){const day=el('span',d===now.getDate()?'ddesk-calendar-today':'',d);if(d===now.getDate())day.setAttribute('aria-current','date');grid.append(day);}month.append(grid);popovers.append(month);
  }
  timeBtn.onclick=showCalendar;
  screen.addEventListener('pointerdown',e=>{if((launcherOpen||clockOpen)&&!popovers.contains(e.target)&&!brand.contains(e.target)&&!dockStart.contains(e.target)&&!timeBtn.contains(e.target))closePopovers()});
  function renderWindow(focus){
   if(!active||minimized)return;windowEl.hidden=false;windowEl.dataset.app=active;windowEl.setAttribute('aria-label',labels[active]+'窗口');screen.classList.toggle('ddesk-max',maximized);
   const chrome=el('div','ddesk-windowbar');const title=el('div','ddesk-windowtitle');title.append(tile(active),el('b','',labels[active]));
   const controls=el('div','ddesk-wincontrols');
   for(const [k,label,txt,fn] of [['min','最小化窗口','−',minimizeApp],['max',maximized?'还原窗口':'最大化窗口',maximized?'❐':'□',toggleMax],['close','关闭应用窗口','×',closeApp]]){
    const b=el('button','ddesk-wincontrol ddesk-win-'+k,txt);b.type='button';b.dataset.windowAction=k;b.setAttribute('aria-label',label);b.title=label;b.onclick=fn;controls.append(b);
   }chrome.append(title,controls);const body=el('div','ddesk-windowbody');windowEl.replaceChildren(chrome,body);
   if(active==='list')renderTasks(body);else if(active==='mines'||active==='2048'){const kind=active,v=++gameVersion;body.classList.add('ddesk-gamehost');body.textContent='正在打开游戏…';import('./room-games.js').then(({mountRoomGame})=>{if(disposed||v!==gameVersion||active!==kind||!body.isConnected)return;body.replaceChildren();gameSession=mountRoomGame(body,kind,{guest,onExit:()=>closeApp()});if(!minimized)safeFocus(body.querySelector('.rg-grid [tabindex="0"],.rg-grid[tabindex="0"]'));}).catch(()=>{if(v===gameVersion&&body.isConnected)body.textContent='游戏暂时没有加载好，请关闭应用后重试。'});}else renderLaunch(body,active);
   syncDock();refreshWidget();if(focus)safeFocus(body.querySelector('input,button')||controls.lastChild);
  }
  function renderTasks(body){
   const title=el('div','ddesk-tasktitle'),heading=el('h3','','今天的待办'),stamp=el('span','',new Date().toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'short'}));title.append(heading,stamp);
   const bar=el('div','ddesk-filter');bar.setAttribute('aria-label','筛选任务');
   const list=el('ul','ddesk-tasklist'),form=el('form','ddesk-taskform'),input=el('input','');input.type='text';input.maxLength=96;input.placeholder='添加一条待办…';input.setAttribute('aria-label','新任务');input.autocomplete='off';
   const add=button('ddesk-primary','添加');add.type='submit';form.append(input,add);
   const footer=el('div','ddesk-taskfooter'),counts=el('span',''),persist=el('span','');footer.append(counts,persist);
   body.append(title,bar,form,list,footer);
   const save=()=>{db.save(tasks);refreshWidget()};
   function draw(focusId,focusType='check'){
    bar.replaceChildren();const doneCount=tasks.filter(t=>t.done).length;for(const [key,label,count] of [['all','全部',tasks.length],['todo','待办',tasks.length-doneCount],['done','完成',doneCount]]){
     const b=button('ddesk-filterbtn',label+' '+count);b.setAttribute('aria-pressed',String(filter===key));b.dataset.filter=key;b.onclick=()=>{filter=key;editing=0;draw();safeFocus(bar.querySelector('[data-filter="'+key+'"]'));};bar.append(b);
    }counts.textContent='完成 '+doneCount+' / '+tasks.length;persist.textContent=db.note();
    const visible=tasks.filter(t=>filter==='all'||(filter==='done'?t.done:!t.done));list.replaceChildren();
    if(!visible.length){const empty=el('li','ddesk-empty');empty.append(tile('list'),el('b','',tasks.length?'这里没有相应的任务':'一页新的清单'),el('span','',tasks.length?'切换上方筛选查看其他任务':'把想做的事情写在这里。'));list.append(empty);}
    for(const t of visible){const li=el('li','ddesk-taskitem');li.dataset.task=t.id;const check=button('ddesk-check','',t.done?'done':null);check.setAttribute('role','checkbox');check.setAttribute('aria-checked',String(t.done));check.setAttribute('aria-label',t.label);check.dataset.action='check';check.dataset.id=t.id;
     check.onclick=()=>{t.done=!t.done;editing=0;save();draw(t.id);announce(t.done?'任务已完成':'已恢复待办')};
     if(t.done)li.classList.add('is-done');li.append(check);
     if(editing===t.id){const editform=el('form','ddesk-edit'),editinput=el('input','');editinput.type='text';editinput.maxLength=96;editinput.value=t.label;editinput.setAttribute('aria-label','编辑任务');editinput.dataset.action='editor';editinput.dataset.id=t.id;
      const ok=button('ddesk-edit-save','保存'),cancel=button('ddesk-edit-cancel','取消');ok.type='submit';cancel.onclick=()=>{editing=0;draw(t.id,'edit')};editform.onsubmit=e=>{e.preventDefault();const value=editinput.value.trim().slice(0,96);if(!value){safeFocus(editinput);return;}t.label=value;editing=0;save();draw(t.id,'edit');announce('任务已更新')};editform.append(editinput,ok,cancel);li.append(editform);
     }else{li.append(el('span','ddesk-tasklabel',t.label));const edit=button('ddesk-rowbtn','','pen');edit.dataset.action='edit';edit.dataset.id=t.id;edit.setAttribute('aria-label','编辑任务：'+t.label);edit.title='编辑';edit.onclick=()=>{editing=t.id;draw(t.id,'editor')};
      const del=button('ddesk-rowbtn','','cross');del.dataset.action='delete';del.dataset.id=t.id;del.setAttribute('aria-label','删除任务：'+t.label);del.title='删除';del.onclick=()=>{const at=visible.indexOf(t);tasks.splice(tasks.indexOf(t),1);editing=0;save();const other=visible.filter(v=>v!==t);draw(other[Math.min(at,other.length-1)]?.id,'delete');if(!other.length)safeFocus(input);announce('已删除任务')};li.append(edit,del);
     }list.append(li);
    }
    if(focusId){const n=list.querySelector('[data-action="'+focusType+'"][data-id="'+focusId+'"]');safeFocus(n||input);if(n&&focusType==='editor')n.select();}
   }
   form.onsubmit=e=>{e.preventDefault();const label=input.value.trim().slice(0,96);if(!label){safeFocus(input);return;}if(tasks.length>=40){announce('最多保留四十条，请先删除不再需要的任务');return;}tasks.push({id:++seq,label,done:false});filter='all';input.value='';save();draw();safeFocus(input);announce('已添加任务')};draw();
  }
  function renderLaunch(body,key){const hero=el('div','ddesk-launchhero'),icon=tile(key),caption=el('span','ddesk-launch-eyebrow',aliases[key]);hero.append(icon,caption,el('h3','',key==='focus'?'一起专注一小段':'翻开你的纸笔记'));
   const outgoing=key==='focus'?api.openFocus:api.openNotebook;
   const blocked=guest||typeof outgoing!=='function';
   hero.append(el('p','',guest?'访客不会读取房主的专注时间或私人笔记。':key==='focus'?'打开小屋原有的陪学计时器。计时是真实时间，返回小屋后仍会继续。':'打开桌上的纸笔记。可以查看、编辑或搜索本机笔记，不会同步到其他设备。'));
   const buttonOpen=button('ddesk-primary',key==='focus'?'打开陪学钟':'打开纸笔记');buttonOpen.disabled=blocked;buttonOpen.onclick=()=>{if(!blocked)outgoing()};hero.append(buttonOpen);body.append(hero);
  }
  // Start on the virtual desktop itself; opening an app is a deliberate user action.
  syncDock();refreshWidget();
 }else if(kind==='drawer'){
  const db=storage('drawer',guest),raw=db.load();const where=Object.fromEntries(ITEMS.map(([k],i)=>[k,raw&&Object.hasOwn(raw,k)&&raw[k]==='near'?'near':raw&&raw[k]==='far'?'far':i<3?'near':'far']));
  drawerOpen=true;api.onDrawer?.(true);
  function draw(selected){
   api.onDrawerItems?.({...where});const tray=el('div','oe-tray'),cap=header('WOOD / 02','双格收纳');tray.append(cap);
   for(const [slot,label] of [['far','里格'],['near','外格']]){const cell=el('div','oe-cell'),items=ITEMS.filter(([k])=>where[k]===slot),l=el('div','oe-slotlabel',label+'  ·  '+items.length);cell.append(l);const row=el('div','oe-miniatures');for(const [k,name,ic,color] of items){const b=button('oe-mini oe-color-'+color,name,ic);b.dataset.item=k;b.setAttribute('aria-label',name+'，移到'+(slot==='near'?'里格':'外格'));b.onclick=()=>{where[k]=slot==='near'?'far':'near';db.save(where);draw(k);announce(name+'已移到'+(where[k]==='near'?'外格':'里格'))};row.append(b);}if(!items.length)row.append(el('span','oe-empty','这一格空着'));cell.append(row);tray.append(cell)}
   const shut=button('oe-shut','合上抽屉','box');shut.onclick=exit;children(content,tray,shut);note(content,'点物件移到另一格 · '+db.note());if(selected)safeFocus(tray.querySelector('[data-item="'+selected+'"]'));
  }draw();
 }else{
  const shelf=(activeId)=>{const art=el('div','oe-shelf');art.append(header('SHELF / 06','点点的短篇集'));
   for(const [index,[id,title,genre,color,tag]] of TALES.entries()){const b=el('button','oe-spine oe-color-'+color);b.type='button';b.dataset.book=id;b.setAttribute('aria-label','翻开《'+title+'》');b.append(el('span','oe-bookno',String(index+1).padStart(2,'0')),el('b','',title),el('small','',tag));b.onclick=()=>read(id,true);art.append(b);}
   children(content,art);note(content,'六本原创小书 · 轻点书脊，翻开一页');if(activeId)safeFocus(art.querySelector('[data-book="'+activeId+'"]'));
  };
  function read(id,notify){const tale=TALES.find(b=>b[0]===id);if(!tale){shelf();return}
   const [,title,genre,color,,paragraphs]=tale,page=el('article','oe-paper oe-color-'+color),back=button('oe-back','书架','back'),heading=el('h3','',title);back.onclick=()=>shelf(id);page.append(back,header('点点藏书 / '+genre,'原创'),heading,...paragraphs.map(p=>el('p','',p)),el('div','oe-colophon','·  完  ·'));children(content,page);if(notify){api.readBook?.(id,title);if(!disposed)safeFocus(back);}
  }
  if(TALES.some(b=>b[0]===api.initialBookId))read(api.initialBookId,true);else shelf();
 }
 return dispose;
}
