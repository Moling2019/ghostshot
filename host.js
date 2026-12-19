'use strict';
// One ordered snapshot. A failed read must never be replaced by a fresh run.
const host=(function(){
 const root=document.documentElement,probe=document.getElementById('probe');
 const key='ghostshot.run.v1';
 let ready=false,failed=false,paused=false,sdk=null,version=0,mode='memory',data={},pending=null,writing=false,seq=0,bootTimer=null;
 let failure='',windowResize=null,lastMetrics='';
 function fail(){
  if(failed)return;
  failed=true;clearTimeout(bootTimer);
  document.getElementById('startup').hidden=false;document.getElementById('app').hidden=true;
  document.getElementById('cover').hidden=true;
  document.getElementById('loading').textContent='无法启动，请重试。 · Could not start. Please retry.';
  document.getElementById('retry').hidden=false;
 }
 document.getElementById('retry').addEventListener('click',function(){window.location.reload()});
 window.addEventListener('error',function(e){if(!ready&&(e.target instanceof HTMLScriptElement||e.message))fail()},true);
 bootTimer=setTimeout(fail,10000);
 function deadline(p,ms){
  return new Promise(function(resolve,reject){
   const timer=setTimeout(function(){reject(new Error('timeout'))},ms);
   Promise.resolve(p).then(function(x){clearTimeout(timer);resolve(x)},function(e){clearTimeout(timer);reject(e)})
  })
 }
 function build(value){
  const v=value&&value.miniToolEnv&&value.miniToolEnv.buildVersion;
  if((typeof v!=='number'&&typeof v!=='string')||!/^[1-9]\d{6,}$/.test(String(v))||!Number.isSafeInteger(Number(v)))return 0;
  return Math.floor(Number(v)/1000)
 }
 function layout(info){
  const style=getComputedStyle(probe);
  const px=x=>parseFloat(x)||0;
  const area=[px(style.paddingTop),px(style.paddingRight),px(style.paddingBottom),px(style.paddingLeft)];
  const edges=['top','right','bottom','left'];
  edges.forEach((k,i)=>{area[i]=Math.max(area[i],px(style.getPropertyValue('--safe-area-inset-'+k)))});
  const top=area[0];
  if(!info&&('xhs' in window||window.innerWidth<761))area[0]+=44;
  if(info){
   const safe=info.safeArea||{},button=info.menuButtons||{};
   const measure=x=>Number.isFinite(x)&&x>=0?x:0;
   area[0]=Math.max(top,measure(safe.top));
   area[1]=Math.max(area[1],safe.right?measure(info.windowWidth-safe.right):0);
   area[2]=Math.max(area[2],safe.bottom?measure(info.windowHeight-safe.bottom):0);
   area[3]=Math.max(area[3],measure(safe.left),measure((info.gestureArea||{}).right));
   const usable=r=>r&&measure(r.width)&&measure(r.height)&&measure(r.bottom);
   const buttons=version>=9550&&usable(button.capsule)?[button.capsule]:[button.me,button.back,button.share];
   let found=false;
   buttons.forEach(rect=>{if(usable(rect)){area[0]=Math.max(area[0],rect.bottom);found=true}});
   if(!found)area[0]+=44;
  }
  const stamp=area.join(',')+'x'+window.innerWidth+'x'+window.innerHeight;
  if(lastMetrics===stamp)return;
  lastMetrics=stamp;
  edges.forEach((k,i)=>root.style.setProperty('--in-'+k,Math.ceil(area[i])+'px'));
  if(windowResize)windowResize()
 }
 async function measure(){
  const req=++seq;let info;
  if(version>=9490&&sdk&&typeof sdk.getWindowInfo==='function'){
   try{info=await deadline(sdk.getWindowInfo(),450);if(!info||info.errMsg&&info.errMsg!=='getWindowInfo:ok')info=null}catch(e){info=null}
  }
  if(seq===req)layout(info)
 }
 async function init(){
  layout();
  const xhs=window.xhs;sdk=xhs&&xhs.miniTool;
  version=build(xhs&&xhs.launchOptions);
  if(!version&&sdk&&typeof sdk.getLaunchOptions==='function'){
   try{version=build(await deadline(sdk.getLaunchOptions(),600))}catch(e){version=0}
  }
  const sizing=measure();
  if(version>=9460&&sdk&&typeof sdk.getStorage==='function'&&typeof sdk.setStorage==='function'){
   try{
    const r=await deadline(sdk.getStorage({key}),1200);
    if(!r||(r.errMsg&&r.errMsg!=='getStorage:ok')||!(r.data===null||typeof r.data==='string'))throw new Error();
    if(r.data){
     const v=JSON.parse(r.data);
     if(!v||v.format!==1||!v.values||Array.isArray(v.values)||typeof v.values!=='object')throw new Error();
     data=v.values
    }
    mode='saved'
   }catch(e){mode='read';failure='read'}
  }
  await sizing
 }
 async function flush(){
  if(writing||mode!=='saved')return;
  writing=true;
  try{
   while(pending!==null){
    const s=pending;pending=null;
    if(s.length>250000)throw new Error();
    const result=await deadline(sdk.setStorage({key,data:s}),2400);
    if(!result||result.errMsg!=='setStorage:ok')throw new Error()
   }
  }catch(e){
   mode='write';failure='write';pending=null;
   if(ready&&typeof announce==='function')announce(warning(),5000)
  }finally{writing=false}
 }
 function store(k,v){
  if(mode!=='saved')return;
  try{
   data[k]=JSON.parse(JSON.stringify(v));pending=JSON.stringify({format:1,values:data});
   Promise.resolve().then(flush)
  }catch(e){mode='write';failure='write';if(ready)announce(warning(),5000)}
 }
 function warning(){
  return failure==='write'?T('Save failed. Progress is in memory only.','保存失败，当前进度仅本次有效。'):
   failure==='read'?T('Could not read save. Previous data left untouched. Playing in memory.','存档读取失败。保留旧存档，本次进度不会保存。'):
   T('Session only. Progress resets when you close.','仅本次有效，关闭后进度会重置。')
 }
 function begin(){
  if(failed)return false;
  ready=true;clearTimeout(bootTimer);document.getElementById('startup').hidden=true;return true
 }
 const result=init();
 return {result,begin,store,fail,measure,warning,stored:(k,v)=>Object.prototype.hasOwnProperty.call(data,k)?data[k]:v,
  canSave:()=>mode==='saved',failed:()=>failed,block:()=>{mode='read';failure='read';pending=null},
  observe:fn=>{windowResize=fn;window.addEventListener('resize',measure)}}
})();
