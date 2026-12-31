"use strict";
const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s)), floor=Math.floor, clamp=(v,l,h)=>Math.max(l,Math.min(h,v)), rnd=n=>floor(Math.random()*n), choose=a=>a[rnd(a.length)], copy=o=>JSON.parse(JSON.stringify(o));
let G=null,B=null,layer='',locks=false,started=false,walk=[],dest=null,hover=null,dirty=false;
const W=1672,H=941,stage=$('#stage'),field=$('#field'), ctx=field.getContext('2d',{alpha:false}),images={};
// Coordinates are cut frames in the original, unmodified sheets. World positions are measured at the feet.
const frames={
  6:['woodfolk',58,5,496,485],7:['woodfolk',661,78,532,410],lan:['woodfolk',77,512,470,717],bell:['woodfolk',668,580,542,545],
  0:['starter',20,9,293,299],1:['starter',0,652,312,257],2:['starter',1,349,308,260],
  doc:['neighbors',101,2,253,438],xia:['neighbors',538,5,282,435],qiao:['neighbors',971,0,300,439],target:['neighbors',1392,21,300,417],
  3:['neighbors',44,490,374,356],4:['neighbors',450,495,383,341],5:['neighbors',898,500,396,352],bird:['neighbors',1326,475,433,389]
};
for(let i=0;i<9;i++)frames['h'+i]=['hero',(i%3)*418+60,floor(i/3)*412,310,406];
// Only the field needs JS image handles. Menu portraits and battle arenas load via CSS.
const sheetSizes={hero:[1254,1254],starter:[1254,1254],neighbors:[1774,887],woodfolk:[1254,1254]};
const fieldSheets={town:['hero','neighbors'],grove:['hero','starter','woodfolk']};
let sceneLoading=false,activeArt=new Set(),recentArt=new Set(),expireArt;
const artUrl=name=>window.creekArtwork?.[name]||'art/'+name+'.png';
function imageFor(name){
 if(!images[name]){
  const image=new Image();
  image.src=artUrl(name);
  images[name]=image
 }
 return images[name]
}
function pruneArt(){
 for(const name of Object.keys(images)){
  if(activeArt.has(name)||recentArt.has(name))continue;
  images[name].removeAttribute('src');
  delete images[name]
 }
}
function forgetPrevious(){
 clearTimeout(expireArt);
 recentArt.clear();
 pruneArt()
}
const sceneAssets=(region,petId)=>new Set([region,...fieldSheets[region],frames[petId][0]]);
function syncFollowerArt(){
 // The new map can finish decoding before travel() commits its region.
 if(sceneLoading||!activeArt.has(G.region))return;
 const name=frames[lead().id][0],next=sceneAssets(G.region,lead().id);
 if(activeArt.has(name)&&activeArt.size===next.size)return;
 activeArt=next;
 imageFor(name);
 pruneArt()
}
async function loadScene(region,petId){
 // Keep the old scene usable until every incoming image is decoded.
 const next=sceneAssets(region,petId);
 sceneLoading=true;
 clearTimeout(expireArt);
 try{
  await Promise.all([...next].map(async name=>{
   try{await imageFor(name).decode()}
   catch{throw new Error('无法加载 '+name+'.png')}
  }));
  recentArt=activeArt;
  activeArt=next
 }finally{
  sceneLoading=false;
  pruneArt();
  // Allow a quick return across the bridge, then drop the previous map.
  expireArt=setTimeout(forgetPrevious,3500)
 }
}
function pic(id,size=80,cls=''){
 const [n,x,y,w,h]=frames[id],r=size/Math.max(w,h),[sw,sh]=sheetSizes[n];
 return `<span aria-hidden="true" class="art ${cls}" style="width:${w*r}px;height:${h*r}px;background-image:url('${artUrl(n)}');background-size:${sw*r}px ${sh*r}px;background-position:-${x*r}px -${y*r}px"></span>`
}
function sprite(id,x,y,size,rev=false){
 const [n,sx,sy,w,h]=frames[id],r=size/Math.max(w,h);
 if(!images[n]?.naturalWidth)return;
 ctx.save();ctx.translate(Math.round(x),Math.round(y));if(rev)ctx.scale(-1,1);
 ctx.drawImage(images[n],sx,sy,w,h,-w*r/2,-h*r,w*r,h*r);ctx.restore()
}
const species=[
 ['叶芽狸','草','强攻','高速物攻','抢先','敏锐嗅觉','行动迅捷，先手攻击更有力。','可远程指引并采到草地的树果。',[50,60,40,35,45,70],'飞叶爪','轻巧的尾尖有一枚嫩芽，能嗅到草叶下刚落地的树果。','踏风'],
 ['赤焰狐','火','强攻','爆发特攻','烈焰之心','拾荒','体力低于三分之一时，火招增强。','沿途偶尔捡到药剂。',[47,43,45,75,43,47],'小火星','靠尾巴的温度辨认同伴。被逼入绝境时，尾尖会燃起赤焰。','烟幕'],
 ['泡泡獭','水','防御','减伤反击','厚皮','亲和力','厚实的皮毛能减轻来袭伤害。','带队安抚野宠，捕获率提高 5 个百分点。',[63,46,63,50,48,30],'水涡','能让晶莹的泡泡停在耳边。它身上的气味让胆小的野宠安心。','潮甲'],
 ['栗尾鼠','普通','速攻','先手物攻','轻足','藏粮','首次攻击时速度提升。','采树果时能多找到一枚。',[43,54,37,26,38,66],'栗壳撞','脚步声一响就躲进树洞。放下树果，退开几步，它就会出现。','踏风'],
 ['花耳兔','草','治疗','自我恢复','花息','采药','每回合末恢复少量体力。','采集时额外找到药剂。',[50,34,44,48,60,42],'花瓣雨','循着香气在草地上蹦跳。开得最盛的红花，是它最爱停留的地方。','花露'],
 ['露泡螺','水','防御','首击减伤','螺壳','听潮','首次承受的伤害降低一半。','带队时可立刻引来同类，提高捕获率。',[56,32,68,53,52,16],'泡影','平时躲在溪底，换气时蓝色的软壳会露出水面，还能听见咕噜声。','潮甲'],
 ['霆耳猞','雷','速攻','先手特攻','先雷','疾行','先手使出雷系攻击时，伤害提高 15%。','带队时在野外的移动速度提高 15%。',[47,40,33,63,42,68],'闪弧','耳尖能感应很远的雷声。每逢林中的铜铃响起，尾巴也跟着噼啪作响。','踏风'],
 ['苔岩龟','岩','防御','物防反击','岩背','识矿','受到的物理伤害降低 20%。','带队在泉石找到铜铃时，多得一瓶药。',[62,57,71,28,48,20],'岩甲撞','背上的琥珀随年岁增长。睡着时常被误认成溪边的一块苔石。','潮甲']
].map(([name,type,job,role,skill,field,passive,explore,base,hit,lore,buff],id)=>({id,name,type,job,role,skill,field,passive,explore,base,hit,lore,buff}));
const stats=['生命','物攻','物防','特攻','特防','速度'];
const moves={
 '轻碰':['普通',32,'物理','对野宠至少留 1 点生命'],
 '跃击':['普通',46,'物理','跃起后冲向对手'],
 '飞叶爪':['草',47,'物理','用叶刃快速划过'],
 '小火星':['火',49,'特殊','朝对手喷出火星'],
 '水涡':['水',49,'特殊','卷起一团小小的漩涡'],
 '栗壳撞':['普通',39,'物理','顶着坚果冲撞'],
 '花瓣雨':['草',38,'特殊','让花瓣落向对手'],
 '泡影':['水',41,'特殊','发射蓝色的泡泡'],
 '闪弧':['雷',44,'特殊','耳尖放出一道弧形闪电'],
 '岩甲撞':['岩',45,'物理','缩入石甲撞向对手'],
 '踏风':['风',0,'变化','自身速度和双攻提升 1 级','强化'],
 '烟幕':['火',0,'变化','对手双攻降低 1 级','削弱'],
 '潮甲':['水',0,'变化','双防提升 1 级，反弹 22% 伤害','反伤'],
 '花露':['草',0,'变化','回复自身最大生命的 35%','治疗'],
 '安眠粉':['草',0,'变化','让对手睡着，错过 1 次行动','控制'],
 '蓄势':['普通',0,'变化','自身双攻提高 1 级','强化'],
 '守势':['普通',0,'变化','自身双防提高 1 级','防御']
};
const matchup={'火':'草 冰 虫 钢','水':'火 岩 大地','草':'水 大地 光','雷':'水 风 幽灵','岩':'火 风 冰','普通':'','冰':'大地 风 龙','风':'虫 格斗 毒','毒':'草 水 虫','钢':'冰 岩 龙','光':'暗 幽灵 毒','暗':'超能 幽灵','龙':'火 雷 光','虫':'草 暗 超能','幽灵':'超能 格斗 龙','格斗':'普通 岩 钢 暗','超能':'格斗 毒 光','大地':'雷 火 钢'};
function mult(type,to){return to.split('＋').reduce((x,t)=>x*(matchup[type].split(' ').includes(t)?2:matchup[t].split(' ').includes(type)?.5:1),1)}
const natures=[['认真',0,0,'甜果','好奇'],['活泼',5,2,'酸果','爱跑'],['内敛',3,1,'酸果','安静'],['胆小',5,1,'甜果','怕生'],['固执',1,3,'脆果','好胜'],['沉稳',4,1,'脆果','谨慎']];
const S=p=>species[p.id], lead=()=>G.team[0], quota=p=>floor(p.lv/2), earn=p=>2*p.lv-quota(p)+p.tr, cap=p=>floor(earn(p)*.4), sum=a=>a.reduce((x,y)=>x+y,0), free=p=>earn(p)-sum(p.plans[p.plan]), grade=p=>['D','C','B','A','S','SS','SSS'][[60,100,120,140,160,186].filter(v=>sum(p.iv)>=v).length], need=p=>32+p.lv*12;
function calc(p,i){
 const b=S(p).base[i],v=p.iv[i],a=p.plans[p.plan][i],n=natures[p.nat];
 if(!i)return floor(16+2.8*p.lv+(b*2+v)*(p.lv+6)/100)+2*a;
 return Math.round((5+(b*2+v)*(p.lv+4)/100)*(i===n[1]?1.1:i===n[2]?.9:1))+a
}
const maxHP=p=>calc(p,0);
function movePlan(s){
 return [['轻碰',1],[s.hit,1],['跃击',1],[s.buff,6],['安眠粉',8],['守势',10],['蓄势',10]]
}
const skillset=p=>movePlan(S(p)).filter(([,lv])=>lv<=p.lv).map(([name])=>name);
function pet(id,lv,npc=false){
 let p={id,lv,xp:0,nat:npc?0:rnd(6),iv:Array.from({length:6},()=>npc?14:rnd(32)),tr:0,plans:Array.from({length:3},()=>Array(6).fill(0)),plan:0,auto:false,bond:0};
 p.skills=skillset(p).slice(0,4);p.hp=maxHP(p);return p
}
function changeHP(p,fn){let old=maxHP(p),missing=old-p.hp+(p.debt||0);fn();if(p.hp){p.hp=Math.max(1,maxHP(p)-missing);p.debt=Math.max(0,missing-maxHP(p)+1)}}
function alloc(p,reset=false){
 let a=p.plans[p.plan],order=[[1,5,0],[3,5,0],[0,2,3],[5,1,0],[3,0,4],[2,3,0],[3,5,0],[2,1,0]][p.id];
 if(reset)a.fill(0);for(const i of order)a[i]+=Math.min(cap(p)-a[i],free(p))
}
function experience(p,gain){
 if(p.lv>=100)return '';let before=p.lv,known=skillset(p);
 changeHP(p,()=>{p.xp+=gain;while(p.lv<100&&p.xp>=need(p)){p.xp-=need(p);p.lv++}
 if(p.lv>=100)p.xp=0;if(p.auto)alloc(p,true)});
 let newMoves=skillset(p).filter(n=>!known.includes(n));
 for(const m of newMoves)if(p.skills.length<4)p.skills.push(m);
 return S(p).name+'  +'+gain+' 经验'+(p.lv>before?'　升至 Lv.'+p.lv:'')+(newMoves.length?'　学会 '+newMoves.join('、'):'')
}
function initGame(id){
 G={version:1,region:'town',grove:{starter:id},pos:{x:487,y:405},direction:0,team:[pet(id,5)],box:[],step:0,items:{orb:5,berry:3,med:3},dex:{[id]:1},options:{sound:true,share:true},stats:{catch:0,win:0,badge:false,observe:{},time:0},timers:{},gather:0};
 G.team[0].bond=10;
}
function heal(){for(let p of [...G.team,...G.box]){p.hp=maxHP(p);p.debt=0}}
function firstAwake(){let i=G.team.findIndex(p=>p.hp>0);if(i>0)G.team.unshift(...G.team.splice(i,1))}
function teachPoint(p,n){changeHP(p,()=>{p.tr=Math.min(quota(p),p.tr+n);if(p.auto)alloc(p,true)})}

