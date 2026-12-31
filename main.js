"use strict";
const host=window.chrome?.webview;
let req=null,manual=false,booted=false,ctxSound,paused=false;
function resize(){
 // On mobile, innerWidth may include the unscaled stage's scrollable overflow.
 const view=document.documentElement;
 stage.style.transform='translate(-50%,-50%) scale('+Math.min(view.clientWidth/1440,view.clientHeight/810)+')'
}
resize();window.addEventListener('resize',resize);
function tone(fx='click'){
 if(G&&!G.options.sound)return;
 try{
  ctxSound??=new AudioContext();
  if(ctxSound.state==='suspended')ctxSound.resume();
  const a=ctxSound,t=a.currentTime,len={impact:.18,pickup:.22,click:.052,swing:.14,enter:.18}[fx]||.05,buf=a.createBuffer(1,Math.ceil(a.sampleRate*len),a.sampleRate),v=buf.getChannelData(0);
  for(let i=0;i<v.length;i++)v[i]=Math.random()*2-1;
  let noise=a.createBufferSource(),filter=a.createBiquadFilter(),amp=a.createGain();noise.buffer=buf;
  filter.type='bandpass';filter.frequency.value={impact:190,pickup:1600,click:820,swing:4000,enter:540}[fx];filter.frequency.exponentialRampToValueAtTime(fx==='pickup'?4700:160,t+len);filter.Q.value=fx==='click'?4:1;
  amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(.27,t+.006);amp.gain.exponentialRampToValueAtTime(.0001,t+len);
  noise.connect(filter).connect(amp).connect(a.destination);noise.start()
 }catch{}
}
function save(show=false){
 if(B||!G||!booted||locks)return;
 if(show)manual=true;
 G.savedAt=Date.now();
 try{
  if(host){host.postMessage({type:'save',data:G});return}
  webGame.write(G);saved()
 }catch(err){manual=false;warn(host?'进度未写入，请检查游戏目录是否可写。':err.message)}
}
function saved(){warn('');if(manual)toast('进度已保存');manual=false}
function readGame(){
 if(host)return new Promise((resolve,reject)=>{
  host.addEventListener('message',e=>{
   const m=e.data;
   if(m.type==='loaded')resolve(m);
   else if(m.type==='saved')saved();
   else if(m.type==='error'){manual=false;if(!booted)reject(new Error(m.message));else warn(m.message)}
  });
  host.postMessage({type:'load'})
 });
 return Promise.resolve(webGame.read())
}
function persist(){save();updateHUD()}
function retreat(){
 if(B){if(layer&&!(layer==='lineup'&&B.must))closeLayer();return}
 if(!G||layer==='choose'||locks)return;
 const act=$('.cap .x');if(act){act.click();return}
 if(layer)closeLayer();else overlayMenu()
}
function startAdventure(n){
  nearKey='';dirty=false;heldFor=0;second=-1;initGame(n);initRegion();follow=null;closeLayer();persist();
  dialog('doc','林博士','“'+S(lead()).name+' 就交给你了！小满正在路牌旁等你切磋。记得留意溪边的鸟儿，今年它们一直不肯落脚。”',button('自己逛逛','close','plain')+button('去找小满 '+icon('go'),'track xia','gold'),'<div class="fact">初始背包　星晶捕捉器 ×5　蜜树果 ×3　疗伤药 ×3</div>');
  render(performance.now()/1000)
}
function dispatch(a){
 if(sceneLoading)return;
 const [cmd,x,y]=a.replace(/^@/,'').split(' '),n=Number(x),p=G?.team[focusPet];
 if(webGame&&cmd.startsWith('web')){webGame.dispatch(cmd);return}
 if(cmd==='scout'){lineup(n,scoutTarget);return}
 if(cmd==='compare'){lineup(scoutPet,n);return}
 if(cmd==='prepare'){lineup();return}
 if(cmd==='observe'){observe(x,true);return}
 if(cmd==='send'){if(B&&!busy&&layer==='lineup'&&canSend(n)){closeLayer();action('swap',n)}return}
 if(cmd==='battle'){action(x,y);return}
 if(cmd==='retire'){closeLayer();finish('leave');return}
 if(cmd==='close'){counter++;closeLayer();return}
 if(cmd==='full'){if(host)host.postMessage({type:'fullscreen'});else if(!document.fullscreenEnabled)toast('此浏览器不支持切换全屏。');else (document.fullscreenElement?document.exitFullscreen():stage.parentElement.requestFullscreen()).catch(()=>toast('请使用浏览器的全屏按钮。'));return}
 if(cmd==='pick'){intro(n);return}
 if(cmd==='start'){
  if(webGame?.blocked){webGame.dispatch('webPanel');return}
  if(inGrove()){
   loadScene('town',n).then(()=>startAdventure(n)).catch(err=>toast(err.message+'，请重试'))
  }else startAdventure(n);
  return
 }
 if(!G)return;
 if(cmd==='restart'){
  dialog(null,'开始新的冒险？','选择并确认新伙伴后，当前进度将被新存档替换。仅想调整队伍可以去研究所。',button('保留当前进度','menu','green')+button('重新选择伙伴','again','plain'));return
 }
 if(cmd==='again'){intro(0);return}
 if(cmd==='resume'){closeLayer();return}
 if(cmd==='save'){save(true);return}
 if(cmd==='sound'||cmd==='share'){G.options[cmd]=!G.options[cmd];persist();if(layer==='menu')overlayMenu();return}
 if(cmd==='shop'){shop(x,Number(y));return}
 if(cmd==='buy'){buy(x,Number(y));return}
 if(cmd==='chest'){takeChest(n,y);return}
 if(cmd==='goto'||cmd==='track'){if(x==='shop')shop();else travelTo(x);return}
 if(cmd==='travel'){travel(x);return}
 if(cmd==='rune'){playRune(x);return}
 if(cmd==='rangerFight'){planEncounter('lan');lineup();return}
 if(cmd==='rest'){heal();persist();ranger();toast('队伍和寄存伙伴的体力已恢复');return}
 if(cmd==='hangBell'){restoreBell();return}
 if(cmd==='menu'){overlayMenu();return}
 if(cmd==='chart'){chart();return}
 if(cmd==='book'){library(n||0,y);return}
 if(cmd==='guide'){moveGuide(n,y);return}
 if(cmd==='trackWild'){trackWild(n);return}
 if(cmd==='bag'){bag(x);return}
 if(cmd==='feed'){feedScreen(x);return}
 if(cmd==='use'){
  if(!G.items[x])return;const q=G.team[+y];G.items[x]--;
  if(x==='berry')q.bond=Math.min(100,q.bond+(natures[q.nat][3]==='甜果'?8:5));
  if(x==='med'){q.hp=Math.min(maxHP(q),q.hp+25);q.debt=0}
  persist();bag(x);toast(S(q).name+(x==='med'?' 的体力恢复了。':' 开心地吃掉了树果。'));return
 }
 if(cmd==='team'||cmd==='party'){activeMove=-1;party(n||0,cmd==='party'?tab:'data');return}
 if(cmd==='tab'){activeMove=-1;party(focusPet,x);return}
 if(cmd==='lead'){activeMove=-1;G.team.unshift(...G.team.splice(focusPet,1));persist();party(0,tab);return}
 if(cmd==='equip'){activeMove=activeMove===n?-1:n;party(focusPet,'moves');return}
 if(cmd==='swapmove'){if(!p.skills[activeMove]||p.skills.includes(x)||!skillset(p).includes(x))return;if(!moves[x][1]&&!p.skills.some((m,i)=>i!==activeMove&&moves[m][1])){toast('至少保留一个攻击招式。');return}p.skills[activeMove]=x;activeMove=-1;save();party(focusPet,'moves');return}
 if(['plan','point','auto','resetStats','suggest'].includes(cmd)){
  changeHP(p,()=>{
    if(cmd==='plan'){p.plan=n;p.auto=false}
    if(cmd==='point'){
     let a=p.plans[p.plan];
     if((+y>0&&free(p)>0&&a[n]<cap(p))||(+y<0&&a[n]>0))a[n]+=+y;
     p.auto=false
    }
    if(cmd==='resetStats'){p.plans[p.plan].fill(0);p.auto=false}
    if(cmd==='auto'){p.auto=!p.auto;if(p.auto)alloc(p,true)}
    if(cmd==='suggest')alloc(p,true)
  });
  persist();party(focusPet,'grow');return
 }
 if(cmd==='grow'){party(n||0,'grow');return}
 if(cmd==='lab'){lab();return}
 if(cmd.startsWith('box')||cmd==='petLock'||cmd.startsWith('release')){warehouse.dispatchBox(cmd,n);return}
 if(cmd==='heal'){heal();persist();lab();toast('所有伙伴已恢复体力');return}
 if(cmd==='train'){train(n);return}
 if(cmd==='drill'){
  let t=G.team[trainId],q=moves[x];if(q[0]!==screenTask||(!q[1]&&t.skills.some(k=>moves[k][1]))){toast('再想想，训练靶要的是'+screenTask+'系招式。');return}
  let gain=t.tr<quota(t);if(gain)teachPoint(t,1);
  let next=G.step===2;if(next)G.step=3;const payout=next?payQuest(1):'';persist();tone('impact');
  const [goal,destination]=objective();
  const advice=next?(G.team.length>=2?' 现在可以带上两只伙伴挑战桥头的阿川了。':' 挑战阿川需要两只伙伴。'+goal+'。'):'';
  dialog(t.id,'命中训练靶！',S(t).name+' 用「'+x+'」完成练习。'+(gain?'获得 1 点专项培养值。':'已练满当前额度。') +advice+payout,goBtn()+button('分配培养值','grow '+trainId,'green')+button(next?(destination==='qiao'?'前往桥头':'前往目标'):'再练一次',next?'goto '+destination:'train '+trainId,'gold'));return
 }
 if(cmd==='chooseWild'&&canSend(n)){encounter.lead=n;observe(encounter.k,true);return}
 if(cmd==='fight'){
  const choice=layer==='lineup'?scoutPet:leadChoice();
  if(canSend(choice))begin(x,false,choice);
  return
 }
 if(cmd==='lure'){lure(x,y==='berry');return}
}

