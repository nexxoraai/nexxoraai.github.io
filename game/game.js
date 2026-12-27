'use strict';
const $=s=>document.getElementById(s),c=document.querySelector('canvas'),g=c.getContext('2d'),footer=document.querySelector('footer');
let W,H,px=.5,held=0,mode='menu',from='menu',L=1,t=0,hp=5,base,shield=0,inv=0,heat,hot,cd,fr,rt,dtm,kills,goal,earned,score,phase,spawn,wait,notice=0,muted=false,audio;
let enemies=[],bosses=[],bullets=[],bad=[],coins=[],beams=[],fx=[];
const key='nexxora_hardcore_2',d={coins:0,best:0,unlocked:1,life:0,shield:0,lv:/^lv/i.test(navigator.language)};
let storage=true;
try{Object.assign(d,JSON.parse(localStorage.getItem(key)||'{}'))}catch{storage=false}
function save(){try{localStorage.setItem(key,JSON.stringify(d))}catch{storage=false}}
const tr=(a,b)=>d.lv?a:b,cap=(v,a,b)=>Math.max(a,Math.min(v,b)),maxHP=()=>d.legend?10:d.ship?7:5,Y=()=>H-Math.min(55,H*.14),S=()=>Math.min(W/390,H/450,1.1);
const names='Sentinel,Viper,Titan,Phantom,Omega,Nebula,Reaper,Wraith,Void King,Dreadnought,Predator,Eclipse,Kraken,Ravager,Nemesis,Twin Fangs,Dark Twins,Hellstorm,Chaos Guard,AI Overlord'.split(',');
function fit(){
document.querySelector('main').style.height=Math.floor(window.visualViewport?.height||innerHeight)+'px';
let w=c.clientWidth,h=c.clientHeight,r=Math.min(devicePixelRatio,1.5);
if(!w||!h)return;
if(W)for(let a of [enemies,bosses,bullets,bad,coins,beams,fx])for(let o of a){o.x*=w/W;o.y*=h/H}
W=w;H=h;c.width=w*r;c.height=h*r;g.setTransform(r,0,0,r,0,0)
}
new ResizeObserver(fit).observe(c);window.visualViewport?.addEventListener('resize',fit);onresize=fit;
muted=!!d.muted;
let bus,bank,loading;
const active=new Set(),recent=new Map();
const cues={"gun": [0.1, 0.332], "wing": [0.532, 0.17375], "metal": [0.80575, 0.662], "blast": [1.56775, 2.973], "impact": [4.64075, 0.74225], "jet": [5.483, 2.088], "vent": [7.671, 1.168], "boss": [8.939, 2.36153]};
const sourceFile='battle-v1.mp3';
async function preload(){
 const res=await fetch(sourceFile);
 if(!res.ok)throw Error('SFX unavailable');
 return res.arrayBuffer()
}
let bytes=preload().catch(()=>null);
function enableAudio(){
 if(muted)return;
 try{
  if(!audio){
   audio=new (window.AudioContext||window.webkitAudioContext)();
   bus=audio.createGain();bus.gain.value=.78;
   const limiter=audio.createDynamicsCompressor();
   limiter.threshold.value=-14;limiter.knee.value=10;limiter.ratio.value=5;
   limiter.attack.value=.004;limiter.release.value=.17;
   bus.connect(limiter);limiter.connect(audio.destination)
  }
  if(audio.state==='suspended')audio.resume().catch(()=>{});
  if(!loading)loading=bytes.then(data=>data||preload()).then(data=>audio.decodeAudioData(data)).then(b=>bank=b).catch(()=>{});
  return loading
 }catch{return null}
}
// The music bus shares the master mute and limiter with battle effects.
const tracks={orbit:{gain:.31,offset:0},titan:{gain:.33,offset:0}};
let current=null,desired=null;
function prepareTrack(name){
 const track=tracks[name];
 if(!track.promise)track.promise=fetch(name+'-v1.mp3').then(res=>{
  if(!res.ok)throw Error('Missing soundtrack');
  return res.arrayBuffer()
 }).then(bytes=>audio.decodeAudioData(bytes)).catch(()=>{
  track.promise=null;
  return null
 });
 return track.promise
}
function fadeOut(seconds,remember){
 if(!current)return;
 const {source,gain,track,started,offset}=current,now=audio.currentTime;
 track.offset=remember?(offset+now-started)%source.buffer.duration:0;
 const value=gain.gain.value;
 gain.gain.cancelScheduledValues(now);
 gain.gain.setValueAtTime(value,now);
 gain.gain.linearRampToValueAtTime(0,now+seconds);
 source.stop(now+seconds+.01);current=null
}
function syncMusic(){
 const name=mode==='play'&&!muted&&!d.noMusic&&phase!=='next'?(phase==='boss'?'titan':'orbit'):null;
 if(desired===name)return;
 desired=name;
 if(!name){
  fadeOut(phase==='next'&&mode==='play'?.7:.09,mode!=='end'&&mode!=='win'&&phase!=='next');
  return
 }
 if(!enableAudio()){desired=null;return}
 prepareTrack(name).then(buffer=>{
  if(desired!==name||current?.name===name)return;
  if(!buffer){desired=null;return}
  fadeOut(.65,false);
  const track=tracks[name],source=audio.createBufferSource(),gain=audio.createGain(),now=audio.currentTime;
  source.buffer=buffer;source.loop=true;
  gain.gain.setValueAtTime(0,now);
  gain.gain.linearRampToValueAtTime(track.gain,now+(name==='titan'?.28:.55));
  source.connect(gain);gain.connect(bus);
  source.onended=()=>{source.disconnect();gain.disconnect()};
  current={source,gain,track,name,started:now,offset:track.offset};
  source.start(now,track.offset);
  if(name==='orbit')prepareTrack('titan')
 })
}
function musicLabel(){
 const button=$('music');
 button.disabled=muted;
 button.title=d.noMusic?tr('Ieslēgt mūziku','Enable music'):tr('Izslēgt mūziku','Mute music');
 button.setAttribute('aria-label',button.title);
 button.setAttribute('aria-pressed',String(!d.noMusic&&!muted))
}
$('music').onclick=()=>{d.noMusic=!d.noMusic;save();musicLabel();syncMusic()};

