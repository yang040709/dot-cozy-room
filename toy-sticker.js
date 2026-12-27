/* Dot Room / Toy 01. No dependencies, network requests or embedded artwork. */
export const poses = Object.freeze([
  ['wave','挥挥手','打个招呼'],['sip','喝咖啡','歇一小会'],['read','翻翻书','读到哪啦'],
  ['type','敲键盘','专注一下'],['stretch','伸懒腰','松松肩膀'],['sleep','打个盹','好梦呀'],
  ['think','想一想','有个点子'],['peek','探探头','偷偷看看'],['cheer','好耶！','完成啦']
].map(Object.freeze));
const instances = new WeakMap(), gates = new WeakMap();
const next = () => new Promise(resolve=>setTimeout(resolve,0));
const DEAD = Symbol('job replaced');
const shape = (n) => {const c=document.createElement('canvas'); c.width=c.height=n;return c;};
const encode = c => new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error('浏览器没有生成 PNG，请尝试标准尺寸。')),'image/png'));
const num = i=>String(i+1).padStart(2,'0');
const glyphs = [
  'M6 14V9m3 4V6m3 7V5m3 9V8m0 5 2-2c1-1 3 0 2 2l-2 4c-2 4-8 4-10 1l-3-4c-1-2 1-3 2-1l2 2',
  'M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5ZM16 10h2a3 3 0 0 1 0 6h-2M7 5l1 1m4-2 1 2',
  'M3 5c3-1 6 0 9 2 3-2 6-3 9-2v13c-3-1-6 0-9 2-3-2-6-3-9-2ZM12 7v13',
  'M3 7h18v11H3ZM6 10h1m3 0h1m3 0h1m3 0h0M6 14h2m3 0h6',
  'M4 9V4h5M4 4l6 6m10 5v5h-5m5 0-6-6',
  'M15 3c-7 0-11 8-7 14 3 5 10 5 13 0-8 2-12-6-6-14Z',
  'M9 16c0-2-3-3-3-7a6 6 0 1 1 12 0c0 4-3 5-3 7Zm1 3h4m-3 2h2',
  'M2 12c5-7 14-7 20 0-6 7-15 7-20 0Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  'm12 3 2.4 5.6 6 .7-4.5 4 1.4 6-5.3-3-5.3 3 1.4-6-4.5-4 6-.7Z'
];
function serial(renderer, fn) {
  const previous=gates.get(renderer)||Promise.resolve();
  const result=previous.then(fn), tail=result.catch(()=>{});
  gates.set(renderer,tail); tail.then(()=>{if(gates.get(renderer)===tail)gates.delete(renderer);});
  return result;
}
async function decode(blob){
  if(typeof createImageBitmap==='function'){try{return await createImageBitmap(blob);}catch{}}
  const url=URL.createObjectURL(blob), img=new Image();
  try{await new Promise((ok,no)=>{img.onload=ok;img.onerror=()=>no(new Error('PNG 无法读取，请重试。'));img.src=url;});return img;}finally{URL.revokeObjectURL(url);}
}
async function inspect(blob,size){
  if(!blob || blob.type!=='image/png' || !blob.size)throw new Error('房间未返回 PNG 图像。');
  const img=await decode(blob), c=shape(size);
  try{
    if(img.width!==size||img.height!==size)throw new Error('角色图片尺寸与所选尺寸不符。');
    const ctx=c.getContext('2d',{willReadFrequently:true});
    if(!ctx)throw new Error('浏览器未开启画布。');
    ctx.drawImage(img,0,0);
    const p=ctx.getImageData(0,0,size,size).data;let l=size,r=-1,t=size,b=-1,clear=0;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const a=p[(y*size+x)*4+3];if(!a)clear++;
      if(a>3){if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;if(y>b)b=y;}
    }
    if(r<=l||b<=t)throw new Error('这张角色图是空的。');
    if(clear<size*size*.02)throw new Error('角色底图不透明，已停止导出。');
    return {blob,box:[l,t,r-l+1,b-t+1]};
  }finally{img.close?.();c.width=c.height=1;}
}
async function cell(ctx,entry,x,y,n,edge,check){
  const img=await decode(entry.blob), tile=shape(n);
  try{check();
    const t=tile.getContext('2d'), [sx,sy,sw,sh]=entry.box;
    const rim=edge?Math.max(2,Math.round(n*.006)):0, scale=(n*.76-rim*2)/Math.max(sw,sh);
    const w=sw*scale,h=sh*scale,dx=(n-w)/2,dy=(n-h)/2;
    t.imageSmoothingEnabled=true;t.imageSmoothingQuality='high';
    const stamp=(ox=0,oy=0)=>t.drawImage(img,sx,sy,sw,sh,dx+ox,dy+oy,w,h);
    if(rim){
      for(let k=0;k<16;k++){const a=k*Math.PI/8;stamp(Math.cos(a)*rim,Math.sin(a)*rim);}
      t.globalCompositeOperation='source-in';t.fillStyle='#fff';t.fillRect(0,0,n,n);t.globalCompositeOperation='source-over';
    }
    stamp();ctx.drawImage(tile,x,y);
  }finally{img.close?.();tile.width=tile.height=1;}
}
export function dispose(container){instances.get(container)?.();}
export function mount(container,api={}){
  if(!container?.appendChild)throw new TypeError('Sticker workshop requires a DOM container.');
  dispose(container);
  const root=document.createElement('section');root.className='dsw';root.setAttribute('aria-label','Dot 贴纸工坊');root.lang='zh-CN';
  root.innerHTML=`<header class="dsw-hd"><small>DOT PRESS · TOY 01</small><h2>贴纸工坊<span>✳</span></h2><p>挑一个动作，把房间里的 Dot 印成贴纸。</p></header>
  <div class="dsw-body"><div class="dsw-view"><div class="dsw-paper"><img class="dsw-proof" alt="" hidden><span class="dsw-empty">正在准备印样…</span></div><div class="dsw-meta"><strong class="dsw-caption">单张印样</strong><span class="dsw-dim"></span></div></div>
  <div class="dsw-tools"><fieldset><legend>01　印什么</legend><div class="dsw-formats"><button type="button" data-format="single" aria-pressed="true">单张贴纸</button><button type="button" data-format="sheet" aria-pressed="false">3 × 3 套装</button></div></fieldset>
  <fieldset><legend>02　动作图鉴</legend><div class="dsw-poses"></div></fieldset>
  <fieldset><legend>03　出片设置</legend><div class="dsw-settings"><label>每格尺寸<select class="dsw-size"><option value="512">512 px</option><option value="768">768 px</option></select></label><label>底色<select class="dsw-bg"><option value="clear">透明</option><option value="green">纯绿抠像</option></select></label><label class="dsw-edge"><input type="checkbox">白描边</label></div></fieldset>
  </div></div><footer><p class="dsw-status" role="status" aria-live="polite" aria-atomic="true"></p><div class="dsw-actions"><button type="button" class="dsw-generate">重新生成</button><button type="button" class="dsw-cancel" hidden>取消</button><a class="dsw-save" aria-disabled="true" tabindex="-1">保存 PNG ↓</a></div></footer>`;
  container.appendChild(root);
  const $=s=>root.querySelector(s), list=$('.dsw-poses'), img=$('.dsw-proof'), empty=$('.dsw-empty'), save=$('.dsw-save'), cancel=$('.dsw-cancel'), retry=$('.dsw-generate'), status=$('.dsw-status'), dim=$('.dsw-dim'), caption=$('.dsw-caption');
  poses.forEach(([id,title,desc],i)=>{
    const btn=document.createElement('button');btn.type='button';btn.dataset.pose=id;btn.setAttribute('aria-pressed',String(i===0));btn.setAttribute('aria-label',title+'：'+desc);btn.title=desc;
    btn.innerHTML=`<span class="dsw-serial">${num(i)}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[i]}"/></svg><b>${title}</b>`;
    list.appendChild(btn);
  });
  const render=api.renderSticker, cache=new Map(), events=new AbortController();
  let selected=0,mode='single',generation=0,gone=false,url='',active=false;
  const on=(el,event,fn)=>el.addEventListener(event,fn,{signal:events.signal});
  function clearOutput(){
    img.hidden=true;img.removeAttribute('src');empty.hidden=false;
    save.removeAttribute('href');save.removeAttribute('download');save.setAttribute('aria-disabled','true');save.tabIndex=-1;
    if(url){URL.revokeObjectURL(url);url='';}
  }
  function setActive(b){active=b;cancel.hidden=!b;retry.hidden=b;empty.parentElement.setAttribute('aria-busy',String(b));}
  function current(job){if(gone||generation!==job)throw DEAD;}
  async function raw(id,n,job){
    const k=id+':'+n;
    if(cache.has(k))return cache.get(k);
    if(typeof render!=='function')throw new Error('角色渲染尚未连接，请返回房间后再试。');
    return serial(render,async()=>{
      current(job);if(cache.has(k))return cache.get(k);
      const blob=await render.call(api,id,n); current(job);
      const entry=await inspect(blob,n);current(job);
      if(cache.size>=12)cache.delete(cache.keys().next().value);cache.set(k,entry);return entry;
    });
  }
  async function go(){
    const job=++generation; clearOutput();setActive(true);
    const n=Number($('.dsw-size').value),green=$('.dsw-bg').value==='green',edge=$('.dsw-edge input').checked, sheet=mode==='sheet', ids=sheet?poses.map((_,i)=>i):[selected], full=n*(sheet?3:1);
    caption.textContent=sheet?'九宫格 · 全套动作':('NO.'+num(selected)+' / '+poses[selected][1]);
    dim.textContent=full+' × '+full+' px';empty.textContent='正在生成印样…';status.textContent='';
    const c=shape(full);
    try{
      const ctx=c.getContext('2d');if(!ctx)throw new Error('浏览器未开启画布。');
      if(green){ctx.fillStyle='#00ff00';ctx.fillRect(0,0,full,full);}
      for(let i=0;i<ids.length;i++){
        current(job);const pose=poses[ids[i]];status.textContent='正在制作 '+(i+1)+' / '+ids.length+'：'+pose[1];
        const entry=await raw(pose[0],n,job);current(job);
        await cell(ctx,entry,(i%3)*n,Math.floor(i/3)*n,n,edge,()=>current(job));await next();
      }
      current(job);const png=await encode(c);current(job);url=URL.createObjectURL(png);
      img.src=url;img.alt=sheet?'Dot 的九个动作，排列为三行三列':('Dot '+poses[selected][1]+'贴纸');img.hidden=false;empty.hidden=true;
      save.href=url;save.download='dot-'+(sheet?'nine-poses':poses[selected][0])+'-'+full+'-'+(green?'green':'alpha')+(edge?'-outline':'')+'.png';
      save.setAttribute('aria-disabled','false');save.tabIndex=0;status.textContent=(green?'纯绿底':'透明底')+' PNG 已就绪 · 每格四周至少约 12% 留白';
    }catch(e){if(e!==DEAD && !gone && generation===job){empty.textContent='未生成印样';status.textContent='未能生成：'+(e instanceof Error?e.message:'请稍后重试。');}}
    finally{c.width=c.height=1;if(!gone&&generation===job)setActive(false);}
  }
  on(root,'click',e=>{
    const button=e.target.closest?.('button');if(!button||!root.contains(button))return;
    if(button.dataset.pose){
      selected=poses.findIndex(p=>p[0]===button.dataset.pose);mode='single';
    }else if(button.dataset.format){mode=button.dataset.format;}
    else if(button===cancel){if(active){++generation;clearOutput();setActive(false);empty.textContent='印样已取消';status.textContent='已取消；可重新生成。';}return;}
    else if(button!==retry)return;
    list.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(mode==='single'&&i===selected)));
    root.querySelectorAll('[data-format]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.format===mode)));
    void go();
  });
  on(root,'change',()=>void go());
  const release=()=>{if(gone)return;gone=true;++generation;events.abort();clearOutput();cache.clear();root.remove();instances.delete(container);};
  instances.set(container,release);void go();return release;
}
