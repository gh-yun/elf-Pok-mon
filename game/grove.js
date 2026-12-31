"use strict";
// Map state extends the original save in place. All position units match the 1672 x 941 field.
const inGrove=()=>G?.region==='grove',forestOpen=()=>G?.step===4&&!!G.stats.clue;
const groveEntry={x:266,y:473};
const forestShore=[[49,465],[137,429],[271,419],[311,374],[404,324],[530,303],[820,310],[855,268],[855,227],[952,224],[953,270],[994,299],[1183,289],[1228,357],[1275,397],[1305,456],[1350,491],[1285,552],[1207,605],[1166,691],[1274,738],[1104,794],[910,813],[808,794],[712,825],[600,774],[420,793],[294,736],[169,691],[124,591],[83,512],[41,497]];
function forestActors(){
 const other=[0,1,2].filter(i=>i!==G.grove.starter);
 return [
  {k:'west',label:'溪桥镇',x:93,y:481,size:69},
  {k:'pavilion',label:'回声亭',x:904,y:238,size:51},
  {k:'spring',label:'泉石',x:1294,y:457,size:53},
  {k:'lan',label:'岚青',x:545,y:485,size:132},
  {k:'lynx',id:6,x:423,y:675,size:91},
  {k:'lynx2',id:6,x:1073,y:392,size:87},
  {k:'turtle',id:7,x:717,y:357,size:93},
  {k:'turtle2',id:7,x:1105,y:708,size:96},
  {k:'youngA',id:other[0],x:714,y:742,size:89},
  {k:'youngB',id:other[1],x:885,y:542,size:89}
 ]
}
function initRegion(){
 G.grove??={};initEconomy(G);
 if(![0,1,2].includes(G.grove.starter))G.grove.starter=[...G.team,...G.box].find(p=>p.id<3)?.id??0;
 if(!inGrove()||!forestOpen())G.region='town';
 actors=inGrove()?forestActors():townActors;
 wildSpots=actors.filter(a=>a.id!==undefined);
 shore=inGrove()?forestShore:townShore;solid=inGrove()?[]:townSolid;
 initWild();
 if(!legal(G.pos.x,G.pos.y))G.pos=inGrove()?{...groveEntry}:{x:487,y:405};
 field.setAttribute('aria-label',(inGrove()?'回铃林':'溪桥镇')+'地图，点击地面行走，点击目标互动')
}
async function travel(to){
 if(sceneLoading||B||!G||!['town','grove'].includes(to))return false;
 if(to==='grove'&&!forestOpen()){toast('先赢得溪桥纪念章，再去木桥调查金纹鸟。');return false}
 if(to===G.region){if(layer)closeLayer();return true}
 try{await loadScene(to,lead().id)}
 catch(err){stopWalk();keys.clear();toast(err.message+'，请重试');return false}
 if(layer)closeLayer();
 stopWalk();keys.clear();nearKey='';follow=null;hover=null;moved=false;encounter=null;dirty=false;heldFor=0;
 G.region=to;
 G.pos=inGrove()?{...groveEntry}:{x:1337,y:492};
 G.direction=inGrove()?1:-1;
 initRegion();persist();render(performance.now()/1000);tone('enter');
 toast(inGrove()?'回铃林　·　沿着枫叶铺成的小径前行':'溪桥镇　·　木桥',1600);
 return true
}
async function travelTo(key){
 if(!getActor(key)){
  if(!await travel(inGrove()?'town':'grove'))return
 }else closeLayer();
 const target=getActor(key);
 if(target)depart(target)
}
const habitat=id=>id===G.grove.starter?null:id>=3&&id<=5?'town':'grove';
function groveGoal(){
 const g=G.grove;
 if(!inGrove()){
  if(g.done)return ['再访回铃林','east'];
  if(g.won)return ['把铜铃挂回木桥','bird'];
  return ['过木桥，前往回铃林','east']
 }
 if(g.done)return ['回铃林完成 · 找岚青复战','lan'];
 if(g.won)return ['返回溪桥镇挂铃','bird'];
 if(g.found)return ['向岚青请教修铃','lan'];
 if(g.solved)return ['调查瀑布边的泉石','spring'];
 if(g.met)return ['解读回声亭的石纹','pavilion'];
 return ['拜访护林员岚青','lan']
}
function chapterHint(){
 const g=G.grove;
 if(g.done)return '三铃归位　金纹鸟已带着候鸟归巢。回铃林的护林员岚青随时接受复战。';
 if(g.won)return '铜铃已修好　回到溪桥镇的木桥，把第三只铜铃挂回空钩。';
 if(g.found)return '泉边的失物　铜铃的铃舌松动了，带给护林员岚青看看。';
 if(g.solved)return '回声亭的指引　沿着水声前进，到瀑布旁的泉石下找找。';
 if(g.met)return '回声亭的石纹　泉水润新叶，候鸟结伴归。';
 return '金纹鸟的线索　幼鸟衔来的枫叶还在滴水。过木桥去回铃林寻找第三只铜铃。'
}
function birdVisit(){
 const g=G.grove;
 if(!G.stats.clue){G.stats.clue=true;persist();render(performance.now()/1000)}
 if(g.won&&!g.done){
  dialog('bell','木桥下的空钩','金纹鸟叼起红绳一头。你顺着它的目光，认出了木桥下那枚空钩。',goBtn()+button('挂回铜铃','hangBell','gold'));return
 }
 dialog('bird',g.done?'三铃归位':'金纹鸟的线索',g.done?'三只铜铃在风里轻轻摇晃。鸟群落在桥头，护林员岚青也在林里等你再去切磋。':g.met?chapterHint():'幼鸟啄了啄空钩，又衔来一片湿漉漉的红枫叶。阿川指向桥东。“这叶子只长在回铃林的瀑布边。”<br><b>第二章 · 回铃林已开放</b>',goBtn('close','留在镇上')+button('前往回铃林','travel grove','gold'))
}
function restoreBell(){
 const g=G.grove;
 if(!g.won||g.done||inGrove())return;
 g.done=true;const payout=payQuest(5),medicine=receiveItem('med',3);heal();persist();tone('pickup');render(performance.now()/1000);
 dialog('bird','第二章完成　·　三铃归位','第一声响起，金纹鸟偏了偏头。第二声、第三声接上时，林子那头传来成片的应答。候鸟终于回来了。',goBtn('close','留在溪桥镇')+button('再访回铃林','travel grove','gold'),'<div class="fact">全队恢复　·　'+medicine+'</div>'+payout)
}
function ranger(){
 const g=G.grove;
 if(!g.met){g.met=true;const fruit=receiveItem('berry',2);persist();
  dialog('lan','护林员岚青','“春汛那天，我听见下游传来铃响。老回声亭会替候鸟记路，你能读懂亭前那几道石纹吗？”',goBtn('close','先逛逛')+button('去回声亭','track pavilion','green'),'<div class="fact">林地补给　'+fruit+'</div>');return
 }
 const text=g.won?'“鸟儿知道回家的路了。再来和我的伙伴们切磋一回？”':g.found?'“铜铃的铃舌松了。我能修好它，不过先陪这两个小家伙练练吧，让它们听见铃声也能安静下来。”':'“亭里的石纹和候鸟迁徙有关。泉水润新叶，候鸟结伴归。”';
 const next=g.found?button(g.won?'再次挑战':'准备挑战','rangerFight','gold'):button(g.solved?'去泉石':'去回声亭',g.solved?'track spring':'track pavilion','green');
 dialog('lan','护林员岚青',text,goBtn()+button('全队恢复','rest')+next,'<div class="fact">'+(g.found?'苔岩龟 Lv.8　·　霆耳猞 Lv.9　　接力对战':'她可以为队伍免费恢复体力。')+'</div>')
}
let runes=[];
const runeKeys=['drop','leaf','wing'],runeLabels={drop:'泉水',leaf:'新叶',wing:'候鸟'};
function pavilion(miss=false){
 if(!G.grove.met){dialog('lan','亭前的护林笔记','“石纹认得候鸟的归途。要是想听懂它们，先来林口找我。”',goBtn()+button('拜访岚青','track lan','green'));return}
 if(G.grove.solved){dialog('bird','回声亭','三处石纹都亮了。风吹过空空的横梁，远处瀑布下传来回声。',goBtn()+button('去泉石','track spring','green'));return}
 const sockets=runeKeys.map((key,j)=>'<div class="socket '+(runes[j]?'lit':'')+'">'+(runes[j]?icon(runes[j],34):j+1)+'</div>').join('');
 const picks=['wing','drop','leaf'].map(k=>button(icon(k,28)+runeLabels[k],'rune '+k,'',runes.includes(k))).join('');
 showLayer('runes',title('回声亭　·　点亮石纹','compass')+`<div class="pad"><div class="poem">泉水润新叶，候鸟结伴归。</div>
 <div class="sockets">${sockets}</div><p>${miss?'石纹暗了下来。试试从泉水开始。':'按照石刻上的顺序，依次触碰三个图案。'}</p>
 <div class="runeKeys">${picks}</div></div>`)
}
function playRune(k){
 if(layer!=='runes'||!inGrove()||G.grove.solved)return;
 if(k!==runeKeys[runes.length]){runes=[];pavilion(true);return}
 runes.push(k);
 if(runes.length<3){pavilion();return}
 G.grove.solved=true;const payout=payQuest(3);persist();tone('pickup');
 dialog('bird','泉边的回声','三道石纹依次亮起。金纹鸟停在亭檐上，向东望去。瀑布底下有一截红绳，正随波轻轻浮动。',goBtn()+button('前往泉石','track spring','gold'),payout)
}
function spring(){
 const g=G.grove;
 if(!g.solved){dialog('bird','瀑布下的泉石','泉石上有和桥墩一样的螺旋纹。石缝里隐隐有金光，水流太急，看不清楚。',goBtn()+button(g.met?'去回声亭':'去找岚青',g.met?'track pavilion':'track lan','green'));return}
 if(!g.found){
  g.found=true;const extra=lead().id===7&&G.items.med<maxAmount-1,medicine=receiveItem('med',extra?2:1);persist();tone('pickup');
  dialog('bell','找到了第三只铜铃！','你沿着红绳拉出一只铜铃。铃身完好，铃舌却松了，怎么晃都不响。',goBtn()+button('找岚青修铃','track lan','gold'),'<div class="fact">获得　旧铜铃　·　'+medicine+(extra?'　苔岩龟的识矿生效':'')+'</div>');return
 }
 dialog(7,'清凉的山泉','苔岩龟把脑袋探出水面，朝你眨了眨眼。伙伴们喝足了泉水，恢复了体力。',button('继续探索','close','green'));heal();persist()
}
function groveAction(k){
 if(k==='east'||k==='west'){travel(k==='east'?'grove':'town');return true}
 if(k==='lan'){ranger();return true}
 if(k==='pavilion'){runes=[];pavilion();return true}
 if(k==='spring'){spring();return true}
 if(k==='bird'){birdVisit();return true}
 return false
}