function play(name,volume=1,rate=1,pan=0,limit=.04){
 if(muted)return;
 const ready=enableAudio();
 if(!ready)return;
 if(!bank){
  const at=performance.now();
  ready.then(()=>{if(bank&&performance.now()-at<300)play(name,volume,rate,pan,limit)});
  return
 }
 const now=audio.currentTime;
 if(now-(recent.get(name)??-1)<limit||active.size>=18)return;
 recent.set(name,now);
 const [offset,length]=cues[name],src=audio.createBufferSource(),gain=audio.createGain();
 src.buffer=bank;src.playbackRate.value=rate*(.965+Math.random()*.07);
 gain.gain.value=volume;src.connect(gain);
 if(audio.createStereoPanner){
  const p=audio.createStereoPanner();p.pan.value=cap(pan,-.85,.85);gain.connect(p);p.connect(bus)
 }else gain.connect(bus);
 active.add(src);src.onended=()=>active.delete(src);
 src.start(now,offset,length)
}
function silence(){for(const src of active)src.stop();active.clear()}
function boom(big,pan=0){play(big?'blast':'impact',big?.92:.56,big?.92:1,pan,.075)}
function soundLabel(){
 musicLabel();syncMusic();
 const button=$('sound');
 button.textContent=muted?'🔇':'🔊';
 button.setAttribute('aria-label',muted?tr('Ieslēgt skaņu','Enable sound'):tr('Izslēgt skaņu','Mute sound'))
}
const wings=[{side:-1,color:'#64ffbd'},{side:1,color:'#ffbe63'}];
function formation(w){
 const s=S(),x=px*W,side=w.side,edge=side<0?x:W-x;
 const gap=Math.min(65*s,edge-15*s);
 // Sweep back behind the player when the outside wing reaches a boundary.
 return {x:x+side*gap,y:Y()+s*(10+20*cap((51-gap/s)/29,0,1)+2*Math.sin(t*4+side))}
}
function escortFire(targets,dt){
 for(const w of wings){
  w.delay-=dt;
  if(w.delay>0||!targets.length)continue;
  const {x,y}=formation(w);
  let nearest,dist=Infinity;
  for(const e of targets){
   const dx=e.x-x,dy=y-e.y;
   if(dy<12*S()||Math.abs(dx)>dy*.85+e.r)continue;
   const cost=Math.hypot(dx,dy)+(w.side*(e.x-px*W)<0?W:0);
   if(cost<dist){dist=cost;nearest=e}
  }
  if(!nearest)continue;
  const muzzle=y-13*S();
  bullets.push({x,y:muzzle,a:Math.atan2(nearest.y-muzzle,nearest.x-x),s:540,damage:1,wing:w.color});
  w.delay=.95;play('wing',.16,w.side<0?1.14:1.28,w.side*.65)
 }
}
function drawEscort(w){
 const {x,y}=formation(w),s=S();
 g.save();g.translate(x,y);g.scale(s,s);g.rotate(-w.side*.13);
 shape([[-3,5],[0,13+Math.sin(38*t)*2],[3,5]],w.color);
 for(const dir of [-1,1]){
  g.save();g.scale(dir,1);
  shape([[2,-6],[12,7],[12,10],[3,6]],'#173459',w.color);
  g.restore()
 }
 shape([[0,-15],[5,4],[0,8],[-5,4]],'#effaff',w.color);
 shape([[0,-10],[3,1],[0,4],[-3,1]],'#153559');
 dot(0,-2,1.8,w.color);g.restore()
}
function say(s){$('msg').textContent=s;notice=1.35}
function hud(){
let health=bosses.reduce((s,b)=>s+b.hp,0);
$('bank').textContent='◉ '+d.coins;$('level').textContent='LVL '+L;
$('life').textContent='♥ '+hp+(shield?' 🛡'+shield:'');$('base').textContent='⬡ '+base;
$('target').textContent=health?names[L-1]:tr('Flote ','Fleet ')+kills+'/'+goal;
$('bar').value=health?health/bossMax:kills/goal;
$('heat').textContent=(hot?'⚠ ':'')+Math.round(heat)+'°C';
$('cool').textContent='❄ '+(cd>0?Math.ceil(cd)+' s':tr('Dzesēt','Cool down'))
}
const items=[
['life',100,'Papildu dzīvība','Extra life','Rezervē','Spare'],
['shield',150,'Vairogs','Shield','3 trāpījumi','3 hits'],
['triple',300,'Trīskāršais lāzers','Triple laser','Trešais stars','Third beam'],
['rocket',500,'Raķetes','Missiles','Meklē mērķi','Homing'],
['drone',750,'Kaujas drons','Combat drone','Automātiska uguns','Independent fire'],
['ship',1500,'NEXX Fighter','NEXX Fighter','7 dzīvības, ātrāka dzesēšana','7 lives, faster cooling'],
['legend',10000,'NEXXORA Legend','NEXXORA Legend','10 dzīvības, zelta lāzeri','10 lives, golden lasers']];
function view(m){
if(mode==='play'&&['pause','shop','menu'].includes(m))silence();mode=m;held=0;soundLabel();
$('lang').textContent=d.lv?'EN':'LV';document.documentElement.lang=d.lv?'lv':'en';
$('panel').hidden=m==='play';$('hud').hidden=footer.hidden=m!=='play';
$('cart').disabled=m==='shop';
$('pause').disabled=!['play','pause'].includes(m);$('pause').textContent=m==='pause'?'▶':'Ⅱ';
$('msg').textContent='';fit();
if(m==='play'){hud();return}
let card=$('card');card.innerHTML='';
function add(tag,html,fn,cls='',parent=card){let el=document.createElement(tag);el.innerHTML=html;el.className=cls;if(fn)el.onclick=fn;parent.append(el);return el}
let btn=(s,fn,cls)=>add('button',s,fn,cls);
let shop=()=>{from=m;view('shop')};
let back=()=>view(from);
if(m==='shop'){
add('h2',tr('NEXX veikals','NEXX shop')+' · <strong>◉ '+d.coins+'</strong>');
btn(tr('Atgriezties','Back'),back,'primary');
items.forEach(([id,cost,lv,en,a,b],i)=>{
let owned=i>1&&d[id],row=add('div','<div><b>'+tr(lv,en)+'</b><br><small>'+tr(a,b)+(i<2?' · '+d[id]:'')+'</small></div>',null,'row item');
add('button',owned?'✓':'◉ '+cost,()=>{
if(d.coins<cost||owned)return;
let active=['play','pause'].includes(from),max=maxHP();
d.coins-=cost;
if(!i){if(active&&hp<maxHP())hp++;else d.life++}
else if(i===1){if(active&&!shield)shield=3;else d.shield++}
else{d[id]=true;if(active)hp+=maxHP()-max}
save();play('metal',.38,1.14);view('shop')
},'gold',row).disabled=!!owned||d.coins<cost
});
btn(tr('Atgriezties','Back'),back);
 }else if(m==='top'){
add('h2','TOP 10');
add('small','').textContent=tr('Tavs segvārds · ','Your nickname · ')+(d.nickname||tr('Spēlētājs','Player'));
const box=add('div','');
const refresh=++revision;
box.textContent=tr('Ielādē…','Loading…');
Promise.resolve(pending).then(()=>request()).then(rows=>{
 if(revision!==refresh||!Array.isArray(rows))throw Error();
 box.textContent='';
 if(!rows.length){box.textContent=tr('Pagaidām nav rezultātu. Pabeidz spēli ar vismaz 100 punktiem.','No scores yet. Finish a game with at least 100 points.');return}
 for(const [i,row] of rows.slice(0,10).entries()){
 const line=add('div','',null,'row item rank',box);
 for(const value of [i+1+'.',row.nickname||tr('Spēlētājs','Player'),'LVL '+row.level,row.score+' pts']){
 let cell=add('b','',null,row.nickname&&row.nickname===d.nickname?'gold':'',line);cell.textContent=value
 }
 }
}).catch(()=>box.textContent=tr('Tabula nav pieejama. Mēģini vēlreiz.','Leaderboard unavailable. Please retry.'));
btn(tr('Atjaunināt','Refresh'),()=>view('top'));
btn(tr('Atgriezties','Back'),back,'primary');
}else{
if(m==='menu'){
add('small','N E X X O R A &nbsp; / &nbsp; A R C A D E');
add('h1','SPACE<br><em>HUNTER</em>');
add('p',tr('Velc kuģi ar pirkstu vai lieto ◀ ▶. Divi palīgkuģi sedz sānus un šauj arī dzesēšanas laikā. Dzesē tos ar ❄ vai C. Ja garām tiek trīs kuģi, bāze krīt.','Drag or use ◀ ▶ to steer. Two wingmen keep firing while your lasers cool. Cool them with ❄ or C. Three breaches destroy your base.'));
const form=add('form','');form.id='nick';
const input=add('input','',null,'',form);
input.id='nickname';input.value=d.nickname||'';input.maxLength=16;
input.placeholder=tr('Tavs segvārds','Your nickname');input.autocomplete='off';input.spellcheck=false;
input.setAttribute('aria-label',input.placeholder);
input.setAttribute('aria-describedby','nicknote');
const saveBtn=add('button',tr('Saglabāt','Save'),null,'',form);
const help=tr('Segvārds būs publisks TOP 10. Atstāj tukšu, lai spēlētu anonīmi.','Your nickname is public in TOP 10. Leave blank to play anonymously.');
const note=add('small',help);note.id='nicknote';note.setAttribute('role','status');
function commit(){
 const nickname=input.value.normalize('NFC').trim();
 if(nickname&&!/^[\p{L}\p{N}][\p{L}\p{N} _.-]{0,15}$/u.test(nickname)){
  note.textContent=tr('Sāc ar burtu vai ciparu. Līdz 16 zīmēm. Atļautas arī atstarpes, _ . -','Start with a letter or digit. Use up to 16 letters, digits, spaces, _ . -');input.focus();return false
 }
 input.value=nickname;
 if(nickname===(d.nickname||'')&&!d.renamePending){note.textContent=tr('Saglabāts','Saved');return true}
 d.nickname=nickname;d.renamePending=true;save();
 note.textContent=tr('Saglabā…','Saving…');
 syncName().then(ok=>{if(input.value===nickname)note.textContent=ok?tr('Saglabāts · ','Saved · ')+(nickname||tr('Spēlētājs','Player')):tr('Saglabāts ierīcē. Mēģini vēlreiz, lai atjauninātu TOP 10.','Saved locally. Retry to update TOP 10.')});
 return true
}
form.onsubmit=e=>{e.preventDefault();if(commit())input.blur()};
input.oninput=()=>note.textContent=help;
btn(tr('Sākt spēli','Play'),()=>{if(commit())begin()},'primary')
}else{
add('h2',m==='pause'?tr('Pauze','Paused'):m==='win'?tr('Uzvara!','Victory!'):base?tr('Kuģis zaudēts','Ship lost'):tr('Bāze kritusi','Base lost'));
add('p','LVL '+L+' / 20 · '+score+' pts · ◉ '+earned);
btn(m==='pause'?tr('Turpināt','Resume'):tr('Spēlēt vēlreiz','Play again'),()=>m==='pause'?view('play'):begin(),'primary')
}
btn(tr('NEXX veikals','NEXX shop')+' · ◉ '+d.coins,shop,'gold');
btn('TOP 10',()=>{from=m;view('top')});
if(m!=='menu')btn(tr('Galvenā izvēlne','Main menu'),()=>{view('menu')});
add('small',tr('Rekords ','Best ')+d.best+' · LVL '+d.unlocked+'<br>')
}

add('small',tr('NEXX ir tikai spēles punkti. Progresu glabā šajā pārlūkā.','NEXX are game points only. Progress is local to this browser.'));
if(!storage)add('p',tr('Saglabāšana nav pieejama.','Storage unavailable.'));
$('panel').scrollTop=0
}
function begin(){
tracks.orbit.offset=tracks.titan.offset=0;L=1;startRun();score=earned=0;hp=maxHP();shield=d.shield?3:0;
if(d.shield){d.shield--;save()}
wave();view('play');say('LVL '+L);play('jet',.42,1.2)
}
let bossMax;
function wave(){
kills=0;goal=9+Math.min(20,L*2);base=3;phase='wave';spawn=.35;syncMusic();
enemies=[];bosses=[];bad=[];bullets=[];beams=[];coins=[];fx=[];
wings[0].delay=.5;wings[1].delay=.94;heat=cd=fr=rt=dtm=0;hot=false;inv=1.4;px=.5;say('LVL '+L)
}
function end(win){if(win)play('jet',.6,.9);else boom(true);submitRun();{d.best=Math.max(d.best,score);save()}view(win?'win':'end')}
function earn(n){earned+=n;{d.coins+=n;save()}}
function hurt(){
if(inv>0)return;inv=1.1;
if(shield){shield--;play('metal',.52,.62);return}
boom(false);play('gun',.48,.65);
if(--hp===0&&d.life){hp++;d.life--;save()}
burst(px*W,Y(),'#ff5370')
}
function addEnemy(x,type='',side=0){
let tank=type==='tank',max=(tank?5:1)+Math.floor(L/6);
enemies.push({x,y:side?H*.2:12,r:tank?21:16,type,hp:max,max,v:(58+Math.min(L,17)*6)*(tank?.67:1),fire:.7+Math.random()*.9,vx:side*(90+L*4),dodge:0})
}
function group(){
if(L>=7&&Math.random()<.42)for(let i=0;i<3;i++)addEnemy(W*(.2+.3*i),i===1?'tank':'');
else if(L>=4&&Math.random()<.26){let dir=Math.random()<.5?1:-1;addEnemy(dir===1?-15:W+15,'side',dir)}
else addEnemy(W*(.1+Math.random()*.8),L>=4&&Math.random()<.35?'dodge':L>=3&&Math.random()<.28?'tank':'')
}
function shot(x,y,a,s,r=5,home=false){bad.push({x,y,a,s,r,home,age:0})}
function aim(x,y,s,n=1,spread=.18){
let a=Math.atan2(Y()-y,px*W-x);for(let i=0;i<n;i++)shot(x,y,a+(i-(n-1)/2)*spread,s)
}
function boss(){
phase='boss';syncMusic();enemies=[];bad=[];bullets=[];
let n=L>=16&&L<20?2:1,max=Math.round((32+L*9)*(L===10?1.55:L===20?2.1:1)/n);
bossMax=n*max;
for(let i=0;i<n;i++)bosses.push({i,n,x:W*(n===2?.27+i*.46:.5),y:H*.22,r:Math.min(W*(n===2?.106:L===10||L===20?.205:.145),H*.16,86),max,hp:max,age:0,fire:1+i*.6,round:0});
say('⚠ '+names[L-1]);play('boss',.72)
}
function attack(b){
let stage=b.hp/b.max<.28?3:b.hp/b.max<.6?2:1,s=Math.min(300,130+L*7+stage*8),pattern=(++b.round+L)%4;
if(!pattern){let n=5+Math.floor(L/5)+stage;for(let i=0;i<n;i++)shot(b.x,b.y,Math.PI*(.11+.78*i/(n-1)),s*.8,4)}
else if(pattern===1)aim(b.x,b.y,s,stage===1?3:5,.19);
else if(pattern===2)for(let dir of [-1,1])aim(b.x+dir*b.r*.58,b.y+12,s,stage===3?3:1,.16);
else beams.push({x:cap(px*W,25,W-25),y:b.y,time:1.05,w:L>=10?32:22});
if(L>=11&&b.round%3===0)shot(b.x,b.y+15,Math.PI/2,125+L*2,7,true);
if((L===10||L===20)&&b.round%2===0){let gap=Math.floor(Math.random()*7);for(let i=0;i<7;i++)if(Math.abs(i-gap)>1)shot(W*(i+.5)/7,b.y,Math.PI/2,145)}
if(pattern===3)play('jet',.48,1.36);else play('gun',.52,.58,b.x/W-.5);
b.fire=Math.max(.56,1.55-L*.032-stage*.15)+(b.n===2?.27:0)
}
function step(dt){
t+=dt;inv-=dt;if((notice-=dt)<=0)$('msg').textContent='';
px=cap(px+held*dt*.94,.075,.925);
let x=px*W,y=Y();
if(phase==='wave'&&(spawn-=dt)<=0){group();spawn=Math.max(.53,1.23-L*.039)}
if(phase==='next'&&(wait-=dt)<=0){if(L===20)return end(true);L++;wave();return}
heat=Math.max(0,heat-dt*(hot?47:d.legend?16:d.ship?13:10));if(heat<=20)hot=false;
cd-=dt;fr-=dt;rt-=dt;dtm-=dt;
let targets=bosses.length?bosses:enemies;
function angle(a,b){let near,dist=Infinity;for(let e of targets){let n=Math.hypot(e.x-a,e.y-b);if(e.hp>0&&n<dist){near=e;dist=n}}return near?Math.atan2(near.y-b,near.x-a):-Math.PI/2}
escortFire(targets,dt);
if(targets.length){
if(fr<=0&&!hot){
for(let i of d.triple?[-1,0,1]:[-1,1])bullets.push({x:x+i*19*S(),y:y-(i?17:26)*S(),a:-Math.PI/2,s:Math.max(520,H*1.1),damage:d.legend?1.6:1});
fr=.19;heat=Math.min(100,heat+5.1);hot=heat>=100;play('gun',.29,1.04,px-.5);if(hot)play('vent',.54,.72)
}
if(d.rocket&&rt<=0){bullets.push({x,y,a:0,s:380,damage:6,rocket:true});rt=1.5;play('jet',.54,1.08)}
if(d.drone&&dtm<=0){let a=x+Math.cos(t*2.7)*44*S(),b=y-30*S();bullets.push({x:a,y:b,a:angle(a,b),s:475,damage:1.8});dtm=.43}
}
for(let e of enemies){
e.y+=e.v*dt;
if(e.type==='side'){e.x+=e.vx*dt;if(e.x<18&&e.vx<0||e.x>W-18&&e.vx>0)e.vx*=-1}
if(e.type==='dodge'){
if((e.dodge-=dt)<=0&&bullets.some(s=>s.y>e.y&&s.y-e.y<155&&Math.abs(s.x-e.x)<28)){e.vx=e.x<W/2?125:-125;e.dodge=.85}
e.x=cap(e.x+e.vx*dt,19,W-19);e.vx*=Math.exp(-3.3*dt)
}
if((e.fire-=dt)<=0&&e.y<y-80){aim(e.x,e.y,130+Math.min(L,16)*7,e.type==='tank'&&L>=5?3:1,.21);e.fire=Math.max(.95,2.1-L*.053)}
if(Math.hypot(e.x-x,e.y-y)<e.r+13*S()){e.hp=0;hurt()}
else if(e.y>H-5){e.hp=0;base--;play('impact',.56,.74);say(tr('Bāze −1','Base −1'))}
if(!base||!hp)return end(false)
}
for(let b of bosses){
b.age+=dt;
b.x=W*((b.n===2?.27+b.i*.46:.5)+(b.n===2?.13:L===10||L===20?.25:.32)*Math.sin(b.age*(.76+L*.045)*(b.hp/b.max<.35?1.36:1)+b.i*Math.PI));
b.y=H*.22+Math.sin(b.age*1.65+b.i)*Math.min(15,H*.035);
if((b.fire-=dt)<=0)attack(b)
}
function move(o){o.x+=Math.cos(o.a)*o.s*dt;o.y+=Math.sin(o.a)*o.s*dt;return o.x>-20&&o.x<W+20&&o.y>-20&&o.y<H+20}
bullets=bullets.filter(s=>{
if(s.rocket)s.a=angle(s.x,s.y);
if(!move(s))return false;
let e=targets.find(e=>e.hp>0&&Math.hypot(s.x-e.x,(s.y-e.y)*(e.n?1.25:1))<e.r+(e.n?0:4));
if(!e)return true;
e.hp-=s.damage;
if(e.hp<=0){burst(e.x,e.y,'#ff577b',e.n?36:12);boom(!!e.n,e.x/W-.5);
if(!e.n){kills++;score+=100;coins.push({x:e.x,y:e.y,value:e.type==='tank'?15:5})}}
else burst(s.x,s.y,'#62faff',3);
return false
});
enemies=enemies.filter(e=>e.hp>0);bosses=bosses.filter(b=>b.hp>0);
if(phase==='wave'&&kills>=goal)boss();
if(phase==='boss'&&!bosses.length){
phase='next';syncMusic();wait=2.3;bad=[];beams=[];bullets=[];let reward=40+L*15;earn(reward);score+=L*500;
{d.unlocked=Math.max(d.unlocked,Math.min(20,L+1));d.best=Math.max(d.best,score);save()}
say('+'+reward+' NEXX');play('metal',.47,.84)
}
bad=bad.filter(b=>{
b.age+=dt;
if(b.home&&b.age<1.6){let a=Math.atan2(y-b.y,x-b.x)-b.a;b.a+=cap(Math.atan2(Math.sin(a),Math.cos(a)),-dt*1.8,dt*1.8)}
if(!move(b)||b.age>7)return false;
if(Math.hypot(b.x-x,b.y-y)<b.r+11*S()){hurt();return false}return true
});
beams=beams.filter(b=>{b.time-=dt;if(b.time<0&&Math.abs(b.x-x)<b.w/2+10*S())hurt();return b.time>-.28});
if(!hp)return end(false);
coins=coins.filter(o=>{o.y+=135*dt;let dist=Math.hypot(o.x-x,o.y-y);if(dist<95){o.x+=(x-o.x)*dt*7;o.y+=(y-o.y)*dt*6}if(dist<28){earn(o.value);burst(o.x,o.y,'#ffdc61');play('metal',.34,1.08,0,.13);return false}return o.y<H+20});
fx=fx.filter(p=>{p.x+=p.u*dt;p.y+=p.v*dt;return (p.life-=dt)>0});hud()
}
const stars=Array.from({length:105},()=>[Math.random(),Math.random(),.4+Math.random()*1.5]);
function burst(x,y,col,n=10){for(let i=0;i<n;i++)fx.push({x,y,col,u:Math.random()*260-130,v:Math.random()*260-130,life:.2+Math.random()*.32})}
function dot(x,y,r,col){g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
function shape(points,col,edge){g.beginPath();for(let [x,y] of points)g.lineTo(x,y);g.closePath();g.fillStyle=col;g.fill();if(edge){g.strokeStyle=edge;g.lineWidth=1.6;g.stroke()}}
function ship(x,y,s){
g.save();g.translate(x,y);g.scale(s,s);let col=d.legend?'#ffdc62':d.ship?'#ba83ff':'#55ffed';
if(inv>0&&mode==='play'&&Math.floor(inv*12)%2)g.globalAlpha=.4;
if(shield&&mode==='play'){dot(0,0,39,'#2cbcf323');g.strokeStyle='#59e8ff';g.stroke()}
for(let i of [-1,1]){
g.save();g.scale(i,1);
shape([[6,9],[17,11],[13,33+Math.sin(t*35)*5]],'#1eeaff');
shape([[9,10],[15,11],[13,25]],'#fff');
shape([[4,-13],[24,3],[32,20],[10,14]],'#19446c',col);
shape([[10,-4],[23,7],[28,15],[14,11]],d.legend?'#d18b16':'#257cbd');
if(d.ship||d.legend)shape([[15,-2],[32,-12],[35,14],[26,8]],'#323e82',col);
g.fillStyle=col;g.fillRect(17,-19,5,28);g.fillStyle='#fff';g.fillRect(18,-19,3,7);g.restore()
}
shape([[0,-32],[-12,9],[-7,20],[0,16],[7,20],[12,9]],d.legend?'#ffe9a8':'#c4efff',col);
shape([[0,-29],[0,15],[10,9]],d.legend?'#b78221':'#3e76a4');
shape([[0,-17],[-6,3],[0,8],[6,3]],'#062f54',col);dot(0,0,3,'#daffff');
if(d.drone){let a=Math.cos(t*2.7)*44;dot(a,-30,10,'#6948b7');dot(a,-30,6,col)}
g.restore()
}
function draw(){
let bg=g.createRadialGradient(W*.8,H*.2,0,W*.8,H*.2,H*.92);bg.addColorStop(0,L>=16?'#621c59':'#303575');bg.addColorStop(1,'#030819');g.fillStyle=bg;g.fillRect(0,0,W,H);
for(let [x,y,r] of stars)dot(x*W,((y+t*.035*r)%1)*H,r,'#bddfff99');
g.save();g.translate(W*.89,H*.17);g.rotate(-.35);g.strokeStyle='#899aff66';g.lineWidth=5;g.beginPath();g.ellipse(0,0,W*.3,W*.06,0,0,Math.PI*2);g.stroke();
let p=g.createRadialGradient(-W*.07,-W*.09,0,0,0,W*.16);p.addColorStop(0,'#677add');p.addColorStop(1,'#10142d');dot(0,0,W*.16,p);g.restore();
if(mode!=='play'){ship(W*.5,H*.83,1.6);return}
for(let b of beams){g.fillStyle=b.time>0?'#ff35552b':'#ff3155aa';g.fillRect(b.x-b.w/2,b.y,b.w,H);g.fillStyle=b.time>0?'#ff506a':'#fff';g.fillRect(b.x,b.y,b.time>0?1:6,H)}
for(let o of coins){dot(o.x,o.y,14,'#ffe584');dot(o.x,o.y,11,'#bc7915');g.fillStyle='#fff5b0';g.font='italic 900 14px Arial';g.textAlign='center';g.fillText('N',o.x,o.y+5)}
for(let s of bullets){g.save();g.translate(s.x,s.y);g.rotate(s.a);g.fillStyle=s.wing?s.wing:s.rocket?'#ffb84e':d.legend?'#ffdc62':'#18eaff';g.fillRect(-15,-2,16,s.rocket?7:4);g.fillStyle='white';g.fillRect(-12,-1,12,2);g.restore()}
for(let e of enemies){
g.save();g.translate(e.x,e.y);g.scale(e.r/19,e.r/19);let col=({side:'#ffb545',tank:'#be76ff',dodge:'#43dfff'})[e.type]||'#ff4979';
shape([[-20,-13],[-8,-5],[0,-13],[8,-5],[20,-13],[16,8],[0,19],[-16,8]],'#401735',col);
shape([[-12,-1],[0,-7],[12,-1],[6,8],[-6,8]],col);dot(0,1,6,'#240c28');dot(0,1,3,'#fff');g.fillStyle=col;g.fillRect(-18,-19,36*e.hp/e.max,2);g.restore()
}
for(let b of bosses){
let col='hsl('+((L*47+b.i*120+295)%360)+' 95% 68%)';
g.save();g.translate(b.x,b.y);g.scale(b.r/60,b.r/60);
for(let i of [-1,1]){g.save();g.scale(i,1);let tip=22+L*7%29;
shape([[0,-30],[23,-21],[59,-tip],[54,4],[42,23],[29,36],[23,11],[0,20]],'#281a42',col);
shape([[22,-17],[52,-tip+8],[44,-4],[28,10]],'#673061',col);
shape([[29,9],[44,4],[40,31],[33,39]],'#441a3a',col);dot(36,26,6,col);dot(36,26,2,'#fff');
if(L%3===0||L>=10)shape([[38,-8],[70,-19],[63,16],[47,20]],'#332453',col);
if(L%2===0)shape([[8,-18],[20,-48],[30,-28]],'#4d2257',col);g.restore()}
shape([[0,-42],[-24,-16],[-20,18],[0,40],[20,18],[24,-16]],'#361b43',col);
g.fillStyle=col;g.fillRect(-60,-55,120*b.hp/b.max,4);
g.rotate(t);for(let i=0;i<3+L%5;i++){let a=i*6.283/(3+L%5);dot(Math.cos(a)*24,Math.sin(a)*24,3,col)}
dot(0,0,19,col);dot(0,0,14,'#170924');dot(0,0,8+Math.sin(t*7)*2,col);dot(0,0,4,'#fff');g.restore()
}
for(let b of bad){dot(b.x,b.y,b.r+3,'#ff416944');dot(b.x,b.y,b.r,b.home?'#ff9b35':'#ff375e');dot(b.x,b.y,b.r*.5,'#fff2e4')}
wings.forEach(drawEscort);ship(px*W,Y(),S());for(let p of fx)dot(p.x,p.y,2,p.col)
}
function cool(){if(mode==='play'&&cd<=0){heat=0;hot=false;cd=7;play('vent',.59,1.1)}}
function pause(){if(mode==='play')view('pause');else if(mode==='pause')view('play')}
$('cool').onclick=cool;$('pause').onclick=pause;
$('lang').onclick=()=>{d.lv=!d.lv;save();view(mode)};
$('sound').onclick=()=>{muted=!muted;d.muted=muted;save();soundLabel();if(bus)bus.gain.setTargetAtTime(muted?0:.78,audio.currentTime,.008);if(muted)silence();else play('metal',.38,1.14)};
$('cart').onclick=()=>{from=mode;view('shop')};
function steer(e){if(mode==='play')px=cap((e.clientX-c.getBoundingClientRect().left)/W,.075,.925)}
c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);steer(e)};
c.onpointermove=e=>{if(c.hasPointerCapture(e.pointerId))steer(e)};
function move(dir){if(mode==='play'){held=dir;px=cap(px+dir*.11,.075,.925)}}
for(let [id,dir] of [['left',-1],['right',1]]){
$(id).onpointerdown=e=>{$(id).setPointerCapture(e.pointerId);move(dir)};
$(id).onlostpointercapture=$(id).onpointerup=$(id).onpointercancel=()=>held=0
}
onkeydown=e=>{
if(e.repeat||e.target?.id==='nickname')return;
if(e.key==='Escape'){if(['top','shop'].includes(mode))view(from);else pause()}
if(['ArrowLeft','a'].includes(e.key))move(-1);
if(['ArrowRight','d'].includes(e.key))move(1);
if(e.key==='c')cool()
};
onkeyup=()=>held=0;onblur=()=>{held=0;if(mode==='play')pause()};
const endpoint='https://nexxora-space-hunter-scores.deniskrahinovs.chatgpt.site/scores';
d.id ||= crypto.randomUUID();save();

