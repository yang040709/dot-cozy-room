// Dot's original miniature shadow theatre. Projects polygonal wooden solids along
// one constant light direction. The score compares the projected filled silhouettes.
const NS="http://www.w3.org/2000/svg", R=Math.PI/180;
const oval=(cx,cy,rx,ry,n=24)=>Array.from({length:n},(_,i)=>[cx+rx*Math.cos(i*2*Math.PI/n),cy+ry*Math.sin(i*2*Math.PI/n)]);
const block=(poly,th=2)=>({poly,th});
const egg=(x,y,w,h,th)=>block(oval(x,y,w,h),th);
const object=(name,origin,parts,start,answer,color)=>({name,origin,parts,start,answer,color});
const scenes=[
 {title:"窗边的小兔",story:"两片木叶竖起来，圆石就长出了兔耳。",fixed:[egg(0,-7,17,15,3),egg(0,-26,22,14,4),egg(-21,-27,6,6,2)], pieces:[
 object("左木叶",[-6,3],[egg(0,15,5.4,18,2.5)],74,18,"#ba815c"),
 object("右木叶",[6,3],[egg(0,15,6,19,2.6)],-80,-20,"#65897b")]},
 {title:"折帆出港",story:"两块三角木片，一面迎风，一面收紧。",fixed:[block([[-39,-14],[35,-14],[23,-28],[-24,-28]],3),block([[-2,-14],[1,-14],[1,34],[-2,34]],1)],pieces:[
 object("长三角帆",[0,-10],[block([[-2,1],[-32,4],[-2,41]],2)],-85,0,"#b46d59"),
 object("小三角帆",[3,-10],[block([[0,0],[25,3],[0,28]],1.7)],96,-8,"#709098")]},
 {title:"一株新芽",story:"把两瓣木片转向窗光，拼出清晨的第一棵芽。",fixed:[block([[-17,-19],[17,-19],[13,-37],[-13,-37]],3),block([[-20,-15],[20,-15],[20,-20],[-20,-20]],2),block([[-1.8,-15],[1.8,-15],[1.8,15],[-1.8,15]],1)],pieces:[
 object("低枝叶",[0,0],[block([[0,-1],[-6,5],[-8,15],[-6,24],[0,34],[6,23],[7,13],[4,4]],2.8)],-50,54,"#8b9b74"),
 object("高枝叶",[0,12],[block([[0,-1],[-5,7],[-5,15],[-3,23],[0,29],[5,18],[6,9],[4,3]],2.1)],67,-38,"#bc8c60")]}
];
let seq=0;
const clamp=(n,l,h)=>Math.min(h,Math.max(l,n));
function hull(pts){
 const p=pts.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]),cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),a=[],b=[];
 for(const v of p){while(a.length>1&&cross(a[a.length-2],a[a.length-1],v)<=0)a.pop();a.push(v);}
 for(let i=p.length-1;i>=0;i--){const v=p[i];while(b.length>1&&cross(b[b.length-2],b[b.length-1],v)<=0)b.pop();b.push(v);}
 return a.slice(0,-1).concat(b.slice(0,-1));
}
function verts(part,deg,origin){
 const a=deg*R, c=Math.cos(a), s=Math.sin(a), yaw=(15+20*s)*R, cy=Math.cos(yaw),sy=Math.sin(yaw);
 return [-part.th,part.th].flatMap(z=>part.poly.map(([x,y])=>{
  const nx=x*cy+z*sy, nz=z*cy-x*sy;
  return [origin[0]+nx*c-y*s,origin[1]+nx*s+y*c,nz];
 }));
}
function project(parts,deg=0,origin=[0,0],lamp=true){
 return parts.map(part=>hull(verts(part,deg,origin).map(([x,y,z])=>lamp?[x+.27*z,y+.12*z]:[x+.65*z,y+.32*z])));
}
const xy=p=>p.map(([x,y])=>x.toFixed(2)+","+(-y).toFixed(2)).join(" ");
const polys=(list,props="")=>list.map(p=>'<polygon points="'+xy(p)+'" '+props+'/>').join("");
const minrot=(target,now)=>((target-now+540)%360)-180;
const coordVal=(n)=>n>0?"+"+n+"°":n+"°";
const W=128,H=112;
function scoreCanvas(){
 const canvas=document.createElement("canvas");canvas.width=W;canvas.height=H;return canvas.getContext("2d",{willReadFrequently:true});
}
function mask(ctx,shapes){
 ctx.clearRect(0,0,W,H);ctx.fillStyle="#000";ctx.beginPath();
 for(const vs of shapes){vs.forEach(([x,y],i)=>{const xx=W/2+x*1.08,yy=H/2-y*1.08;if(!i)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy)});ctx.closePath();}
 ctx.fill();const data=ctx.getImageData(0,0,W,H).data, out=new Uint8Array(W*H);
 for(let i=0;i<out.length;i++)out[i]=data[i*4+3]>127?1:0;return out;
}
function iou(a,b){let j=0,u=0;for(let i=0;i<a.length;i++){j+=a[i]&b[i];u+=a[i]|b[i];}return u?j/u:1;}
function line(el,text){el.textContent=text;}
function lampScene(id){
 return `<defs>
 <radialGradient id="${id}wall" cx="61%" cy="37%" r="75%"><stop stop-color="#fff5d5"/><stop offset=".47" stop-color="#f4e4c2"/><stop offset="1" stop-color="#cebba0"/></radialGradient>
 <linearGradient id="${id}desk" x2="0" y2="1" gradientUnits="objectBoundingBox" gradientTransform="rotate(4)"><stop stop-color="#b58664"/><stop offset=".65" stop-color="#c79b75"/><stop offset="1" stop-color="#966d52"/></linearGradient>
 <linearGradient id="${id}shade" x1="0" x2="1" y1="0" y2=".6"><stop stop-color="#6c9283"/><stop offset=".7" stop-color="#648677"/><stop offset="1" stop-color="#3d6257"/></linearGradient>
 <pattern id="${id}dots" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".42" fill="#8d7050" opacity=".25"/></pattern>
 </defs>
 <rect width="430" height="233" rx="13" fill="url(#${id}wall)"/><rect width="430" height="192" fill="url(#${id}dots)"/>
 <path d="M0 183H430V233H0Z" fill="url(#${id}desk)"/><path d="M0 184H430" stroke="#89674e" opacity=".45"/>
 <path d="M0 207Q109 200 193 207T430 213 M0 221Q100 213 195 224T430 225" fill="none" stroke="#8d7159" opacity=".27"/>
 <path d="M57 112 L179 25 Q313 7 378 139 L94 180Z" fill="#fff6d9" opacity=".12"/>
 <g fill="none" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="44" cy="200" rx="31" ry="5" fill="#584a3d" opacity=".22"/><path d="M43 194 L25 147 L54 106" stroke="#385249" stroke-width="6"/><path d="M44 192 L29 148 L56 109" stroke="#97a89c" stroke-width="2"/><circle cx="26" cy="148" r="5" fill="#547466" stroke="#3d554b"/><path d="M23 195Q42 185 59 194L61 198H20Z" fill="#507466" stroke="#344d43"/><path d="M49 105Q54 91 65 98L80 108 61 127Z" fill="url(#${id}shade)" stroke="#456452"/><path d="M61 126L80 108" stroke="#f6d79a" stroke-width="4"/></g>
 <path d="M119 18h12 M119 18v12 M394 18h-12 M394 18v12 M119 167h12 M119 167v-12 M394 167h-12 M394 167v-12" fill="none" stroke="#998570" opacity=".52"/>
 <g data-t="goal"></g><g data-t="live"></g><g data-t="edge" pointer-events="none"></g><g data-t="props"></g>
 </svg>`;
}
export function mount(container,api={}){
 if(!container||typeof container.append!=="function")throw new TypeError("mount requires a container");
 const id="dst"+(++seq)+"-", root=document.createElement("section"), ctrl=new AbortController(), opt={signal:ctrl.signal};
 root.className="dot-shadowtoy";root.setAttribute("aria-label","影子谜");
 root.innerHTML=`<header class="dst-head"><div><small>DOT ATELIER &nbsp; / &nbsp; LIGHT STUDIES</small><h3>影子谜</h3></div><span class="dst-pill" data-t="count"></span></header>
 <div class="dst-titles"><h4 data-t="title"></h4><div data-t="levels" class="dst-levels" role="group" aria-label="选关"></div></div>
 <p class="dst-copy" data-t="story"></p>
 <div class="dst-wall"><svg viewBox="0 0 430 233" role="img" aria-label="独立虚拟投影灯、手工木件与投在虚拟墙面的影子" data-t="stage">${lampScene(id)}</div>
 <div class="dst-legend"><span><i></i>当前影子</span><span><i></i>目标虚线</span><b data-t="percent"></b></div>
 <div class="dst-track" role="meter" aria-valuemin="0" aria-valuemax="100" aria-label="影子吻合度" data-t="meter"><i></i></div>
 <div class="dst-controls"><div data-t="pieces" class="dst-pieces" role="group" aria-label="选择木件"></div><div class="dst-dial"><label data-t="label" for="${id}slider"></label><output data-t="angle" for="${id}slider"></output></div>
 <input id="${id}slider" data-t="range" type="range" min="-180" max="180" step="1" aria-label="当前木件角度">
 <p class="dst-help">这是独立虚拟投影玩具。选一块木件，左右拖动画面或滑杆旋转，也可以用方向键微调。</p></div>
 <div class="dst-status" data-t="status" role="status" aria-live="polite" aria-atomic="true"></div>
 <footer class="dst-actions"><button type="button" data-a="hint">给个提示</button><button type="button" data-a="reset">重置本关</button><button type="button" data-a="next" hidden>下一关 →</button></footer>`;
 container.append(root);
 const q=n=>root.querySelector('[data-t="'+n+'"]'), ctx=scoreCanvas();
 if(!ctx){line(q("status"),"当前浏览器无法绘制影子，请换一个支持画布的浏览器。");return ()=>root.remove();}
 const stage=q("stage"),range=q("range"), next=root.querySelector('[data-a="next"]'), completed=new Set();
 const baseTX="translate(252 95) scale(1.62)";
 let level,scene,angles,active=0,fixed,targets,whole,targetParts,won=false,raf=0,disposed=false,drag=null,hints=0,lastHint=-1;
 const makeButton=(act,n,txt)=>{const b=document.createElement("button");b.type="button";b.dataset.a=act;b.dataset.n=n;line(b,txt);return b;};
 scenes.forEach((s,i)=>{const b=makeButton("level",i,"0"+(i+1));b.setAttribute("aria-label","第"+(i+1)+"关："+s.title);q("levels").append(b);});
 function choose(i){
  if(i<0||i>=scene.pieces.length)return;active=i;range.value=angles[i];line(q("label"),scene.pieces[i].name+"旋钮");line(q("angle"),coordVal(angles[i]));
  range.setAttribute("aria-label",scene.pieces[i].name+"旋转角度");
  range.setAttribute("aria-valuetext",coordVal(angles[i]));
  q("pieces").querySelectorAll("button").forEach((b,k)=>b.setAttribute("aria-pressed",""+(k===i)));
 }
 function open(i){
  level=i;scene=scenes[level];angles=scene.pieces.map(p=>p.start);fixed=project(scene.fixed);targets=scene.pieces.map(p=>project(p.parts,p.answer,p.origin));
  whole=mask(ctx,[...fixed,...targets.flat()]);targetParts=targets.map(ps=>mask(ctx,ps));won=false;hints=0;lastHint=-1;next.hidden=true;
  line(q("title"),scene.title);line(q("count"),"第 "+(i+1)+" / "+scenes.length+" 关");line(q("story"),scene.story);
  q("levels").querySelectorAll("button").forEach((b,k)=>{b.setAttribute("aria-pressed",""+(k===level));b.title=scenes[k].title;});
  q("pieces").replaceChildren(...scene.pieces.map((p,k)=>makeButton("piece",k,(k?"B · ":"A · ")+p.name)));
  q("goal").setAttribute("transform",baseTX);q("live").setAttribute("transform",baseTX);q("edge").setAttribute("transform",baseTX);
  q("goal").innerHTML=polys([...fixed,...targets.flat()],'fill="#ab8a55" fill-opacity=".16"');
  q("edge").innerHTML=polys([...fixed,...targets.flat()],'fill="none" stroke="#886a45" opacity=".85" stroke-width=".8" stroke-dasharray="2.3 2.4" stroke-linejoin="round"');
  choose(0);line(q("status"),"先看墙上的虚线，再转动桌上的木件。");draw();
 }
 function note(text){line(q("status"),text);}
 function draw(){
  raf=0;if(disposed)return;
  const shapes=scene.pieces.map((p,i)=>project(p.parts,angles[i],p.origin));
  q("live").innerHTML=polys(fixed,'fill="#645848"')+shapes.map((ps,k)=>'<g data-pick="'+k+'" fill="#645848">'+polys(ps)+'</g>').join("");
  q("props").innerHTML=scene.pieces.map((p,i)=>{
   const g=project(p.parts,angles[i],[0,0],false),x=168+i*104,y=205,v=i===active;
   return '<g data-pick="'+i+'" cursor="grab" role="presentation" transform="translate('+x+' '+y+')"><rect x="-49" y="-42" width="98" height="57" fill="transparent"/><ellipse rx="40" ry="5" fill="#584935" opacity=".15"/><path d="M-25 1 Q0 -4 25 1 L25 4 Q0 9 -25 4Z" fill="'+(v?'#947249':'#8b7960')+'"/><ellipse rx="25" ry="4.4" fill="'+(v?'#edc88a':'#cfb38a')+'"/><g transform="scale(.67)">'+polys(g,'fill="'+p.color+'" stroke="#6f5a48" stroke-width="1" stroke-linejoin="round"')+'</g><circle r="2" fill="#dbc38e"/></g>';
  }).join("");
  const combined=iou(mask(ctx,[...fixed,...shapes.flat()]),whole);
  const per=shapes.map((ps,k)=>iou(mask(ctx,ps),targetParts[k]));
  const score=clamp(Math.round(100*(combined*.5+.5*per.reduce((a,b)=>a+b,0)/per.length)),0,100);
  line(q("percent"),"吻合 "+score+"%");q("meter").setAttribute("aria-valuenow",score);q("meter").firstElementChild.style.width=score+"%";
  const success=combined>=.938&&per.every(s=>s>=.85);
  if(success&&!won){
   won=true;next.hidden=false;line(next,level===scenes.length-1?"回到第一关 ↺":"下一关 →");note("拼出来了！墙上出现了「"+scene.title+"」。");root.dataset.won="true";
   if(!completed.has(level)){completed.add(level);if(typeof api?.onComplete==="function")api.onComplete({toy:"shadow",level:level+1,title:scene.title});}
  } else if(!success&&won){won=false;next.hidden=true;note("影子还差一点。");}
  root.dataset.won=String(success);
 }
 function schedule(){if(!raf&&!disposed)raf=requestAnimationFrame(draw);}
 function rotate(v){if(!Number.isFinite(v))return;angles[active]=clamp(Math.round(v),-180,180);choose(active);schedule();}
 function hint(){
  if(won){note("这幅影子已经对好了，可以换一关。");return;}
  const gaps=scene.pieces.map((p,i)=>minrot(p.answer,angles[i]));
  let idx=Math.abs(gaps[0])>=Math.abs(gaps[1])?0:1;if(lastHint!==idx)hints=0;lastHint=idx;hints++;choose(idx);schedule();
  // Slider values do not wrap at ±180: hint always names the reachable direction.
  const d=scene.pieces[idx].answer-angles[idx];note("提示："+scene.pieces[idx].name+"往滑杆"+(d>=0?"右":"左")+"转。"+(hints>1?"试试 "+coordVal(scene.pieces[idx].answer)+" 附近。":"留意木片最远的一端。"));
 }
 root.addEventListener("click",e=>{const b=e.target.closest("button[data-a]");if(!b||!root.contains(b))return;
  switch(b.dataset.a){case "level":open(+b.dataset.n);break;case "piece":choose(+b.dataset.n);schedule();break;case "reset":open(level);note("已恢复到本关的起点。");break;case "hint":hint();break;case "next":open((level+1)%scenes.length);break;}
 },opt);
 range.addEventListener("input",()=>rotate(+range.value),opt);
 stage.addEventListener("pointerdown",e=>{if(drag||e.button!==0)return;const pick=e.target.closest("[data-pick]");if(pick){choose(+pick.dataset.pick);schedule();}drag={id:e.pointerId,x:e.clientX,base:angles[active]};try{stage.setPointerCapture(e.pointerId);}catch{}},opt);
 stage.addEventListener("pointermove",e=>{if(drag&&e.pointerId===drag.id)rotate(drag.base+(e.clientX-drag.x)*240/Math.max(1,stage.getBoundingClientRect().width));},opt);
 const end=e=>{if(drag&&e.pointerId===drag.id)drag=null;};["pointerup","pointercancel","lostpointercapture"].forEach(s=>stage.addEventListener(s,end,opt));
 open(0);return ()=>{if(disposed)return;disposed=true;ctrl.abort();if(raf)cancelAnimationFrame(raf);if(drag&&stage.hasPointerCapture?.(drag.id))stage.releasePointerCapture(drag.id);root.remove();};
}
export default mount;

