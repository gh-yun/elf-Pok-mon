"use strict";
let pick=0,focusPet=0,activeMove=-1,tab='data',bookId=0,trainId=0,screenTask=null,obsKey='',counter=0;
const goBtn=(a='close',txt='返回')=>button(txt,a,'plain');
function intro(id=pick){
 pick=id;
 const cards=[0,1,2].map(i=>{
 let s=species[i],v=typemap[s.type];
 return button(`<div class="dome"><div class="stamp">${icon(v[0],23)}</div><i></i>${pic(i,174,'bob')}<span class="spark">✦</span><span class="spark small">✦</span></div><div class="cardtext"><h2>${s.name} ${typeTag(s.type)}</h2><strong>${s.job} · ${s.role}</strong><p>${['身手敏捷，先手伤害更高。<br>擅长在草丛中寻找树果。','擅长爆发，体力越低越勇猛。<br>冒险途中偶尔会捡到道具。','皮毛厚实，能抵挡更多伤害。<br>亲近野宠，捕捉更容易。'][i]}</p></div><b class="select">${icon('check',23)}</b>`,'pick '+i,'choice c'+i+(i===pick?' chosen':''))
 }).join('');
 const html=`<div class="raised">${icon('leaf',23)} 溪桥镇　启程日 ${icon('leaf',23)}</div>
 <h1>选择你的第一位伙伴</h1>
 <p class="leadtext">林博士为你准备了三只幼宠。今天没选的伙伴，未来也会在野外相遇。</p>
 <div class="choices">${cards}</div>
 <div class="decision">${button('和'+species[id].name+'一起出发　'+icon('go',25),'start '+id,'gold startBtn')}${webGame&&!G?button(icon('save')+' 导入存档','webImport','darkbtn webOpen'):''}</div>
 <div class="under">${G?button('取消重选，保留进度','resume','darkbtn'):'点击选择伙伴　 ·　 ← → 切换　 ·　 回车确认'}</div>`;
 showLayer('choose',html,'welcome')
}
function objective(){
 if(!G)return ['',''];
 if(forestOpen())return groveGoal();
 const needCatch=G.step===1||G.step===3&&G.team.length<2&&!G.box.length;
 if(needCatch&&!G.items.orb)return G.economy.coins>=goods.orb.price?['去商店购买捕捉器','shop']:['找小满复战赚金币','xia'];
 const any=needCatch&&actors.find(a=>a.id!==undefined&&available(a))?.k;
 if(needCatch&&!any)return ['野宠休息中，去商店看看','shop'];
 if(G.step===3&&needCatch)return ['再捕获一只同行伙伴',any];
 if(G.step===3&&G.team.length<2)return ['去研究所带上第二位伙伴','doc'];
 return [['去路牌旁找小满切磋','xia'],['观察并捕获一只野宠',any],['用训练靶完成一次专项训练','target'],['去桥头挑战巡桥员阿川','qiao'],['调查桥边的金纹鸟','bird']][G.step]
}
function updateHUD(){
 if(!G)return;
 syncFollowerArt();
 let p=lead(),[goal,k]=objective();
 $('#hud').innerHTML=`<div class="where hudPanel"> <div class="sun">${icon('sun',38)}</div><div><small>伊洛大陆　/　${inGrove()?'第二章':'启程日'}</small><h3>${inGrove()?'回铃林':'溪桥镇'}</h3></div></div>
 ${button(icon(G.step===4?'star':'flag',23)+'<span>'+goal+'</span>'+icon('go',20),'goto '+k,'quest hudPanel',false,'前往目标 · '+goal)}
 <div class="stock">${button(coinArt(32)+'<b>'+G.economy.coins+'</b><span>商店</span>','shop','walletBtn hudPanel',false,'旅行商店 [M] · '+G.economy.coins+' 金币')+button(['orb','berry','med'].map(k=>itemSymbol(k)+'<b>'+G.items[k]+'</b>').join(''),'bag','inventory hudPanel',false,'打开背包')+button(icon(G.options.sound?'sound':'mute',25),'sound','round hudPanel',false,'音效')+button(icon('save',24),'save','round hudPanel',false,'手动存档')}</div>
 ${button('<div class="headPet">'+pic(p.id,76)+'</div><div class="leadInfo"><div><strong>'+S(p).name+'</strong><b>Lv.'+p.lv+'</b></div>'+health(p)+meter(p.xp,need(p),'xp')+'</div>','team 0','leadBtn hudPanel')}
 <div id="near"></div>
 <div class="dock hudPanel">${[['team','队伍','Q'],['book','图鉴','T'],['bag','背包','B'],['menu','菜单','Esc']].map(([s,t,h])=>button(icon(s,30)+'<b>'+t+'</b>'+(s==='book'&&chestCount()?'<span class="dockChest">'+chestArt(32)+'</span>':''),s,'dockitem',false,t+'  ['+h+']')).join('')}</div>`;
 updateNear()
}
function overlayMenu(){
 showLayer('menu',title('旅行菜单','menu','close',inGrove()?'回铃林':'溪桥镇')+`<div class="pad"><div class="rowcards">${button(icon('save')+' 手动存档','save','green')+button(icon('full')+' 切换全屏','full')+button(icon(G.options.sound?'sound':'mute')+' 音效 '+(G.options.sound?'开':'关'),'sound')+button(icon('team')+' 共享经验 '+(G.options.share?'开':'关'),'share')}</div><div class="journal"><strong>启程日　${G.stats.badge?'已完成':G.step+' / 4'}</strong>
 ${['和小满切磋','捕获第一只野宠','完成专项训练','战胜巡桥员阿川'].map((s,i)=>`<div class="${G.step>i?'done':''}">${icon(G.step>i?'check':'flag',18)} ${s}</div>`).join('')}</div>
 ${forestOpen()?'<div class="mapJump"><div><b>第二章　·　三铃归位</b><small>'+objective()[0]+'</small></div>'+button(inGrove()?'返回溪桥镇':'前往回铃林','travel '+(inGrove()?'town':'grove'),'green')+'</div>':''}
 <p class="hint">点击地面移动，点击目标自动靠近。左上方任务也能带路。<br>方向键 / WASD 移动　Shift 奔跑　空格 互动　F11 全屏<br>Q 队伍　T 图鉴　B 背包　M 商店　F5 存档　Esc 返回</p>
 <div class="actions">${(webGame?button(icon('save')+' 存档管理','webPanel','webManager'):'')+button('重选初始伙伴','restart','plain')+button('属性克制','chart')+button('回到地图','close','green')}</div></div>`)
}
function chart(){
 showLayer('chart',title('属性克制速查','sword','menu')+`<div class="pad"><p>左侧属性攻击右侧目标造成 2 倍伤害，反向为 0.5 倍。</p><div class="table">${Object.entries(matchup).map(([s,t])=>'<div><b>'+s+'</b>'+icon('go',17)+t.split(' ').join('、')+(t?'':'无')+'</div>').join('')}</div><p class="hint">双属性倍率相乘。同属性招式另加成 1.5 倍。</p></div>`)
}
function bag(key='orb'){
 const items={
  orb:[itemNames.orb,'捕捉道具','在野外对战中选择「捕捉」使用。野宠体力越低，越容易捕捉。'],
  berry:[itemNames.berry,'食物','喂给伙伴能增加亲密度。也可在野外用 1 枚引诱任意野宠，捕获率提高 12 个百分点。'],
  med:[itemNames.med,'恢复道具','让一位清醒的伙伴恢复 25 点体力。昏迷的伙伴可以去研究所免费治疗。'],
  badge:['溪桥纪念章','纪念品',G.stats.clue?chapterHint():G.stats.badge?'巡桥员阿川送给你的纪念章。桥边来了一只金纹鸟，去看看吧。':'战胜木桥旁的巡桥员阿川，获得这枚纪念章。']
 };
 if(G.grove.found&&!G.grove.done)items.bell=[G.grove.won?'归途铜铃':'旧铜铃','任务物品',chapterHint()];
 const count=k=>k==='bell'?1:k==='badge'?Number(!!G.stats.badge):G.items[k];
 const emblem=(k,size)=>k==='bell'?pic('bell',size):k==='badge'?'<span class="packStar">'+icon('star',size)+'</span>':itemSymbol(k,size);
 const slots=Object.keys(items).map(k=>{
  const qty=count(k),label=items[k][0],badge=k==='badge';
  const qtyLabel=badge?(qty?'已获得':'未获得'):'×'+qty;
  return button(emblem(k,51)+'<span class="qty">'+qtyLabel+'</span><b>'+label+'</b>','bag '+k,
   'packSlot'+(key===k?' selected':'')+(qty?'':' depleted'),false,label+' '+qtyLabel)
 }).join('')+'<div class="packEmpty" aria-hidden="true"></div>'.repeat(12-Object.keys(items).length);
 const [name,category,info]=items[key],n=count(key);
 let action=key==='bell'?button(G.grove.won?'回桥头挂铃':'找岚青修铃',G.grove.won?'track bird':'track lan','green'):key==='orb'?button('查看野宠 '+icon('go',19),'book 3'):
  key==='badge'?button(G.grove.done?'查看记录':G.stats.clue?'查看线索':'前往木桥',G.stats.clue?'book 3':G.stats.badge?'track bird':'track qiao'):
  button(n?'使用':'已用完','feed '+key,'green',!n);
 showLayer('bag',title('旅行背包','bag','close','持有 '+Object.keys(items).filter(k=>count(k)>0).length+' 种物品')+`
  <div class="packBody"><div class="packGrid">${slots}</div>
  <section class="packDetail">
   <div class="packEmblem${n?'':' depleted'}">${emblem(key,72)}</div>
   <h2>${name}</h2>
   <small>${category}　·　${key==='badge'?(n?'已获得':'未获得'):'持有 '+n+' 个'}</small>
   <p>${info}</p>${action}
  </section></div>
  <div class="packFoot">${icon('pin',22)}<span>完成任务赚金币，也可以在草地上采集蜜树果。</span>${button(coinArt(24)+G.economy.coins+'　去商店 '+icon('go',18),'shop '+(goods[key]?key:'orb'),'green')}</div>`)
}
function feedScreen(k){
 const med=k==='med';
 showLayer('feed',title(itemNames[k]+' × '+G.items[k],'heart','bag '+k)+`<div class="pad">
 <p>${med?'选择需要治疗的伙伴。昏迷的伙伴请送回研究所。':'选择一位清醒的伙伴喂食，增加亲密度。'}</p>
 <div class="rowcards">${G.team.map((p,i)=>button(pic(p.id,58)+'<div>'+S(p).name+'<small>'+(med?'体力 '+p.hp+' / '+maxHP(p):'亲密度 '+p.bond)+'</small></div>','use '+k+' '+i,'',!G.items[k]||!p.hp||(med?p.hp>=maxHP(p):p.bond>=100))).join('')}</div></div>`)
}
async function trackWild(id){
 const where=habitat(id);
 if(!where||where!==G.region&&!await travel(where))return;
 const target=wildFor(id);
 if(!target){toast('附近的'+species[id].name+'刚刚离开，过一会儿再试。');return}
 closeLayer();depart(target)
}
function collectedSpecies(){
 const collected=new Set([...G.team,...G.box].map(p=>p.id));
 for(const s of species)if(G.dex[s.id]>0)collected.add(s.id);
 return collected
}
function library(id=0,filter='all-all'){
 const [state,element]=filter.split('-'),collected=collectedSpecies();
 const visible=species.filter(s=>(element==='all'||s.type===element)&&(state==='all'||(state==='owned')===collected.has(s.id)));
 const sp=visible.find(s=>s.id===id)||visible[0];
 bookId=sp?.id??-1;
 const pickId=sp?.id??id,action='book '+pickId+' ';
 const states=[['all','全部'],['owned','已收集'],['missing','未收集']].map(([k,name])=>button(name,action+k+'-'+element,state===k?'picked':'')).join('');
 const types=['all',...new Set(species.map(s=>s.type))].map(k=>button(k==='all'?'全部属性':icon(typemap[k]?.[0]||'star',16)+k,action+state+'-'+k,element===k?'picked':'')).join('');
 const filters=`<div class="dexFilters"><div>${states}</div><div>${types}</div><small>共 ${visible.length} 种</small></div>`;
 const cards=visible.map(s=>{
  const known=collected.has(s.id),selected=sp.id===s.id;
  const pending=hasChest(s.id);
  const card=button(`<span class="dexNum">NO. ${String(s.id+1).padStart(3,'0')}</span>
   <span class="dexPic">${pic(s.id,94)}</span><b>${s.name}</b><small>${pending?'点击宝箱领取':known?icon('check',16)+(G.economy.claimed.includes(s.id)?' 已领取':' 已收集'):G.stats.seen?.[s.id]?'已见过 · 未收集':'未收集'}</small>`,
   'book '+s.id+' '+filter,'dexCard'+(known?'':' unowned')+(selected?' selected':''));
  const chest=pending?button(chestArt(47),'chest '+s.id+' '+filter,'chestBtn',false,'领取'+s.name+'首捕宝箱 · 捕捉器和蜜树果各 1 枚'):'';
  return '<div class="dexEntry">'+card+chest+'</div>'
 }).join('');
 let body;
 if(sp){
  const owned=collected.has(sp.id);
  const where=habitat(sp.id),ready=where!=='grove'||forestOpen();
  const place=!where?'启程伙伴　·　溪桥镇研究所':where==='grove'?'回铃林　·　'+(sp.id<3?'林间草地':sp.id===6?'枫树丛':'泉边苔石'):'溪桥镇　·　'+['林间草地','镇上的花丛','木桥两侧的溪岸'][sp.id-3];
  body=`<div class="dexGrid"><div class="dexList">${cards}</div><section class="bio">
   <div class="portrait${owned?'':' unowned'}">${pic(sp.id,147)}</div>
   <h2>${sp.name} ${typeTag(sp.type)}</h2>
   <small>${roleTag(sp)} ${sp.role}　·　${owned?'已收集':'未收集'}</small>
   <p>${sp.lore}</p><div class="fact">${icon('pin',19)} ${place}</div>
   <div class="dexActions">${button('可学招式','guide '+sp.id+' '+filter)}${where?button((ready?where===G.region?'前往观察':where==='grove'?'去回铃林':'去溪桥镇':'调查金纹鸟后开放')+icon('go',19),'trackWild '+sp.id,'green',!ready):''}</div>
  </section></div>`
 }else{
  body=`<div class="dexEmpty">${icon('book',60)}<b>没有符合筛选条件的伙伴</b>${button('清除筛选','book '+pickId,'green')}</div>`
 }
 const count=chestCount();
 const hidden=count-visible.filter(s=>hasChest(s.id)).length;
 const hint=hidden?'当前筛选隐藏了 '+hidden+' 个首捕宝箱。'+button('查看全部宝箱','book '+species.find(s=>hasChest(s.id)&&!visible.includes(s)).id+' all-all','revealChests'):count?'点击伙伴图上的宝箱，领取捕捉器 ×1 和蜜树果 ×1。每种野宠仅限一次。':forestOpen()?'✦　'+chapterHint():'启程日可收集一只初始伙伴和三种野宠。调查金纹鸟后可前往回铃林。';
 showLayer('dex',title('伙伴图鉴','book','close','已收集 '+collected.size+' / '+species.length+' 种　·　'+(count?'待领宝箱 '+count+' 个':forestOpen()?'两地可收集 8 种':'本章可收集 4 种'))+filters+body+'<div class="note">'+hint+'</div>')
}
const roleIcons={'强攻':'sword','速攻':'bolt','治疗':'heart','防御':'shield'};
function roleTag(s){
 const sym=roleIcons[s.job];
 return `<span class="roleTag role-${sym}">${icon(sym,16)}${s.job}</span>`
}
function moveInfo(name){
 const [type,power,kind,effect,use]=moves[name];
 const capture=name==='安眠粉'?'<span class="captureHint">下回合捕获率提高 10 个百分点</span>':'';
 return `${typeTag(type)}<strong>${name}</strong><span class="moveKind">${kind}</span><b class="${power?'movePower':'moveUse'}">${power?'威力 '+power:use}</b><small>${effect}${capture}</small>`
}
function moveRow([name,lv],p){
 const info=moveInfo(name);
 if(!p)return `<div class="moveRow">${info}<span class="learnAt">${lv===1?'初始':lv+' 级'}</span></div>`;
 if(p.lv<lv)return `<div class="moveRow future">${info}<span class="learnAt">${icon('lock',16)}${lv} 级解锁</span></div>`;
 const ready=activeMove>=0;
 return button(info+`<span class="learnAt">${ready?icon('go',18)+'换上':icon('check',17)+'已学会'}</span>`,'swapmove '+name,'moveRow known',!ready)
}
function movePane(p){
 const plan=movePlan(S(p)),rest=plan.filter(([name])=>!p.skills.includes(name));
 const available=rest.some(([,lv])=>lv<=p.lv);
 const tip=!available?'已学招式均已装备，升级可解锁下方招式。':activeMove<0?'先选要换下的招式，再点下方已学招式。':'点「换上」替换「'+p.skills[activeMove]+'」，再点已选招式可取消。';
 const slots=p.skills.map((name,j)=>button(moveInfo(name),'equip '+j,'moveSlot'+(activeMove===j?' picked':''),!available)).join('');
 const next=rest.find(([,lv])=>lv>p.lv);
 const empty=p.skills.length<4&&next?`<div class="nextSlot">${icon('plus',20)}${next[1]} 级自动装备「${next[0]}」</div>`:'';
 return `<div class="moveHead"><b>已装备　${p.skills.length} / 4</b><small>${tip}</small></div>
  <div class="equippedMoves">${slots}${empty}</div>
  <div class="moveHead reserveHead"><b>招式库</b><small>威力是基础数值，选首发时可看预计伤害。</small></div>
  <div class="moveList">${rest.map(entry=>moveRow(entry,p)).join('')}</div>`
}
function moveGuide(id,filter){
 const s=species[id],back='book '+id+' '+filter;
 showLayer('moveGuide',title(s.name+' · 可学招式','book',back,'按学习等级排列')+`<div class="pad">
  <div class="guideIntro${collectedSpecies().has(id)?'':' unowned'}">${pic(id,72)}<h3>${s.name} ${typeTag(s.type)}</h3>${roleTag(s)}<b>${s.role}</b><small>最多装备 4 招</small></div>
  <div class="moveList">${movePlan(s).map(entry=>moveRow(entry)).join('')}</div>
  <div class="actions"><small>物理招式看物攻，特殊招式看特攻。变化招式不直接造成伤害。</small>${button(icon('back',19)+'返回图鉴',back,'green')}</div></div>`)
}
function petButton(p,i,act,sel=false,dis=false){
 return button(pic(p.id,54)+`<div><div class="split"><b>${S(p).name} ${act.startsWith('party ')?roleTag(S(p)):''}</b><small>Lv.${p.lv}</small></div>${health(p)}</div>`,act,'mini'+(sel?' picked':''),dis)
}
function party(i=0,t='data'){
 focusPet=i;tab=t;let p=G.team[i],s=S(p),nat=natures[p.nat];
 let body='';let a=p.plans[p.plan];
 if(t==='data')body=`<div class="profile"><div class="portrait">${pic(p.id,130)}</div><div class="basic"><h2>${s.name} ${typeTag(s.type)}</h2><p>Lv.${p.lv}　${roleTag(s)} ${s.role}　亲密 ${p.bond}</p>${health(p)}<div class="split">经验 ${p.xp}/${need(p)}<span>${nat[0]} · ${nat[4]}</span></div>${meter(p.xp,need(p),'xp')}</div></div>
 <div class="kit"><b>已装备</b>${p.skills.map(n=>'<span>'+n+'</span>').join('')}</div>
 <div class="traits"><div><b>${s.skill}</b>　${s.passive}</div><div><b>${s.field}</b>　${s.explore}</div></div>
 <div class="fact">资质 ${grade(p)} 级　${sum(p.iv)} / 186　 ·　${p.iv.filter(x=>x===31).length}V　 ·　喜爱${nat[3]}</div>
 <div class="stats">${stats.map((q,j)=>`<div>${q} <b>${calc(p,j)}${nat[1]===j&&j?'↑':nat[2]===j&&j?'↓':''}</b> <small>资质 ${p.iv[j]}/31</small></div>`).join('')}</div>`;
 if(t==='grow')body=`<div class="split growHead"><b>可分配 ${free(p)} / ${earn(p)} 点</b><span>单项上限 ${cap(p)}　专项训练 ${p.tr}/${quota(p)}</span></div>
 <div class="planpick">${[0,1,2].map(k=>button('方案 '+(k+1),'plan '+k,p.plan===k?'picked':'')).join('')}</div>
 <div class="points">${stats.map((name,j)=>`<div><span>${name}　<b>${calc(p,j)}</b></span>${meter(a[j],cap(p))}${button('−','point '+j+' -1','',a[j]<=0)}<b>${a[j]}</b>${button('+','point '+j+' 1','',a[j]>=cap(p)||!free(p))}</div>`).join('')}</div>
 <div class="actions">${button('重置','resetStats')+button('推荐加点','suggest','green')+button('自动分配 '+(p.auto?'开':'关'),'auto')}</div>
 <small>每点提高 2 点生命或 1 点其他能力。手动调整会关闭自动分配。</small>`;
 if(t==='moves')body=movePane(p);
 const actions=(t==='data'?lockControl(p)+releaseControl(p,canLeaveTeam(p)):'')+button(i?'设为首发':'当前首发','lead','green',!i||!p.hp)+button('前往训练靶','track target')+button('前往研究所','track doc');
 if(layer==='party'){
  const aside=$('.party aside');
  G.team.forEach((q,j)=>{
   const old=aside.children[j],markup=petButton(q,j,'party '+j,j===i);
   const tmp=document.createElement('template');tmp.innerHTML=markup;
   const fresh=tmp.content.firstElementChild;
   old.className=fresh.className;
   if(old.innerHTML!==fresh.innerHTML)old.replaceChildren(...fresh.childNodes)
  });
  all('.party .tabs button').forEach(b=>b.classList.toggle('picked',b.dataset.a==='tab '+t));
  $('.party .pane').innerHTML=body;
  $('.party section>.actions').innerHTML=actions;
  return
 }
 showLayer('party',title('同行队伍','team','close',G.team.length+' / 6')+`<div class="columns"><aside>${G.team.map((q,j)=>petButton(q,j,'party '+j,j===i)).join('')}<p class="hint">第一位伙伴跟随你探索。开战前可单独选择本场首发。</p></aside><section><div class="tabs">${[['data','资料'],['grow','培养'],['moves','招式']].map(([k,tx])=>button(tx,'tab '+k,k===t?'picked':'')).join('')}</div><div class="pane">${body}</div><div class="actions">${actions}</div></section></div>`)
}