document.addEventListener('click',e=>{
 const btn=e.target.closest('[data-a]');if(!btn||btn.disabled||!booted)return;
 tone('click');dispatch(btn.dataset.a)
});
document.addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();if(e.altKey||e.ctrlKey||e.metaKey||sceneLoading||!booted)return;
 if(e.target.matches?.('select[data-filter]')&&k!=='escape'&&k!=='f5'&&k!=='f11')return;
 if(['arrowright','arrowleft','arrowup','arrowdown',' ','enter','f5','f11'].includes(k))e.preventDefault();
 if(e.repeat||locks)return;
 if(k==='escape'&&webGame&&(webGame.previewing||layer==='webPanel')){
  webGame.dispatch(webGame.previewing?'webPanel':'webBack');return
 }
 if(layer==='choose'){
  if(['arrowleft','a'].includes(k))intro((pick+2)%3);
  if(['arrowright','d'].includes(k))intro((pick+1)%3);
  if(k==='enter')dispatch('start '+pick);
  if(k==='escape'&&G)closeLayer();
  return
 }
 if(k==='escape'){retreat();return}
 if(layer==='lineup'){
  if(k==='enter'||k===' ')$('.lineup .launch')?.click();
  else if(/^[1-6]$/.test(k)&&G.team[+k-1])lineup(+k-1,scoutTarget);
  return
 }
 if(k==='f11'){dispatch('full');return}
 if(B){
  if(!layer&&/^[1-4]$/.test(k))all('.attack')[+k-1]?.click();
  return
 }
 if(k==='f5'){dispatch('save');return}
 if(layer){
  if(k==='enter'||k===' '){
   const focused=document.activeElement;
   if(focused?.matches('.window button[data-a]:enabled'))focused.click();
   else if($('.wildTalk'))$('.window .actions [data-a^="fight "]')?.click();
   else $('.window .actions button:last-child')?.click()
  }
  return
 }
 if(k===' '||k==='e'){
  stopWalk();if(nearKey)interact(nearKey);else toast('靠近伙伴或人物后按空格，也可以直接点击目标。')
 }else if(['q','b','t','m'].includes(k))dispatch(({q:'team',b:'bag',t:'book',m:'shop'})[k]);else keys.add(k)
});
document.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>{keys.clear();if(dirty&&!locks)save()});
window.addEventListener('pagehide',()=>{if(G&&!B&&!locks)save()});
document.addEventListener('visibilitychange',()=>{if(webGame&&document.hidden&&dirty&&!B&&!locks)save()});
window.addEventListener('error',e=>{if(e.message)warn('运行提示 · '+e.message)});
window.addEventListener('unhandledrejection',e=>warn('运行提示 · '+e.reason));
readGame().then(async result=>{
 G=result.data;
 if(G&&(!G.team?.every(p=>species[p.id]&&p.plans?.length===3&&p.iv?.length===6&&p.skills?.length>0)||!G.timers))throw new Error('进度格式无法识别，已保留原文件。');
 if(G)initRegion();
 await loadScene(G?.region||'town',G?lead().id:0);
 started=true;booted=true;$('#boot').remove();render(0);requestAnimationFrame(tick);
 if(!G)intro();
 else{updateHUD();toast(result.recovered?'已从备用存档恢复进度':'欢迎回来，'+S(lead()).name+' 在等你！')}
 webGame?.start();
}).catch(err=>{booted=false;warn(err.message||'游戏载入失败')});
