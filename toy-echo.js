/* Dot · 分身接力 | isolated local tabletop game; public API: mount(host, api) -> dispose. */
const W=480,H=262,STEP=1/60,SPEED=123;
const levels=[
 {name:'晨光递笔',item:'铅笔',source:[79,166],meet:[227,112],second:[346,139],goal:[402,178],hold:3.6,hue:'#407b70'},
 {name:'晚风传笺',item:'信笺',source:[82,91],meet:[250,172],second:[381,93],goal:[389,82],hold:2.6,hue:'#9f6652'}
];
const p=a=>({x:a[0],y:a[1]}), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y), near=(a,b,r)=>dist(a,b)<=r, clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function makeRelay(){
 let s;
 const reset=(level=0)=>{const d=levels[level]||levels[0];s={d,level,phase:'idle',t:0,paused:false,pos:p(d.source),target:null,trace:[],events:[],carried:false,has:false,take:null,offer:null,windowEnd:null,notice:'点击「录制分身」，让第一只 Dot 带着物品去交接点。'};};
 reset();
 function record(){const l=s.level;reset(l);s.phase='rec';s.trace.push({...s.pos,t:0});s.notice='物品就在脚边。按「拿起」或空格，再走向中间的交接圈。';}
 function play(){if(s.offer==null)return;s.phase='play';s.t=0;s.paused=false;s.pos=p(s.d.second);s.target=null;s.has=false;s.notice='你现在控制围蓝领巾的 Dot。赶到分身身旁，等它递出物品时接住。';}
 function moveTo(x,y){if(!['rec','play'].includes(s.phase)||s.paused)return;s.target={x:clamp(x,26,W-26),y:clamp(y,48,H-36)};}
 function at(t){const a=s.trace;if(!a.length)return p(s.d.source);if(t<=a[0].t)return a[0];if(t>=a[a.length-1].t)return a[a.length-1];let lo=0,hi=a.length-1;while(hi-lo>1){let m=(lo+hi)>>1;if(a[m].t<=t)lo=m;else hi=m;}const k=(t-a[lo].t)/(a[hi].t-a[lo].t);return{x:a[lo].x+(a[hi].x-a[lo].x)*k,y:a[lo].y+(a[hi].y-a[lo].y)*k};}
 function sample(){const prev=s.trace[s.trace.length-1]; if(!prev||prev.t!==s.t)s.trace.push({t:s.t,...s.pos});else Object.assign(prev,s.pos);}
 function action(){if(s.paused)return;const l=s.d;
  if(s.phase==='rec'){
   if(!s.carried){if(!near(s.pos,p(l.source),36)){s.notice='先靠近左侧起点的物品，再拿起。';return;}s.take=s.t;s.events.push({type:'pick',t:s.t,...s.pos});s.carried=true;s.notice='拿到了！移动到虚线交接圈，再按「递出」。';}
   else{if(!near(s.pos,p(l.meet),33)){s.notice='再靠近中间的虚线交接圈，才能递出。';return;}sample();s.offer=s.t;s.windowEnd=s.t+l.hold;s.events.push({type:'offer',t:s.t,...s.pos});s.trace.push({t:s.windowEnd,...s.pos});s.phase='ready';s.target=null;s.notice='分身路线已记下。点击「开始接力」，换你操作另一只 Dot。';}
  }else if(s.phase==='play'){
   if(!s.has){if(!near(s.pos,at(s.t),40)){s.notice='位置还差一点，靠近分身再接。';return;}if(s.t<s.offer){s.notice='你到得刚好，等时间条进入金色区再接。';return;}if(s.t>s.windowEnd)return;s.has=true;s.notice='接住了！带它走到右边的收件处，按「放好」。';}
   else{if(!near(s.pos,p(l.goal),36)){s.notice='要走到右侧收件处才能放好。';return;}s.phase='won';s.target=null;s.notice='两段时间在这里相遇。接力完成！';}
  }}
 function tick(dt,dx=0,dy=0){if(s.paused||!['rec','play'].includes(s.phase))return;s.t+=dt;
  if(s.phase==='rec'&&s.t>18){s.phase='lost';s.notice='录制时间到了。重录试试：先拿起，再到中间递出。';return;}
  if(s.phase==='play'&&!s.has&&s.t>s.windowEnd){s.phase='lost';s.notice='错过交接了。保留了这段路线，点「再接一次」即可。';return;}
  let m=Math.hypot(dx,dy),travel=dt*SPEED;
  if(m)s.target=null;else if(s.target){dx=s.target.x-s.pos.x;dy=s.target.y-s.pos.y;m=Math.hypot(dx,dy);travel=Math.min(m,travel);if(m<=travel)s.target=null;}
  if(m){s.pos.x=clamp(s.pos.x+dx/m*travel,26,W-26);s.pos.y=clamp(s.pos.y+dy/m*travel,48,H-36);}
  if(s.phase==='rec')sample();
 }
 return {get s(){return s;},reset,record,play,moveTo,at,action,tick,pause(){if(['rec','play'].includes(s.phase))s.paused=!s.paused;}};
}
const papers=new WeakMap();
function draw(ctx,g,reduced){
 const s=g.s,l=s.d,co=l.hue;ctx.clearRect(0,0,W,H);
 const rect=(x,y,w,h,r,fill,stroke)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}};
 const ell=(x,y,rx,ry,fill)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();};
 const line=(x,y,X,Y,color,n)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.strokeStyle=color;ctx.lineWidth=n;ctx.lineCap='round';ctx.stroke();};
 const txt=(v,x,y,sz,col,align='center',bold=600)=>{ctx.font=bold+' '+sz+'px system-ui,sans-serif';ctx.textAlign=align;ctx.fillStyle=col;ctx.fillText(v,x,y);};
 const grad=ctx.createLinearGradient(0,0,W,H);grad.addColorStop(0,'#fdf9ed');grad.addColorStop(1,'#e9dfca');rect(0,0,W,H,0,grad);
 let paper=papers.get(ctx);if(!paper){const tile=document.createElement('canvas');tile.width=tile.height=12;const c=tile.getContext('2d');c.fillStyle='#bdac8e77';c.beginPath();c.arc(10,3,.75,0,Math.PI*2);c.fill();paper=ctx.createPattern(tile,'repeat');papers.set(ctx,paper);}ctx.fillStyle=paper;ctx.fillRect(0,0,W,H);
 rect(11,10,W-22,H-20,13,null,'#d3c7ac');
 txt('DOT   /   桌上剧场',24,32,10,'#7d715c','left',700);txt('STUDY  '+String(s.level+1).padStart(2,'0'),W-24,32,10,'#7d715c','right');
 const stations=[l.source,l.meet,l.goal];ctx.save();ctx.setLineDash([3,6]);line(...l.source,...l.meet,'#b4a68b',1.5);line(...l.meet,...l.goal,'#b4a68b',1.5);ctx.restore();
 stations.forEach(([x,y],i)=>{ctx.save();if(i===1)ctx.setLineDash([4,4]);ctx.beginPath();ctx.ellipse(x,y+4,i===1?37:28,i===1?17:13,0,0,2*Math.PI);ctx.fillStyle=i===1?'#ebcf8d88':'#ffffffa8';ctx.fill();ctx.strokeStyle=i===1?'#9e7543':'#bbad95';ctx.stroke();ctx.restore();
 const label=['起点','交接圈','收件处'][i];rect(x-23,y+22,46,16,8,'#fffcf3ea');txt(label,x,y+34,10,'#5f5544');});
 const notebook=(x,y)=>{ctx.save();ctx.translate(x,y);ctx.rotate(-.16);rect(-13,-10,26,17,2,'#d8c8a5','#746c59');rect(-12,-11,24,15,2,'#fcf8df','#938365');line(-6,-10,-6,4,'#cf916f',1);line(-3,-5,7,-5,'#b6aea3',1);line(-3,-1,7,-1,'#b6aea3',1);ctx.restore();};notebook(l.goal[0],l.goal[1]-3);
 function item(x,y){ctx.save();ctx.translate(x,y);ctx.rotate(-.46);if(!s.level){rect(-10,-2,17,4,1,'#da984d','#836043');line(-10,0,-13,0,'#4d4541',1.8);rect(6,-2,4,4,.9,'#bd735d');}else{rect(-8,-5,16,10,1,'#fbecd5','#86674d');line(-7,-4,0,1,'#ad8467',.85);line(0,1,7,-4,'#ad8467',.85);}ctx.restore();}
 const livePlay=['play','won'].includes(s.phase)||(s.phase==='lost'&&s.offer!=null);
 if(!livePlay&&!s.carried||livePlay&&s.t<(s.take??0))item(l.source[0]-11,l.source[1]-4);
 if(s.trace.length>1&&s.offer!=null){ctx.save();ctx.beginPath();let i=0;for(const z of s.trace){if(!i++)ctx.moveTo(z.x,z.y+3);else ctx.lineTo(z.x,z.y+3);}ctx.strokeStyle='#b9915166';ctx.lineWidth=3;ctx.setLineDash([3,5]);ctx.stroke();ctx.restore();}
 function dot(z,blue,ghost,held,offering){const{x,y}=z;ctx.save();ctx.translate(x,y);if(ghost)ctx.globalAlpha=.79;ell(0,1,18,5,'#51463826');let turn=blue?-1:1;ctx.scale(turn,1);ell(-8,-2,7,3.6,'#b29b76');ell(8,-2,7,3.6,'#b29b76');const bob=reduced?0:Math.sin(s.t*4+.5)*.75;ctx.translate(0,bob);const fur=ctx.createRadialGradient(-6,-23,3,1,-17,21);fur.addColorStop(0,'#fffae9');fur.addColorStop(.68,'#e8d8b6');fur.addColorStop(1,'#bea67e');ell(0,-17,16.5,18.5,fur);ell(3,-22,11,8,'#fcf1d3');ell(-1,-23,1.5,1.9,'#514638');ell(7,-23,1.5,1.9,'#514638');ell(-5,-20,2.2,1,'#e6bda0');ell(10,-20,2.1,.9,'#e6bda0');if(blue){line(-12,-14,11,-12,'#62918a',3);line(8,-13,11,-8,'#62918a',3);}ell(offering?16:12,-11,5,4,'#dcc8a4');if(held)item(offering?22:16,-13);ctx.restore();}
 let screenPos=s.pos;
 if(livePlay){const realGhost=g.at(s.t),spread=Math.max(0,1-dist(realGhost,s.pos)/38)*13;const z={x:realGhost.x-spread,y:realGhost.y-1};screenPos={x:s.pos.x+spread,y:s.pos.y+1};dot(z,false,true,!s.has&&s.t>=s.take,s.t>=s.offer&&!s.has);if(!s.has&&s.t>=s.offer&&s.t<=s.windowEnd)txt('现在接！',z.x,z.y-42,12,'#845e1b');}
 else dot(p(l.second),true,true,false,false);
 dot(screenPos,livePlay,false,livePlay?s.has&&s.phase!=='won':s.carried,s.phase==='ready');
 if(s.phase==='won'){item(l.goal[0]+4,l.goal[1]-8);txt('✓',l.goal[0]+19,l.goal[1]-22,18,co);}
 if(s.target){let q=s.target;line(q.x-4,q.y,q.x+4,q.y,co,1.4);line(q.x,q.y-4,q.x,q.y+4,co,1.4);}
}
export function mount(container,api={}){
 const root=document.createElement('section');root.className='dot-echo';root.tabIndex=0;root.setAttribute('aria-label','分身接力小游戏');
 root.innerHTML=`<header class="de-head"><div><small>DOT PLAYROOM　/　03</small><h3>分身接力</h3><p>把此刻的铅笔，交给几秒后的自己。</p></div><span aria-hidden="true">↬</span></header><div class="de-levels" aria-label="选择关卡"><button type="button" data-l="0">01 晨光递笔</button><button type="button" data-l="1">02 晚风传笺</button></div><div class="de-board"><canvas aria-label="接力游戏场景，点地面行走或用方向键移动"></canvas></div><div class="de-track"><span class="de-fill"></span><span class="de-window"></span></div><div class="de-meta"><b></b><output></output></div><p class="de-msg" role="status"></p><div class="de-transport"><button type="button" data-c="record">● 录制分身</button><button type="button" data-c="play">▷ 开始接力</button><button type="button" data-c="pause">暂停</button><button type="button" data-c="reset">重置</button></div><div class="de-control"><div class="de-pad" aria-label="移动 Dot"><button type="button" data-dir="up" aria-label="上">↑</button><button type="button" data-dir="left" aria-label="左">←</button><button type="button" data-dir="down" aria-label="下">↓</button><button type="button" data-dir="right" aria-label="右">→</button></div><button type="button" class="de-action" data-c="act">拿起</button></div><details><summary>怎么玩？</summary><p>① 录制：在起点拿起物品，点交接圈让 Dot 走过去，然后递出。最长 18 秒，只记录小游戏里的位置和动作。</p><p>② 接力：你操控蓝领巾 Dot。提前赶到分身身边，在金色时间段按「接住」，再去收件处放好。不必一次成功，可无限重试。</p><p>点或拖动画面指定目的地；也可用方向键 / WASD 移动，空格 / E 互动，P 暂停。第 1 关交接窗口更宽，适合练习。</p></details>`;
 container.append(root);
 const g=makeRelay(),q=x=>root.querySelector(x),canvas=q('canvas'),ctx=canvas.getContext('2d'),active=()=>['rec','play'].includes(g.s.phase),abort=new AbortController(),on=(el,type,fn,opts={})=>el.addEventListener(type,fn,{...opts,signal:abort.signal}),held=new Set(),pads=new Map(),reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,levelButtons=[...root.querySelectorAll('[data-l]')];
 const controls=Object.fromEntries([...root.querySelectorAll('[data-c]')].map(b=>[b.dataset.c,b])),msg=q('.de-msg'),meta=q('.de-meta b'),time=q('output'),fill=q('.de-fill'),win=q('.de-window');
 let last=0,acc=0,raf=0,dead=false,lastKey='',lastClock='',drag=null,dirty=true;
 const focus=()=>root.focus({preventScroll:true}),clear=()=>{held.clear();pads.clear();drag=null;},label={idle:'准备',rec:'① 录制路线',ready:'路线就绪',play:'② 分身回放',lost:'再试一次',won:'接力成功'};
 function renderUI(){let s=g.s;const k=[s.phase,s.paused,s.notice,s.has,s.carried,s.level,s.offer].join('/');if(k!==lastKey){
 lastKey=k;msg.textContent=s.notice;meta.textContent=s.paused?'已暂停':label[s.phase];root.dataset.phase=s.phase;
 levelButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===s.level)));controls.record.textContent=s.phase==='idle'?'● 录制分身':'↻ 重新录制';controls.play.disabled=s.offer==null||s.phase==='play';controls.play.textContent=s.phase==='lost'||s.phase==='won'?'▷ 再接一次':'▷ 开始接力';controls.pause.disabled=!active();controls.pause.textContent=s.paused?'继续':'暂停';controls.act.disabled=!active()||s.paused;controls.act.textContent=s.phase==='play'||s.phase==='won'?(s.has?'放好':'接住'):(s.carried?'递出':'拿起');}
 const max=s.offer==null?18:s.windowEnd;let t=s.phase==='ready'?s.offer:s.t;const stamp=(Math.floor(Math.min(t,max)*10)/10).toFixed(1)+'s / '+max.toFixed(1)+'s';if(stamp!==lastClock){lastClock=stamp;time.textContent=stamp;fill.style.width=(clamp(t/max,0,1)*100)+'%';}win.hidden=s.offer==null;if(s.offer!=null){win.style.left=s.offer/max*100+'%';win.style.right='0';}}
 function paint(){if(ctx){ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);draw(ctx,g,reduced);}renderUI();}
 function fit(){const b=canvas.getBoundingClientRect(),d=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.max(1,Math.round(b.width*d));canvas.height=Math.max(1,Math.round(b.height*d));dirty=true;}
 let ro=typeof ResizeObserver==='function'?new ResizeObserver(fit):null;ro?.observe(canvas);on(window,'resize',fit);
 function use(c){if(c==='act')g.action();else if(c==='pause')g.pause();else if(c==='play')g.play();else if(c==='reset')g.reset(g.s.level);else if(c==='record')g.record();clear();focus();dirty=true;paint();}
 for(const [c,b] of Object.entries(controls))on(b,'click',()=>use(c));
 for(const b of levelButtons)on(b,'click',()=>{clear();g.reset(+b.dataset.l);focus();dirty=true;paint();});
 const dirs={ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right'};
 on(root,'keydown',e=>{if(e.target.closest('summary'))return;if(e.code==='Space'&&e.target.closest('button'))return;
 if(dirs[e.code]){if(!active())return;e.preventDefault();e.stopPropagation();held.add(e.code);}else if(['Space','KeyE','KeyP'].includes(e.code)&&active()){e.preventDefault();e.stopPropagation();if(!e.repeat)use(e.code==='KeyP'?'pause':'act');}});
 on(root,'keyup',e=>{held.delete(e.code);});on(root,'focusout',e=>{if(!root.contains(e.relatedTarget))clear();});
 for(const b of root.querySelectorAll('[data-dir]')){on(b,'pointerdown',e=>{if(!active())return;e.preventDefault();focus();pads.set(e.pointerId,b.dataset.dir);b.setPointerCapture?.(e.pointerId);});for(const ev of ['pointerup','pointercancel','lostpointercapture'])on(b,ev,e=>pads.delete(e.pointerId));}
 function target(e){let r=canvas.getBoundingClientRect();if(r.width&&r.height)g.moveTo((e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height);}
 on(canvas,'pointerdown',e=>{if(!active()||drag!==null)return;e.preventDefault();drag=e.pointerId;focus();canvas.setPointerCapture?.(drag);target(e);});on(canvas,'pointermove',e=>{if(drag===e.pointerId)target(e);});for(const ev of ['pointerup','pointercancel','lostpointercapture'])on(canvas,ev,()=>drag=null);
 function autopause(){clear();acc=0;last=0;if(active()&&!g.s.paused){g.pause();dirty=true;paint();}}on(window,'blur',autopause);on(document,'visibilitychange',()=>{if(document.hidden)autopause();});
 function frame(now){if(dead)return;let dt=Math.min(.09,(now-(last||now))/1000);last=now;let running=active()&&!g.s.paused;if(running){acc+=dt;let d=new Set([...Array.from(held,k=>dirs[k]),...pads.values()]);while(acc>=STEP){g.tick(STEP,Number(d.has('right'))-Number(d.has('left')),Number(d.has('down'))-Number(d.has('up')));acc-=STEP;}}else acc=0;
 if(running||dirty){paint();dirty=false;}raf=requestAnimationFrame(frame);}
 fit();paint();raf=requestAnimationFrame(frame);
 return ()=>{if(dead)return;dead=true;cancelAnimationFrame(raf);abort.abort();ro?.disconnect();clear();root.remove();};
}
export default mount;

