'use strict';
const canvas=$('board'),ctx=canvas.getContext('2d'),ice='#69fff1',pink='#ff4b72',purple='#c493ff',gold='#ffce53',white='#fffefa';
let W,H,ox,oy,scale,bg,S,rng,simulating=false,cursorPoint=null,phase='aim',menu='',audio,voiceBus,shot,aim=0,armed=false,hover=false,mode='pointer',frames,hold=null,through=0,heldKeys=new Set(),anim=null,notice=0,flinch=0,shake=0,combos=0,comboT=0,fx=[],texts=[],rings=[],bolts=[],preview,hitPause=0,clock=0,elapsed=0,advance=[],veil=0;
const stored=host.stored,store=host.store;
const media=window.matchMedia?window.matchMedia('(pointer: coarse)'):{matches:true};
let lang='zh',sound=true,record={room:0,wins:0,kills:0,combo:0,runs:0},reduce=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const T=(en,zh)=>lang==='zh'?zh:en;
let originX=0,originY=0,boardStamp='',backKey='',sleeping=false,shown=null,pendingShot=null,frameWait=0,contact=0,insideCancel=false,repeatId=null,repeatAim=0,repeatTime=0;
const last=arr=>arr[arr.length-1];
const relics={
 edge:['Glass Fang','sword','Your first direct hit each dash deals 2 extra damage.'],
 blaze:['Wildfire','fire','Every kill explodes for 2 damage. Blasts can chain.'],
 frost:['Frostbite','gem','Hit an enemy to stop its next attack. Bosses resist.'],
 mirror:['Twin Souls','logo','Your echo hits for 3 damage and collects coins.'],
 boots:['Tailwind','wings','Dash 28% farther. Reach more targets in a single shot.'],
 well:['Black Hole','spiral','Crossing your echo makes a blast twice as wide.'],
 spark:['Storm Bell','burst','Soul Burst charges in 3 kills and starts full.'],
 plate:['Aegis','shield','Block the first point of damage in every room.'],
 heart:['Second Heart','heart','Gain 1 max heart and restore 2 health now.'],
 blood:['Vampire Tooth','fang','Kill 3 foes in one dash to heal 1 heart.'],
 volta:['Live Wire','chain','The first hit chains 2 damage to the nearest other foe.'],
 land:['Aftershock','bomb','Deal 2 damage around your landing spot.'],
 coin:['Midas Touch','coin','The first coin each dash deals 1 damage to every foe.'],
 cross:['Rupture','split','Echo crossings deal 6 damage instead of 3.'],
 soul:['Haunt','clock','Rewind time once per room with the Z key or the clock.'],
 rebound:['Hard Bank','crystal','Add 2 more damage per bounce.'],
 aura:['Starfall','star','Every foe starts with 1 less health, down to 1.'],
};
const has=k=>S.items.includes(k),cap=()=>has('spark')?3:5;
const types={
 slime:{r:11,hp:2,step:32,reach:58,col:'#ff396b',size:1.33},
 bat:{r:11,hp:1,step:52,reach:80,col:'#bd6bff',size:1.2},
 knight:{r:12,hp:4,step:36,reach:76,col:'#ffcb91',size:1.34},
 ooze:{r:13,hp:4,step:30,reach:65,col:'#a4fa69',size:1.45},
 mage:{r:11,hp:3,step:15,reach:42,col:'#ec68ff',size:1.28},
 boss:{r:21,hp:17,step:16,reach:75,col:'#ff619e',size:1.62}
};
const choose=a=>a[Math.floor(rng()*a.length)],shuffle=a=>{for(let i=a.length-1;i>0;i--){let j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const stage=()=>1+(S.room-1)%10,tier=()=>Math.floor((S.room-1)/10);
const label=n=>String(n).padStart(2,'0');
const limitPoint=(p,r)=>({x:clamp(p.x,r,W-r),y:clamp(p.y,r,H-r)});
const norm=(a,b)=>{let d=dist(a,b)||1;return {x:(b.x-a.x)/d,y:(b.y-a.y)/d}};
const at=(p,v,s)=>({x:p.x+v.x*s,y:p.y+v.y*s});
function makeEnemy(type,x,y){
 const stats=types[type],hp=stats.hp+(type==='boss'?(stage()===10?19:0)+tier()*(tier()*5+16):(stage()>6?1:0)+(stage()>=9?1:0)+tier()*(tier()+3));
 return {x,y,type,hp,max:hp,id:S.uid++,flash:0,dir:rng()*TAU}
}
function safePlace(avoid,margin,md){
 let best,good=-1;
 for(let j=0;j<100;j++){
  const p={x:margin+rng()*(W-2*margin),y:margin+rng()*(H-2*margin)},d=Math.min(...avoid.map(q=>dist(p,q)));
  if(d>good){best=p;good=d}if(d>md)break
 }
 return best
}
// Transpose coordinates on rotation to preserve distances, collisions and the echo.
function orient(){
 if(phase!=='aim')return false;
 const ratio=canvas.clientWidth/canvas.clientHeight;
 if(!(ratio<.94&&W>H||ratio>1.1&&W<H))return false;
 function flip(state){
  [state.W,state.H]=[state.H,state.W];
  for(const p of [state.p,...state.mobs,...state.loot,...state.pillars,...(state.path||[])]){
   [p.x,p.y]=[p.y,p.x];
   if(p.dir!=null)p.dir=PI/2-p.dir
  }
  if(state.rewind)flip(state.rewind)
 }
 flip(S);W=S.W;H=S.H;aim=PI/2-aim;cursorPoint=null;
 fx=[];texts=[];rings=[];bolts=[];return true
}
function fit(){
 const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
 const dpr=Math.min(window.devicePixelRatio||1,2);
 boardStamp=[rect.width,rect.height,rect.top,rect.left,window.devicePixelRatio].join('/');
 const dw=Math.round(rect.width*dpr),dh=Math.round(rect.height*dpr);
 if(canvas.width!==dw)canvas.width=dw;if(canvas.height!==dh)canvas.height=dh;
 scale=Math.min(canvas.width/(W+54),canvas.height/(H+54));
 ox=Math.ceil((canvas.width/scale-W)/2);oy=Math.ceil((canvas.height/scale-H)/2);
 originX=Math.round((canvas.width-W*scale)/2);originY=Math.round((canvas.height-H*scale)/2);
 const k=[W,H,ox,oy,S.seed,S.room].join(',');
 if(k!==backKey){
  bg=worldImage(W,H,Math.min(ox,120),Math.min(oy,90),S.seed+S.room,stage()>7?2:stage()>3?1:0);
  backKey=k
 }
 ctx.imageSmoothingEnabled=false
}
function dimensions(){
 const aspect=canvas.clientWidth/canvas.clientHeight;
 if(aspect<1.16){
   W=clamp(Math.round(430*Math.sqrt(aspect*.78)),232,390);
   H=clamp(Math.round((W+54)/aspect-54),312,484)
 }else{
   W=clamp(Math.round(513*Math.sqrt(aspect/2.05)),412,560);
   H=clamp(Math.round((W+54)/aspect-54),194,342)
 }
 S.W=W;S.H=H
}
function newRun(seed=Math.floor(Math.random()*2147483646)){
 S={seed,room:1,money:0,items:[],kills:0,shots:0,combo:0,hp:5,max:5,power:0,uid:0,spent:0};
 menu='';$('cover').hidden=true;initRoom()
}
function initRoom(){
 dimensions();rng=seeded(S.seed+S.room*2325);S.turn=0;S.path=null;S.mobs=[];cursorPoint=null;S.loot=[];S.pillars=[];S.rewind=null;S.shield=has('plate');S.used=false;S.bought=false;S.rerolls=0;S.offers=null;
 const layout=(x,y)=>H>W?{x:W*y,y:H*x}:{x:W*x,y:H*y};
 S.p=layout(.355,.56);
 const entry=stage()===1;
 if(entry){
  for(let [x,y] of [[.254,.27],[.66,.69]])S.pillars.push(layout(x,y));
  for(let [type,x,y] of [['bat',.135,.6],['slime',.556,.245],['bat',.846,.31],['slime',.824,.799],['slime',.464,.817]]){
   const p=layout(x,y);S.mobs.push(makeEnemy(type,p.x,p.y))
  }
  for(let [x,y] of [[.142,.23],[.24,.8],[.486,.36],[.725,.18],[.88,.535],[.562,.624]])S.loot.push(layout(x,y));
 }else{
  const pools=[[],[],['knight','bat','slime','bat','slime'],['mage','bat','slime','bat','knight','slime'],['ooze','bat','slime','mage','bat','knight'],['boss','bat','slime','bat'],['ooze','mage','knight','bat','slime','bat','mage'],['ooze','ooze','bat','mage','bat','knight','slime'],['mage','mage','knight','ooze','bat','knight','slime'],['ooze','knight','knight','mage','bat','mage','bat','slime'],['boss','knight','bat','mage','slime']];
  const boss=stage()%5===0;
  S.p=layout(.17+rng()*.23,.26+rng()*.48);
  let avoid=[S.p];if(boss)avoid.push(layout(.67,.50));
  const postCount=boss?2:choose([2,3,3,4]);
  for(let i=0;i<postCount;i++){
    const p=safePlace(avoid,43,88);S.pillars.push(p);avoid.push(p)
  }
  for(let type of pools[stage()]){
   const p=type==='boss'?layout(.67,.50):safePlace(avoid,28,72);
   S.mobs.push(makeEnemy(type,p.x,p.y));avoid.push(p)
  }
  for(let i=0;i<6;i++){let p=safePlace(avoid,19,41);S.loot.push(p);avoid.push(p)}
 }
 for(const e of S.mobs){if(has('aura'))e.hp=Math.max(1,e.hp-1);target(e)}
 S.serial=S.seed+S.room*11411;
 record.room=Math.max(S.room,record.room);record.combo=Math.max(record.combo,S.combo);store('record',record);startRoom()
}
function startRoom(){
 cancelAim();preview=null;W=S.W;H=S.H;phase='aim';orient();fit();hover=false;mode=media.matches?'touch':'pointer';armed=false;hold=null;combos=comboT=shake=flinch=hitPause=0;
 fx=[];texts=[];rings=[];bolts=[];shot=null;veil=S.room===1?0:1;
 const target=S.mobs[stage()===1&&S.turn===0?1:0]||{x:0,y:0};
 aim=Math.atan2(target.y-S.p.y,target.x-S.p.x);
 sync();plan();save()
}
function save(){store('run',S)}
function target(e){
 if(e.type==='mage'||e.type==='boss'){
  e.dir=Math.atan2(S.p.y-e.y,S.p.x-e.x);e.hex=e.type==='boss'&&S.turn%3===2;
 }
}
function beams(e){return e.type==='mage'?[e.dir]:e.type==='boss'&&!e.hex?Array.from({length:stage()===5?3:4},(_,i)=>e.dir+i*PI/(stage()===5?3:4)):[]}
function reach(e){return types[e.type].reach+(e.type==='boss'&&e.hex?62:0)}
function threats(e,p){return dist(e,p)<=reach(e)||beams(e).some(a=>Math.abs((p.x-e.x)*Math.sin(a)-(p.y-e.y)*Math.cos(a))<20)}
function wake(){
 if(!sound||simulating)return;
 try{if(!audio){audio=new (window.AudioContext||window.webkitAudioContext)();voiceBus=audio.createGain();voiceBus.gain.value=.35;voiceBus.connect(audio.destination)}
 if(audio.state==='suspended')Promise.resolve(audio.resume()).catch(()=>{})}catch(e){audio=null;voiceBus=null}
}
function note(f,end,len=.12,volume=.09,type='triangle',delay=0){
 if(simulating||!sound||!audio||!voiceBus)return;
 const t=audio.currentTime+delay,osc=audio.createOscillator(),v=audio.createGain();osc.type=type;
 osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(Math.max(1,end),t+len);
 v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(volume,t+.008);v.gain.exponentialRampToValueAtTime(.0001,t+len);
 osc.connect(v).connect(voiceBus);osc.start(t);osc.stop(t+len+.01)
}
function chime(seq,step=.08){seq.forEach((v,i)=>{note(v,v,.35,.15,'triangle',i*step);note(v*2,v*2,.18,.035,'sine',i*step)})}
function announce(msg,duration=2000){$('toast').hidden=false;$('toast').textContent=msg;clearTimeout(notice);notice=setTimeout(()=>$('toast').hidden=true,duration)}
function deadline(){
 if(tier()&&stage()<=2)return 5;
 return [0,Infinity,Infinity,6,6,7,5,5,5,5,7][stage()]
}
function chamber(){return T('CHAMBER '+label(S.room),'第 '+label(S.room)+' 关')}
function curseMeter(){
 const meter=$('curse'),max=deadline()-1,free=Math.max(0,max-S.turn);
 if(!Number.isFinite(max)){
  meter.className='dormant';meter.innerHTML=icon('skull')+'<span>'+T('Curse starts in room 3','第 3 关开启回合诅咒')+'</span>';
 }else{
  const cells=Array.from({length:max},(_,i)=>'<i class="'+(i<free?'lit':'')+'"></i>').join('');
  meter.className=free===0?'danger':free===1?'low':'active';
  const caption=free>0?T(free+' curse-free turn'+(free===1?'':'s'),'免诅咒 '+free+' 回合'):T('Curse active','诅咒生效');
  const cost=free>0?T('then −1','之后 −1'):T('foes left −1','未清场 −1');
  meter.innerHTML=icon('skull')+'<b>'+caption+'</b><span class="segments">'+cells+'</span><span class="cost">'+cost+icon('heart')+T('/turn','/回合')+'</span>'
 }
 meter.setAttribute('aria-label',(Number.isFinite(max)?T(free+' curse-free turns left. After that, lose 1 HP per turn if enemies remain.','剩余 '+free+' 个免诅咒回合。耗尽后未清场每回合扣 1 点生命。'):meter.textContent)+' '+T('Curse rules','查看诅咒规则'))
}
function curseHelp(){
 const free=Math.max(0,deadline()-S.turn-1);
 showMenu('curse',icon('skull','emblem')+head(chamber(),T('Turn curse','回合诅咒'))+
 '<p>'+(!Number.isFinite(free)?T('No curse in the first two rooms.','前两关没有诅咒。'):free>0?T(free+' turn'+(free===1?'':'s')+' before the curse starts.','距离诅咒生效还有 '+free+' 回合。'):T('The curse is active this turn.','本回合诅咒已生效。'))+'</p>'+
 lines([['clock',T('One dash uses one turn','一次冲刺消耗一回合'),T('Each lit segment protects you from the curse for one turn. Monsters can still hit you. Aiming uses no turns.','每一格亮条代表一个免诅咒回合。敌人依然能伤害你。瞄准不消耗回合。')],
 ['heart',T('After the last segment','亮条耗尽后'),T('Starting on the next dash, lose 1 HP each time enemies survive. Clear the room to escape the curse. A shield blocks one point of damage.','从下一次冲刺开始，若仍有敌人，每次扣 1 点生命。清场即可避开本次诅咒。护盾可抵挡 1 点伤害。')]])+
 stack(button(T('Got it','知道了'),'resume',true)))
}

function sync(){
 if(simulating)return;
 $('chamber').textContent=chamber();
 $('map').innerHTML=Array.from({length:10},(_,i)=>{const cl=stage()===i+1?'now':stage()>i+1?'done':'';return (i+1)%5===0?icon('skull',cl):'<b class="'+cl+'"></b>'}).join('');
 $('life').className=S.max>5?'many':'';
 $('life').innerHTML=Array.from({length:S.max},(_,i)=>icon(i<S.hp?'heart':'empty')).join('')+(S.shield?icon('shield'):'');
 $('life').setAttribute('aria-label',T(S.hp+' of '+S.max+' hearts','生命 '+S.hp+'/'+S.max));
 $('wallet').textContent=S.money;
 $('meter').innerHTML=Array.from({length:cap()},(_,i)=>'<i class="'+(S.power>i?'full':'')+'"></i>').join('');
 $('power').className='skill'+(S.power>=cap()?' ready':'')+(armed?' armed':'');
 $('powername').textContent=armed?T('Burst armed','爆发已就绪'):T('Soul Burst','灵魂爆发');
 $('power').title=T('Soul Burst. Kills ','灵魂爆发 · 击杀 ')+S.power+'/'+cap();
 $('power').setAttribute('aria-label',$('power').title);$('power').setAttribute('aria-pressed',String(armed));
 $('mouse').innerHTML=icon(mode==='touch'?'touch':'mouse');
 $('tip').textContent=(armed?T('Double damage and explosive bounces','双倍直击伤害，反弹引爆'):!S.path?T('Each bounce adds damage','每次反弹都能增加伤害'):S.power>=cap()?T('Soul Burst ready!','灵魂爆发已充满！'):T('Cross the violet trail to blast','穿过紫色轨迹，触发范围爆炸'));
 $('tip').className='';if(phase==='aim')curseMeter();
 $('rewind').hidden=!has('soul')||!S.rewind||S.used||phase!=='aim';
 $('app').classList.toggle('touch',mode==='touch');
 $('app').classList.toggle('can-rewind',!$('rewind').hidden);
 ['go','ccw','cw','power'].forEach(id=>$(id).disabled=phase!=='aim');
 hint()
}
function hint(){
 let msg;
 if(phase==='fly')msg=T('Dashing','正在冲刺');
 else if(phase==='enemy')msg=T('Enemy turn','敌方回合');
 else if(phase==='clear'||phase==='loot')msg=T('Chamber clear','清场成功');
 else if(insideCancel)msg=T('Release to cancel','松手取消');
 else if(preview&&preview.cross.length){
  msg=T('Rift ×'+preview.cross.length+'  •  '+riftDamage()+' damage each','裂隙 ×'+preview.cross.length+' · 每处 '+riftDamage()+' 伤害')
 }else if(armed)msg=T('Burst on next dash','下一击释放爆发');
 else msg=mode==='touch'?T('Drag to aim, release to dash','拖动瞄准，松手冲刺'):mode==='keys'?T('Enter to dash','回车冲刺'):T('Aim & click to dash','瞄准并点击冲刺');
 if($('hint').textContent!==msg)$('hint').textContent=msg;
 $('hint').className=insideCancel?'cancel':phase==='aim'&&preview&&preview.cross.length?'rift':''
}
function power(){
 if(menu||phase!=='aim'||hold!==null||pendingShot)return;wake();
 if(S.power<cap()){announce(T('Soul Burst ','灵魂爆发 ')+S.power+'/'+cap()+T(' kills • Double damage and explosive bounces',' 击杀 · 双倍直击伤害，反弹引爆'));note(185,140);return}
 armed=!armed;sync();plan();if(armed)chime([392,493,784],.06);else note(550,275)
}
function rewind(){
 if(phase!=='aim'||!S.rewind||!has('soul')||S.used||menu||hold!==null||pendingShot)return;
 S=S.rewind;S.rewind=null;S.used=true;chime([640,440,320]);startRoom();announce(T('Time rewound','时间已回溯'))
}
function riftRadius(){return has('well')?108:54}
function riftDamage(){return has('cross')?6:3}

// Mirror the direction at the first wall or circular bumper that the center can reach.
function trace(p,a,length){
 let d=0,v={x:Math.cos(a),y:Math.sin(a)},path=[{x:p.x,y:p.y,d:0}];
 for(let bounce=0;bounce<18&&d<length-.001;bounce++){
  let x=v.x>.00001?(W-10-p.x)/v.x:v.x<-.00001?(10-p.x)/v.x:Infinity;
  let y=v.y>.00001?(H-10-p.y)/v.y:v.y<-.00001?(10-p.y)/v.y:Infinity;
  let travel=Math.max(0,Math.min(x,y)),wall=x<y?{x:1,y:0}:{x:0,y:1},pillar=false;
  for(let rock of S.pillars){
   const dx=p.x-rock.x,dy=p.y-rock.y,b=dx*v.x+dy*v.y,c=dx*dx+dy*dy-22*22,D=b*b-c;
   if(b>=0||D<0)continue;
   let t=-b-Math.sqrt(D);if(t<-.01||t>=travel)continue;
   travel=Math.max(0,t);wall=norm(rock,at(p,v,travel));pillar=true
  }
  if(travel>=length-d){travel=length-d;p=at(p,v,travel);path.push(Object.assign({},p,{d:length}));break}
  p=at(p,v,travel);d+=travel;
  if(travel>.0001)path.push(Object.assign({},p,{d,pillar}));
  const dot=wall.x*v.x+wall.y*v.y;
  v={x:v.x-2*dot*wall.x,y:v.y-2*dot*wall.y}
 }
 return path
}
function pos(path,t){
 if(t<=0)return path[0];for(let i=1;i<path.length;i++){
  let a=path[i-1],b=path[i];if(b.d>=t){let u=(t-a.d)/(b.d-a.d);return{x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u}}
 }
 return last(path)
}
function crossing(a,b,c,d){
 let x=b.x-a.x,y=b.y-a.y,u=d.x-c.x,v=d.y-c.y,D=x*v-y*u;if(Math.abs(D)<.01)return;
 let t=((c.x-a.x)*v-(c.y-a.y)*u)/D,r=((c.x-a.x)*y-(c.y-a.y)*x)/D;
 if(t>=0&&t<=1&&r>=0&&r<=1)return{x:a.x+t*x,y:a.y+t*y,d:a.d+t*(b.d-a.d)}
}
function touch(a,b,m,r){
 const v=norm(a,b),len=b.d-a.d,dp=(m.x-a.x)*v.x+(m.y-a.y)*v.y;
 if(dist(at(a,v,clamp(dp,0,len)),m)>r)return;const ds=dist(at(a,v,dp),m);
 if(ds>r)return;
 return Math.min(b.d,a.d+Math.max(.001,dp-Math.sqrt(Math.max(0,r*r-ds*ds))))
}
function plan(){
 if(phase!=='aim')return;
 const length=Math.hypot(W,H)*.695*(has('boots')?1.28:1)*(armed?1.23:1);
 const path=trace(S.p,aim,length),old=S.path,events=[],cross=[],hits=new Set();
 function inspect(nodes,ghost){
  if(!nodes)return;
  let recent={};const len=last(nodes).d;
  for(let i=1;i<nodes.length;i++){
   let a=nodes[i-1],b=nodes[i];
   for(const m of S.mobs){
    const t=touch(a,b,m,types[m.type].r+8);
    if(t==null||t-(recent[m.id]==null?-100:recent[m.id])<34)continue;
    recent[m.id]=t;
    const damage=ghost?(has('mirror')?3:1):1+(S.damage||0)+(i-1)*(has('rebound')?3:1);
    events.push({kind:'hit',t:t/len,m,damage,ghost});hits.add(m.id)
   }
   if(!ghost||has('mirror'))for(let p of S.loot){
    const t=touch(a,b,p,16);if(t!=null)events.push({kind:'coin',p,t:t/len})
   }
   if(ghost)continue;
   if(i<nodes.length-1)events.push({kind:'bounce',p:b,t:b.d/len});
   if(old)for(let j=1;j<old.length;j++){
    let p=crossing(a,b,old[j-1],old[j]);
    if(p&&p.d>18&&dist(p,S.p)>12&&cross.every(q=>dist(p,q)>16)){
     events.push({kind:'cross',p,t:p.d/len});cross.push(p)
    }
   }
  }
 }
 inspect(path,false);inspect(old,true);
 if(has('land'))events.push({kind:'land',p:last(path),t:1});
 events.sort((a,b)=>a.t-b.t);
 const end=last(path);
 preview=Object.assign({path,old,events,cross,hits,end},forecast(events,end));hint();
}
// Use the actual combat rules on temporary copies so chain kills, freezes,
// heals and shield blocks all agree with the landing preview.
function forecast(events,end){
 const original=S,live=shot;
 const mobs=original.mobs.map(e=>(Object.assign({},e))),byId=new Map(mobs.map(e=>[e.id,e]));
 simulating=true;
 try{
  S=Object.assign({},original,{mobs,loot:original.loot.slice()});
  shot={kills:0,first:true,boost:armed,chain:true};
  for(const ev of events)apply(ev.m?Object.assign({},ev,{m:byId.get(ev.m.id)}):ev);
  const danger=original.mobs.filter(e=>{const m=byId.get(e.id);return m.hp>0&&!m.frozen&&threats(m,end)});
  const cleared=mobs.every(m=>m.hp<=0&&m.type!=='ooze');
  const cursed=!cleared&&S.turn+1>=deadline();
  const wounds=Math.max(0,danger.length+Number(cursed)-Number(S.shield));
  return {danger,cursed,wounds,loss:original.hp-S.hp+wounds,after:byId};
 }finally{S=original;shot=live;simulating=false}

}
function shoot(){
 if(phase!=='aim'||menu)return;
 wake();$('toast').hidden=true;heldKeys.clear();
 if(has('soul')&&!S.used)S.rewind=JSON.parse(JSON.stringify(Object.assign({},S,{rewind:null})));
 S.shots++;S.turn++;phase='fly';combos=comboT=0;
 shot=Object.assign({},preview,{events:preview.events.slice(),t:0,duration:.56*(has('boots')?1.14:1)*(armed?1.2:1),kills:0,first:true,boost:armed,chain:true,hero:S.p});
 if(armed)S.power=0;
 armed=false;sync();note(shot.boost?820:625,70,.32,.15,'sawtooth');note(105,35,.25,.2);particles(S.p,ice,20,96)
}
function particles(p,col,count=16,speed=80){
 if(simulating)return;for(let i=0;i<count*(reduce ? .25:1);i++){
  let a=Math.random()*TAU,v=Math.random()*speed,life=.15+Math.random()*.42;
  fx.push({x:p.x,y:p.y,vx:v*Math.cos(a),vy:v*Math.sin(a),life,max:life,col:i%4===0?white:col,size:Math.random()*2.4+.85})
 }
}
function ring(p,col,r){if(simulating)return;rings.push({x:p.x,y:p.y,t:0,r,col})}
function pop(p,str,col=white,size=10){if(simulating)return;texts.push({x:p.x,y:p.y,t:0,str,col,size})}
function blast(p,r,damage,col=purple){
 ring(p,col,r);particles(p,col,26,155);if(!simulating)shake=Math.max(shake,2.8);note(130,32,.28,.22,'triangle');
 for(const e of S.mobs)if(e.hp>0&&dist(p,e)<=r+types[e.type].r)hurt(e,damage,'blast')
}
function hurt(e,dmg,source){
 if(e.hp<=0)return;
 if(shot.first&&source==='dash'){
   shot.first=false;if(has('edge'))dmg+=2
 }
 if(source==='dash'&&shot.boost)dmg*=2;
 e.hp-=dmg;e.flash=.14;
 if(has('frost')&&e.type!=='boss')e.frozen=true;
 if(!simulating){combos++;comboT=1.08;S.combo=Math.max(S.combo,combos);shake=Math.max(shake,1.9);hitPause=.032}
 const color=source==='echo'||source==='blast'?purple:ice;
 pop({x:e.x,y:e.y-16},'-'+dmg,color,12);particles(e,types[e.type].col,11);
 note(155+combos*38,51,.11,.15,'square');
 if(e.hp<=0){
  S.kills++;shot.kills++;S.power=Math.min(cap(),S.power+1);
  if(e.type==='boss'){S.money+=5;pop(e,T('+5 GOLD','+5 金币'),gold)}
  if(shot.kills===3&&has('blood')&&S.hp<S.max){S.hp++;pop(S.p,T('+1 HP','生命 +1'),pink)}
  ring(e,types[e.type].col,26);particles(e,types[e.type].col,28,119);if(!simulating)hitPause=.055;
  note(440*1.12246**Math.min(shot.kills,9),620*1.12246**Math.min(shot.kills,9),.15,.11);
  if(has('blaze'))blast(e,48,2,'#ff905a');sync()
 }
 if(has('volta')&&shot.chain&&source==='dash'){
   const q=S.mobs.filter(m=>m!==e&&m.hp>0).sort((a,b)=>dist(e,a)-dist(e,b))[0];shot.chain=false;
   if(q){if(!simulating)bolts.push({a:Object.assign({},e),b:Object.assign({},q),t:0});hurt(q,2,'echo')}
 }
}
function apply(ev){
 const {m,p,kind}=ev;
 if(kind==='hit')hurt(m,ev.damage,ev.ghost?'echo':'dash');
 if(kind==='coin'&&S.loot.includes(p)){
  S.money++;S.loot.splice(S.loot.indexOf(p),1);particles(p,gold,13,60);pop(p,'+1',gold);chime([988,1318],.055);sync();
  if(has('coin')&&!shot.money){shot.money=true;S.mobs.forEach(e=>hurt(e,1,'coin'))}
 }
 if(kind==='bounce'){
  particles(p,shot.boost?purple:ice,12);ring(p,ice,18);note(p.pillar?700:530,990,.15,.11);
  if(shot.boost)blast(p,55,3,purple);
 }
 if(kind==='land')blast(p,48,2,ice);
 if(kind==='cross'){blast(p,riftRadius(),riftDamage());pop(p,T('RIFT!','裂隙爆发！'),purple,11);chime([523,784,1047],.035)}
}
function resolve(){
 S.path=shot.path;S.p={x:shot.end.x,y:shot.end.y};
 rng=seeded(S.serial+S.turn);
 let extra=[];const alive=S.mobs.filter(e=>e.hp>0);
 for(let m of S.mobs){
  if(m.hp<=0&&m.type==='ooze'){
   for(let i of [-1,1]){
    const other=[...alive,...S.pillars,...extra,S.p];
    let p=limitPoint({x:m.x+i*19,y:m.y+i*10},19);
    for(let j=0;j<16&&other.some(o=>dist(p,o)<32);j++){
     let a=rng()*TAU;p=limitPoint(at(m,{x:Math.cos(a),y:Math.sin(a)},26+2*j),19)
    }
    extra.push(makeEnemy('slime',p.x,p.y))
   }
  }
  if(m.hp>0&&m.type==='boss'&&S.turn%3===0&&alive.length<6){
   let p=safePlace([...alive,...S.pillars,S.p],27,86);extra.push(makeEnemy(choose(['bat','slime']),p.x,p.y))
  }
 }
 S.mobs=alive;
 if(!alive.length&&!extra.length){
  phase='clear';elapsed=0;hint();chime([392,493,587,784],.09);
  particles(S.p,ice,45,120);return
 }
 phase='enemy';elapsed=0;hint();advance=[];
 for(const e of alive){
   let dir=norm(e,S.p),d=dist(e,S.p),atk=!e.frozen&&threats(e,S.p);
   const step=Math.min(types[e.type].step,d-34);
   let dest=e.frozen?{x:e.x,y:e.y}:at(e,dir,step);
   let sep=types[e.type].r;
   // Keep enemies apart and away from bumpers after the rush.
   for(let k=0;k<6;k++){
     const avoid=[...S.pillars.map(p=>(Object.assign({},p,{r:16}))),...advance.map(a=>(Object.assign({},a.dest,{r:types[a.e.type].r+10}))),Object.assign({},S.p,{r:19})];
     for(let q of avoid)if(dist(q,dest)<q.r+sep){
       if(dist(q,dest)<.001)dest.x+=.15;
       dest=at(q,norm(q,dest),q.r+sep+1)
     }
     dest=limitPoint(dest,sep+8)
   }
   advance.push({e,old:{x:e.x,y:e.y},dest,atk,dir})
 }
 shot.extra=extra;shot.hit=false;
}
function enemyTurn(dt){
 elapsed+=dt;
 if(elapsed>.23&&!shot.hit){
  shot.hit=true;let wounds=advance.filter(a=>a.atk).length;
  if(S.turn>=deadline()){wounds++;pop({x:W/2,y:H/2},T('CURSE','诅咒'),pink,14)}
  if(wounds&&S.shield){wounds--;S.shield=false;pop(S.p,T('BLOCK','格挡'),ice);ring(S.p,ice,30)}
  if(wounds){
   S.hp=Math.max(0,S.hp-wounds);pop(S.p,T('-'+wounds+' HP','生命 −'+wounds),pink,12);flinch=.48;shake=4;
   note(155,34,.33,.18,'sawtooth');ring(S.p,pink,36);particles(S.p,pink,32,100);
  }
  sync()
 }
 for(const step of advance){
  const {e,dest,old,atk,dir}=step;
  let u=clamp((elapsed-.08)/.34,0,1);u=u*u*(3-2*u);
  let kick=atk&&!beams(e).length?Math.sin(u*PI)*16:0;
  e.x=old.x+(dest.x-old.x)*u+dir.x*kick;e.y=old.y+(dest.y-old.y)*u+dir.y*kick
 }
 if(elapsed>.56){
  if(S.hp<=0){finish(false);return}
  for(let e of shot.extra){S.mobs.push(e);particles(e,types[e.type].col,18)}
  S.mobs.forEach(e=>{e.frozen=false;target(e)});
  shot=null;phase='aim';if(orient())fit();hover=false;
  if(cursorPoint&&mode==='pointer'&&dist(cursorPoint,S.p)>7)aim=Math.atan2(cursorPoint.y-S.p.y,cursorPoint.x-S.p.x);
  sync();plan();save();
  if(S.power===cap()&&S.turn===1)chime([660,990])
 }
}
function update(dt){
 if(menu)return;
 clock+=dt;shake=Math.max(0,shake-dt*14);flinch=Math.max(0,flinch-dt);
 if(hitPause>0){hitPause-=dt;return}
 veil=Math.max(0,veil-dt*3);comboT=Math.max(0,comboT-dt);
 for(const e of S.mobs)e.flash=Math.max(0,e.flash-dt);
 if(phase==='aim'){
  if(heldKeys.size){
   let turn=((heldKeys.has('ArrowRight')||heldKeys.has('ArrowDown')?1:0)-(heldKeys.has('ArrowLeft')||heldKeys.has('ArrowUp')?1:0));
   aim+=turn*(heldKeys.has('Shift') ? .35:2.3)*dt;plan()
  }
 }else if(phase==='fly'){
   shot.t=clamp(shot.t+dt/shot.duration,0,1);shot.hero=pos(shot.path,shot.t*last(shot.path).d);
   while(shot.events.length&&shot.events[0].t<=shot.t+.00001)apply(shot.events.shift());
   particles(shot.hero,shot.boost?purple:ice,2,40);
   if(shot.t>=1)resolve()
 }else if(phase==='enemy')enemyTurn(dt);
 else if(phase==='clear'){
   elapsed+=dt;
   if(elapsed>1){
    S.money+=2+(S.turn<=2?2:0);
    sync();if(stage()===10)finish(true);else{S.offers=roll();save();draft()}
   }
 }
 for(let a of fx){a.life-=dt;a.x+=a.vx*dt;a.y+=a.vy*dt;a.vx*=1-dt*3;a.vy*=1-dt*3}
 fx=fx.filter(p=>p.life>0);
 for(let arr of [texts,rings,bolts])for(let k=arr.length-1;k>=0;k--){const p=arr[k];p.t+=dt;if(p.t>(arr===texts ? .85:.36))arr.splice(k,1)}
}
// Drawing
function text(str,x,y,size=10,col=white){
 ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=lang==='zh'?'bold '+(size*1.04)+'px sans-serif':size+'px Phantom, monospace';ctx.lineJoin='round';ctx.lineWidth=2.4;ctx.strokeStyle='#080820';ctx.strokeText(str,x,y);ctx.fillStyle=col;ctx.fillText(str,x,y);ctx.restore()
}
function drawPillar(p){
 const {x,y}=p;const B=(a,b,w,h,c)=>box(ctx,x+a,y+b,w,h,c);
 oval(ctx,x,y+11,20,7,'#060619aa');
 B(-16,0,32,13,'#080819');B(-14,-13,28,29,'#080819');
 for(const [a,b,w,h,c] of [
 [-14,6,28,8,'#443d69'],[-15,6,30,3,'#786498'],[-13,12,26,2,'#30284e'],[-12,-5,24,15,'#161637'],[-11,-2,22,10,'#443966'],[-9,-2,2,11,'#241f48'],[7,-2,2,11,'#241f48'],[-14,-4,28,6,'#080d23'],[-16,-11,32,11,'#100e27'],[-14,-14,28,11,'#100e27'],[-15,-11,30,10,'#52457b'],[-13,-13,26,10,'#52457b'],[-13,-13,26,2,'#8b7eaf'],[-15,-10,2,8,'#796aa9'],[-15,-3,30,2,'#766498'],[-13,-1,26,2,'#151531'],[-12,-10,24,7,'#332c58'],[-10,-11,20,9,'#342e57'],[-11,-9,22,1,'#221f44'],[-13,2,26,1,'#0cd8c7'],[-10,9,20,1,'#655587']
 ])B(a,b,w,h,c);
 glow(ctx,x,y-4,24,'#47f7d0',.2);diamond(ctx,x,y-4,8,'#131633');diamond(ctx,x,y-4,6,'#27baaf');diamond(ctx,x,y-5,5,'#78ffec');diamond(ctx,x,y-5,3,'#11627e');diamond(ctx,x,y-5,1,white);
 for(let i=-1;i<=1;i+=2){B(11*i-1,-7,2,3,ice);B(12*i-1,9,2,2,'#d1b483')}
 glow(ctx,x,y-5,12,'#40ffdc',.28+.1*Math.sin(clock*2));
}
function drawCoin(p){
 let a=clock*2.8+p.x*.2,y=p.y+Math.sin(a)*1.35;
 oval(ctx,p.x,p.y+8,7,2,'#0a071b80');glow(ctx,p.x,y,18,'#ffac15',.23);
 draw(ctx,'coin',p.x,y,1.08);
 if(Math.sin(a)>.39)draw(ctx,'star',p.x+5,y-5,Math.max(.12,.71*Math.sin(a)))
}
function drawMob(e){
 if(e.hp<=0)return;
 const t=types[e.type],a=clock*2.6+e.id*2.28,x=e.x,y=e.y,bat=e.type==='bat',boss=e.type==='boss',slime=e.type==='slime'||e.type==='ooze';
 const s=t.size,fl=slime ? .7:bat?2.9:1.5,bob=Math.sin(a*(bat?1.72:1))*fl;
 const img=art[boss&&stage()===5?'watcher':e.type],w=Math.floor(img.width*s),h=Math.floor(img.height*s);
 oval(ctx,x,y+h*.4,w*.45,h*.19,'#0909189c');oval(ctx,x,y+h*.4,w*.32,h*.105,'#0405179c');
 glow(ctx,x,y,w*.78,t.col,boss ? .3:.15);
 ctx.save();ctx.translate(Math.round(x),Math.round(y+bob-1));
 if(S.p.x<x)ctx.scale(-1,1);
 const stretch=Math.round(Math.sin(a)*1.4);
 if(slime)ctx.drawImage(img,-w/2-stretch,-h/2+stretch,w+2*stretch,h-stretch);
 else if(bat){
  const k=Math.round(Math.sin(a*3.2)*4);
  ctx.drawImage(img,0,0,10,img.height,-w/2,-h/2+k,12,h-k);
  ctx.drawImage(img,img.width-10,0,10,img.height,w/2-12,-h/2+k,12,h-k);
  ctx.drawImage(img,10,0,img.width-20,img.height,-w/2+12,-h/2,w-24,h);
 }else draw(ctx,img,0,0,s);
 if(e.flash>0){ctx.globalAlpha=Math.min(1,e.flash*12);ctx.filter='brightness(6)';draw(ctx,img,0,0,s)}
 ctx.restore();
 const barW=boss?52:Math.min(31,13+e.max*3),barY=y+h/2+3;
 box(ctx,x-barW/2-1,barY-1,barW+2,5,'#090717');box(ctx,x-barW/2,barY,barW,3,'#50203e');
 box(ctx,x-barW/2,barY,barW*e.hp/e.max,3,pink);box(ctx,x-barW/2,barY,barW*e.hp/e.max,1,'#ff92a0');
 if(phase==='aim'&&preview.after.has(e.id)){
  const after=Math.max(0,preview.after.get(e.id).hp);
  if(after<e.hp){
   const left=barW*after/e.max;
   ctx.globalAlpha=.5+.22*Math.sin(clock*5);
   box(ctx,x-barW/2+left,barY,barW*e.hp/e.max-left,3,after>0?'#fff4bd':white);
   ctx.globalAlpha=1
  }
 }
 if(e.max<8)for(let i=1;i<e.max;i++)box(ctx,x-barW/2+i*barW/e.max,barY,1,3,'#350f30');
 if(boss||e.max>=8)text(e.hp+'',x,barY+9,9,white);
 if(e.frozen)ringIcon(x,y-h*.5,ice)
}
function ringIcon(x,y,col){oval(ctx,x,y,5,5,col,1);diamond(ctx,x,y,2,col)}
function ghost(p,echo=false){
 const x=p.x,y=p.y,a=clock*3,fly=phase==='fly';
 let face=fly&&shot?pos(shot.path,shot.t*last(shot.path).d+10).x<x:Math.cos(aim)<0;
 ctx.save();
 if(echo)ctx.globalAlpha=fly ? .82:.35;
 if(!echo){oval(ctx,x,y+14,16,5,'#06091bab');oval(ctx,x,y+13,14,3,'#22787e99');oval(ctx,x,y+13,13,3,'#5ef8e699',.8)}
 const color=echo?purple:armed?purple:ice;
 glow(ctx,x,y,34,color,.35);glow(ctx,x,y,20,color,.3);
 if(!echo&&!fly){
  for(let i=0;i<7;i++){
   let t=(i*.143+clock*.46)%1,u=x-Math.cos(aim)*14+Math.sin(i*12.21+clock)*11,v=y+13-t*26;
   ctx.globalAlpha=Math.sin(t*PI)*.87;box(ctx,u,v,1+(i%2),1+(i%2),ice)
  }
  ctx.globalAlpha=1
 }
 if(echo)ctx.filter='sepia(1) hue-rotate(214deg) saturate(5)';
 draw(ctx,'hero',x,y-2+(fly?0:Math.sin(a)*1.75),1.45,face,fly?Math.sin(aim)*.25:0);
 ctx.restore()
}
function linePath(nodes,c,alpha,thick,offset=0,limit=Infinity,dash=[]){
 ctx.save();ctx.setLineDash(dash);ctx.globalAlpha=alpha;ctx.lineWidth=thick;ctx.strokeStyle=c;ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();
 const start=pos(nodes,offset);ctx.moveTo(start.x,start.y);
 for(let b of nodes.slice(1)){
  if(b.d<offset)continue;
  if(b.d>=limit){const p=pos(nodes,limit);ctx.lineTo(p.x,p.y);break}
  ctx.lineTo(b.x,b.y)
 }
 ctx.stroke();ctx.restore()
}
function drawEcho(path){
 linePath(path,'#ad6bff',.15,7);
 linePath(path,'#c990ff',.64,1.3,0,Infinity,[3,4]);
 for(let i=0;i<path.length-1;i++){let p=path[i];oval(ctx,p.x,p.y,3,3,purple,1)}
 let p=pos(path,last(path).d*((clock*.25)%1));glow(ctx,p.x,p.y,8,purple,.8);draw(ctx,'star',p.x,p.y,.71);
 ghost(path[0],true)
}
function drawRift(g,p,r,t){
 const pulse=reduce?0:Math.sin(t*4)*.5+.5;
 const grad=g.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
 grad.addColorStop(0,'rgba(248,189,255,.32)');grad.addColorStop(.75,'rgba(184,91,255,.24)');grad.addColorStop(1,'rgba(237,125,255,.49)');
 g.save();
 oval(g,p.x,p.y,r,r,grad);
 oval(g,p.x,p.y,r,r,'#401c60',3.5);
 oval(g,p.x,p.y,r,r,'#ffbcff',1.7+pulse*.45);
 g.setLineDash([3,4]);oval(g,p.x,p.y,r-4,r-4,'#efdcff',.84);g.setLineDash([]);
 for(let j=0;j<4;j++){let a=j*PI/2;diamond(g,p.x+r*Math.cos(a),p.y+r*Math.sin(a),2,white)}
 glow(g,p.x,p.y,16,'#ff85ff',.9);draw(g,'star',p.x,p.y,1.65);g.restore()
}
function landing(view){
 const p=view.end,col=view.wounds?'#ff647b':armed?'#edd0ff':ice;
 ctx.save();
 oval(ctx,p.x,p.y,9,9,'#10132db2');oval(ctx,p.x,p.y,9,9,'#060921',3.4);
 oval(ctx,p.x,p.y,9,9,col,1.45);
 for(let i=0;i<4;i++){const a=i*PI/2,u=Math.cos(a),v=Math.sin(a);
 line(ctx,p.x+u*6,p.y+v*6,p.x+u*12,p.y+v*12,col,1.45)}
 if(view.wounds)text('!',p.x,p.y,11,col);else diamond(ctx,p.x,p.y,2,col);
 ctx.restore()
}

function drawPlan(){
 const {path,end,cross,danger}=preview;
 const col=armed?'#cc95ff':ice,warning=preview.wounds>0;
 if(S.path)drawEcho(S.path);
 ctx.save();
 for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i];
   if(i>1){glow(ctx,a.x,a.y,11,col,.58);diamond(ctx,a.x,a.y,4,col);diamond(ctx,a.x,a.y,2,white)}
 }
 const len=end.d;
 linePath(path,col,.105,3.6);
 for(let d=20+clock*10%8;d<len-9;d+=8){
   const p=pos(path,d);ctx.globalAlpha=.97-.5*d/len;
   glow(ctx,p.x,p.y,4.2,col,.75);oval(ctx,p.x,p.y,1.55-d/len*.5,1.55-d/len*.5,col);box(ctx,p.x-.6,p.y-.6,1.3,1.3,white)
 }
 ctx.globalAlpha=1;
 for(const p of cross)drawRift(ctx,p,riftRadius(),clock);
 if(has('land'))oval(ctx,end.x,end.y,48,48,'#66ffdf80',1);
 if(armed)for(let b of path.slice(1,-1))oval(ctx,b.x,b.y,55,55,'#d1a6ff70',1);
 ctx.restore()
}
function dangerZones(){
 ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();
 for(let e of S.mobs){
  if(e.hp<=0||e.frozen)continue;
  const active=phase==='enemy'&&elapsed<.32,mark=phase==='aim'&&preview.danger.includes(e);
  if(active||phase==='aim'){
   for(let a of beams(e)){
    const x=900*Math.cos(a),y=900*Math.sin(a);
    line(ctx,e.x-x,e.y-y,e.x+x,e.y+y,active?'#ff326c80':'#ff32651a',active?16:12);
    ctx.setLineDash(active?[]:[4,4]);line(ctx,e.x-x,e.y-y,e.x+x,e.y+y,active?'#fff6b1':'#fa577d9c',active?2:1);ctx.setLineDash([])
   }
   if((active&&advance.some(v=>v.e===e&&v.atk))||mark||e.hex){
    const r=reach(e);oval(ctx,e.x,e.y,r,r,'#f3215212');ctx.setLineDash([4,4]);oval(ctx,e.x,e.y,r,r,active?pink:'#ff5b8094',1);ctx.setLineDash([])
   }
  }
 }
 ctx.restore()
}
function comet(path,t,col){
 let d=t*last(path).d;for(let [lo,thick,alpha] of [[122,10,.08],[96,6,.18],[77,3,.6],[50,1.6,.94]])linePath(path,col,alpha,thick,Math.max(0,d-lo),d);
 for(let i=4;i>0;i--){ctx.globalAlpha=.25/i;let q=pos(path,Math.max(0,d-7*i));draw(ctx,'hero',q.x,q.y,1.3-i*.1)}
 ctx.globalAlpha=1
}
function render(){
 const g=ctx;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,canvas.width,canvas.height);
 const jitter=reduce||phase==='aim'?0:shake;
 g.setTransform(scale,0,0,scale,originX+Math.round((Math.random()-.5)*jitter*scale),originY+Math.round((Math.random()-.5)*jitter*scale));
 g.drawImage(bg.c,-(bg.c.width-W)/2,-(bg.c.height-H)/2);
 ambience(g,bg,clock);
 dangerZones();
 for(let p of S.pillars)drawPillar(p);
 for(let p of S.loot)drawCoin(p);
 if(phase==='aim'){
  if(insideCancel){if(S.path)drawEcho(S.path)}
  else drawPlan()
 }
 if(phase==='fly'){
  const {old,path,t}=shot;
  linePath(path,shot.boost?purple:ice,.44,1.1,0,Infinity,[2,4]);
  for(const point of shot.cross)if(point.d>=t*shot.end.d)drawRift(g,point,riftRadius(),clock);
  landing(shot);
  if(old){comet(old,t,purple);ghost(pos(old,t*last(old).d),true)}
  comet(path,t,shot.boost?purple:ice)
 }
 for(let e of S.mobs)drawMob(e);
 ghost(phase==='fly'?shot.hero:S.p);
 if(phase==='aim'&&insideCancel){
  oval(g,S.p.x,S.p.y,21,21,pink,1.7);
  text(T('Cancel','取消'),clamp(S.p.x,22,W-22),S.p.y>38?S.p.y-27:S.p.y+29,11,pink)
 }
 if(phase==='aim'&&!insideCancel){
  landing(preview);
  shown={contact,path:preview,angle:aim,armed};
  const d=26+Math.sin(clock*4)*1.2,p=pos(preview.path,d);
  const a0=pos(preview.path,d-.5),a1=pos(preview.path,d+.5);
  g.save();g.translate(p.x,p.y);g.rotate(Math.atan2(a1.y-a0.y,a1.x-a0.x));g.fillStyle=armed?purple:ice;g.strokeStyle='#0b2539';g.lineWidth=1.3;
  g.beginPath();g.moveTo(-4,-5);g.lineTo(5,0);g.lineTo(-4,5);g.lineTo(-2,0);g.closePath();g.stroke();g.fill();g.restore()
 }
 if(phase==='aim'&&!insideCancel&&preview.wounds>0){
  let p=preview.end;let y=clamp(p.y+(p.y<36?24:-19),9,H-5);
  text(T('-'+preview.wounds+' HP','生命 −'+preview.wounds),clamp(p.x,21,W-21),y,9,'#ff839b')
 }
 for(let a of fx){g.globalAlpha=Math.min(1,a.life/a.max*2);box(g,a.x,a.y,a.size,a.size,a.col)}g.globalAlpha=1;
 for(let a of bolts){
  g.globalAlpha=1-a.t/.36;
  line(ctx,a.a.x,a.a.y,a.b.x,a.b.y,ice,5);line(ctx,a.a.x,a.a.y,a.b.x,a.b.y,white,2)
 }
 for(let a of rings){
  g.globalAlpha=(1-a.t/.36)**1.5;let r=a.r*(1-(1-a.t/.36)**3);
  glow(g,a.x,a.y,r,a.col,.35);oval(g,a.x,a.y,r,r,a.col,1.8);oval(g,a.x,a.y,r*.86,r*.86,white,.7)
 }
 g.globalAlpha=1;
 for(let a of texts){
  g.globalAlpha=Math.min(1,(.85-a.t)*5);text(a.str,clamp(a.x,18,W-18),Math.max(-10,a.y-a.t*29),a.size,a.col)
 }
 g.globalAlpha=1;
 if(combos>1&&comboT>0&&phase!=='clear'){
  g.globalAlpha=Math.min(1,comboT*4);text(combos+T('× COMBO',' 连击'),W/2,13,12+(comboT>.94?(comboT-.94)*18:0),combos>=4?gold:ice);g.globalAlpha=1
 }
 if(stage()%5===0&&phase==='aim'&&S.turn===0&&S.mobs.some(m=>m.type==='boss')){
  text(stage()===5?T('THE WATCHER','守望者'):T('THE HOLLOW KING','空心王'),W/2,9,10,'#ffd590')
 }
 if(phase==='clear'){
  text(T('CHAMBER CLEAR','关卡通过'),W/2,H/2-5,18,ice);
  text(S.turn<=2?T('SWIFT CLEAR  +4 GOLD','速通奖励 +4 金币'):T('+2 GOLD','+2 金币'),W/2,H/2+15,10,gold)
 }
 if(flinch>0)box(g,-ox,-oy,W+ox*2,H+oy*2,'rgba(255,30,63,'+flinch*.3+')');
 if(veil>0)box(g,-ox,-oy,W+ox*2,H+oy*2,'rgba(8,7,22,'+veil+')');
 // Feather the dark outer edges into the HUD
 const gx=g.createLinearGradient(-ox,0,W+ox,0),gy=g.createLinearGradient(0,-oy,0,H+oy);
 for(let [grad,f] of [[gx,Math.max(0,ox-13)/(W+ox*2)],[gy,Math.max(0,oy-19)/(H+oy*2)]]){
   grad.addColorStop(0,'#080914');grad.addColorStop(f,'#08091400');grad.addColorStop(1-f,'#08091400');grad.addColorStop(1,'#080914');g.fillStyle=grad;g.fillRect(-ox,-oy,W+2*ox,H+2*oy)
 }
}
function stopFrames(){
 if(anim!==null)cancelAnimationFrame(anim);
 anim=null;frames=0
}
function queueFrame(){
 if(anim===null&&!menu&&!sleeping&&!document.hidden&&!host.failed())anim=requestAnimationFrame(loop)
}
function loop(ms){
 anim=null;
 if(menu||sleeping||document.hidden||host.failed())return;
 try{
  let dt=Math.min(.08,(ms-(frames||ms))/1000);
  if(phase==='aim'&&!pendingShot&&!repeatAim&&!heldKeys.size&&!hold&&dt>0&&dt<.030){queueFrame();return}
  frames=ms;
  if(repeatAim&&phase==='aim'&&!pendingShot){
   repeatTime+=dt;
   if(repeatTime>.28){aim+=repeatAim*dt*.31;plan()}
  }
  if(pendingShot){
   if(preview!==pendingShot){cancelAim()}
   else if(frameWait>=.065){pendingShot=null;shoot()}
   else frameWait+=dt
  }
  update(dt);
  if(!menu)render();
  queueFrame()
 }catch(e){host.fail()}
}
function background(){
 sleeping=true;stopFrames();cancelAim();heldKeys.clear();clearTimeout(notice);$('toast').hidden=true;
 if(audio&&audio.suspend)try{Promise.resolve(audio.suspend()).catch(()=>{})}catch(e){}
}
function foreground(){
 if(document.hidden)return;
 sleeping=false;frames=0;host.measure();resizeBoard();queueFrame()
}
function resizeBoard(){
 if(!S||sleeping||document.hidden)return;
 const b=canvas.getBoundingClientRect();if(!b.width||!b.height)return;
 const sig=[b.width,b.height,b.top,b.left,window.devicePixelRatio].join('/');
 if(sig===boardStamp)return;
 cancelAim();heldKeys.clear();cursorPoint=null;
 if(orient()){plan();save()}
 fit();if(!menu)render()
}