let revision=0,currentRun,pending;
async function request(payload){
 const res=await fetch(endpoint,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(9000),...(payload?{method:'POST',body:JSON.stringify(payload)}:{})});
 if(!res.ok)throw Error();
 return res.json()
}
function syncName(){
 const nickname=d.nickname||'';
 pending=Promise.resolve(pending).then(()=>request({action:'rename',id:d.id,nickname})).then(info=>{
  if(!info.saved)return false;
  if(d.nickname===nickname){d.renamePending=false;save()}
  return true
 }).catch(()=>false);
 return pending
}
function startRun(){
 currentRun=Promise.resolve(pending).then(()=>request({id:d.id,action:'start',nickname:d.nickname||''})).catch(()=>null)
}
function submitRun(){
 if(!score)return;
 const result={id:d.id,score,level:L};
 pending=currentRun.then(info=>{if(!info)throw Error();return request({...result,run:info.run})}).catch(()=>{if(['win','end'].includes(mode))$('card').append(tr(' Rezultāts palika šajā ierīcē.',' Score saved locally only.'))})
}
if(d.renamePending)syncName();
view(location.hash==='#top'?'top':'menu');let last=performance.now();
function frame(now){let dt=Math.min(.04,(now-last)/1000);last=now;if(mode==='play')step(dt);else t+=dt;draw();requestAnimationFrame(frame)}
requestAnimationFrame(frame)
