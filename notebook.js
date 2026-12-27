/* Dot room · local notebook. No requests, analytics, dependencies or global shortcuts. */
const VER = 1, MAX = 180, TITLE = 90, BODY = 30000, CAP = 1600000;
const validId = /^[A-Za-z0-9_-]{1,80}$/;
const dateOK = n => Number.isSafeInteger(n) && n >= 0 && n <= 8640000000000000;
const cuid = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
function decode(raw) {
  if (typeof raw !== "string" || raw.length > CAP) throw Error("size");
  const obj = JSON.parse(raw);
  if (obj?.version !== VER || !Array.isArray(obj.notes) || obj.notes.length > MAX) throw Error("format");
  const ids = new Set();
  return obj.notes.map(row => {
    if (!row || typeof row.id !== "string" || !validId.test(row.id) || ids.has(row.id) ||
        typeof row.title !== "string" || row.title.length > TITLE ||
        typeof row.body !== "string" || row.body.length > BODY ||
        !dateOK(row.updated) || typeof row.archived !== "boolean") throw Error("record");
    ids.add(row.id);
    return {id:row.id,title:row.title,body:row.body,updated:row.updated,archived:row.archived};
  });
}
const pack = notes => JSON.stringify({version:VER,notes});
const el = (tag,cls,txt) => {const node=document.createElement(tag); if(cls)node.className="drnb-"+cls; if(txt!==undefined)node.textContent=txt; return node;};
const btn = (txt,fn,cls="btn") => {const n=el("button",cls,txt);n.type="button";n.addEventListener("click",fn);return n;};
const fmt = new Intl.DateTimeFormat("zh-CN",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",hour12:false});
const day = n => {const d=new Date(n);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");};
function download(text,name,type,root) {
  const url=URL.createObjectURL(new Blob([text],{type})); const a=el("a");a.href=url;a.download=name;root.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function urlGuest() {
  try{
    const u=new URL(location.href), q=u.searchParams;
    return q.has("visit") || q.has("guest") || q.get("mode")==="guest" || /(?:[?&#/])(?:visit|guest)(?:[=/&#]|$)/i.test(u.hash);
  }catch{return true;}
}
/** Mount inside the existing room panel. Owner must be explicit. Return a synchronous disposer. */
export function mount(container,api={}) {
  const root=el("section");root.className="drnb";root.setAttribute("aria-label","小屋手记");container.append(root);
  const head=el("header","head"), label=el("span","brand","ROOM JOURNAL"), heading=el("h2","heading","小屋手记");
  head.append(label,heading);root.append(head);
  const privateMode=api.guest !== false || api.isGuest === true || urlGuest();
  if(privateMode){
    root.append(el("p","guest","来访时，这本手记是合上的。笔记不会随房间链接分享。"));
    return ()=>root.remove();
  }
  const room=typeof api.roomKey==="string" && /^[A-Za-z0-9._:-]{1,96}$/.test(api.roomKey)?api.roomKey:"main";
  const key="dot-cozy-room:notebook:v1:"+room;
  let notes=[], selected="", archived=false, dirty=false, timer, last=null, blocked="", loaded=true, disposed=false;
  try{last=localStorage.getItem(key); if(last!==null)notes=decode(last);}catch(e){
    loaded=false;blocked="无法读取本机手记；本次内容仅暂存，不会覆盖旧数据。请导出备份。";
  }
  let active=()=>notes.find(n=>n.id===selected);
  const notice=el("p","notice","只存在当前浏览器，不会随小屋分享或跨设备同步。换设备或清理浏览器前，请导出备份。");root.append(notice);
  const tools=el("div","tools"), make=btn("＋ 写一页",()=>newNote(),"primary"),
    backup=btn("导出备份",()=>{try{download(pack(notes),"小屋手记-"+day(Date.now())+".json","application/json;charset=utf-8",root);report("已生成全部手记的本地备份。");}catch{report("下载未成功，请检查浏览器是否允许下载。");}}),
    load=btn("导入备份",()=>{pick.value="";pick.click();}),pick=el("input");pick.type="file";pick.accept=".json,application/json";pick.hidden=true;
  tools.append(make,backup,load,pick); root.append(tools);
  const layout=el("div","layout"),side=el("nav","side"),editor=el("div","editor");side.setAttribute("aria-label","手记目录");layout.append(side,editor);root.append(layout);
  const filters=el("div","filters"), current=btn("笔记",()=>switchView(false),"tab"), archive=btn("归档",()=>switchView(true),"tab");
  filters.append(current,archive);const search=el("input","search");search.type="search";search.placeholder="搜索标题或正文";search.setAttribute("aria-label","搜索手记");
  const list=el("div","list");side.append(filters,search,list);
  const empty=el("div","empty"),mark=el("span","eyebrow","A FRESH PAGE"),blankHead=el("h3","blankhead","留下一点今天的事"),blankText=el("p","hint","点「写一页」开始。可以记下刚弄懂的知识，也可以只写一句心情。");empty.append(mark,blankHead,blankText);
  const page=el("div","sheet"),meta=el("div","meta"),title=el("input","title"),body=el("textarea","body");title.type="text";title.placeholder="给这页起个标题";title.maxLength=TITLE;title.setAttribute("aria-label","笔记标题");body.maxLength=BODY;body.placeholder="从这里开始写……";body.setAttribute("aria-label","笔记正文");body.spellcheck=false;
  const actions=el("div","actions"),move=btn("归档这页",()=>toggleArchive()),one=btn("导出本页 .md",()=>{const n=active();if(!n)return;const name=(n.title.trim()||"无标题手记").replace(/[\\/:*?"<>|\x00-\x1f]/g,"_").slice(0,70);try{download("# "+(n.title.trim()||"无标题手记").replace(/[\r\n]+/g," ")+"\n\n"+n.body+"\n",name+".md","text/markdown;charset=utf-8",root);report("已生成这页的 Markdown 文件。");}catch{report("下载未成功，请检查浏览器是否允许下载。");}});
  actions.append(move,one);page.append(meta,title,body,actions);editor.append(empty,page);
  const status=el("div","status");status.setAttribute("role","status");status.setAttribute("aria-live","polite");root.append(status);
  function report(text){status.textContent=text;}
  function write(force=false){
    clearTimeout(timer);
    if(!dirty && !force)return true;
    if(blocked){report(blocked);return false;}
    try{
      const raw=pack(notes);if(raw.length>CAP){report("笔记过多或过长，本次更改尚未保存。请先导出，再缩短正文。");return false;}
      if(localStorage.getItem(key)!==last){blocked="另一标签页已修改手记。当前草稿未覆盖它，请先导出草稿，再重新打开。";report(blocked);return false;}
      localStorage.setItem(key,raw);last=raw;dirty=false;report("已保存在本机 · "+fmt.format(Date.now()));return true;
    }catch{report("未能保存在本机。请先导出备份，避免丢失。");return false;}
  }
  function ordered(){const q=search.value.trim().toLocaleLowerCase();return notes.filter(n=>n.archived===archived && (!q || n.title.toLocaleLowerCase().includes(q)||n.body.toLocaleLowerCase().includes(q))).sort((a,b)=>b.updated-a.updated);}
  function drawList(){
    current.setAttribute("aria-pressed",String(!archived));archive.setAttribute("aria-pressed",String(archived));
    list.replaceChildren();const visible=ordered();
    if(!visible.length){list.append(el("p","noitems",search.value?"没有匹配的手记":archived?"暂无归档":"还没有手记"));return;}
    for(const n of visible){
      const item=btn("",()=>{write();selected=n.id;drawList();drawPage();},"item");item.dataset.id=n.id;item.setAttribute("aria-current",String(n.id===selected));
      const text=el("span","itemtitle",n.title.trim()||"无标题手记"), time=el("time","time",fmt.format(n.updated));time.dateTime=new Date(n.updated).toISOString();item.append(text,time);list.append(item);
    }
  }
  function drawPage(){
    const n=active();const show=!!n&&n.archived===archived;empty.hidden=show;page.hidden=!show;
    if(!show){blankHead.textContent=archived?"归档留在这里":"留下一点今天的事";blankText.textContent=archived?"选中归档的手记，即可恢复到笔记列表。":"点「写一页」开始。可以记下刚弄懂的知识，也可以只写一句心情。";return;}
    title.value=n.title;body.value=n.body;title.readOnly=body.readOnly=archived;meta.textContent=(archived?"已归档 · ":"更新于 ")+fmt.format(n.updated);move.textContent=archived?"恢复这页":"归档这页";
  }
  function switchView(to){write();archived=to;search.value="";selected=ordered()[0]?.id||"";drawList();drawPage();}
  function newNote(){
    if(notes.length>=MAX){report("已达 "+MAX+" 页上限。可继续编辑已有笔记。");return;}
    clearTimeout(timer);const n={id:cuid(),title:"",body:"",updated:Date.now(),archived:false};notes.unshift(n);selected=n.id;archived=false;search.value="";dirty=true;write();drawList();drawPage();title.focus();
  }
  function change(){
    const n=active();if(!n||archived)return;
    n.title=title.value.slice(0,TITLE);n.body=body.value.slice(0,BODY);n.updated=Date.now();dirty=true;clearTimeout(timer);const item=[...list.children].find(x=>x.dataset.id===n.id);if(item){item.firstElementChild.textContent=n.title.trim()||"无标题手记";item.lastElementChild.textContent=fmt.format(n.updated);}report(blocked||"正在保存…");
    timer=setTimeout(()=>{write();drawList();meta.textContent="更新于 "+fmt.format(n.updated);},250);
  }
  function toggleArchive(){
    const n=active();if(!n)return;n.archived=!n.archived;n.updated=Date.now();dirty=true;
    const ok=write();selected=ordered()[0]?.id||"";drawList();drawPage();if(ok)report(n.archived?"已归档。可在「归档」中恢复。":"已恢复到「笔记」。");
  }
  search.addEventListener("input",()=>{drawList();const matches=ordered();if(!matches.some(n=>n.id===selected)){selected=matches[0]?.id||"";drawList();drawPage();}});
  title.addEventListener("input",change);body.addEventListener("input",change);
  const flush=()=>{if(dirty)write();};root.addEventListener("focusout",flush);
  // Prevent room navigation and gameplay keys from also handling editor input.
  root.addEventListener("keydown",e=>{if(e.key!=="Escape")e.stopPropagation();if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="s"){e.preventDefault();flush();}});
  root.addEventListener("keyup",e=>{if(e.key!=="Escape")e.stopPropagation();});
  pick.addEventListener("change",async()=>{
    const file=pick.files?.[0];if(!file)return;
    try{
      if(file.size>CAP*4)throw Error("size");const imported=decode(await file.text());if(disposed)return;
      if(!imported.length){report("这个备份没有手记。");return;}
      const ids=new Set(notes.map(n=>n.id));const extra=imported.filter(n=>!ids.has(n.id));if(!extra.length){report("这些手记已存在；未覆盖现有内容。");return;}
      const next=[...notes,...extra];if(next.length>MAX||pack(next).length>CAP)throw Error("limit");
      notes=next;archived=extra[0].archived;selected=extra[0].id;search.value="";dirty=true;const ok=write();drawList();drawPage();if(ok)report("已导入 "+extra.length+" 页；已有手记未覆盖。");
    }catch{if(!disposed)report("未导入：请选择小屋手记导出的有效 JSON 备份，并确认容量未超限。");}
  });
  const storageEvent=e=>{
    if(e.key!==key&&e.key!==null)return;
    if(dirty||blocked){if(dirty&&e.newValue!==last){blocked="另一标签页已修改手记。请先导出本页草稿，再重新打开。";report(blocked);}return;}
    try{const raw=localStorage.getItem(key);const updated=raw===null?[]:decode(raw);notes=updated;last=raw;selected=ordered().some(n=>n.id===selected)?selected:ordered()[0]?.id||"";drawList();drawPage();report("已显示本机另一标签页的更新。");}catch{blocked="本机数据暂时无法读取。已保留当前内容，请导出备份。";report(blocked);}
  };
  const hide=()=>{if(document.visibilityState==="hidden")flush();};window.addEventListener("storage",storageEvent);window.addEventListener("pagehide",flush);document.addEventListener("visibilitychange",hide);
  selected=ordered()[0]?.id||"";drawList();drawPage();report(loaded?"本机笔记 · 自动保存":blocked);
  return ()=>{if(disposed)return;disposed=true;flush();clearTimeout(timer);window.removeEventListener("storage",storageEvent);window.removeEventListener("pagehide",flush);document.removeEventListener("visibilitychange",hide);root.remove();};
}