const cnRelics={
 edge:['玻璃獠牙','每次冲刺首次直接命中时额外造成 2 点伤害。'],
 blaze:['野火','每次击杀引发 2 点范围伤害，可连锁爆炸。'],
 frost:['霜咬','命中后使敌人下次无法攻击。首领免疫。'],
 mirror:['双生魂','回声可拾取金币，每次命中造成 3 点伤害。'],
 boots:['顺风','冲刺距离增加 28%，一次冲刺能击中更多敌人。'],
 well:['黑洞','回声交叉产生的爆炸半径翻倍。'],
 spark:['雷鸣铃','灵魂爆发只需击杀 3 个敌人充能，获得时充满。'],
 plate:['神盾','每关抵挡首次受到的 1 点伤害。'],
 heart:['第二颗心','生命上限加 1，立刻恢复 2 点生命。'],
 blood:['吸血鬼之牙','一次冲刺击杀 3 个敌人，恢复 1 点生命。'],
 volta:['电弧','每次首次直击时，对最近的另一名敌人造成 2 点伤害。'],
 land:['余震','在落点周围造成 2 点伤害。'],
 coin:['点石成金','每次冲刺拾取的第一枚金币对全体敌人造成 1 点伤害。'],
 cross:['破裂','轨迹交叉的爆炸伤害从 3 点提高至 6 点。'],
 soul:['回魂','每关可点时钟或按 Z 键回到上一次冲刺前。'],
 rebound:['强力反弹','每次反弹再增加 2 点伤害。'],
 aura:['星落','每关开始时所有敌人生命减 1，最低为 1。'],
 plus:['新生','恢复全部生命。'],strength:['超载','本次冒险所有冲刺直击伤害加 1。'],treasure:['黄金宝藏','获得 10 金币，并充满灵魂爆发。']
};
function item(k){let r=relics[k]||extraRelics[k];return lang==='zh'?[cnRelics[k][0],r[1],cnRelics[k][1]]:r}
function locale(){
 document.documentElement.lang=T('en','zh-CN');document.title=T('Ghostshot · The Echo Crypt','幽灵弹射 · 回声地牢');
 $('brandtext').innerHTML=T('GHOST<span>SHOT</span>','幽灵<span>弹射</span>');
 $('go').textContent=T('Dash','冲刺');
 const names={help:T('How to play','玩法说明'),pause:T('Pause','暂停'),sound:T('Sound','音效'),rewind:T('Rewind','回溯'),cw:T('Aim clockwise','顺时针微调'),ccw:T('Aim counterclockwise','逆时针微调'),board:T('Drag to aim. Release to dash. Steer with the arrow keys, then press Enter.','拖动瞄准，松手冲刺。也可用方向键瞄准，回车冲刺。')};
 for(let k in names){$(k).setAttribute('aria-label',names[k]);if(k!=='board')$(k).title=names[k]}
}
function switcher(){return '<button class="switch" data-cmd="lang" lang="'+T('zh-CN','en')+'">'+T('中文','English')+'</button>'}
function showMenu(name,content,cls=''){
 stopFrames();cancelAim();heldKeys.clear();menu=name;$('toast').hidden=true;clearTimeout(notice);
 $('cover').hidden=false;
 $('dialog').className=cls;$('dialog').innerHTML=content;$('cover').scrollTop=0;
 $('app').setAttribute('aria-hidden','true');
 if('inert' in $('app'))$('app').inert=true;
 $('dialog').setAttribute('tabindex','-1');$('dialog').focus();
}
function closeMenu(){
 if('inert' in $('app'))$('app').inert=false;
 $('app').removeAttribute('aria-hidden');$('cover').hidden=true;menu='';frames=0;queueFrame()
}
function head(kicker,title){return '<div class="eyebrow">'+kicker+'</div><h1 id="title">'+title+'</h1>'}
function button(label,cmd,primary=false,disabled=false){
 return '<button class="'+(primary?'action':'option')+'" data-cmd="'+cmd+'" '+(disabled?'disabled':'')+'>'+label+'</button>'
}
function stack(...content){return '<div class="stack">'+content.join('')+'</div>'}
function lines(entries){return '<div class="lines">'+entries.map(([iconName,title,body])=>'<div>'+icon(iconName)+'<p><strong>'+title+'</strong>'+body+'</p></div>').join('')+'</div>'}
function intro(){
 showMenu('intro','<div class="introbar"><span>GHOST<span>SHOT</span></span>'+switcher()+'</div><h1 id="title">'+T('Fight with your echo','与回声并肩作战')+'</h1>'+
 '<canvas id="lesson" width="640" height="206" role="img" aria-label="'+T('A cyan dash crosses a violet echo. The glowing circle shows the blast.','青色冲刺与紫色回声交叉，发光圆圈为爆炸范围。')+'"></canvas>'+
 lines([['hero',T('Dash through monsters','冲刺穿过怪物'),T('Drag to aim, release to dash. Each bounce adds damage.','拖动瞄准，松手冲刺。每次反弹都会提高伤害。')],
 ['spiral',T('Cross the violet trail','穿过紫色轨迹'),T('Your last dash replays. Cross it to hit enemies in the glowing circle.','上一次冲刺会重放。与它交叉，炸伤光圈内的敌人。')],
 ['skull',T('Watch the curse meter','留意回合诅咒'),T('From room 3, each dash uses one bar. Once empty, lose 1 HP per dash if foes remain. Aiming is free.','第 3 关起，每次冲刺消耗一格。耗尽后，每次冲刺若未清场就扣 1 点生命。瞄准不耗回合。')]])+
 button(T('Enter the crypt','进入地牢'),'begin',true)+(!host.canSave()?'<p class="note save">'+host.warning()+'</p>':''),'intro');
 const g=$('lesson').getContext('2d');g.scale(2,2);g.imageSmoothingEnabled=false;
 for(let i=0;i<320;i+=20)for(let j=0;j<102;j+=20)box(g,i,j,19,19,(i+j)%40?'#20203c':'#1b1c36');
 g.setLineDash([5,5]);line(g,39,16,286,83,'#be85ff',2);g.setLineDash([]);
 g.globalAlpha=.65;draw(g,'hero',39,17,1);g.globalAlpha=1;
 for(let d=0;d<=250;d+=7)oval(g,37+d,83-d*.26,1.55,1.55,ice);
 drawRift(g,{x:164,y:50},44,0);draw(g,'hero',31,83,1.35);draw(g,'slime',184,69,1.24);draw(g,'bat',235,56,1);
 oval(g,286,18,9,9,ice,1.3);diamond(g,286,18,2,ice)
}
function helpMenu(back=false){
 const touch=mode==='touch';
 showMenu(back?'helpback':'help',head(T('FIELD GUIDE','地牢指南'),T('How to play','玩法说明'))+
 lines([
 ['hero',T('Aim and dash','瞄准冲刺'),touch?T('Drag to aim. Release to dash, or lift over the ghost to cancel. Fine-tune with the curved arrows, then tap Dash.','拖动瞄准，松手冲刺。移回幽灵上方松手取消。也可用弯箭头微调，再点冲刺。'):T('Aim and click. Each bounce adds 1 damage.','瞄准后点击冲刺。每次反弹增加 1 点伤害。')],
 ['spiral',T('Cross your echo','交叉爆炸'),T('Your last dash repeats in violet. Cross it to deal '+riftDamage()+' damage inside each bright circle.','紫色回声会重复上一次冲刺。与它交叉，每个光圈造成 '+riftDamage()+' 点伤害。')],
 ['slime',T('Land safely','安全落地'),T('A red target predicts lost health. Adjust your angle to dodge or kill threats.','红色落点显示预计受到的伤害。调整角度避开或消灭威胁。')],
 ['burst',T('Soul Burst','灵魂爆发'),T('Charge with '+cap()+' kills. Activate before a dash for double direct damage and a blast at every bounce.','击杀 '+cap()+' 个敌人充能。冲刺前开启，直击伤害翻倍，每次反弹引爆。')],
 ['skull',T('Turn curse','回合诅咒'),T('From room 3, each lit bar gives one turn without curse damage. When the meter turns red, each dash costs 1 HP unless you clear the room. Aiming uses no turns.','第 3 关起，顶部每格亮条代表一个免诅咒回合。变红后，每次冲刺若未清场就扣 1 点生命。瞄准不消耗回合。')],
 ['coin',T('Build a run','选择遗物'),T('Spend coins on healing or rerolls. Take a relic per room. Defeat the king in room 10.','金币可以治疗或刷新选项。每关选择一件遗物，在第 10 关击败空心王。')]
 ])+'<p class="note">'+(touch?T('Bounce off walls and pillars for +1 damage per bounce.','碰撞墙壁或石柱反弹，每次增加 1 点伤害。'):T('Arrows to aim • Shift for precision • Enter to dash<br>Space for Burst • Esc to pause • M for sound','方向键瞄准 · Shift 微调 · 回车冲刺<br>空格爆发 · Esc 暂停 · M 音效'))+'</p>'+stack(button(back?T('Back','返回'):T('Got it','知道了'),back?'pause':'resume',true)),'book')
}
function pauseMenu(){
 const items=S.items.map(k=>item(k));
 showMenu('pause',head(chamber(),T('Paused','已暂停'))+'<p>'+S.kills+T(' kills  •  ',' 击杀 · ')+S.shots+T(' dashes  •  ',' 冲刺 · ')+S.money+T(' gold',' 金币')+'</p>'+
 (items.length?'<div class="badges">'+items.map(a=>icon(a[1])).join('')+'</div>':'')+
 stack(button(T('Resume','继续游戏'),'resume',true),...(items.length?[button(T('Your relics','我的遗物'),'relics')]:[]),button(T('How to play','玩法说明'),'guide'),button(T('Motion effects  ','动态效果  ')+(reduce?T('OFF','关'):T('ON','开')),'motion'),button(T('Language · 中文','语言 · English'),'lang'),button(T('New run','重新开始'),'confirm'))+
 '<p class="note" style="margin-top:14px">'+T('Best chamber ','最远关卡 ')+label(record.room)+T('  •  Best combo ',' · 最高连击 ')+Math.max(record.combo,S.combo)+'×</p>'+(!host.canSave()?'<p class="note save">'+host.warning()+'</p>':''))
}
function showItems(){
 showMenu('items',head(T('INVENTORY','背包'),T('Your relics','我的遗物'))+lines(S.items.map(k=>[item(k)[1],item(k)[0],item(k)[2]]))+stack(button(T('Back','返回'),'pause',true)),'book')
}