// Small vector emblems, kept local with the rest of the interface.
const glyph={
 warehouse:'M3 21V8L12 3L21 8V21ZM7 21V11H17V21M7 15H17M7 18H17',
 checklist:'M4 6L6 8L9 4M12 6H21M4 13L6 15L9 11M12 13H21M4 20L6 22L9 18M12 20H21',
 unlock:'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7M12 14V17',
 shop:'M3 10V5L5 3H19L21 5V10Q19 14 15 10Q12 14 9 10Q5 14 3 10ZM4 13V21H20V13M9 21V15H15V21M9 10L10 3M15 10L14 3',
 shield:'M12 2L21 6V11Q21 18 12 22Q3 18 3 11V6ZM8 12L11 15L16 9',
 lock:'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17',
 wing:'M2 6Q11 4 13 14Q15 4 22 3Q17 9 16 18L11 20Q11 13 2 6Z',
 bolt:'M14 2L4 13H10L9 22L20 10H14Z',stone:'M2 16L6 6L15 3L22 14L18 21H6ZM6 6L12 12L15 3M12 12L18 21M12 12L2 16',
 leaf:'M5 19Q-1 3 22 2Q22 23 6 19ZM3 22L16 9',flame:'M14 2C14 10 22 9 20 16C17 27 1 22 4 12L8 7L9 12Z',drop:'M12 2Q4 12 5 16A7 7 0 0 0 19 16Q20 12 12 2ZM9 15L10 17',
 paw:'M7 14Q12 6 17 14C25 24 17 21 12 20C7 21 -1 24 7 14ZM4 8v2M9 4v2M15 4v2M20 8v2',
 compass:'M12 2A10 10 0 1 0 12.1 2M17 7L10 10L7 17L14 14Z',pin:'M12 22C8 17 4 13 4 9A8 8 0 0 1 20 9C20 13 15 19 12 22ZM12 6a3 3 0 1 1-.01 0',
 orb:'M12 2A10 10 0 1 0 12.1 2ZM12 5L18 12L12 19L6 12Z',berry:'M12 22A7 7 0 1 1 9 9A7 7 0 1 1 12 22M10 11Q10 3 19 2Q19 8 10 9M10 9L7 3M5 14L6 13',
 back:'M4 12H21M11 4L3 12L11 20',go:'M3 12H21M14 5L21 12L14 19',
 plus:'M3 12H21M12 3V21',minus:'M4 12H20',star:'M12 2L15 9L22 10L17 15L18 22L12 18L6 22L7 15L2 10L9 9Z',
 med:'M8 3H16V7L20 12V20L18 22H6L4 20V12L8 7ZM10 7H14M8 15H16M12 11V19',
 cross:'M4 4L20 20M20 4L4 20',check:'M3 12L9 18L21 5',
 team:'M8 12A4.7 4.7 0 1 0 7.99 12ZM1 21Q2 11 12 15L15 21ZM16 5A4 4 0 0 1 16 13M17 15Q22 16 22 21',
 book:'M3 4Q7 2 12 6Q17 2 21 4V20Q16 18 12 21Q8 18 3 20ZM12 6V21',
 bag:'M9 5V3Q12 0 15 3V5M4 19V9Q4 4 12 4T20 9V19Q20 22 17 22H7Q4 22 4 19ZM7 21V13H17V21M8 9H16M10 16H14',
 menu:'M4 5H20M4 12H20M4 19H20',
 save:'M3 3H17L21 7V21H3ZM8 3V9H16V3M7 21V14H17V21',full:'M3 9V3H9M15 3H21V9M3 15V21H9M15 21H21V15',
 sound:'M3 9H7L13 4V20L7 15H3ZM17 9Q20 12 17 15M20 5Q26 12 20 19',mute:'M3 9H7L13 4V20L7 15H3ZM17 10L22 15M17 15L22 10',
 sword:'M3 21L9 15M4 12L12 20M7 14L17 3L22 2L21 7L10 17ZM4 3L7 4L11 8M15 13L21 21M13 20L20 13',
 sun:'M12 7a5 5 0 1 0 .01 0M12 1V3M12 21V23M1 12H3M21 12H23M4 4L6 6M18 18L20 20M4 20L6 18M18 6L20 4',
 heart:'M12 21L4 13C-2 6 6 0 12 7C18 0 26 6 20 13Z',
 flag:'M5 22V3Q10 0 15 4L21 3L20 14Q14 17 10 13H5',
 eye:'M1 12Q12 -3 23 12Q12 27 1 12ZM12 8a4 4 0 1 0 .01 0',
 run:'M6 21H3V3H14V7M10 14H22M17 9L22 14L17 19'
};
function icon(n,size=23){return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${n==='paw'?3:2.2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${glyph[n]||glyph.star}"/></svg>`}
const typemap={'雷':['bolt','#9d6b13'],'岩':['stone','#8b5437'],'火':['flame','#ca5034'],'草':['leaf','#22805d'],'水':['drop','#2c82bf'],'普通':['paw','#7c7059'],'风':['leaf','#309796']};
function typeTag(t){const [sym,col]=typemap[t]||['star','#8e589d'];return `<span class="type" style="--type:${col}">${icon(sym,16)}${t}</span>`}
const button=(text,act,cls='',dis=false,title='')=>`<button class="${cls}" data-a="${act}" ${dis?'disabled':''} ${title?'title="'+title+'" aria-label="'+title+'"':''}>${text}</button>`;
function meter(v,m,k=''){return `<div class="meter ${k}"><i style="width:${clamp(v/m*100,0,100)}%"></i></div>`}
function health(p){
 let m=maxHP(p);
 return `<div class="hp">HP ${meter(p.hp,m,p.hp/m<.25?'red':p.hp/m<.5?'yellow':'')}<b>${p.hp} / ${m}</b></div>`
}
const itemNames={orb:'星晶捕捉器',berry:'蜜树果',med:'疗伤药'};
function itemSymbol(k,size=26){return `<span class="item ${k}">${icon(k,size)}</span>`}
function toast(msg,t=2400){
 const e=$('#toast');clearTimeout(toast.t);e.innerHTML=msg;e.classList.add('in');toast.t=setTimeout(()=>e.classList.remove('in'),t)
}
function warn(msg){$('#notice').textContent=msg}
function stopWalk(){walk=[];dest=null}
function closeLayer(){warehouse.clear();hover=null;$('#combat').inert=false;$('#hud').inert=false;layer='';$('#veil').innerHTML='';if(!B&&G)updateHUD()}
function showLayer(name,html,c=''){
 if(name!=='storage'&&name!=='releaseCheck')warehouse.clear();
 const previous=layer===name&&$('#veil .window');
 stopWalk();keys.clear();layer=name;$('#hud').inert=true;$('#combat').inert=true;$('#toast').classList.remove('in');
 if(previous){previous.innerHTML=html;return}
 $('#veil').innerHTML=`<div class="shade ${c}"><div class="window ${name}">${html}</div></div>`
}
function title(head,sym='book',back='close',sub=''){
 return `<div class="cap">${icon(sym,29)}<h2>${head}</h2><small>${sub}</small>${back?button(icon('cross'),'@'+back,'x',false,'关闭'):''}</div>`
}
function dialog(person,name,words,actions,extra='',cls=''){
 showLayer('dialog',`<div class="talk ${cls}">${person!==null?'<div class="face">'+pic(person,172)+'</div>':''}<div class="talkbody"><div class="speaker">${name}</div><p>${words}</p>${extra}</div></div><div class="actions">${actions}</div>`)
}
