"use strict";
// Story flags are permanent. A legacy save gets credit once, at conversion.
// Completing a task uses its transition from false to true, never the catch count.
const questPay=[
 ['和小满切磋',60,g=>g.step>=1],['完成专项训练',40,g=>g.step>=3],['战胜阿川',80,g=>g.step>=4],
 ['解开回声亭石纹',60,g=>g.grove?.solved],['战胜岚青',80,g=>g.grove?.won],['挂回铜铃',100,g=>g.grove?.done]
];
const rematchPay=40, maxAmount=2147483647;
function initEconomy(g){
 if(g.economy)return;
 const coins=questPay.reduce((sum,[,value,done])=>sum+(done(g)?value:0),0);
 g.economy={coins,rematches:0,claimed:[]}
}
function payQuest(i){
 const [label,value]=questPay[i];
 return credit(label,value)
}
function credit(label,value){
 const wallet=G.economy;
 value=Math.min(value,maxAmount-wallet.coins);
 wallet.coins+=value;
 return '<span class="paid">'+coinArt(22)+label+'　+'+value+' 金币</span>'
}
function receiveItem(key,requested){
 const added=Math.min(requested,maxAmount-G.items[key]);
 G.items[key]+=added;
 return itemNames[key]+(added?' ×'+added:'已达上限')
}
function countRematch(){
 const w=G.economy;
 if(!w.rematches){w.rematches=1;return '<span class="paid">'+icon('sword',21)+'切磋委托　1 / 2　再赢一场复战可得 '+rematchPay+' 金币</span>'}
 w.rematches=0;
 return credit('切磋委托完成',rematchPay)
}

const rarityBands=[
 {label:'普通',base:20,step:4,cap:80},
 {label:'少见',base:12,step:3,cap:65},
 {label:'稀有',base:8,step:2,cap:50}
];
const catchBand=id=>rarityBands[id<3?2:id<6?0:1];
const berryBoost=12,fieldBoost=6;
function catchRate(p,boost=0,sleep=false){
 const band=catchBand(p.id),hp=maxHP(p);
 const lost=floor(10*(hp-p.hp)/hp);
 return Math.min(band.cap,band.base+lost*band.step+boost+(sleep?10:0)+(lead().id===2?5:0))
}

// Both icons are drawn locally. The chest is a separate button over the portrait.
function coinArt(size=26){
 return `<svg width="${size}" height="${size}" viewBox="0 0 36 36" aria-hidden="true">
  <circle cx="18" cy="19" r="16" fill="#dc8522" stroke="#7e481e" stroke-width="2"/>
  <circle cx="18" cy="16.5" r="15" fill="#ffce48" stroke="#ffed96" stroke-width="2"/>
  <circle cx="18" cy="16.5" r="11.5" fill="#efa12a" stroke="#bd6d19" stroke-width="1.6"/>
  <path d="M18 6.8l3 6.1 6.6 1-4.8 4.6 1.2 6.7-6-3.2-6 3.2 1.2-6.7-4.8-4.6 6.6-1z" fill="#fff095"/>
  <path d="M6 12Q8 7 13 5" stroke="#fffbe0" stroke-width="2.5" fill="none" stroke-linecap="round"/>
 </svg>`
}
function chestArt(size=45){
 return `<svg width="${size}" height="${size}" viewBox="0 0 54 50" aria-hidden="true">
 <g stroke-linejoin="round" stroke="#693819" stroke-width="2.2">
 <path d="M6 22V16Q6 8 14 8H39Q47 8 47 16V22Z" fill="#dd6141"/>
 <path d="M6 22H47V39Q47 43 43 43H10Q6 43 6 39Z" fill="#b74a30"/>
 <path d="M7 28H46V35H7Z" fill="#e7783e" stroke="none"/>
 <path d="M12 23V15Q12 10 16 8H21Q18 11 18 16V23ZM35 23V15Q35 10 32 8H38Q41 10 41 15V23ZM11 25H17V41H11ZM36 25H42V41H36Z" fill="#ffc23c"/>
 <path d="M4 21H49V27H4ZM6 38H47V43H6Z" fill="#ffce51"/>
 <path d="M20 20H33V30L27 34L20 30Z" fill="#ffe16a"/>
 <path d="M27 22L30 26L27 30L24 26Z" fill="#176963" stroke-width="1.4"/>
 <path d="M5 23H18M35 23H47M15 15Q15 11 18 10" stroke="#fff6b4" fill="none"/>
 <path d="M45 1L47 7L53 9L47 11L45 17L43 11L37 9L43 7Z" stroke="#965317" stroke-width="1.3" fill="#fff3a5"/>
 </g></svg>`
}
function hasChest(id){
 return id!==G.grove.starter&&G.dex[id]>0&&!G.economy.claimed.includes(id)
}
const chestCount=()=>species.filter(s=>hasChest(s.id)).length;
function takeChest(id,filter){
 if(layer!=='dex'||!species[id]||!hasChest(id))return;
 if(G.items.orb>=maxAmount||G.items.berry>=maxAmount){toast('背包数量已达上限，请先使用道具。');return}
 G.economy.claimed.push(id);
 G.items.orb++;G.items.berry++;
 persist();library(id,filter);tone('pickup');
 toast(species[id].name+' 的首捕宝箱　'+itemSymbol('orb')+' 捕捉器 ×1　'+itemSymbol('berry')+' 蜜树果 ×1',2800)
}