function roll(){
 rng=seeded(S.seed+S.room*117137+S.rerolls*271);
 let pool=Object.keys(relics).filter(k=>!has(k));
 const other=shuffle(pool.filter(k=>!(S.offers||[]).includes(k)));
 const fallback=shuffle(pool.filter(k=>(S.offers||[]).includes(k)));
 let arr=other.concat(fallback).slice(0,3);
 if(arr.length<3)arr=arr.concat(['plus','strength','treasure'].slice(0,3-arr.length));
 return arr
}
const extraRelics={plus:['Renewal','heart','Restore all your hearts.'],strength:['Overdrive','sword','Add 1 damage to every dash hit for the rest of this run.'],treasure:['Golden Hoard','coin','Take 10 gold and fully charge Soul Burst.']};
function draft(){
 phase='loot';const cost=4+S.rerolls*2;
 showMenu('loot',head(chamber()+T(' CLEARED',' 已通过'),T('Choose a relic','选择一件遗物'))+'<div class="row">'+icon('coin')+S.money+' &nbsp; '+icon('heart')+S.hp+'/'+S.max+'</div><div class="columns">'+
 S.offers.map((k,i)=>{let [name,img,desc]=item(k);return '<button class="card" data-cmd="pick'+i+'"><small>'+(i+1)+'</small>'+icon(img)+'<b>'+name+'</b><p>'+desc+'</p></button>'}).join('')+
 '</div><div class="opts">'+button(T('Reroll ','刷新 ')+icon('coin')+cost,'roll',false,S.money<cost||S.items.length>=16)+button(S.bought?T('Healed','已治疗'):T('Heal 1 ','恢复 1 ')+icon('heart')+' &nbsp; '+icon('coin')+'6','heal',false,S.money<6||S.hp>=S.max||S.bought)+'</div>','wide')
}
function pick(i){
 let k=S.offers[i];if(!k)return;
 if(k==='heart'){S.max++;S.hp=Math.min(S.max,S.hp+2)}
 if(k==='spark')S.power=3;
 if(k==='plus')S.hp=S.max;
 if(k==='treasure'){S.money+=10;S.power=cap()}
 if(k==='strength')S.damage=(S.damage||0)+1;
 if(relics[k])S.items.push(k);
 chime([523,659,784,1047],.065);closeMenu();S.room++;initRoom()
}
function finish(won){
 phase='end';store('run',null);record.combo=Math.max(record.combo,S.combo);record.kills+=S.kills;record.runs++;
 if(won){record.wins++;chime([330,494,659,784,988,1318],.13)}else chime([415,330,311,207],.15);
 store('record',record);
 showMenu('end',icon(won?'crown':'skull','emblem')+head(won?T('CROWN CLAIMED','王冠到手'):chamber(),won?T('Crypt conquered','地牢已征服'):T('Run ended','冒险结束'))+
 '<p>'+S.kills+T(' kills  •  ',' 击杀 · ')+S.shots+T(' dashes  •  ',' 冲刺 · ')+S.combo+T('× combo',' 连击')+'</p>'+
 '<div class="badges">'+S.items.map(k=>icon(relics[k][1])).join('')+'</div>'+
 '<p class="note">'+T('Best chamber ','最远关卡 ')+label(record.room)+'  •  '+record.wins+T(' crowns',' 个王冠')+'</p>'+
 stack(...(won?[button(T('Continue endless','继续无尽模式'),'endless',true)]:[]),button(T('New run','重新开始'),'start',!won),button(T('Replay this seed','重玩本次地图'),'repeat')))
}
function command(cmd){
 wake();note(460,633,.085,.085);
 switch(cmd){
 case 'begin':store('intro',true);closeMenu();break;
 case 'lang':lang=lang==='zh'?'en':'zh';store('lang',lang);locale();sync();if(menu==='intro')intro();else pauseMenu();break;
 case 'resume':closeMenu();break;
 case 'pause':pauseMenu();break;
 case 'guide':helpMenu(true);break;
 case 'motion':reduce=!reduce;store('reduce',reduce);pauseMenu();break;
 case 'confirm':showMenu('confirm',head(T('NEW RUN','重新开始'),T('Leave this run?','要结束本次冒险吗？'))+'<p>'+T('Your current relics and progress will be lost.','当前遗物和进度将会丢失。')+'</p>'+stack(button(T('Keep playing','继续游戏'),'resume',true),button(T('Start over','确认重开'),'start')));break;
 case 'start':closeMenu();newRun();break;
 case 'repeat':closeMenu();newRun(S.seed);break;
 case 'relics':showItems();break;
 case 'endless':S.hp=S.max;S.offers=roll();save();draft();break;
 case 'heal':if(S.hp<S.max&&S.money>=6&&!S.bought){S.money-=6;S.hp++;S.bought=true;chime([392,523,659]);save();draft();sync()}break;
 case 'roll':if(S.money>=4+2*S.rerolls){S.money-=4+2*S.rerolls;S.rerolls++;S.offers=roll();save();sync();draft()}break;
 default:if(cmd.startsWith('pick')&&menu==='loot')pick(+last(cmd))
 }
}
function updateSound(){
 $('sound').innerHTML=icon(sound?'sound':'mute');$('sound').setAttribute('aria-pressed',String(sound))
}
function mute(){
 sound=!sound;store('sound',sound);updateSound();wake();if(voiceBus)voiceBus.gain.value=sound ? .35:0;chime([494,660])
}
function setMode(next){if(mode!==next){mode=next;sync()}}
// Commit the most recently painted trajectory for this contact. Never
// recompute from the finger's up position, which can be several pixels off.
function pointer(e){
 const r=canvas.getBoundingClientRect();return{x:((e.clientX-r.left)*canvas.width/r.width-originX)/scale,y:((e.clientY-r.top)*canvas.height/r.height-originY)/scale}
}
function cancelAim(){
 hold=null;insideCancel=false;shown=null;pendingShot=null;frameWait=0;repeatAim=0;repeatId=null;
 if(S&&preview)hint()
}
function aimAt(e){
 const p=pointer(e);const limit=mode==='touch'?Math.max(12,18*canvas.width/canvas.getBoundingClientRect().width/scale):7;
 insideCancel=dist(p,S.p)<limit&&hold!==null;
 if(insideCancel||dist(p,S.p)<7){hint();return}
 aim=Math.atan2(p.y-S.p.y,p.x-S.p.x);hover=true;plan()
}
function press(e,id,mouse){
 if(menu||phase!=='aim'||pendingShot||host.failed()||!S||repeatId!==null)return;
 if(hold!==null){if(hold!==id)cancelAim();return}
 wake();hold=id;contact++;shown=null;heldKeys.clear();setMode(mouse?'pointer':'touch');cursorPoint=mouse?pointer(e):null;aimAt(e)
}
function move(e,id,mouse){
 if(mouse&&hold===null&&!menu&&S)cursorPoint=pointer(e);
 if(!S||phase!=='aim'||menu||pendingShot||repeatId!==null)return;
 if(hold===null?!mouse:hold!==id)return;
 if(mouse)cursorPoint=pointer(e);
 setMode(mouse?'pointer':'touch');aimAt(e)
}
function commit(fromHold){
 if(!S||phase!=='aim'||pendingShot||menu)return;
 heldKeys.clear();repeatAim=0;
 if(shown&&shown.contact===contact&&shown.armed===armed&&(fromHold||shown.path===preview)){
  preview=shown.path;aim=shown.angle;shoot()
 }else{
  // A tap can land between frames. Present that exact plan before advancing.
  pendingShot=preview;frameWait=0;hint()
 }
}
function release(e,id){
 if(hold!==id||menu||phase!=='aim'||!S)return;
 const r=canvas.getBoundingClientRect(),p=pointer(e);
 const cancel=insideCancel||e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom||
  dist(p,S.p)<(mode==='touch'?Math.max(12,18*canvas.width/r.width/scale):7);
 hold=null;insideCancel=false;
 if(cancel){cancelAim();return}
 commit(true)
}
function nudge(sign){
 if(!S||hold!==null||pendingShot||menu||phase!=='aim')return;
 setMode('touch');cursorPoint=null;aim+=sign*.006;plan()
}
function on(target,event,handler,extra){target.addEventListener(event,handler,extra||false)}
function capture(el,id){if(el.setPointerCapture)try{el.setPointerCapture(id)}catch(e){}}
function bind(){
 const opts={passive:false};
 if(window.PointerEvent){
  on(canvas,'pointerdown',e=>{
   if(e.button!==0)return;
   e.preventDefault();if(e.isPrimary===false){cancelAim();return}
   press(e,e.pointerId,e.pointerType==='mouse');if(hold===e.pointerId)capture(canvas,e.pointerId)
  });
  on(canvas,'pointermove',e=>move(e,e.pointerId,e.pointerType==='mouse'));
  on(window,'pointerup',e=>release(e,e.pointerId));
  on(canvas,'lostpointercapture',e=>{if(hold===e.pointerId)cancelAim()});
  on(window,'pointercancel',e=>{if(hold===e.pointerId||repeatId===e.pointerId)cancelAim()});
  on(canvas,'pointerleave',()=>cursorPoint=null);
  on(document,'pointerdown',e=>{if(hold!==null&&hold!==e.pointerId)cancelAim()},true);
  for(const sign of [-1,1]){
   const b=$(sign===1?'cw':'ccw');
   on(b,'pointerdown',e=>{
    if(menu||phase!=='aim'||hold!==null||pendingShot||repeatId!==null||e.button!==0)return;
    e.preventDefault();nudge(sign);repeatId=e.pointerId;repeatAim=sign;repeatTime=0;capture(b,repeatId)
   });
   const stop=e=>{if(repeatId===e.pointerId){repeatId=null;repeatAim=0}};
   on(b,'lostpointercapture',stop);on(window,'pointerup',stop);
   on(b,'click',e=>{if(e.detail===0)nudge(sign)})
  }
 }else{
  function take(e,fn){
   if(e.cancelable)e.preventDefault();
   if(e.touches.length>1){cancelAim();return}
   for(let i=0;i<e.changedTouches.length;i++){let t=e.changedTouches[i];fn(t,t.identifier,false)}
  }
  on(canvas,'touchstart',e=>take(e,press),opts);
  on(canvas,'touchmove',e=>take(e,move),opts);
  on(canvas,'touchend',e=>take(e,release),opts);
  on(canvas,'touchcancel',cancelAim);
  on(canvas,'mousedown',e=>{if(!e.button)press(e,-1,true)});
  on(canvas,'mousemove',e=>move(e,-1,true));on(window,'mouseup',e=>release(e,-1));
  on($('ccw'),'click',()=>nudge(-1));on($('cw'),'click',()=>nudge(1))
 }
 on(canvas,'contextmenu',e=>{e.preventDefault();cancelAim();if(armed)power()});
 on($('go'),'click',()=>{if(hold===null){wake();commit(false)}});
 on($('cover'),'click',e=>{
  let b=e.target.closest('[data-cmd]');if(b&&!b.disabled)command(b.dataset.cmd);
  if(e.target===$('cover')&&['help','pause'].includes(menu))closeMenu()
 });
 on(window,'keydown',e=>{
  const key=e.key.toLowerCase();
  if(e.ctrlKey||e.metaKey||e.altKey||!S)return;
  if([' ','enter','escape','arrowup','arrowdown','arrowleft','arrowright'].includes(key))e.preventDefault();
  if(e.repeat)return;
  if(key==='m'){mute();return}
  if(key==='escape'||key==='p'){escape();return}
  if(key==='h'&&!['loot','end','intro'].includes(menu)){if(!menu)helpMenu();else escape();return}
  if(menu){
   if(menu==='loot'&&['1','2','3'].includes(key))command('pick'+(Number(key)-1));
   else if(key==='enter'||key===' '){
    const active=document.activeElement;
    if($('dialog').contains(active)&&active.tagName==='BUTTON')active.click();
    else if(menu!=='loot'){const b=$('dialog').querySelector('.action')||$('dialog').querySelector('button');if(b)b.click()}
   }
   return
  }
  if((key==='enter'||key===' ')&&document.activeElement.tagName==='BUTTON'){document.activeElement.click();return}
  if(phase!=='aim'||hold!==null||pendingShot)return;
  if(e.key.indexOf('Arrow')===0||e.key==='Shift'){
   heldKeys.add(e.key);setMode('keys');
   if(e.key!=='Shift'){aim+=(e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1)*(e.shiftKey ? .006 : .023);plan()}
  }else if(key==='enter'){setMode('keys');commit(false)}
  else if(key===' ')power();else if(key==='z')rewind()
 });
 on(window,'keyup',e=>heldKeys.delete(e.key));
 on(window,'blur',()=>{heldKeys.clear();cancelAim()});
 on(document,'visibilitychange',()=>{if(document.hidden)background();else foreground()});
 on(window,'pagehide',background);on(window,'pageshow',foreground);
 on($('curse'),'click',curseHelp);on($('help'),'click',()=>helpMenu());on($('sound'),'click',mute);on($('pause'),'click',pauseMenu);on($('power'),'click',power);on($('rewind'),'click',rewind);
 on(document,'click',e=>{const b=e.target.closest('button');if(b&&e.detail>0)b.blur()});
 host.observe(resizeBoard);
}
function escape(){
 if(menu==='intro')command('begin');
 else if(menu==='pause'||menu==='help'||menu==='curse')closeMenu();
 else if(['items','helpback','confirm'].includes(menu))pauseMenu();
 else if(!menu)pauseMenu()
}
function validRun(r){
 const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
 const inList=(list,fn)=>Array.isArray(list)&&list.length<200&&list.every(fn);
 return r&&point(r.p)&&Number.isInteger(r.room)&&r.room>0&&Number.isInteger(r.turn)&&r.turn>=0&&
  Number.isFinite(r.W)&&r.W>=190&&r.W<=600&&Number.isFinite(r.H)&&r.H>=190&&r.H<=600&&
  ['money','hp','max','uid','combo','shots','kills','power','seed','serial','rerolls'].every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)&&
  r.hp>0&&r.max<=6&&r.hp<=r.max&&inList(r.mobs,m=>point(m)&&types[m.type]&&Number.isFinite(m.hp))&&
  inList(r.items,k=>Object.prototype.hasOwnProperty.call(relics,k))&&inList(r.loot,point)&&inList(r.pillars,point)&&
  (!r.path||inList(r.path,v=>point(v)&&Number.isFinite(v.d)))&&(!r.offers||inList(r.offers,k=>Object.prototype.hasOwnProperty.call(cnRelics,k)))&&
  (!r.rewind||!r.rewind.rewind&&validRun(r.rewind))
}
async function boot(){
 try{
  await host.result;
  const prior=stored('run',null);
  if(prior!==null&&!validRun(prior))host.block();
  lang=stored('lang','zh')==='en'?'en':'zh';
  sound=stored('sound',true)!==false;reduce=!!stored('reduce',reduce);
  let stats=stored('record',null);
  if(stats&&Object.keys(record).every(k=>Number.isSafeInteger(stats[k])&&stats[k]>=0))record=stats;
  else if(stats!==null)host.block();
  if(!ctx||host.failed())throw new Error();
  $('app').hidden=false;locale();
  for(let k of ['logo','help','pause'])$(k).innerHTML=icon(k);
  $('gold').innerHTML=icon('coin');$('gem').innerHTML=icon('burst');$('rewind').innerHTML=icon('clock');updateSound();
  if(prior&&validRun(prior)){S=prior;startRoom()}else newRun();
  render();bind();if(!host.begin())return;
  if(S.offers)draft();else if(!stored('intro',false)||!host.canSave())intro();else queueFrame()
 }catch(e){host.fail()}
}
boot();