function trailSign(x,y,east){
 ctx.save();ctx.translate(x,y);ctx.scale(east?1:-1,1);
 ctx.lineWidth=4;ctx.strokeStyle='#4d2d23';ctx.fillStyle='#975126';
 ctx.fillRect(-7,-62,14,62);ctx.strokeRect(-7,-62,14,62);
 ctx.fillStyle='#e6a54e';ctx.beginPath();ctx.moveTo(-35,-58);ctx.lineTo(16,-58);ctx.lineTo(39,-43);ctx.lineTo(16,-27);ctx.lineTo(-35,-27);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.lineWidth=4;ctx.strokeStyle='#6e371c';ctx.beginPath();ctx.moveTo(-19,-43);ctx.lineTo(18,-43);ctx.moveTo(7,-52);ctx.lineTo(18,-43);ctx.lineTo(7,-34);ctx.stroke();ctx.restore()
}
function landmark(k,x,y,t){
 ctx.save();ctx.translate(x,y-21+Math.sin(t*3)*3);
 if(k==='spring'&&G.grove.solved&&!G.grove.found){sprite('bell',0,22,58);ctx.restore();return}
 ctx.shadowBlur=13;ctx.shadowColor='#ffdc78';
 ellipse(0,0,21,21,k==='spring'?'#227d86':'#365649');
 ctx.lineWidth=3;ctx.strokeStyle='#ffe1a0';ctx.stroke();
 ctx.strokeStyle='#fff9db';ctx.lineWidth=3;ctx.beginPath();
 if(k==='spring'){
  ctx.moveTo(0,-14);ctx.quadraticCurveTo(17,9,0,11);ctx.quadraticCurveTo(-17,9,0,-14)
 }else for(let a=0;a<12;a+=.1)ctx.lineTo((a+1)*Math.cos(a),(a+1)*Math.sin(a));
 ctx.stroke();ctx.restore()
}
function forestBreeze(t){
 ctx.save();
 for(let i=0;i<32;i++){
  const y=315+(i*293%83),x=1410+(i*311%214)+Math.sin(t*2+i)*17;
  ctx.fillStyle='rgba(222,255,255,'+(.35+.28*Math.sin(t*4+i))+')';ctx.fillRect(x,y,14,3)
 }
 for(let i=0;i<22;i++){
  let x=(i*173+t*17)%W,y=(i*413+t*(18+i%7))%H;
  ctx.save();ctx.translate(x+Math.sin(t*1.5+i)*24,y);ctx.rotate(t*1.35+i);
  ctx.globalAlpha=.78;ctx.fillStyle=['#ffbf3d','#f76826','#ffdc69'][i%3];
  ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(4,1);ctx.lineTo(0,8);ctx.lineTo(-4,0);ctx.closePath();ctx.fill();ctx.restore()
 }
 ctx.restore()
}
