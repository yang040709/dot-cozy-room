// 点点的桌面街机 · local-only toy engines. No network, storage or room mutations.
const W=7, H=7, M=7;
const range=n=>Array.from({length:n},(_,i)=>i);
const nbr=i=>{let a=[],x=i%W,y=Math.floor(i/W);for(let yy=Math.max(0,y-1);yy<Math.min(H,y+2);yy++)for(let xx=Math.max(0,x-1);xx<Math.min(W,x+2);xx++)if(yy*W+xx!==i)a.push(yy*W+xx);return a};
export function newMinefield(){return {cells:range(W*H).map(()=>({mine:false,n:0,open:false,flag:false})),status:'ready',exploded:-1,opened:0,flags:0}}
export function flagCell(g,i){let c=g.cells[i];if(!c||c.open||!['ready','play'].includes(g.status)||(!c.flag&&g.flags>=M))return false;c.flag=!c.flag;g.flags+=c.flag?1:-1;return true}
export function openCell(g,i,rnd=Math.random){let c=g.cells[i];if(!c||c.open||c.flag||!['ready','play'].includes(g.status))return false;
 if(g.status==='ready'){let safe=new Set([i,...nbr(i)]),pool=range(g.cells.length).filter(j=>!safe.has(j));
 for(let j=0;j<M;j++){let k=j+Math.floor(rnd()*(pool.length-j));[pool[j],pool[k]]=[pool[k],pool[j]];g.cells[pool[j]].mine=true}
 g.cells.forEach((a,j)=>a.n=nbr(j).filter(k=>g.cells[k].mine).length);g.status='play'}
 if(c.mine){g.exploded=i;g.status='lost';return true}
 let q=[i];while(q.length){let j=q.pop(),b=g.cells[j];if(b.open||b.flag||b.mine)continue;b.open=true;g.opened++;if(!b.n)q.push(...nbr(j))}
 if(g.opened===W*H-M)g.status='won';return true}
const directions=['left','up','right','down'];
export function slide2048(cells,direction){if(!directions.includes(direction))return {board:cells.slice(),score:0,moved:false};
 let board=Array(16).fill(0),score=0,merged=[];
 for(let l=0;l<4;l++){
 let ix=range(4).map(j=>['left','right'].includes(direction)?4*l+j:4*j+l);
 if(['right','down'].includes(direction))ix.reverse();let vals=ix.map(i=>cells[i]).filter(Boolean),n=0;
 for(let k=0;k<vals.length;k++){let v=vals[k];if(v===vals[k+1]){v*=2;score+=v;k++;merged.push(ix[n])}board[ix[n++]]=v}}
 return {board,score,moved:board.some((v,i)=>v!==cells[i]),merged}}
function spawn2048(board,rnd){let spaces=range(16).filter(i=>!board[i]);if(!spaces.length)return -1;let i=spaces[Math.floor(rnd()*spaces.length)];board[i]=rnd()<.9?2:4;return i}
export function new2048(rnd=Math.random){let board=Array(16).fill(0);spawn2048(board,rnd);spawn2048(board,rnd);return {board,score:0,status:'play',celebrated:false,born:-1,merged:[]}}
export function has2048Move(b){return b.some((v,i)=>!v||(i%4<3&&v===b[i+1])||(i<12&&v===b[i+4]))}
export function step2048(g,d,rnd=Math.random){if(g.status!=='play')return false;let s=slide2048(g.board,d);
 if(!s.moved){if(!has2048Move(g.board))g.status='lost';return false}
 g.board=s.board;g.merged=s.merged;g.born=spawn2048(g.board,rnd);g.score+=s.score;
 if(!g.celebrated&&g.board.includes(2048)){g.status='won';g.celebrated=true}else if(!has2048Move(g.board))g.status='lost';return true}
