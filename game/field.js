"use strict";
const keys=new Set(), townActors=[
 {k:'doc',label:'林博士',x:338,y:377,size:116},
 {k:'target',label:'训练靶',x:231,y:481,size:94},
 {k:'xia',label:'小满',x:745,y:550,size:116},
 {k:'qiao',label:'阿川',x:1183,y:516,size:126},
 {k:'mouse',id:3,x:494,y:681,size:87},
 {k:'bun',id:4,x:919,y:354,size:91},
 {k:'snail',id:5,x:1121,y:696,size:90},
 {k:'mouse2',id:3,x:901,y:740,size:86},
 {k:'bun2',id:4,x:316,y:649,size:90},
 {k:'snail2',id:5,x:1188,y:298,size:88},
 {k:'fruit',label:'树果',x:754,y:273,size:55},
 {k:'bird',label:'金纹鸟',x:1437,y:493,size:99},
 {k:'east',label:'回铃林',x:1587,y:492,size:69}
];
const getActor=k=>actors.find(a=>a.k===k);
let actors=townActors,wildSpots=[];
const wildDelay=8000;
// 野宠用真实时间，树果等原有计时仍使用地图时间。
function initWild(){
 const now=Date.now(),saved=Math.min(now,Number(G.savedAt)||now);
 G.wildUntil??={};
 for(const {k} of wildSpots){
  const legacy=G.timers[k];
  if(legacy!==undefined){
   G.wildUntil[k]??=saved+clamp((legacy-G.stats.time)*1000,0,wildDelay);
   delete G.timers[k]
  }
  const end=G.wildUntil[k];
  if(end>now)G.wildUntil[k]=Math.min(now+wildDelay,end);
  else delete G.wildUntil[k]
 }
}
function coolWild(k){
 (G.wildUntil??={})[k]=Date.now()+wildDelay
}
function wildSeconds(a){
 const end=G.wildUntil?.[a.k];
 return end?Math.max(0,Math.ceil((end-Date.now())/1000)):0
}
function available(a){
 if(a.id!==undefined)return !wildSeconds(a);
 if(a.k==='east')return forestOpen();
 return a.k==='bird'?G.step===4:(G.timers[a.k]||0)<=G.stats.time
}
function wildFor(id){return wildSpots.find(a=>a.id===id&&available(a))}
const townShore=[[138,653],[212,582],[166,505],[202,396],[283,394],[350,337],[384,304],[423,304],[464,344],[574,355],[613,304],[630,248],[772,193],[930,163],[1100,194],[1163,261],[1255,282],[1242,413],[1201,453],[1233,469],[1518,469],[1617,452],[1617,500],[1501,514],[1234,514],[1211,540],[1166,601],[1142,690],[1092,757],[1036,799],[831,821],[709,847],[672,904],[638,905],[591,824],[380,797],[225,738]];
const townSolid=[[357,699,74,43],[430,734,39,29],[1102,654,55,29],[681,494,36,24],[274,398,35,23]];
let shore=townShore,solid=townSolid;
function legal(x,y){
 let yes=false;
 for(let i=0,j=shore.length-1;i<shore.length;j=i++){
  let [a,b]=shore[i],[c,d]=shore[j];
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes
 }
 return yes&&!solid.some(([a,b,w,h])=>((x-a)/w)**2+((y-b)/h)**2<1)
}
// Collision geometry is static. Build on the first click, retain two regions at most.
const gridCache=new Map();
let grid=[];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),stride=107;
function ensureGrid(){
 if(gridCache.has(G.region)){grid=gridCache.get(G.region);return}
 grid=[];
 if(gridCache.size>=2)gridCache.delete(gridCache.keys().next().value);
 gridCache.set(G.region,grid);
 for(let y=8;y<H;y+=16)for(let x=8;x<W;x+=16)if(legal(x,y))grid[floor(y/16)*stride+floor(x/16)]={x,y}
}
function nearest(p){
 let cur=Infinity,best;
 grid.forEach((g,i)=>{let d=(g.x-p.x)**2+(g.y-p.y)**2;if(d<cur){cur=d;best=i}});
 return best
}
function line(a,b){
 let n=Math.ceil(dist(a,b)/7);for(let i=1;i<=n;i++)if(!legal(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n))return false;return true
}
function route(t){
 ensureGrid();
 const from=nearest(G.pos),to=nearest(t),parent={[from]:-1},q=[from];
 for(let i=0;i<q.length;i++){
  let m=q[i];if(m===to)break;
  for(let n of [m-1,m+1,m-stride,m+stride,m-1-stride,m+1-stride,m-1+stride,m+1+stride]){
    if(grid[n]&&parent[n]===undefined&&line(grid[m],grid[n])){parent[n]=m;q.push(n)}
  }
 }
 if(parent[to]===undefined)return [];
 const path=[];for(let i=to;i!==-1;i=parent[i])path.push(grid[i]);
 let prev=G.pos,result=[];for(let i=path.length-1;i>=0;){let j=0;while(j<i&&!line(prev,path[j]))j++;result.push(prev=path[j]);i=j-1}
 return result
}
function depart(a,point){
 if(!G||B||layer||sceneLoading)return;
 if(a?.k==='fruit'&&lead().id===0&&available(a)){stopWalk();interact('fruit');return}
 if(a&&!available(a)){toast('这里刚刚安静下来，稍后再来看看。');return}
 let target=a||point;if(a&&dist(a,G.pos)<124){stopWalk();interact(a.k);return}
 walk=route(target);dest=a||null;
 if(!walk.length)stopWalk()
}
function pointed(e){
 const r=field.getBoundingClientRect(),point={x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height};
 let a=actors.find(a=>available(a)&&Math.abs(a.x-point.x)<Math.max(a.size*.48,54)&&point.y<=a.y+22&&point.y>a.y-a.size-50);
 if(inGrove()){
  if(!a&&point.x>750&&point.x<1040&&point.y<290)a=getActor('pavilion');
  if(!a&&point.x>1320&&point.y>160&&point.y<430)a=getActor('spring');
  if(!a&&point.x<120&&point.y>395&&point.y<535)a=getActor('west');
  return [a,point]
 }
 if(!a&&forestOpen()&&point.x>=1525&&point.y>=414&&point.y<547)a=getActor('east');
 if(!a&&point.x>180&&point.x<545&&point.y>88&&point.y<307)a=getActor('doc');
 if(!a&&Math.hypot(point.x-683,point.y-454)<45)a=getActor('xia');
 return [a,point]
}
field.addEventListener('pointermove',e=>{if(!G||layer||B)return;hover=pointed(e)[0];field.style.cursor=hover?'pointer':'crosshair'});
field.onpointerleave=()=>{hover=null};
field.addEventListener('pointerdown',e=>{if(G&&!layer&&!B&&e.button===0)depart(...pointed(e))});
let follow=null,moved=false,footTime=0,lastTick=null,second=-1,nearKey='',heldFor=0;
function pressed(...k){return k.some(i=>keys.has(i))}
function updateField(dt){
 G.stats.time+=dt;
 let h=G.pos,x=Number(pressed('d','arrowright'))-Number(pressed('a','arrowleft')),y=Number(pressed('s','arrowdown'))-Number(pressed('w','arrowup'));
 const step=dt*(pressed('shift')?475:338)*(lead().id===6?1.15:1);
 let last={...h};
 if(x||y){
  stopWalk();let n=Math.hypot(x,y),dx=x*step/n,dy=y*step/n;
  if(legal(h.x+dx,h.y))h.x+=dx;
  if(legal(h.x,h.y+dy))h.y+=dy;
  if(x>0&&h.x>=1590&&forestOpen()&&!inGrove()){travel('grove');return}
  if(x<0&&h.x<=69&&inGrove()){travel('town');return}
 }else if(walk.length){
  let p=walk[0],d=dist(p,h);
  if(d<=step){h.x=p.x;h.y=p.y;walk.shift()}
  else{h.x+=(p.x-h.x)*step/d;h.y+=(p.y-h.y)*step/d}
  if(dest&&(dist(dest,h)<=94||!walk.length)){
    let k=dest.k;stopWalk();interact(k);return
  }
 }
 let dx=h.x-last.x,dy=h.y-last.y;moved=!!(dx||dy);
 if(moved){
  G.direction=Math.abs(dx)>Math.abs(dy)?dx>0?1:-1:dy>0?0:2;footTime+=dt;
  heldFor+=dt;if(heldFor>3){dirty=true;heldFor=0}
  if(S(lead()).field==='拾荒'&&G.stats.time>(G.stats.lastFind||0)+90){G.stats.lastFind=G.stats.time;toast('赤焰狐拾荒　'+receiveItem('med',1));updateHUD()}
 }
 if(!follow||dist(follow,h)>220)follow={x:h.x-78,y:h.y+15};
 let d=dist(follow,h);
 if(d>79){let a=(d-79)/d;follow.x+=(h.x-follow.x)*a;follow.y+=(h.y-follow.y)*a}
 let near='',best=125*125;
 for(const a of actors){
  const d=(a.x-h.x)**2+(a.y-h.y)**2;
  if(d<best&&available(a)){best=d;near=a.k}
 }
 if(near!==nearKey){nearKey=near;updateNear()}
 let fresh=false;
 for(let k in G.wildUntil)if(G.wildUntil[k]<=Date.now()){delete G.wildUntil[k];fresh=true}
 if(floor(G.stats.time)!==second){
  second=floor(G.stats.time);
  for(let k in G.timers)if(G.timers[k]<=G.stats.time){delete G.timers[k];fresh=true}
  if(dirty&&second%6===0){save();dirty=false}
 }
 if(fresh)updateHUD()
}
function updateNear(){
 let el=$('#near');if(!el)return;
 let a=nearKey&&getActor(nearKey);
 el.innerHTML=a&&available(a)?button('空格　'+(a.id!==undefined?'观察 '+species[a.id].name:a.k==='fruit'?'采摘树果':'互动 · '+a.label),'goto '+nearKey,'interact'):''
}
const motes=Array.from({length:52},(_,i)=>[rnd(W),rnd(H),i*1.21]);
function ellipse(x,y,w,h,c){ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()}
function tag(x,y,t,important=false){
 ctx.save();ctx.font='bold 20px "Microsoft YaHei",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
 const w=Math.ceil(ctx.measureText(t).width)+30;
 ctx.fillStyle=important?'#ffcf53':'rgba(17,42,52,.88)';ctx.strokeStyle=important?'#74401c':'#ffe5aeb0';ctx.lineWidth=2;
 ctx.beginPath();ctx.roundRect(x-w/2,y-17,w,34,10);ctx.fill();ctx.stroke();
 ctx.fillStyle=important?'#433318':'#fff9e1';ctx.fillText(t,x,y);ctx.restore()
}
function visual(a,t,focus){
 let x=a.x,y=a.y,k=a.k;
 let w=a.id!==undefined,bob=Math.round((w?4:1.5)*Math.sin(t*3+x)),high=hover===a||focus===a;
 let r=a.size;
 if(w){x+=Math.sin(t*1.15+y)*10;y+=Math.sin(t*1.8+x/200)*4}
 if(k==='bird')bob+=Math.sin(t*4)*8-12;
 if(high){ellipse(x,y-2,r*.55,18,'#ffe79177');ellipse(x,y-2,r*.47,14,'#fff6ba88')}
 ellipse(x,y,r*.36,r*.10,'#1e372775');
 if(k==='east'||k==='west'){
   trailSign(x,y,k==='east')
 }else if(k==='pavilion'||k==='spring'){
   landmark(k,x,y,t)
 }else if(k==='fruit'){
   harvestArt(x,y+bob,t)
 }else sprite(w?a.id:k,x,y+bob,r,w&&G.pos.x>x+10);
 let h=y-r-20+bob;
 if(!w||high||dist(a,G.pos)<133)tag(x,h,w?species[a.id].name:a.label,high);
 if(focus===a){let yy=h-38+Math.sin(t*4)*5;ctx.fillStyle='#ffcc40';ctx.strokeStyle='#613820';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x-14,yy-6);ctx.lineTo(x+14,yy-6);ctx.lineTo(x,yy+8);ctx.closePath();ctx.fill();ctx.stroke()}
}

