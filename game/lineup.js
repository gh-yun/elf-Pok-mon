"use strict";
// Pre-combat rolls are kept until the encounter starts, so the preview describes the actual opponent.
let encounter=null,scoutPet=0,scoutTarget=0;
function planEncounter(k){
 const a=getActor(k),wild=a.id!==undefined;
 const foes=wild?[pet(a.id,(inGrove()?6:3)+rnd(3))]:k==='lan'?[pet(7,8,true),pet(6,9,true)]:k==='xia'?[pet(3,4,true)]:[pet(3,5,true),pet(4,6,true)];
 encounter={k,wild,foes,lead:G.team.findIndex(p=>p.hp>0)};
}
const leadChoice=()=>encounter?.lead??0;
const canSend=i=>!!G.team[i]?.hp&&(!B||B.active!==i);
const foeAttacks=p=>[S(p).hit,S(p).hit,'跃击','轻碰'];
const plansBuff=e=>e.lv>=6&&e.hp<maxHP(e)*.6&&!B?.effects.get(e)?.buffed;
const weaknesses=p=>Object.keys(matchup).filter(t=>mult(t,S(p).type)>1).join('、');
function powerLabel(m){
 return `<b class="ratio ${m>1?'boost':m<1?'risk':''}">${m>1?'克制':m<1?'被抵抗':'正常'} ×${m}</b>`
}
// Shared with strike. Previews read existing effects without advancing the turn or the random stream.
function damageRoll(p,q,n,first,roll){
 const [t,power,kind]=moves[n],phys=kind==='物理';
 let d=((p.lv*.64+5)*power/50*effective(p,phys?1:3)/effective(q,phys?2:4)+1.5)*(t===S(p).type?1.5:1)*mult(t,S(q).type)*roll;
 if(p.id===0&&first)d*=1.16;
 if(p.id===1&&p.hp*3<maxHP(p)&&t==='火')d*=1.5;
 if(p.id===6&&first&&t==='雷')d*=1.15;
 if(q.id===7&&phys)d*=.8;
 if(q.id===2)d*=.83;
 if(q.id===5&&!B?.effects.get(q)?.hits)d*=.5;
 return Math.max(1,Math.round(d))
}
function forecast(p,q){
 const speedDiff=effective(p,5)-effective(q,5),first=speedDiff>0;
 const attacks=p.skills.filter(n=>moves[n][1]).map(name=>{
  let dmg=damageRoll(p,q,name,first,.98);
  if(name==='轻碰'&&(B||encounter)?.wild)dmg=Math.min(dmg,Math.max(0,q.hp-1));
  return {name,mul:mult(moves[name][0],S(q).type),dmg}
 });
 const best=attacks.sort((a,b)=>b.dmg-a.dmg||b.mul-a.mul)[0]||{name:'仅变化招式',mul:1,dmg:0};
 const danger=Math.max(...foeAttacks(q).map(n=>damageRoll(q,p,n,true,1.04)));
 const low=p.hp<=danger,weak=p.hp<=maxHP(p)*.25;
 const types=[...new Set(foeAttacks(q).map(n=>moves[n][0]))];
 const incoming=types.map(t=>{
  const m=mult(t,S(p).type);
  return `<b class="${m>1?'risk':m<1?'boost':''}">${m>1?'被'+t+'克制':m<1?'抵抗'+t:t+'伤害'} ×${m}</b>`
 }).join('　');
 const threat=incoming.split('　')[0];
 const adv=attacks.find(a=>a.mul>1);
 const score=(low? -1000:weak? -50:0)+Math.min(8,p.hp/danger)*4+Math.min(best.dmg,q.hp)+Number(first)*4+(adv?10:0);
 return {attacks,best,adv,danger,low,weak,incoming,threat,score,tied:speedDiff===0}
}
function recommend(reports,now){
 return reports.map((_,i)=>i).filter(i=>canSend(i)&&!reports[i].low&&!reports[i].weak&&!now[i].low).sort((i,j)=>reports[j].score-reports[i].score)[0]
}
function duelIntro(k,wild){
 if(B)return B.must?S(mine()).name+' 已无法战斗，选择下一位伙伴。替补上场不消耗回合。':'可以先比较招式。主动换宠后，对方会行动一次。';
 if(wild)return '仅调整本场首发，选好后可直接靠近或引诱捕捉。';
 if(k==='lan')return '“铃声一响，两只小家伙就来劲了。接住它们的攻势，让我看看你们的配合！”';
 if(k==='xia')return G.step?'“再切磋一次吧！打完我请大家免费治疗。”':'“嘿，来和我的栗尾鼠切磋吧！打完我请大家免费治疗。”';
 return G.step===4?'“再来一场接力对战吧！这次打算派谁打头阵？”':'“桥下丢了只铜铃，鸟群不肯落脚。巡桥前，先让我看看你们的默契！”'
}
function lineup(i,target){
 const {k,wild,foes}=B||encounter;
 const idx=B?B.idx:0,view=target??idx,q=foes[view];
 const info=G.team.map(p=>forecast(p,q));
 const now=view===idx?info:G.team.map(p=>forecast(p,foes[idx]));
 const bestIndex=recommend(info,now);
 if(i===undefined)i=B?(bestIndex??G.team.findIndex((_,j)=>canSend(j))):encounter.lead;
 scoutTarget=view;scoutPet=i;
 const p=G.team[i],s=S(p),u=info[i],can=canSend(i);
 const name=wild?'野外遭遇':k==='xia'?'小满':k==='lan'?'护林员岚青':'巡桥员阿川';
 const head=B?(B.must?'选择替补':'切换伙伴'):'选择首发';
 const back=B?(B.must?'':'close'):wild?'observe '+k:'close';
 const targets=foes.map((f,j)=>{
  const msg=f.hp?(B?(idx===j?'在场':'后备'):(j?'第二只':'首发')):'已退场';
  const summary=`${pic(f.id,57)}<div><strong>${msg} · ${S(f).name}</strong> ${typeTag(S(f).type)}<small>Lv.${f.lv}　弱点　${weaknesses(f)||'无'}</small></div>`;
  return button(summary,'compare '+j,'oppCard'+(j===view?' matched':''),!f.hp)
 }).join('');
 const team=G.team.map((m,j)=>{
  const v=info[j],signature=v.attacks.find(a=>a.name===S(m).hit)||v.best;
  const note=!m.hp?'已昏迷':B&&B.active===j?'在场':v.low||now[j].low?'危险':v.weak?'低体力':j===bestIndex?'推荐':'';
  return button(`<span class="scoutPic">${pic(m.id,57)}</span><div><div class="split"><strong>${S(m).name} ${typeTag(S(m).type)}</strong><small>Lv.${m.lv}</small></div>${health(m)}</div>
  <div class="quickRatio"><div>${signature.name} ${powerLabel(signature.mul)}</div><div>${v.threat}</div></div>
  <span class="verdict ${!m.hp||v.low||now[j].low||v.weak?'caution':''}">${note}</span>`,'scout '+j,'candidate'+(i===j?' chosenPet':'')+(!m.hp?' faint':''))
 }).join('');
 const cards=p.skills.map(n=>{
  const [t,pow,kind,effect,use]=moves[n];
  const attack=u.attacks.find(a=>a.name===n);
  const estimate=attack?`<div class="scoutDamage">${powerLabel(attack.mul)}<small>约 ${Math.min(q.hp,attack.dmg)} 点伤害</small></div>`:'<b class="ratio">'+use+'</b>';
  return `<div class="scoutMove">${typeTag(t)}<div><strong>${n}</strong>　${kind}${pow?' · 威力 '+pow:''}${pow&&t===s.type?' · 本系加成':''}<small>${effect}</small></div>${estimate}</div>`
 }).join('');
 const tip=!p.hp?'已昏迷，恢复后才能上场。':u.low?(B?'体力只剩 '+p.hp+' 点，可能被对手一击打倒。':'有被一击打倒的风险，建议先治疗。'):u.weak?'体力偏低，注意对手反击。':u.adv?'「'+u.adv.name+'」克制'+S(q).name+'，属性伤害翻倍。':'没有克制招式，预计「'+u.best.name+'」伤害最高。';
 const label=B?(i===B.active?'正在场上':B.must?'派出':'换上'):wild?'选作首发':k==='xia'?'开始切磋':(k==='lan'?G.grove.won:G.step===4)?'再战一次':'接受挑战';
 const launch=B?'send '+i:wild?'chooseWild '+i:'fight '+k;
 const warning=can&&now[i].low&&(!B||!B.must&&!B.effects.get(enemy())?.sleep&&!plansBuff(enemy()));
 const actual=S(foes[idx]).name;
 const notice=warning?(B?'换上后仍对阵'+actual+'，可能立即昏迷':'首发对阵'+actual+'，有被一击打倒的风险')
  :view!==idx?'正在对比后备，'+(B?'换上后':'首发')+'仍对阵'+actual
  :B?'点选伙伴可查看招式，预览不消耗回合':'本场首发不会改变跟随顺序';
 const detail=`<div class="duelInfo"><div class="scoutProfile"><div>${pic(p.id,76)}</div>
 <div><h3>${s.name} ${typeTag(s.type)} ${roleTag(s)} <small>Lv.${p.lv} · ${s.skill}</small></h3>${health(p)}</div></div>
 <div class="duelRisk"><div>对方攻击　${u.incoming}</div><small>${S(q).hit}、跃击、轻碰　·　单次最多约 ${u.danger} 点伤害</small></div>
 <div class="split duelCaption"><b>已装备招式</b><small>对阵 ${S(q).name} · ${u.tied?'同速按后手估算':'倍率与预计伤害'}</small></div>
 <div class="scoutMoves">${cards}</div>
 <div class="scoutTip ${u.low||u.weak?'risky':''}">${tip}</div></div>`;
 showLayer('lineup',title(head+'　·　'+name,'team',back,B?'第 '+B.turn+' 回合':'本场首发')+`<div class="matchBody">
 <div class="duelHeader">${B||wild?'':pic(k,74)}<div>${duelIntro(k,wild)}${foes.length>1&&idx===0?'<small>点选对方伙伴，分别查看克制关系</small>':''}</div>${targets}</div>
 <div class="duelMain"><div class="scoutList"><div class="split duelCaption"><b>同行伙伴 · ${G.team.length} / 6</b><small>对阵 ${S(q).name}　·　${bestIndex===undefined?'留意剩余体力':'推荐 '+S(G.team[bestIndex]).name}</small></div>${team}</div>${detail}</div>
 <div class="actions">${back?goBtn(back):''}<small class="${warning?'risk':''}">${notice}</small>${button(label+(can?'　'+s.name:''),launch,'gold launch',!can)}</div></div>`)
}
