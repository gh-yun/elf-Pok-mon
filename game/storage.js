"use strict";
// Filters, focused pets and checkboxes live only in the current warehouse view.
// Reference identity distinguishes even two identical pets. Only a lock belongs to a pet.
const protectedPet=p=>p.locked??(p.id===G.grove.starter);
const canLeaveTeam=p=>G.team.some(q=>q!==p&&q.hp>0);
const lockControl=p=>button(icon(protectedPet(p)?'lock':'unlock',19)+(protectedPet(p)?'解锁':'锁定'),'petLock',protectedPet(p)?'secure':'');
const releaseControl=(p,able)=>button('放生','releasePet','releaseBtn',!able||protectedPet(p),
 protectedPet(p)?'请先解锁这只伙伴':!able?'至少保留一只清醒的同行伙伴':'放生'+S(p).name);
const warehouse=(()=>{
 const size=15;
 const attrs={
  species:['物种',species.map(s=>s.name),p=>S(p).name],
  type:['属性',[...new Set(species.map(s=>s.type))],p=>S(p).type],
  grade:['资质',['SSS','SS','S','A','B','C','D'],grade],
  nature:['性格',natures.map(n=>n[0]),p=>natures[p.nat][0]],
  lock:['锁定状态',['已锁定','未锁定'],p=>protectedPet(p)?'已锁定':'未锁定']
 };
 let view=null,pending=null;
 function clear(){view=null;pending=null}
 function open(){
  if(B)return;
  clear();view={filters:{},page:0,active:G.box[0]||G.team[0],batch:false,checked:new Set()};
  renderBox()
 }
 function matches(p){
  return Object.entries(attrs).every(([k,[,,read]])=>!view.filters[k]||read(p)===view.filters[k])
 }
 function contents(){
  const filtered=G.box.filter(matches);
  const pages=Math.max(1,Math.ceil(filtered.length/size));
  view.page=clamp(view.page,0,pages-1);
  const start=view.page*size;
  return {total:filtered.length,pages,visible:filtered.slice(start,start+size)}
 }
 function resetSelection(page=0){
  view.checked.clear();view.active=null;view.page=page;
  renderBox()
 }
 function controls(){
  return Object.entries(attrs).map(([k,[title,options]])=>{
   const current=view.filters[k];
   const item=v=>`<option value="${v}" ${current===v?'selected':''}>${v||'全部'+title}</option>`;
   return `<select aria-label="${title}" data-filter="${k}" class="${current?'applied':''}">${['',...options].map(item).join('')}</select>`
  }).join('')+button('重置筛选','boxReset')
 }
 document.addEventListener('change',ev=>{
  if(layer!=='storage'||!view||!ev.target.matches('select[data-filter]'))return;
  const key=ev.target.dataset.filter;
  view.filters[key]=ev.target.value;
  resetSelection();
  $('.storage select[data-filter="'+key+'"]').focus({preventScroll:true})
 });
 function slot(p,i){
  if(!p)return '<div class="emptyCell" aria-hidden="true">'+icon('paw',31)+'</div>';
  const locked=protectedPet(p),checked=view.checked.has(p),active=view.active===p;
  const mark=locked?'<span class="cellLock">'+icon('lock',17)+'</span>':view.batch?'<span class="cellCheck">'+(checked?icon('check',18):'')+'</span>':'';
  const label=S(p).name+' Lv.'+p.lv+'　资质 '+grade(p)+'　'+natures[p.nat][0]+(locked?'　已锁定':checked?'　已勾选':'');
  return button(`<span class="cellGrade">${grade(p)}</span>${mark}<span class="cellArt">${pic(p.id,69)}</span><b>${S(p).name}</b><small>Lv.${p.lv} · ${natures[p.nat][0]}</small>`,
   'boxCell '+i,'petCell'+(checked?' marked':!view.batch&&active?' current':'')+(locked?' guarded':''),view.batch&&locked,label)
 }
 function teamList(){
  return Array.from({length:6},(_,i)=>{
   const p=G.team[i];
   if(!p)return '<div class="teamEmpty">'+icon('plus',18)+' 空位</div>';
   return button(pic(p.id,49)+`<div><div class="split"><b>${S(p).name} ${protectedPet(p)?icon('lock',16):''}</b><small>Lv.${p.lv}</small></div>${health(p)}</div>`,'boxTeam '+i,'mini'+(view.active===p?' picked':''),view.batch)
  }).join('')
 }
 function details(p){
  if(!p)return `<div class="noPet">${icon('paw',58)}<b>${G.box.length?'没有匹配的伙伴':'仓库还是空的'}</b><p>${G.box.length?'试试调整筛选条件。':'选中左侧同行伙伴，再点「寄存」。'}</p>${G.box.length?button('显示全部伙伴','boxReset','green'):''}</div>`;
  const member=G.team.includes(p),allowed=!member||canLeaveTeam(p),full=G.team.length>=6;
  const reason=member?allowed?'寄存后可随时取回。':'队伍须留一只清醒伙伴。':full?'队伍已满，请先寄存一只。':protectedPet(p)?'已锁定，无法放生。':'取回后会加入同行队伍。';
  const move=member?button('寄存','boxMove','green',!allowed):button('取回','boxMove','green',full);
  return `<div class="split detailHead"><b>${member?'同行伙伴':'寄存伙伴'}</b>${lockControl(p)}</div>
   <div class="portrait">${pic(p.id,100)}</div>
   <h3>${S(p).name} ${typeTag(S(p).type)}</h3><small>Lv.${p.lv}　${natures[p.nat][0]}　·　${p.hp?S(p).role:'昏迷'}</small>
   ${health(p)}
   <div class="ivTitle split"><b>资质 ${grade(p)}</b><span>${sum(p.iv)} / 186　${p.iv.filter(n=>n===31).length}V</span></div>
   <div class="ivGrid">${stats.map((s,i)=>`<span>${s} <b>${p.iv[i]}</b></span>`).join('')}</div>
   <div class="boxSkills">${p.skills.map(n=>'<span>'+n+'</span>').join('')}</div>
   <div class="detailEnd"><small>${reason}</small><div>${move+releaseControl(p,allowed)}</div></div>`
 }
 function batchDetails(visible){
  const count=view.checked.size,eligible=visible.filter(p=>!protectedPet(p)),full=eligible.length&&count===eligible.length;
  const list=visible.filter(p=>view.checked.has(p));
  return `<div class="split detailHead"><b>待放生　${count} 只</b>${button(full?'取消全选':'全选本页','boxAll','',!eligible.length)}</div>
   <div class="checkedList">${list.map(p=>`<div>${pic(p.id,40)}<span>${S(p).name}<small>Lv.${p.lv} · ${natures[p.nat][0]}</small></span><b>${grade(p)}　${sum(p.iv)}</b></div>`).join('')||
    `<div class="noPet">${icon('check',42)}<b>${eligible.length?'点击格子勾选':'暂无可选伙伴'}</b><p>${eligible.length?'锁定的伙伴不会被选中。':visible.length?'本页的伙伴都已锁定。':'请调整筛选条件。'}</p></div>`}</div>
   <div class="detailEnd"><small>筛选、翻页或退出会清空勾选。</small>${button('放生已选（'+count+'）','releasePet','releaseBtn',!count)}</div>`
 }
 function renderBox(){
  const {total,pages,visible}=contents(),{page,batch}=view;
  if(!G.team.includes(view.active)&&!visible.includes(view.active))view.active=visible[0];
  const cells=Array.from({length:size},(_,i)=>slot(visible[i],i)).join('');
  showLayer('storage',title('伙伴仓库','warehouse','lab','溪桥研究所　·　已寄存 '+G.box.length+' 只')+`
   <div class="warehouseLayout">
    <div class="boxParty"><div class="split"><h3>${icon('team',24)} 同行队伍</h3><b>${G.team.length} / 6</b></div>
     ${teamList()}<small>${batch?'批量放生只处理仓库里的伙伴。':'点选同行伙伴或仓库格子，在右侧查看资料、寄存或取回。'}</small>
    </div>
    <div class="boxFilters">${controls()}</div>
    <section class="boxMiddle">
     <div class="split boxTools"><h3>寄存区 <small>共 ${total} 只</small></h3>
       ${button(batch?'退出批量':icon('checklist',20)+' 批量放生','boxBatch',batch?'':'batchStart',!batch&&!G.box.length)}</div>
     <div class="cellGrid">${cells}</div>
     <div class="pageControls">${button(icon('back',21),'boxPage -1','',page===0,'上一页')}<b>第 ${page+1} / ${pages} 页</b>${button(icon('go',21),'boxPage 1','',page+1===pages,'下一页')}</div>
    </section>
    <section class="boxDetail">${batch?batchDetails(visible):details(view.active)}</section>
   </div>`)
 }
 function movePet(p){
  const member=G.team.includes(p);
  if(member){
   if(!canLeaveTeam(p))return;
   G.box.push(G.team.splice(G.team.indexOf(p),1)[0]);firstAwake();
   view.filters={};view.page=floor((G.box.length-1)/size)
  }else{
   if(G.team.length>=6||!G.box.includes(p))return;
   G.team.push(G.box.splice(G.box.indexOf(p),1)[0])
  }
  view.active=p;
  persist();renderBox();toast(S(p).name+(member?' 已寄存':' 已回到队伍'))
 }
 function canRelease(p){
  return !protectedPet(p)&&(G.box.includes(p)||G.team.includes(p)&&canLeaveTeam(p))
 }
 function ask(pets){
  if(!pets.length||!pets.every(canRelease))return;
  pending={pets,from:layer};
  const warning=pets.some(p=>p.id===G.grove.starter)?'<p class="starterWarning">含启程伙伴，本次冒险无法在野外再次捕获它。</p>':'';
  const rows=pets.map(p=>`<div>${pic(p.id,49)}<b>${S(p).name}</b><span>Lv.${p.lv}</span><span>${natures[p.nat][0]}</span><span>资质 ${grade(p)}　${sum(p.iv)} / 186</span><small>${G.team.includes(p)?'同行':'仓库'}</small></div>`).join('');
  showLayer('releaseCheck',title('确认放生 '+pets.length+' 只伙伴？','leaf','releaseBack')+`<div class="pad">
   <p>放生后无法找回原来的伙伴。图鉴和宝箱记录会保留。</p>${warning}
   <div class="releaseList">${rows}</div>
   <div class="releaseFoot">${button('取消','releaseBack','green')+button('确认放生 '+pets.length+' 只','releaseYes','releaseYes')}</div></div>`)
 }
 function finishRelease(confirmed){
  if(layer!=='releaseCheck'||!pending)return;
  const {pets,from}=pending;pending=null;
  // Verify the same live objects again before committing a batch.
  const targets=new Set(pets);
  const valid=confirmed&&pets.every(canRelease)&&G.team.some(p=>p.hp>0&&!targets.has(p))&&
   (from==='party'?pets.length===1&&pets[0]===G.team[focusPet]:view.batch?
    targets.size===view.checked.size&&contents().visible.filter(p=>targets.has(p)&&view.checked.has(p)).length===targets.size:
    pets.length===1&&pets[0]===view.active);
  if(valid){
   for(const p of pets)if(!G.dex[p.id])G.dex[p.id]=1;
   G.team=G.team.filter(p=>!targets.has(p));G.box=G.box.filter(p=>!targets.has(p));
   firstAwake();persist()
  }
  if(from==='party')party(Math.min(focusPet,G.team.length-1),'data');
  else{
   if(confirmed){view.checked.clear();view.batch=false;view.active=null}
   renderBox()
  }
  if(confirmed)toast(valid?'已放生 '+pets.length+' 只伙伴，图鉴记录已保留。':'伙伴状态有变化，本次未放生。')
 }
 function dispatchBox(cmd,n){
  if(B)return;
  if(cmd==='box'){open();return}
  if(cmd==='releaseBack'||cmd==='releaseYes'){finishRelease(cmd==='releaseYes');return}
  const partyPage=layer==='party'&&tab==='data';
  if(!partyPage&&(layer!=='storage'||!view))return;
  const p=partyPage?G.team[focusPet]:view.active;
  if(cmd==='petLock'&&p&&(partyPage||!view.batch)){
   p.locked=!protectedPet(p);persist();
   if(partyPage)party(focusPet,tab);else renderBox();
   toast(S(p).name+(p.locked?' 已锁定':' 已解锁'));return
  }
  if(cmd==='releasePet'){
   if(partyPage||!view.batch){if(p)ask([p])}
   else ask(contents().visible.filter(q=>view.checked.has(q)));
   return
  }
  if(partyPage)return;
  const {visible,pages}=contents();
  switch(cmd){
   case 'boxReset':view.filters={};resetSelection();return;
   case 'boxPage':if(Math.abs(n)===1&&view.page+n>=0&&view.page+n<pages)resetSelection(view.page+n);return;
   case 'boxBatch':view.batch=!view.batch;resetSelection(view.page);return;
   case 'boxTeam':if(view.batch||!G.team[n])return;view.active=G.team[n];break;
   case 'boxMove':if(!view.batch&&p)movePet(p);return;
   case 'boxCell':{
    const q=visible[n];if(!q)return;
    if(!view.batch)view.active=q;
    else if(!protectedPet(q)){
     if(view.checked.has(q))view.checked.delete(q);else view.checked.add(q)
    }
    break
   }
   case 'boxAll':{
    if(!view.batch)return;
    const choices=visible.filter(q=>!protectedPet(q));
    view.checked=new Set(view.checked.size===choices.length?[]:choices);break
   }
   default:return
  }
  renderBox()
 }
 return {dispatchBox,clear}
})();

