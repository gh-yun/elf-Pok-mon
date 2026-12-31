"use strict";
let busy=false;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function begin(k,lured=0,choice=0){
 if(B)return;
 let a=getActor(k),wild=a.id!==undefined;
 if(!G.team.some(p=>p.hp>0))heal();
 firstAwake();
 save();
 if(encounter?.k!==k)planEncounter(k);
 const active=G.team[choice]?.hp?choice:0;
 B={k,wild,lured,idx:0,foes:encounter.foes,active,turn:1,used:new Set([active]),effects:new Map(),log:[],must:false};
 encounter=null;
 // The opaque battle covers the whole field. Drop its backing store until the result.
 forgetPrevious();
 field.hidden=true;field.width=0;
 busy=false;closeLayer();$('#hud').style.display='none';$('#combat').className=inGrove()?'on groveFight':'on';
 $('#combat').innerHTML=`<div class="arena"><div class="arenaHead">${icon(wild?'leaf':'sword')} ${wild?'野外遭遇':k==='xia'?'友谊赛 · 小满':k==='lan'?'林间挑战 · 岚青':'桥头挑战 · 阿川'}</div><div id="turn"></div><div id="panelF"></div><div id="panelP"></div><div class="actor ally"></div><div class="actor rival"></div><div id="flight"></div></div><div class="commands"><div id="battleLine"></div><div id="buttons"></div></div>`;
 paintFight();
 say(wild?(lured?'引诱成功，捕获率加 '+lured+' 个百分点。':'遇见了野生的'+S(enemy()).name+'。')+(mine().skills.includes('轻碰')?'用「轻碰」可为它留下至少 1 点体力。':'体力越低越容易捕获。'):getActor(k).label+' 派出了 '+S(enemy()).name+'！'+(k==='xia'?'试试和自己属性相同的招式吧。':'有两只对手，注意伙伴的体力。'));
 tone('enter')
}
const mine=()=>G.team[B.active],enemy=()=>B.foes[B.idx];
function status(p){
 if(!B.effects.has(p))B.effects.set(p,{a:0,d:0,s:0,sleep:0,ret:0,hits:0,acted:0});
 return B.effects.get(p)
}
function rate(){
 const p=enemy();
 return catchRate(p,B.lured,status(p).catchBonus===B.turn)
}
function say(s){
 $('#battleLine').innerHTML=icon('sword')+'<span>'+s+'</span>'+button('战报','battle log','darkbtn');
 B.log.push('第 '+B.turn+' 回合　'+s);
 if(B.log.length>70)B.log.shift()
}
function gauge(p,opp){
 const u=status(p);let marks=[u.a?'攻击'+(u.a>0?'+':'')+u.a:'',u.s?'速度+'+u.s:'',u.d?'防御+'+u.d:'',u.sleep?'睡眠':u.catchBonus===B.turn&&B.wild?'睡意未消':'',u.ret?'反伤':''].filter(Boolean).join(' ');
 return `<div class="gauge"><div class="split"><strong>${S(p).name} ${typeTag(S(p).type)}</strong><b>Lv.${p.lv}</b></div>${health(p)}
 <div class="split subtext"><span>${marks||S(p).skill}</span><span>${opp&&B.wild?catchBand(p.id).label+' · 捕获率 '+rate()+'%':(opp?B.foes:G.team).map(a=>'<i class="pip '+(a.hp>0?'up':'')+'"></i>').join('')}</span></div>${opp?'<div class="riskLine"><b>弱点</b><span>'+weaknesses(p)+'</span></div>':'<div class="riskLine">'+forecast(p,enemy()).incoming+'</div>'}</div>`
}
function paintFight(){
 const p=mine(),q=enemy();$('#panelF').innerHTML=gauge(q,true);$('#panelP').innerHTML=gauge(p,false);
 $('#turn').textContent='第 '+B.turn+' 回合';
 for(let [s,m,z] of [['.ally',p,244],['.rival',q,209]]){
  let el=$(s);
  if(el.dataset.id!==String(m.id)){el.innerHTML=pic(m.id,z,'bob');el.dataset.id=m.id}
  el.classList.toggle('knocked',!m.hp)
 }
 commands()
}
function commands(){
 const p=mine(),q=enemy(),root=$('#buttons');
 if(B.must){
  root.innerHTML='';
  if(!busy&&!layer)lineup();
  return
 }
 const acts=p.skills.map((n,i)=>{
  let [t,v,c,e]=moves[n],m=mult(t,S(q).type);
  return button(`<div class="split"><strong>${n}</strong> ${typeTag(t)}</div><span class="power">${c}${v?' '+v:''} ${v&&t===S(p).type?'<i>本系</i>':''}${v?powerLabel(m):''}</span><small>${e}</small>`,'battle move '+i,'attack',busy)
 }).join('');
 root.innerHTML=`<div class="skills n${p.skills.length}">${acts}</div><div class="tools">
 ${B.wild?button(itemSymbol('orb')+'捕捉 '+rate()+'% <small>×'+G.items.orb+'</small>','battle catch','gold',busy||G.items.orb<1):button(icon('eye')+'查看属性','battle inspect','',busy)}
 ${button(itemSymbol('med')+'治疗 <small>×'+G.items.med+'</small>','battle heal','',busy||!G.items.med||p.hp>=maxHP(p))}
 ${button(icon('team')+'换宠','battle switch','',busy||!G.team.some((m,i)=>canSend(i)))}
 ${button(icon('run')+(B.wild?'撤离':'认输'),'battle flee','',busy)}
 </div>`
}
function burst(x,y,type,amount=15){
 const palette=({'雷':['#fbef37','#99e4ff','#f9ffff'],'岩':['#89756a','#ffd483','#b98e6a'],'草':['#fcff9e','#c5f679','#459652'],'火':['#ff5b29','#ffb026','#fff79f'],'水':['#40beef','#f5ffff','#91f5f2']})[type]||['#ffefaf','#ffca6c','#fffdf3'];
 let root=$('.arena');if(!root)return;
 for(let i=0;i<amount;i++){
  let part=document.createElement('i'),theta=i*2*Math.PI/amount,spd=60+Math.random()*120;
  let vx=Math.cos(theta)*spd,vy=Math.sin(theta)*spd-78;
  part.style.cssText='position:absolute;z-index:5;pointer-events:none;left:'+x+'px;top:'+y+'px;background:'+palette[i%3]+';width:14px;height:14px;box-shadow:0 0 8px #ffffff88;border-radius:'+(type==='水'?'50%':type==='草'?'0 80%':'2px');
  root.appendChild(part);
  part.animate([{transform:'scale(.35)',opacity:.2},{offset:.4,transform:'translate('+vx*.55+'px,'+(vy*.55+15)+'px) rotate(120deg)',opacity:.98},{transform:'translate('+vx+'px,'+(vy+75)+'px) rotate(270deg) scale(.35)',opacity:0}],{duration:450+Math.random()*120,easing:'ease-out'}).finished.then(()=>part.remove())
 }
}
function floating(opp,text,good=false){
 let el=document.createElement('div');el.className='number'+(good?' good':'');el.textContent=text;el.style.left=opp?'66%':'34%';el.style.top='328px';$('.arena').appendChild(el);setTimeout(()=>el.remove(),840)
}
function effective(p,i){
 let s=B?.effects.get(p)||{s:0,a:0,d:0,acted:0},k=i===5?s.s:i===1||i===3?s.a:s.d;
 return calc(p,i)*(k>0?1+k*.4:1/(1-k*.4))*(p.id===3&&i===5&&!s.acted?1.4:1)
}
const adjust=(s,k,v)=>s[k]=clamp(s[k]+v,-3,3);
async function strike(foe,n,first){
 let p=foe?enemy():mine(),q=foe?mine():enemy(),a=status(p),b=status(q),[t,power,kind]=moves[n];
 let prefix=(foe?'对方的':'')+S(p).name;
 if(a.sleep){a.sleep--;say(prefix+'睡着了，错过了这次行动。');paintFight();await wait(470);return}
 a.acted++;
 let src=$(foe?'.rival':'.ally'),target=$(foe?'.ally':'.rival');
 src.classList.add('charge');tone('swing');await wait(185);src.classList.remove('charge');
 let desc=prefix+' 使出「'+n+'」';
 if(!power){
  if(n==='踏风'){adjust(a,'a',1);adjust(a,'s',1)}
  if(n==='烟幕')adjust(b,'a',-1);
  if(n==='潮甲'){adjust(a,'d',1);a.ret=1}
  if(n==='花露')p.hp=Math.min(maxHP(p),p.hp+Math.ceil(maxHP(p)*.35));
  if(n==='安眠粉'){b.sleep=1;b.catchBonus=B.turn+1;}
  if(n==='蓄势')adjust(a,'a',1);
  if(n==='守势')adjust(a,'d',1);
  floating(foe,n,true);say(desc+'，'+moves[n][3]+'。')
 }else{
  const mul=mult(t,S(q).type);
  let d=damageRoll(p,q,n,first,.92+Math.random()*.12);
  b.hits++;
  const kept=(n==='轻碰'&&!foe&&B.wild)?1:0;
  d=Math.min(q.hp-kept,d);q.hp-=d;
  if(b.ret)p.hp=Math.max(1,p.hp-floor(d*.22));
  target.classList.add('hurt');setTimeout(()=>target.classList.remove('hurt'),305);
  burst(foe?331:1100,foe?402:361,t,mul>1?28:14);floating(!foe,'−'+d);tone('impact');say(desc+'，造成 '+d+' 点伤害。'+(mul>1?'属性克制！':mul<1?'对方抵抗了部分伤害。':'')+(kept&&q.hp===1?'已保留 1 点生命！':''))
 }
 paintFight();await wait(510)
}
async function capture(){
 let chance=rate();G.items.orb--;let el=$('#flight');el.innerHTML=itemSymbol('orb',67);el.className='fly';tone('swing');
 say('投出了星晶捕捉器……　捕获率 '+chance+'%');await wait(430);
 $('.rival').classList.add('vanish');await wait(595);
 let ok=rnd(100)<chance;
 el.className='';el.innerHTML='';
 if(ok){burst(1100,300,'普通',32);tone('pickup');await wait(440)}
 if(!ok){$('.rival').classList.remove('vanish');say(S(enemy()).name+' 挣脱了！'+(!G.items.orb?'捕捉器用完了，撤离后可点右上角商店补充。':'试着削弱它再捕捉。'));await wait(640)}
 return ok
}