const goods={
 orb:{price:20,tag:'宠物球',text:'野外对战中用来捕捉伙伴。先用「轻碰」压低对方体力，更容易成功。'},
 berry:{price:8,tag:'引诱果实',text:'遇见任意野宠时可用 1 枚引诱，捕获率提高 12 个百分点。也可以喂给伙伴增加亲密度。'},
 med:{price:15,tag:'恢复道具',text:'为一只清醒的伙伴恢复 25 点体力。旅途中可以从背包或对战指令里使用。'}
};
function buyLimit(key){
 return Math.min(99,floor(G.economy.coins/goods[key].price),maxAmount-G.items[key])
}
function shop(key='orb',qty=1){
 if(B||!Object.hasOwn(goods,key))return;
 const wallet=G.economy,item=goods[key],limit=buyLimit(key);
 const count=clamp(Number.isInteger(qty)?qty:1,1,Math.max(1,limit)),cost=item.price*count;
 const next=questPay.find(([,amount,done])=>!done(G));
 const choices=Object.entries(goods).map(([k,o])=>button(
   `<span class="goodsArt">${itemSymbol(k,47)}</span><span><b>${itemNames[k]}</b><small>持有 ${G.items[k]}</small></span>
   <strong>${coinArt(24)} ${o.price}</strong>`,'shop '+k,'goodsRow'+(k===key?' chosenGood':''))).join('');
 const select=n=>'shop '+key+' '+n;
 const reason=G.items[key]>=maxAmount?'背包已满':!limit?'还差 '+(cost-wallet.coins)+' 金币':'购买后剩余 '+(wallet.coins-cost)+' 金币';
 const job=G.step?'每赢 2 场训练师复战，获得 '+rematchPay+' 金币。可重复完成。':'先和小满切磋一次，完成后获得 '+questPay[0][1]+' 金币。';
 const target=inGrove()&&G.grove.won?'lan':'xia';
 showLayer('shop',title('旅行商店','shop','close','<span class="wallet">'+coinArt(31)+' '+wallet.coins+' 金币</span>')+`
 <div class="shopGrid">
  <section class="shelves"><div class="split"><h3>在售物品</h3><small>单价</small></div>${choices}</section>
  <section class="order">
   <div class="goodInfo"><span class="goodsArt">${itemSymbol(key,64)}</span><div><small>${item.tag}</small><h2>${itemNames[key]}</h2></div></div>
   <p>${item.text}</p>
   <div class="split units"><b>购买数量</b><div>${button('−',select(count-1),'',count===1,'减少一件')}<strong>${count}</strong>${button('+',select(count+1),'',count>=limit,'增加一件')}${button('最大',select(limit),'',count>=limit)}</div></div>
   <div class="split bill"><b>合计 ${coinArt(25)} ${cost}</b><small class="${limit?'':'short'}">${reason}</small></div>
   ${button(limit?'购买 ×'+count:wallet.coins<cost?'金币不足':'背包已满','buy '+key+' '+count,'gold purchase',!limit)}
  </section>
 </div>
 <div class="commission"><span>${icon('flag',30)}</span><div><b>${G.step?'切磋委托　'+wallet.rematches+' / 2':'启程任务'}</b><small>${job}</small></div>
 ${button('去找'+(target==='lan'?'岚青':'小满')+icon('go',20),'track '+target,'green')}</div>
 <div class="shopHint">${G.step&&next?'下个金币任务　'+next[0]+'　+'+next[1]+' 金币　·　':''}首捕宝箱在图鉴领取，捕获和击败野宠不发金币。</div>`)
}
function buy(key,qty){
 if(layer!=='shop'||B||!Object.hasOwn(goods,key)||!Number.isInteger(qty)||qty<1||qty>buyLimit(key))return;
 const cost=goods[key].price*qty;
 G.economy.coins-=cost;
 G.items[key]+=qty;
 persist();shop(key);tone('pickup');
 toast('已放入背包　'+itemSymbol(key)+' '+itemNames[key]+' ×'+qty+'　−'+cost+' 金币')
}

