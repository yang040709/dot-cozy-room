// Pure local-only companion state. No network, account identifier, or sharing of records.
export const OWNER_ROOM_KEY='dot-room-v1', GUEST_ROOM_KEY='dot-room-guest-v1';
export const OWNER_KEY='dot-companion-owner-v1', GUEST_KEY='dot-companion-guest-v1';
export const PUBLIC_ROOM='https://dot-cozy-room.vercel.app/';
export const MINUTE=60000;
export const DECOR=Object.freeze([{id:'seed',xp:3,name:'小小嫩芽'},{id:'star',xp:12,name:'桌面星星'},{id:'card',xp:25,name:'暖意明信片'}]);
const LIGHTS=['auto','dawn','day','dusk','night'],CARE=['greet','pat','tea'];
const asNum=(v,d,min,max)=>Number.isFinite(Number(v))?Math.max(min,Math.min(max,Math.round(Number(v)))):d;
const text=(v,n)=>typeof v==='string'?v.slice(0,n):'';
const finite=(v)=>Number.isFinite(v)&&v>=0;
export function availableDecor(xp){ return DECOR.filter(d=>xp>=d.xp).map(d=>d.id); }
export function normalizeDecor(value){ const a=Array.isArray(value)?value:typeof value==='string'?value.split(','):[];return DECOR.filter(d=>a.includes(d.id)).map(d=>d.id); }
export function parseVisit(search=''){
 const p=new URLSearchParams(search),guest=p.get('visit')==='1',style={};
 if(!guest)return {guest:false,style};
 for(const [key,on,off] of [['lamp','on','off'],['curtain','open','closed'],['lounge','on','off']]){const v=p.get(key);if(v===on||v===off)style[key]=v===on}
 const light=p.get('light');if(LIGHTS.includes(light))style.light=light;
 if(p.has('decor'))style.decor=normalizeDecor(p.get('decor'));
 return {guest:true,style};
}
export function guestLink(style={},include=false){
 const u=new URL(PUBLIC_ROOM);u.searchParams.set('visit','1');
 if(include){if(typeof style.lamp==='boolean')u.searchParams.set('lamp',style.lamp?'on':'off');if(typeof style.curtain==='boolean')u.searchParams.set('curtain',style.curtain?'open':'closed');if(typeof style.lounge==='boolean')u.searchParams.set('lounge',style.lounge?'on':'off');if(LIGHTS.includes(style.light))u.searchParams.set('light',style.light);const d=normalizeDecor(style.decor);u.searchParams.set('decor',d.join(','));}
 return u.href;
}
export function defaultState(){
 return {schema:1,xp:0,careCount:0,focusCount:0,focusMinutes:0,awards:[],decor:[],
  timer:{mode:'focus',status:'idle',goal:'',studyLink:'',focusMinutes:25,breakMinutes:5,remainingMs:25*MINUTE,durationMs:25*MINUTE,endsAt:null,sessionId:null,sessionGoal:'',lastCompletedId:null},
  history:[],audio:{track:'morning',volume:32},postcard:''};
}
export function loadState(raw){
 const d=defaultState(),r=raw&&typeof raw==='object'?raw:{},t=r.timer&&typeof r.timer==='object'?r.timer:{};
 d.xp=asNum(r.xp,0,0,1e7);d.careCount=asNum(r.careCount,0,0,1e7);d.focusCount=asNum(r.focusCount,0,0,1e7);d.focusMinutes=asNum(r.focusMinutes,0,0,1e9);
 d.awards=Array.isArray(r.awards)?[...new Set(r.awards.filter(x=>typeof x==='string'&&x.length<=120))].slice(-400):[];
 d.decor=normalizeDecor(r.decor).filter(x=>availableDecor(d.xp).includes(x));
 d.history=Array.isArray(r.history)?r.history.filter(h=>h&&typeof h.id==='string'&&finite(h.completedAt)&&finite(h.minutes)).slice(0,30).map(h=>({id:text(h.id,100),goal:text(h.goal,100),minutes:asNum(h.minutes,1,1,180),completedAt:h.completedAt,reflection:text(h.reflection,500)})):[];
 const f=asNum(t.focusMinutes,25,1,180),b=asNum(t.breakMinutes,5,1,30),m=t.mode==='break'?'break':'focus',dur=(m==='focus'?f:b)*MINUTE;
 const status=['idle','running','paused'].includes(t.status)?t.status:'idle';
 const id=text(t.sessionId,100)||null;const valid=(status==='running'||status==='paused')&&id&&finite(t.durationMs)&&t.durationMs>=MINUTE&&t.durationMs<=180*MINUTE&&(status==='paused'||finite(t.endsAt));
 d.timer={mode:m,status:valid?status:'idle',goal:text(t.goal,100),studyLink:text(t.studyLink,300),focusMinutes:f,breakMinutes:b,remainingMs:valid?asNum(t.remainingMs,dur,0,dur):dur,durationMs:valid?asNum(t.durationMs,dur,MINUTE,180*MINUTE):dur,endsAt:valid&&status==='running'?t.endsAt:null,sessionId:valid?id:null,sessionGoal:valid?text(t.sessionGoal,100):'',lastCompletedId:d.history.find(h=>h.id===t.lastCompletedId)?.id||null};
 d.audio={track:['morning','mist','night'].includes(r.audio?.track)?r.audio.track:'morning',volume:asNum(r.audio?.volume,32,0,100)};d.postcard=text(r.postcard,400);return d;
}
export function readStorage(storage,key){try{return loadState(JSON.parse(storage.getItem(key)||'{}'))}catch{return defaultState()}}
export function remaining(timer,now=Date.now()){return timer.status==='running'?Math.max(0,timer.endsAt-now):Math.max(0,timer.remainingMs);}
function award(s,id,xp){if(s.awards.includes(id))return false;s.awards.push(id);s.awards=s.awards.slice(-400);s.xp=Math.min(1e7,s.xp+xp);return true;}
function resetTo(t,mode=t.mode){t.mode=mode;t.status='idle';t.durationMs=(mode==='focus'?t.focusMinutes:t.breakMinutes)*MINUTE;t.remainingMs=t.durationMs;t.endsAt=null;t.sessionId=null;t.sessionGoal='';}
export function tick(state,now=Date.now()){
 const t=state.timer;if(t.status!=='running'||remaining(t,now)>0)return null;
 if(t.mode==='focus'){
  const id=t.sessionId,minutes=Math.round(t.durationMs/MINUTE),goal=t.sessionGoal,completedAt=t.endsAt;
  if(id&&award(state,'focus:'+id,Math.max(2,Math.round(minutes/5)))){state.focusCount++;state.focusMinutes+=minutes;state.history.unshift({id,goal,minutes,completedAt,reflection:''});state.history=state.history.slice(0,30);t.lastCompletedId=id;}
  resetTo(t,'break');return 'focus-complete';
 }
 resetTo(t,'focus');return 'break-complete';
}
export function timerAction(state,action,now=Date.now(),makeId=()=>globalThis.crypto?.randomUUID?.()||('f'+now+'-'+Math.random().toString(36).slice(2,10))){
 const finished=tick(state,now);if(finished&&!['configure','reflection'].includes(action.type))return finished;
 const t=state.timer;
 switch(action.type){
  case 'configure':
   if(t.status!=='idle')break;
   if(typeof action.goal==='string')t.goal=text(action.goal,100);
   if(typeof action.studyLink==='string')t.studyLink=text(action.studyLink,300);
   if(action.focusMinutes!==undefined)t.focusMinutes=asNum(action.focusMinutes,t.focusMinutes,1,180);
   if(action.breakMinutes!==undefined)t.breakMinutes=asNum(action.breakMinutes,t.breakMinutes,1,30);
   resetTo(t);break;
  case 'switch':
   if(t.status==='idle')resetTo(t,action.mode==='break'?'break':'focus');break;
  case 'start':
   if(t.status==='running')break;
   if(t.status==='idle'){t.sessionId=text(makeId(),100);t.sessionGoal=t.goal;t.durationMs=(t.mode==='focus'?t.focusMinutes:t.breakMinutes)*MINUTE;t.remainingMs=t.durationMs;}
   t.endsAt=now+t.remainingMs;t.status='running';return t.mode==='focus'?'focus-start':'break-start';
  case 'pause':
   if(t.status==='running'){t.remainingMs=remaining(t,now);t.endsAt=null;t.status='paused';return 'pause';}break;
  case 'reset':
   resetTo(t);return 'reset';
  case 'reflection': {
   const row=state.history.find(h=>h.id===action.id);if(row)row.reflection=text(action.note,500);break;}
 }
 return finished;
}
export function care(state,kind,now=Date.now()){
 if(!CARE.includes(kind))return false;
 state.careCount++;return award(state,'care:'+kind+':'+Math.floor(now/(10*MINUTE)),1);
}
export function setDecoration(state,id,on){if(!availableDecor(state.xp).includes(id))return false;state.decor=normalizeDecor(on?[...state.decor,id]:state.decor.filter(x=>x!==id));return true;}
export function safeStudyLink(raw){try{const u=new URL(raw);return (u.protocol==='https:'||u.protocol==='http:')&&!u.username&&!u.password&&u.href.length<=300?u.href:null}catch{return null}}
export function levelFor(xp){if(xp>=70)return {name:'长久相伴',next:100,start:70};if(xp>=35)return {name:'温柔小树',next:70,start:35};if(xp>=15)return {name:'新芽伙伴',next:35,start:15};if(xp>=5)return {name:'小小发芽',next:15,start:5};return {name:'小小种子',next:5,start:0};}
export function formatCountdown(ms){const n=Math.max(0,Math.ceil(ms/1000));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