async function action(what,arg){
 if(!B||busy||layer)return;
 if(B.must&&what!=='swap'&&what!=='log')return;
 if(what==='log'||what==='inspect'){
  let lines=what==='log'?B.log.slice().reverse().map(x=>'<p>'+x+'</p>').join(''):B.foes.map(p=>'<p><b>'+S(p).name+' Lv.'+p.lv+'</b>　'+typeTag(S(p).type)+'　'+S(p).skill+'<br>'+S(p).passive+' 弱点为 '+Object.keys(matchup).filter(t=>matchup[t].split(' ').includes(S(p).type)).join('、')+'。</p>').join('');
  showLayer('log',title(what==='log'?'对战记录':'对方队伍','sword')+'<div class="pad scroll">'+lines+'</div>');return
 }
 if(what==='flee'){
  dialog(null,B.wild?'撤离草地':'结束切磋',B.wild?'现在离开吗？已使用的道具不会返还。':'这次先到这里吗？不会失去伙伴，还能再次挑战。',goBtn('close','继续战斗')+button('确认离开','retire','green'));return
 }
 if(what==='switch'){lineup();return}
 if(what==='catch'&&(!B.wild||G.items.orb<1))return;
 if(what==='swap'&&!canSend(+arg))return;
 busy=true;commands();
 let p=mine(),e=enemy(),m=choose(foeAttacks(e));
 if(plansBuff(e)){m=S(e).buff;status(e).buffed=true}
 if(what==='swap'){
  B.active=Number(arg);B.used.add(B.active);say('交给你了，'+S(mine()).name+'！');paintFight();
  if(B.must){B.must=false;busy=false;commands();return}
  await wait(420)
 }
 if(what==='heal'){G.items.med--;let v=Math.min(25,maxHP(p)-p.hp);p.hp+=v;p.debt=0;say('使用疗伤药，回复了 '+v+' 点体力。');floating(false,'+'+v,true);paintFight();await wait(430)}
 if(what==='catch'&&await capture()){finish('catch');return}
 if(what==='move'){
  let sp=effective(p,5)-effective(e,5),other=sp<0||(!sp&&rnd(2)===0),move=p.skills[+arg];
  await strike(other,other?m:move,true);
  if(mine().hp&&enemy().hp)await strike(!other,other?move:m,false)
 }else await strike(true,m,false);
 for(let u of [mine(),enemy()])if(u.hp&&u.id===4)u.hp=Math.min(maxHP(u),u.hp+Math.ceil(maxHP(u)*.05));
 if(!enemy().hp){
  if(B.idx+1===B.foes.length){finish('win');return}
  B.idx++;say(getActor(B.k).label+'派出了 '+S(enemy()).name+'！留意它的属性。')
 }
 if(!mine().hp){
  if(!G.team.some(q=>q.hp)){finish('lose');return}
  B.must=true;say(S(mine()).name+' 暂时失去了战斗能力。请选择下一位伙伴。')
 }
 B.turn++;busy=false;paintFight()
}
function finish(outcome){
 const {wild,k,foes,used,active}=B,e=enemy(),win=outcome==='win',caught=outcome==='catch',lost=outcome==='lose',old=G.step,log=[];
 const xp=foes.reduce((n,f)=>n+36+f.lv*(wild?7:12),0);
 const rematch=k==='xia'?old>=1:k==='qiao'?old>=4:k==='lan'&&G.grove.won;
 let subject=wild?e.id:k,headline='',story='',next='';
 if(win||caught){
  G.team.forEach((p,i)=>{
   const participating=used.has(i),factor=participating?1:G.options.share?.5:0;
   if(!factor)return;
   let d=e.lv-p.lv,gain=Math.max(5,Math.round(xp*factor*clamp(1+d*.065,.3,1.5)));
   let msg=experience(p,gain);if(msg)log.push(msg);if(participating)p.bond=clamp(p.bond+2,0,100)
  })
 }
 if(win)G.stats.win++;
 if(caught){
  const toBox=G.team.length>=6;(toBox?G.box:G.team).push(e);
  G.stats.catch++;G.dex[e.id]=(G.dex[e.id]||0)+1;
  headline='捕获成功！'+S(e).name;
  story='Lv.'+e.lv+'　'+natures[e.nat][0]+'　资质 '+grade(e)+' 级　'+e.iv.filter(x=>x===31).length+'V<br>'+S(e).name+(toBox?' 已安全送到研究所寄存。':' 加入了你的队伍。');
  if(G.step===1)G.step=2;
  next=G.step===2?'前往专项训练':'查看队伍'
 }else if(lost){
  headline='伙伴们需要休息';story=inGrove()?'岚青带你们回到林口。全队已经恢复体力，随时可以再挑战。':'全队已在研究所恢复体力，伙伴都安然无恙。准备好后可再试一次。';heal();G.pos=inGrove()?{...groveEntry}:{x:463,y:389};nearKey='';follow=null
 }else if(win){
  headline=wild?'野外对战胜利！':k==='xia'?'切磋胜利！':'桥头挑战胜利！';
  story=wild?'这只野宠回去休息了。用「轻碰」能为野宠留下最后 1 点体力。':k==='xia'?'小满笑着收起背包。“下次我可不会输啦！”':'阿川点点头。“你们配合得真不错！”'
 }else{headline=wild?'已离开战斗':'暂时休战';story='你和伙伴回到了草地上。'}
 if(k==='xia'){
  heal();if(old===0&&outcome!=='leave'){
   G.step=G.stats.catch?2:1;
   story+=' 全队已经恢复。'+(G.step===1?'接下来去草地抓一只新伙伴吧！':'去训练靶试试新招式吧！')
  }
  if(!old&&G.step)story+=payQuest(0)
 }
 if(k==='qiao'&&win){
  G.step=4;G.stats.badge=true;
  if(old===3){
   story='获得「溪桥纪念章」！<br>一只翅尖带金纹的幼鸟飞到桥边，桥墩上的古纹微微发亮。';
   story+=payQuest(2);next='去看金纹鸟'
  }else story+=' 复战成功，伙伴们又成长了。'
 }
 if(k==='lan'&&win){
  headline='林间挑战胜利！';
  if(!G.grove.won){
   G.grove.won=true;
   story='岚青取出工具，把断掉的铃舌接好。<br>“听，还是原来那个调子！快带回木桥吧。”';
   story+=payQuest(4);next='回桥头挂铃'
  }else story='岚青吹了声口哨，两只伙伴跑来和你击掌。'
 }
 if(win&&rematch)story+=countRematch();
 if(wild&&(win||caught))coolWild(k);
 firstAwake();B=null;busy=false;
 field.width=W;field.hidden=false;
 $('#combat').className='';$('#combat').innerHTML='';$('#hud').style.display='';updateHUD();tick.wasLayer=false;render(performance.now()/1000);
 save();tone(win||caught?'pickup':'enter');
 dialog(subject,headline,story,button(next?'返回草地':'继续探索','close',next?'plain':'green')+
 (caught&&hasChest(e.id)?button(chestArt(30)+' 图鉴领奖','book '+e.id):'')+(next?button(next,k==='lan'?'track bird':old===3&&win&&k==='qiao'?'track bird':G.step===2?'track target':'team','gold'):''),
 log.length?'<div class="results">'+log.map(t=>'<div>'+t+'</div>').join('')+'</div>':'')
}