function bridgeBell(x,y,t,empty){
 ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(t*2.2+x)*.14);
 ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,14);ctx.arc(-3,14,3,0,Math.PI);ctx.strokeStyle='#473827';ctx.stroke();
 if(!empty){
  ctx.fillStyle='#f2b74d';ctx.strokeStyle='#603612';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(-13,33);ctx.lineTo(-9,26);ctx.arc(0,25,9,Math.PI,2*Math.PI);ctx.lineTo(13,33);ctx.closePath();ctx.fill();ctx.stroke();ellipse(-4,24,3,5,'#fff3aa');ellipse(0,36,4,3,'#93522d')
 }else if(G.step===4){
  ctx.globalAlpha=.65+.3*Math.sin(t*4);
  ctx.shadowColor='#ffe688';ctx.shadowBlur=12;ctx.strokeStyle='#fff1a4';
  ctx.beginPath();ctx.moveTo(0,23);ctx.lineTo(-13,39);ctx.lineTo(0,55);ctx.lineTo(13,39);ctx.closePath();ctx.moveTo(-24,39);ctx.lineTo(24,39);ctx.stroke()
 }
 ctx.restore()
}
function harvestArt(x,y,t){
 ctx.save();ctx.translate(x,y);
 ctx.fillStyle='#274f32';ctx.fillRect(-3,-40,6,38);
 for(let i=0;i<10;i++){
   ctx.save();ctx.translate(0,-12);ctx.rotate(i*.48-2.13+.06*Math.sin(t+i));let r=i%2?36:28;
   ellipse(0,-r/2,10,r/2,'#134834');ellipse(1,-r/2-3,7,r/2-3,i%3?'#5eaa38':'#94c743');ctx.fillStyle='#b3dc61';ctx.fillRect(1,5-r,2,14);ctx.restore()
 }
 for(let [xx,yy] of [[-11,-16],[9,-12],[2,-29]]){
  ellipse(xx,yy,11,12,'#76342c');ellipse(xx,yy-2,9,8,'#ff6540');ellipse(xx-3,yy-5,3,3,'#fffabb')
 }
 if(lead().id===0){ctx.fillStyle='#fff8a1';ctx.font='bold 26px serif';ctx.fillText('✦',17,-28+Math.sin(t*3)*5)}
 ctx.restore()
}
const drawList=[];
function render(t){
 ctx.drawImage(inGrove()?images.grove:images.town,0,0,W,H);
 if(inGrove())forestBreeze(t);
 else for(let i=0;i<46;i++){
   let y=(i*63+t*25)%890;if(y>410&&y<592||y<122)continue;
   let x=(y>600?1325:1372)+Math.sin(i*13.5)*56+Math.sin(i+t)*8;
   let a=(Math.cos(t*3+i)+1)*.46;
   ctx.fillStyle='rgba(223,255,255,'+a+')';ctx.fillRect(x,y,8+8*a,3);
   if(i%5===0)ctx.fillRect(x+5,y-5,3,12)
 }
 if(!G)return;
 let h=G.pos,goal=objective()[1],focus=getActor(inGrove()&&goal==='bird'?'west':goal);
 if(!inGrove())for(let i=0;i<3;i++)bridgeBell(1309+i*60,549,t,i===2&&!G.grove.done);
 if(walk.length){
  ctx.save();ctx.strokeStyle='#fff5c6cc';ctx.lineWidth=4;ctx.setLineDash([5,14]);ctx.beginPath();ctx.moveTo(h.x,h.y);
  for(let p of walk)ctx.lineTo(p.x,p.y);ctx.stroke();ctx.setLineDash([]);let p=walk.at(-1);
  ctx.beginPath();ctx.ellipse(p.x,p.y,19+Math.sin(t*6)*4,10,0,0,7);ctx.stroke();ctx.restore()
 }
 for(const a of wildSpots){
  const sec=wildSeconds(a);
  if(sec)tag(a.x,a.y-22,species[a.id].name+' · '+sec+' 秒')
 }
 // Reuse the same list and sort references instead of allocating a closure per actor per frame.
 drawList.length=0;
 for(const actor of actors)if(available(actor))drawList.push(actor);
 if(follow)drawList.push(follow);
 drawList.push(h);
 drawList.sort((a,b)=>a.y-b.y);
 for(const actor of drawList){
  if(actor===h){
   ellipse(h.x,h.y,42,12,'#25322670');
   let dir=G.direction||0,index=Math.abs(dir)*3+(moved?[1,0,2,0][floor(footTime*11)%4]:0);
   sprite('h'+index,h.x,h.y+Math.sin(t*3)*(moved?0:1.5),123,dir===-1)
  }else if(actor===follow){
   ellipse(follow.x,follow.y,27,8,'#1e372780');
   sprite(lead().id,follow.x,follow.y+(moved?Math.abs(Math.sin(footTime*14))*-7:Math.sin(t*3)*2),75,follow.x<h.x)
  }else visual(actor,t,focus)
 }
 for(let [x,y,v] of motes){
  let u=(x+t*(10+v/4))%W,z=y+Math.sin(t+v)*20;
  ctx.fillStyle='rgba(255,255,184,'+(.38+.35*Math.sin(t*2+v))+')';ctx.fillRect(u,z,4,4);
  if(v<10){ctx.fillStyle='#fff3c8';ellipse(u,z,2+Math.abs(Math.sin(11*t+v))*6,4,'#ffffdfcc');ellipse(u-5,z-6,3,4,'#ffe458')}
 }
}
function tick(time){
 const dt=lastTick?clamp((time-lastTick)/1000,0,.067):0;lastTick=time;
 if(started&&!B&&!sceneLoading&&!document.hidden){
  if(!layer&&G)updateField(dt);
  if(!layer||!tick.wasLayer)render(time/1000);tick.wasLayer=layer
 }
 requestAnimationFrame(tick)
}
