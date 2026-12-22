// Offline layout and interaction checks for trusted local HTML. Node built-ins only.
import {spawn} from 'node:child_process';
import {mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync} from 'node:fs';
import {basename, dirname, join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';
import {once} from 'node:events';

const [file,dest,chrome,planFile]=process.argv.slice(2);
if(!chrome) throw Error('node verify_views.mjs page.html NEW_DIRECTORY CHROME_PATH [steps.json]');
const url=pathToFileURL(realpathSync(file)).href;
const plan=planFile?JSON.parse(readFileSync(planFile,'utf8').replace(/^\uFEFF/,'')):{steps:[]};
const sizes=[[390,844,'phone'],[820,1024,'tablet'],[1366,768,'desktop'],[1920,1080,'wall']];
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
assert(Array.isArray(plan.steps)&&!plan.clock,'Use check_report.py for virtual clocks');
const allowed='click press select fill visible count shown text fits shot min max ready'.split(' ');
for(const s of plan.steps)for(const key of Object.keys(s))
  assert(allowed.includes(key),'Unsupported check: '+key);
const exe=realpathSync(chrome);
mkdirSync(resolve(dest));
const temp=realpathSync(tmpdir()), profile=mkdtempSync(join(temp,'pvr-views-'));
const proc=spawn(exe,['--headless=new','--user-data-dir='+profile,'--disable-background-networking',
  '--disable-extensions','--no-first-run','--disable-sync','--no-default-browser-check',
  '--remote-debugging-pipe','about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe'],windowsHide:true});