function lab(){
 showLayer('lab',title('溪桥研究所','heart')+`<div class="pad"><div class="talk"><div class="face">${pic('doc',155)}</div><div><div class="speaker">林博士</div>
 <p>“伙伴累了就来歇歇吧。队伍满了，我也可以照看新来的小家伙。”</p>
 <div class="fact">首次捕获一种野宠后，点图鉴里的宝箱领取物资。</div></div></div>
 <div class="rowcards">${button(icon('heart')+' 全队免费治疗','heal','green')+button(icon('warehouse')+' 伙伴仓库','box')+button(icon('book')+' 查看图鉴','book')+button(icon('flag')+' 前往专项训练','track target')}</div></div>`)
}
function train(i=-1){
 if(i===-1)i=G.team.findIndex(p=>p.id>=3&&quota(p)>p.tr);
 if(i<0)i=G.team.findIndex(p=>quota(p)>p.tr);
 i=Math.max(0,i);trainId=i;
 let p=G.team[i],ready=p.tr<quota(p);
 const attacks=p.skills.filter(n=>moves[n][1]);
 const valid=attacks.length?attacks:p.skills;
 screenTask=moves[choose(valid)][0];
 showLayer('train',title('专项训练','sword','close','每升到偶数级，开放 1 点训练额度')+`<div class="columns"><aside>${G.team.map((q,j)=>petButton(q,j,'train '+j,j===i)).join('')}</aside><section class="training"><div class="trainart">${pic(p.id,129,'rev')+pic('target',136)}</div><h2>${S(p).name}　专项 ${p.tr} / ${quota(p)}</h2><p>请选择 ${typeTag(screenTask)} 系${attacks.length?'攻击':''}招式命中训练靶。</p>
 <div class="moves">${p.skills.map(n=>button(typeTag(moves[n][0])+n,'drill '+n)).join('')}</div><small>${ready?'答对后获得 1 点自由培养值，失败可以重试。':'额度已满，还可以练习，但不再得点。'}</small></section></div>`)
}
function observe(k,returning=false){
 const a=getActor(k),id=a.id,s=species[id],full=G.items.berry>0;
 if(!returning){
  planEncounter(k);
  G.stats.seen??={};G.stats.seen[id]=true;save()
 }
 const bonus=['轻摇草叶','暖手示意','拨动水花',null,'循着花香',lead().id===5?'听潮引来':'观察换气','摩擦落叶','轻敲石块'][id];
 const p=G.team[leadChoice()],q=encounter.foes[0],u=forecast(p,q),band=catchBand(id);
 const detail=band.label+'　·　每损失 10% 体力，捕获率提高 '+band.step+' 个百分点，上限 '+band.cap+'%。';
 const direct=button('直接靠近 <b>'+catchRate(q)+'%</b>','fight '+k,'green');
 const free=bonus?button(bonus+' <b>'+catchRate(q,fieldBoost)+'%</b>','lure '+k):'';
 const bait=button(itemSymbol('berry',22)+'蜜树果 ×1 <b>'+catchRate(q,berryBoost)+'%</b>','lure '+k+' berry','gold',!full);
 const hint=!G.items.orb?'捕捉器已用完，去商店补充后再来吧。':full?'下方显示当前捕获率，选一种方式接近它。':'蜜树果已用完，可直接靠近或去商店购买。';
 dialog(id,'发现了 '+s.name+'　'+typeTag(s.type)+'　Lv.'+q.lv,s.lore+'<br><small>'+detail+'</small>',
 goBtn()+(!G.items.orb||!full?button('去商店','shop '+(!G.items.orb?'orb':'berry')):'')+direct+free+(G.items.orb?bait:''),
 `<div class="fact wildSummary"><b>首发 · ${S(p).name}</b><span>${u.best.name} ${powerLabel(u.best.mul)}</span>${button('换首发','prepare')}</div><small class="lureNote">${u.threat}　·　${hint}</small>`,'wildTalk')
}
function lure(k,useBerry=false){
 if(B||layer!=='dialog'||encounter?.k!==k)return;
 const id=getActor(k).id;
 if(useBerry){
  if(!G.items.berry||!G.items.orb)return;
  G.items.berry--;begin(k,berryBoost,leadChoice());return
 }
 if(id===3)return;
 if(id!==5||lead().id===5){begin(k,fieldBoost,leadChoice());return}
 const t=++counter;
 dialog(id,'露泡螺正在换气','水面泛起泡泡，露泡螺游了过来。','<div class="waitbar"></div>');
 const pending=$('.waitbar');
 setTimeout(()=>{if(pending.isConnected&&t===counter&&!B)begin(k,fieldBoost,leadChoice())},800)
}
function interact(k){
 let a=getActor(k);if(!a||!available(a)||B)return;
 if(a.id!==undefined){observe(k);return}
 if(groveAction(k))return;
 if(k==='doc')lab();
 if(k==='xia'){planEncounter(k);lineup()}
 if(k==='target'){
   if(!G.step){toast('先去路牌旁，和小满切磋一次。');return}
   train()
 }
 if(k==='qiao'){
  if(G.step<3){dialog(k,'巡桥员阿川','“这场挑战得靠伙伴之间的配合。'+['先去找小满吧。','试着带回一只野宠吧。','去屋前的训练靶练习一次吧。'][G.step]+'”',goBtn()+button('前往任务','track '+objective()[1],'green'));return}
  if(G.team.length<2){toast('需要两位伙伴，去研究所取回或再捕捉一只。');return}
  planEncounter(k);lineup()
 }
 if(k==='fruit'){
  const fruit=receiveItem('berry',lead().id===3?4:3);
  const medicine=lead().id===4?'　'+receiveItem('med',1):'';
  G.timers[k]=G.stats.time+26;save();updateHUD();tone('pickup');toast(fruit+medicine)
 }

}
