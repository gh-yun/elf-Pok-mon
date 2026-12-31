"use strict";
// Browser-only storage. WebView2 keeps using the native save/backup pair.
const webGame=(()=>{
 if(window.chrome?.webview)return null;
 const key='creek-trial',backup=key+'-backup';
 let last=null,previous=null,pending=null,storage=true,damaged=false,conflict=false;
 const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const int=(n,lo=0,hi=2147483647)=>Number.isInteger(n)&&n>=lo&&n<=hi;
 const vector=(a,max)=>Array.isArray(a)&&a.length===6&&a.every(n=>int(n,0,max));
 const flag=x=>typeof x==='boolean';
 const counterMap=x=>record(x)&&Object.entries(x).every(([k,n])=>/^[a-zA-Z0-9_-]+$/.test(k)&&Number.isFinite(n)&&n>=0);
 function validPet(p){
  return record(p)&&(p.locked===undefined||flag(p.locked))&&int(p.id,0,species.length-1)&&int(p.lv,1,100)&&int(p.hp,0,9999)&&int(p.xp,0,99999)
   &&int(p.nat,0,natures.length-1)&&int(p.tr,0,floor(p.lv/2))&&int(p.bond,0,100)&&flag(p.auto)
   &&int(p.plan,0,2)&&vector(p.iv,31)&&Array.isArray(p.plans)&&p.plans.length===3&&p.plans.every(a=>vector(a,80))
   &&(p.debt===undefined||int(p.debt,0,9999))&&Array.isArray(p.skills)&&int(p.skills.length,1,4)
   &&p.skills.every(s=>typeof s==='string'&&Object.hasOwn(moves,s))&&p.skills.some(s=>moves[s][1]>0)
 }
 function valid(g){
  if(!record(g)||g.version!==1||!int(g.step,0,4)||!int(g.direction,-1,2))return false;
  if(g.economy!==undefined){
   const w=g.economy;
   if(!record(w)||!int(w.coins)||!int(w.rematches,0,1)||!Array.isArray(w.claimed)
    ||w.claimed.length>species.length||!w.claimed.every(id=>int(id,0,species.length-1))||new Set(w.claimed).size!==w.claimed.length)return false
  }
  const s=g.stats;
  if(!record(s)||!flag(s.badge)||!int(s.catch)||!int(s.win)||!Number.isFinite(s.time)||s.time<0||!counterMap(s.observe))return false;
  if(s.lastFind!==undefined&&!Number.isFinite(s.lastFind)||s.clue!==undefined&&!flag(s.clue))return false;
  if(s.seen!==undefined&&(!record(s.seen)||!Object.values(s.seen).every(flag)))return false;
  if(g.region!==undefined||g.grove!==undefined){
   if(!record(g.grove)||!int(g.grove.starter,0,2))return false;
   let open=g.step===4&&s.clue===true;
   if(g.region!=='town'&&!(open&&g.region==='grove'))return false;
   for(const k of ['met','solved','found','won','done']){
    const done=g.grove[k];
    if(done!==undefined&&!flag(done)||done&&!open)return false;
    open=done===true
   }
  }
  return Array.isArray(g.team)&&int(g.team.length,1,6)&&g.team.every(validPet)&&Array.isArray(g.box)&&g.box.every(validPet)
   &&record(g.items)&&['berry','med','orb'].every(k=>int(g.items[k]))&&record(g.options)&&flag(g.options.sound)&&flag(g.options.share)
   &&record(g.pos)&&Number.isFinite(g.pos.x)&&Number.isFinite(g.pos.y)&&counterMap(g.dex)&&counterMap(g.timers)
   &&(g.wildUntil===undefined||counterMap(g.wildUntil))&&(g.savedAt===undefined||Number.isFinite(g.savedAt))
 }
 function decode(raw){
  if(!raw)return null;
  try{
   const obj=JSON.parse(raw.replace(/^\uFEFF/,''),(k,v)=>{
    if(['__proto__','constructor','prototype'].includes(k))throw Error();
    return v
   });
   return valid(obj)?obj:null
  }catch{return null}
 }
 function read(){
  try{last=localStorage.getItem(key);previous=localStorage.getItem(backup)}
  catch{storage=false;return {data:null}}
  const current=decode(last);
  if(current)return {data:current};
  // Do not silently overwrite a save produced by a newer game.
  let future=false;
  try{future=JSON.parse(last)?.version>1}catch{}
  const fallback=!future&&decode(previous);
  if(fallback)return {data:fallback,recovered:true};
  damaged=last!==null||previous!==null;
  return {data:null}
 }
 function write(data,replace=false){
  if(!storage)throw Error('当前浏览器无法保存。请在菜单中导出存档。');
  if(damaged&&!replace)throw Error('原存档无法读取，已停止写入。请先导出原文件或导入有效存档。');
  try{
   if(localStorage.getItem(key)!==last){conflict=true;throw Error()}
   const raw=JSON.stringify(data);
   if(raw===last)return;
   if(!valid(data))throw Error();
   if(decode(last)){localStorage.setItem(backup,last);previous=last}
   else if(!previous&&!damaged){localStorage.setItem(backup,raw);previous=raw}
   localStorage.setItem(key,raw);
   last=raw;damaged=false
  }catch{
   throw Error(conflict?'其他页面已更新进度。请先导出本页存档，再刷新。':'未能保存，原进度仍保留。请导出存档并检查浏览器可用空间。')
  }
 }
 function download(raw,label){
  const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;link.download='溪桥镇-'+label+'-'+new Date().toISOString().slice(0,10)+'.json';
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),15000)
 }
 function panel(message=''){
  pending=null;
  const current=G?S(lead()).name+'　Lv.'+lead().lv+'　·　'+(inGrove()?'回铃林':'溪桥镇'):'尚未开始冒险';
  const tip=message||(conflict?'其他页面已更新进度。导出当前进度后，请重新打开游戏。':damaged?'存档损坏或版本不兼容。原文件已保留，请先导出，再导入有效存档。':!storage?'浏览器禁止本地存储。关闭前请导出进度。':'进度保存在当前浏览器。换设备、移动游戏文件或清理浏览器数据前，请先导出。');
  const choices=button(icon('save')+(damaged?' 导出原文件':' 导出存档'),'webExport','green',!G&&!damaged)+button(icon('book')+' 导入存档','webImport','',conflict);
  const footer=button('恢复上次备份','webBackup','plain',!decode(previous)||conflict)+button(G?'返回菜单':'返回开场','webBack','green');
  showLayer('webPanel',title('旅行存档','save','webBack',location.protocol==='file:'?'离线版':'网页版')+
   '<div class="pad"><div class="fact">'+current+'</div><p class="webTip">'+tip+'</p><div class="rowcards">'+choices+
   '</div><p class="hint webTip">支持网页版导出的 JSON 文件，也可以选择 Windows 版 saves 文件夹里的 save.json 或 backup.json。</p>'+
   '<div class="actions">'+footer+'</div></div>')
 }
 function preview(raw){
  pending=decode(raw);
  if(!pending){panel('无法读取此存档。请检查文件是否完整、版本是否匹配。当前进度没有改变。');return}
  const p=pending.team[0],place=pending.region==='grove'?'回铃林':'溪桥镇';
  dialog(p.id,'导入这份存档？',place+'　·　同行 '+pending.team.length+' 只<br>首发　'+S(p).name+' Lv.'+p.lv+
   '<br><small>'+(G||damaged?'确认后会替换本页进度。请先导出要保留的存档。':'确认后将从这份进度继续。')+'</small>',
   button('取消','webPanel','plain')+button('确认导入','webApply','green'))
 }
 function pickFile(){
  const input=document.createElement('input');
  input.type='file';input.accept='.json,application/json';
  input.onchange=async()=>{
   const file=input.files[0];if(!file)return;
   if(file.size>16*1024*1024){panel('存档文件过大，请选择正确的 JSON 文件。');return}
   const view=$('.window');
   try{const raw=await file.text();if(view?.isConnected)preview(raw)}
   catch{if(view?.isConnected)panel('文件读取失败，请重新选择。')}
  };
  input.click()
 }
 async function apply(){
  if(!pending||sceneLoading||conflict)return;
  const next=pending;
  try{
   // A missing map must not invalidate a working save.
   await loadScene(next.region||'town',next.team[0].id);
   initEconomy(next);
   if(storage)write(next,true)
  }catch(err){
   try{await loadScene(G?.region||'town',G?lead().id:0)}catch{}
   panel(err.message);return
  }
  pending=null;G=next;dirty=false;nearKey='';hover=follow=encounter=null;
  moved=false;heldFor=0;second=-1;stopWalk();keys.clear();
  initRegion();closeLayer();render(performance.now()/1000);warn(storage?'':'本次进度仅在内存中，离开前请导出。');
  toast('已继续旅行，欢迎回到'+(inGrove()?'回铃林':'溪桥镇')+'！')
 }
 function dispatch(cmd){
  switch(cmd){
   case 'webPanel':panel();break;
   case 'webBack':pending=null;G?overlayMenu():intro();break;
   case 'webExport':download(damaged?(last??previous):JSON.stringify(G),'存档');break;
   case 'webImport':pickFile();break;
   case 'webBackup':preview(previous);break;
   case 'webApply':apply();break;
  }
 }
 const served=!window.creekArtwork&&/^https?:$/.test(location.protocol);
 if(served){
  const iconLink=document.createElement('link');iconLink.rel='icon';iconLink.href='./icon.png';document.head.append(iconLink);
  const link=document.createElement('link');link.rel='manifest';link.href='./manifest.webmanifest';document.head.append(link);
 }
 function start(){
  document.body.classList.add("touchGame");
  if(damaged)panel();
  else if(!storage)warn('浏览器无法保存，退出前请从菜单导出存档。');
  if(!served)return;
  if('serviceWorker' in navigator&&window.isSecureContext&&navigator.onLine){
   navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(reg=>{
    const worker=reg.installing;
    if(worker)worker.addEventListener('statechange',()=>{
     if(worker.state==='installed'&&navigator.serviceWorker.controller)toast('有新版本。关闭所有游戏页后重新打开即可更新。')
    });
   }).catch(()=>toast('未启用离线缓存，仍可在线游玩。'))
  }
 }
 return {read,write,dispatch,start,get blocked(){return damaged},get previewing(){return !!pending}}
})();