const exited=once(proc,'exit'),calls=new Map(),errors=[],tested=[];
let id=0,buffer='',session,loading,active='initial';
function fail(err){for(const c of calls.values())c.reject(err);calls.clear()}
proc.on('error',fail);proc.stdio[3].on('error',fail);
proc.on('exit',()=>fail(Error('Browser closed')));
proc.stdio[4].setEncoding('utf8').on('data',chunk=>{
  const parts=(buffer+chunk).split('\0');buffer=parts.pop();
  for(const raw of parts){
    const m=JSON.parse(raw),c=calls.get(m.id);
    if(c){calls.delete(m.id);m.error?c.reject(Error(m.error.message)):c.resolve(m.result);continue}
    if(!session||m.sessionId!==session)continue;
    if(m.method==='Page.loadEventFired')loading?.();
    if(m.method==='Runtime.exceptionThrown')errors.push(active+' JavaScript exception');
    if(m.method==='Network.requestWillBeSent'){
      const path=m.params.request.url.split('#')[0];
      if(path!==url&&!/^(data:|blob:|about:)/.test(path))errors.push(active+' external resource');
    }
  }
});
function send(method,params={},sid=session){
  return new Promise((res,rej)=>{
    const key=++id,t=setTimeout(()=>{calls.delete(key);rej(Error('Timeout '+method))},12000);
    calls.set(key,{resolve:x=>{clearTimeout(t);res(x)},reject:e=>{clearTimeout(t);rej(e)}});
    proc.stdio[3].write(JSON.stringify({id:key,method,params,sessionId:sid})+'\0');
  });
}
async function js(fn,...args){
  const expression='('+fn.toString()+')(...'+JSON.stringify(args)+')';
  const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description?.slice(0,220)||'Page evaluation failed');
  return r.result.value;
}
async function shot(name){
  assert(/^[a-z0-9_-]+$/i.test(name),'Invalid shot name');
  const {data}=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
  writeFileSync(join(dest,active+'-'+name+'.png'),Buffer.from(data,'base64'),{flag:'wx'});
}
const settled=()=>js(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
async function check(mode){
  const r=await js(()=>{
    const root=document.documentElement, ctl=document.getElementById('pv-view');
    const isVisible=e=>!!(e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
    const nav=[...document.querySelectorAll('header nav,[data-pv-nav]')].filter(isVisible);
    const content=document.querySelector('main,[data-pv-main]')||document.body;
    return {available:Math.round(root.getBoundingClientRect().width),layout:root.dataset.pvLayout,manual:ctl?.value,selector:isVisible(ctl),
      fits:root.scrollWidth<=innerWidth+2,nav:nav.every(n=>n.scrollWidth<=n.clientWidth+2),
      width:Math.round(document.body.getBoundingClientRect().width),
      content:Math.round(content.getBoundingClientRect().width),font:parseFloat(getComputedStyle(document.body).fontSize),
      state:[root.dataset.theme,...[...document.querySelectorAll('header [aria-current=page],header [aria-pressed=true],[data-pv-state]')].map(e=>e.value||e.textContent)]};
  });
  assert(r.selector&&r.layout===mode&&r.fits&&r.nav,JSON.stringify(r).slice(0,260));
  return r;
}
async function interact(s,touch){
  if(s.click){
    const pt=await js(async q=>{
      const el=document.querySelector(q);
      if(!el)throw Error('Missing '+q);
      el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
      await new Promise(requestAnimationFrame);
      const b=el.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2;
      if(el.disabled||!el.contains(document.elementFromPoint(x,y)))throw Error('Blocked '+q);
      return {x,y};
    },s.click);
    if(touch){
      await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt]});
      await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }else for(const type of ['mousePressed','mouseReleased'])
      await send('Input.dispatchMouseEvent',{type,...pt,button:'left',clickCount:1});
  }
  if(s.press)for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:s.press});
  if(s.select||s.fill)await js(s=>{
    for(const [q,v] of Object.entries(s.select||s.fill)){
      const el=document.querySelector(q);el.value=v;
      if(el.value!==String(v))throw Error('Rejected '+q);
      for(const type of ['input','change'])el.dispatchEvent(new Event(type,{bubbles:true}));
    }
  },s);
  await js(async s=>{
    const end=performance.now()+3000;
    do{
      await new Promise(requestAnimationFrame);
      const all=q=>[...document.querySelectorAll(q)];
      const seen=e=>!!(e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
      const matches=(m,f)=>Object.entries(m||{}).every(([q,v])=>f(all(q),v));
      if((!s.ready||seen(document.querySelector(s.ready)))&&(s.visible||[]).every(q=>seen(document.querySelector(q)))&&
        matches(s.count,(a,v)=>a.length===v)&&matches(s.shown,(a,v)=>a.filter(seen).length===v)&&
        matches(s.text,([e],vs)=>seen(e)&&vs.every(v=>e.innerText.replace(/\s+/g,' ').includes(v)))&&
        (s.fits||[]).every(q=>all(q).length&&all(q).every(e=>e.scrollWidth<=e.clientWidth+3&&e.scrollHeight<=e.clientHeight+3)))return true;
    }while(performance.now()<end);
    throw Error('Expectation not met');
  },s);
  if(s.shot)await shot(s.shot);
}
try{
  const target=(await send('Target.getTargets')).targetInfos.find(t=>t.type==='page');
  session=(await send('Target.attachToTarget',{targetId:target.targetId,flatten:true})).sessionId;
  for(const domain of ['Runtime','Page','Network'])await send(domain+'.enable');
  await send('Page.addScriptToEvaluateOnNewDocument',{source:'try { localStorage.clear(); sessionStorage.clear() } catch {}'});
  await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  for(const [width,height,mode] of sizes){
    active=mode;
    try{
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<=820});
      await send('Emulation.setTouchEmulationEnabled',{enabled:width<=820});
      let timer;
      const ready=new Promise((res,rej)=>{loading=res;timer=setTimeout(()=>rej(Error('Page load timeout')),9000)});
      try {await send('Page.navigate',{url});await ready} finally{clearTimeout(timer);loading=null}
      await js(()=>document.fonts.ready.then(()=>true));
      await settled();
      const before=await check(mode);
      assert(before.manual==='auto','Expected automatic layout');
      await shot('initial');
      let steps=0;
      for(const s of plan.steps){
        if(width<(s.min||0)||width>(s.max||Infinity))continue;
        steps++;
        try{await interact(s,width<=820);await check(mode)}
        catch(e){throw Error('step '+steps+' '+e.message)}
      }
      const state=(await check(mode)).state;
      for(const key of ['phone','tablet','desktop','wall','auto']){
        await js(k=>{const e=document.getElementById('pv-view');e.value=k;e.dispatchEvent(new Event('change',{bubbles:true}))},key);
        await settled();
        const after=await check(key==='auto'?mode:key);
        const expected=key==='auto'?Math.min(before.width+(after.available-before.available),after.available):Math.min(after.available,{phone:390,tablet:820,desktop:1366,wall:1920}[key]);
        assert(after.manual===key&&Math.abs(after.width-expected)<3,'Mode did not resize: '+key+' expected '+expected+' got '+after.width);
        assert(JSON.stringify(after.state)===JSON.stringify(state),'Lost selection or theme: '+key);
      }
      tested.push({mode,width,height,content:before.content,font:before.font,steps,manual:5});
    }catch(e){errors.push(mode+' '+e.message);await shot('error')}
  }
}finally{
  await send('Browser.close',{},null).catch(()=>proc.kill());
  await exited;
  if(dirname(profile)===temp&&basename(profile).startsWith('pvr-views-')&&realpathSync(profile)===profile)
    rmSync(profile,{recursive:true,force:true,maxRetries:4});
  if(tested.length!==4&&!errors.length)errors.push('Incomplete run');
  const result=JSON.stringify({tested,errors},null,2);
  writeFileSync(join(dest,'results.json'),result);
  console.log(result);
  if(errors.length)process.exitCode=1;
}