const art={
flag:'<path d="M6 21V4m1 1c4-4 6 3 12 0v9c-5 3-8-3-12 0z"/>',
burst:'<path d="M12 1l2.2 6.3 5.9-3.1-3 6.1 6.3 1.9-6.4 2.2 3.1 6-6.2-3-1.9 6.2-2.2-6.3-6 3.1 3.1-6.2-6.2-2 6.3-2.1-3.1-6 6.1 3z"/>',
reset:'<path d="M4 9a8 8 0 1 1 .4 7M4 3v6h6"/>',
scan:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
bulb:'<path d="M9 16c0-2-4-3-4-8a7 7 0 0 1 14 0c0 5-4 6-4 8zm0 3h6m-5 3h4"/>',
arrow:'<path d="m14 5-7 7 7 7"/>',
peak:'<path d="m2 18 6-10 3 4 4-8 7 14z"/>',
dot:'<path d="M3 18c0-9 3.2-15 9-15s9 6 9 15c-4 3-14 3-18 0Z" fill="currentColor" stroke="none"/><g fill="#fff9e1" stroke="none"><circle cx="10" cy="11" r="1.3"/><circle cx="15" cy="11" r="1.3"/></g>'
};
const svg=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+art[k]+'</svg>';
const sessions={owner:new Map(),guest:new Map()}; // In-memory only; no reads/writes to owner storage in guest mode.
const keydir={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right'};
const arrowlabel={left:'左',right:'右',up:'上',down:'下'};
export function mountRoomGame(container,kind,options={}){
 if(kind!=='mines'&&kind!=='2048')throw new Error('Unknown arcade app');
 const mine=kind==='mines', bin=options.guest?sessions.guest:sessions.owner;
 let session=bin.get(kind)||{game:mine?newMinefield():new2048(),flagging:false,idx:24};bin.set(kind,session);
 let g=session.game,disposed=false,point=null;
 const el=document.createElement('section');el.className='rg-app '+(mine?'rg-mine':'rg-fuse');el.setAttribute('aria-label',mine?'林地扫雷':'灯火 2048');el.tabIndex=-1;
 const code=mine?'FIELD NOTES  /  01':'LIGHT LAB  /  02';
 el.innerHTML='<div class="rg-layout"><div class="rg-instruments"><div class="rg-imprint">'+svg('dot')+'<span>点点游艺室</span><i></i></div><div class="rg-title"><small>'+code+'</small><h2>'+(mine?'林地扫雷':'灯火 <em>2048</em>')+'</h2><p>'+(mine?'数字告诉你，附近藏着几颗雷。':'两盏相同的灯，点亮下一级。')+'</p></div><div class="rg-readouts"><div><small>'+(mine?'剩余标记':'当前分数')+'</small><b data-rg="value">0</b></div><div><small>'+(mine?'安全格':'最高灯级')+'</small><b data-rg="extra">0</b></div></div><div class="rg-actions"></div><details class="rg-how"><summary>玩法说明</summary><p></p></details></div><div class="rg-station"><div class="rg-dial"><span>'+svg(mine?'peak':'bulb')+(mine?'FIELD 07':'GRID 04')+'</span><span>'+(mine?'7 × 7':'4 × 4')+'</span></div><div class="rg-boardwrap"><div class="rg-grid" tabindex="'+(mine?'-1':'0')+'" aria-label="'+(mine?'雷区棋盘，用方向键选择格子':'数字棋盘，滑动或使用方向键')+'"></div><div class="rg-end" hidden></div></div><div class="rg-bottom"></div></div></div><span class="rg-sr" aria-live="polite" role="status"></span>';
 container.replaceChildren(el);
 const $=s=>el.querySelector(s), board=$('.rg-grid'),end=$('.rg-end'),live=$('.rg-sr'),actions=$('.rg-actions'),btm=$('.rg-bottom');
 $('.rg-how p').textContent=mine?'点开第一格必定安全。数字是周围八格的地雷数。可切换插旗或右键标记；键盘用方向键选格，回车翻开，F 插旗。翻开所有安全格就过关。':'滑动棋盘、使用方向键 / WASD，或点下方箭头。相同数字相遇时合成，总分增加新数字的值；每步成功移动后会出现一个新数字。合到 2048 即可通关。';
 const mk=(cl,txt,fn,ic)=>{let b=document.createElement('button');b.type='button';b.className=cl;b.innerHTML=(ic?svg(ic):'')+'<span></span>';b.lastChild.textContent=txt;b.onclick=fn;return b};
 function tell(t){live.textContent=t}
 let mode;
 if(mine){mode=mk('rg-control','插旗',()=>{session.flagging=!session.flagging;status();tell(session.flagging?'现在点击会插旗':'现在点击会翻开格子')},'flag');actions.append(mode)}
 actions.append(mk('rg-control','新一局',()=>{g=mine?newMinefield():new2048();session.game=g;session.flagging=false;session.idx=24;render();if(!mine)board.focus({preventScroll:true});tell('新棋局已开始')},'reset'));
 if(mine){btm.innerHTML='<span class="rg-led"></span><span class="rg-instruction"></span>'}else{btm.classList.add('rg-arrows');for(let d of ['left','up','down','right']){let b=mk('rg-direction',({left:'←',up:'↑',down:'↓',right:'→'})[d],()=>go(d));b.title='向'+arrowlabel[d]+'移动';b.setAttribute('aria-label',b.title);btm.append(b)}}
 let cells=range(mine?W*H:16).map(i=>{let b=document.createElement(mine?'button':'div');b.className='rg-cell';if(mine){b.type='button';b.onfocus=()=>{session.idx=i;for(let j=0;j<cells.length;j++)cells[j].tabIndex=j===i?0:-1};b.onclick=()=>useCell(i,session.flagging);b.oncontextmenu=e=>{e.preventDefault();useCell(i,true)}}board.append(b);return b});
 function status(){el.querySelector('[data-rg=value]').textContent=mine?String(Math.max(0,M-(g.status==='won'?M:g.flags))).padStart(2,'0'):String(g.score);el.querySelector('[data-rg=extra]').textContent=mine?g.opened+'/'+(W*H-M):String(Math.max(...g.board));
 if(mine){mode.setAttribute('aria-pressed',String(session.flagging));mode.lastChild.textContent=session.flagging?'插旗中':'插旗';$('.rg-instruction').textContent=g.status==='ready'?'选一格开始勘探':g.status==='play'?(session.flagging?'标记模式 · 点击插旗或取消':'探路模式 · 点击翻开格子'):g.status==='won'?'勘探完成':'棋局结束'}}
 function render(){status();cells.forEach((b,i)=>{if(mine){let c=g.cells[i],lost=g.status==='lost',won=g.status==='won',showmine=lost&&c.mine,showflag=c.flag||won&&c.mine;
 b.className='rg-cell'+(c.open?' rg-open':'')+(showflag?' rg-flag':'')+(showmine?' rg-reveal':'')+(g.exploded===i?' rg-hit':'');b.dataset.n=c.open?c.n:0;b.tabIndex=session.idx===i?0:-1;
 b.innerHTML=showflag&&!showmine?svg('flag'):showmine?svg('burst'):c.open&&c.n?String(c.n):'';
 b.setAttribute('aria-label',(Math.floor(i/W)+1)+'行'+(i%W+1)+'列，'+(showmine?'地雷':showflag?'已插旗':!c.open?'未翻开':c.n?'附近 '+c.n+' 颗雷':'空地'))
 }else{let v=g.board[i];b.className='rg-cell'+(v?' rg-lit':'')+(i===g.born?' rg-born':'')+(g.merged.includes(i)?' rg-joined':'');b.dataset.v=v?Math.min(12,Math.log2(v)):0;b.textContent=v||''}});
 const over=g.status==='won'||g.status==='lost';end.hidden=!over;if(over){end.replaceChildren();let t=document.createElement('strong'),p=document.createElement('small');t.textContent=g.status==='won'?(mine?'林地已探明':'灯塔点亮了！'):(mine?'碰到地雷了':'没有可走的方向了');p.textContent=mine?(g.status==='won'?'42 个安全格，全部找到了。':'红色标记是这次踩中的位置。'):(g.status==='won'?'已合成 2048。':'本局得分 '+g.score);let badge=document.createElement('i');badge.textContent=g.status==='won'?'COMPLETE':'FIELD REPORT';end.append(badge,t,p);if(!mine&&g.status==='won')end.append(mk('rg-endbtn','继续合成',()=>{g.status=has2048Move(g.board)?'play':'lost';render();board.focus({preventScroll:true})}));tell(t.textContent+'。'+p.textContent)}}
 function useCell(i,flag){if(disposed)return;session.idx=i;if((flag?flagCell(g,i):openCell(g,i)))render()}
 function go(d){if(disposed)return;let before=g.status;let moved=step2048(g,d);if(moved||before!==g.status){render();if(moved&&g.status==='play')tell('得分 '+g.score+'，最高 '+Math.max(...g.board))}}
 el.addEventListener('keydown',e=>{e.stopPropagation();let key=e.key;if(key==='Escape'){if($('.rg-how').open){e.preventDefault();$('.rg-how').open=false}else if(typeof options.onExit==='function'){e.preventDefault();options.onExit()}return}
 if(e.altKey||e.ctrlKey||e.metaKey)return;
 if(mine&&board.contains(e.target)){let i=session.idx,d=keydir[key];if(d){e.preventDefault();let x=i%W,y=Math.floor(i/W);if(d==='left')x=Math.max(0,x-1);if(d==='right')x=Math.min(W-1,x+1);if(d==='up')y=Math.max(0,y-1);if(d==='down')y=Math.min(H-1,y+1);cells[W*y+x].focus({preventScroll:true})}else if(key.toLowerCase()==='f'){e.preventDefault();if(!e.repeat)useCell(i,true)}}
 if(!mine&&keydir[key]){e.preventDefault();go(keydir[key])}});
 el.addEventListener('keyup',e=>e.stopPropagation());
 ['click','dblclick','contextmenu','mousedown','mouseup','pointerdown','pointermove','pointerup','pointercancel','touchstart','touchmove','touchend','wheel'].forEach(type=>el.addEventListener(type,e=>e.stopPropagation(),{passive:true}));
 if(!mine){board.addEventListener('pointerdown',e=>{if(point||e.button!==0||!e.isPrimary)return;point={id:e.pointerId,x:e.clientX,y:e.clientY};board.setPointerCapture(e.pointerId);board.focus({preventScroll:true})});board.addEventListener('pointerup',e=>{if(!point||point.id!==e.pointerId)return;let dx=e.clientX-point.x,dy=e.clientY-point.y;point=null;if(Math.max(Math.abs(dx),Math.abs(dy))>=18)go(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up')});board.addEventListener('lostpointercapture',()=>{point=null});board.addEventListener('pointercancel',()=>{point=null})}
 render();(mine?cells[session.idx]:board).focus({preventScroll:true});return {dispose(){disposed=true;point=null;el.remove()}}
}
