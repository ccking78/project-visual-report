// Presentation-only controls. User text enters the DOM via textContent or Option.
const plan=JSON.parse(document.getElementById('pvt-plan').textContent);
const pages=plan.pages;
const item=(tag,cls='',text='')=>{
  const el=document.createElement(tag);
  el.className=cls;
  el.textContent=text;
  return el;
};
const $=name=>document.getElementById('pvt-'+name);
function set(name,text) {if($(name).textContent!==String(text)) $(name).textContent=text}
const time=seconds=>[Math.floor(seconds/60), Math.floor(seconds%60)].map(v=>String(v).padStart(2,'0')).join(':');
const fmt=seconds=>(seconds>0?'+':seconds<0?'−':'')+time(Math.abs(seconds));
const legacy=!document.querySelector('[data-pv-slide]');
const attr=legacy?'data-page':'data-pv-slide';
const buttonFor=i=>document.querySelector('['+attr+'="'+(legacy?i:i+1)+'"]');
function selected(){
  const nav=document.querySelector('['+attr+'][aria-current="page"]');
  return nav?Number(nav.getAttribute(attr))-(legacy?0:1):-1;
}
if(pages.some((_,i)=>!buttonFor(i)) || !pages[selected()]) throw Error('Check data-pv-slide and aria-current="page"');
const trigger=item('button');
trigger.id='pvt-open'; trigger.type='button';
trigger.setAttribute('aria-controls','pvt-box');
trigger.setAttribute('aria-expanded','false');
trigger.setAttribute('aria-label','演讲助手');
const slot=document.querySelector('[data-pv-talk-slot]') || document.querySelector('header .tools') || document.querySelector('#pv-view-bar');
if(slot) slot.append(trigger);
else {trigger.classList.add('pvt-float'); document.body.append(trigger)}
const box=item('div');
box.id='pvt-box';
box.setAttribute('role','region');
box.setAttribute('aria-label','演讲助手');
box.hidden=true;
box.innerHTML=`
  <div class="pvt-row"><b>演讲助手</b><span id="pvt-status"></span><button id="pvt-close" type="button">收起</button></div>
  <div class="pvt-row"><select id="pvt-route" aria-label="讲解路线"></select><span id="pvt-limit"></span></div>
  <div id="pvt-more"></div>
  <div class="pvt-clock"><div>已用<strong id="pvt-elapsed"></strong></div><div><span id="pvt-left-title">主讲剩余</span><strong id="pvt-left"></strong></div><div>本页用时<strong id="pvt-page"></strong></div></div>
  <div id="pvt-bars">
    <div class="pvt-meter">已讲内容<progress aria-label="已讲内容" id="pvt-content" max="100"></progress><span id="pvt-weight"></span></div>
    <div class="pvt-meter">主讲时间<progress aria-label="主讲时间" id="pvt-time" max="100"></progress><span id="pvt-percent"></span></div>
  </div>
  <div class="pvt-row pvt-ctrl"><button type="button" id="pvt-start">开始</button><button type="button" id="pvt-end">结束</button><button type="button" id="pvt-reset">重置</button><span id="pvt-pace"></span></div>
  <div id="pvt-suggest" hidden>
    <div id="pvt-advice"><b id="pvt-gap"></b><div id="pvt-list"></div>
      <div class="pvt-row"><button type="button" id="pvt-adopt">采用精简</button><button type="button" id="pvt-keep">维持原计划</button></div>
    </div><button id="pvt-undo" type="button" hidden>恢复计划与建议</button>
  </div>
  <div id="pvt-review" hidden><div id="pvt-rows"></div><b id="pvt-sum"></b><div id="pvt-lesson"></div></div>
  <div class="pvt-row"><b id="pvt-title"></b><span id="pvt-goal"></span></div>
  <details id="pvt-notes"><summary>本页讲解提示</summary>
    <div id="pvt-core"></div><div id="pvt-cue"></div><div id="pvt-short"></div><div id="pvt-bridge"></div>
  </details>
  <div class="pvt-row"><button id="pvt-done" type="button">标记已讲</button><button id="pvt-next" type="button"></button></div>
  <details><summary>讲解顺序与用时</summary><div id="pvt-outline"></div>
  <small>计时中离页会标为已讲，可点勾选项修正。暂停时可自由查阅。答疑单独预留，结束主讲后停止计时。</small></details>`;
document.body.append(box);
const routes=(plan.routes||[]).map(r=>({...r,steps:r.steps.map(([page,a,b,c,d,min])=>({
  i:page-1, sec:a+b+c+d, original:a+b+c+d, min
}))}));
routes.push({name:'自由浏览',total:0,reserve:0,qa:0,steps:pages.map((_,i)=>({i,sec:0,min:0,original:0}))});
const select=$('route');
routes.forEach((r,i)=>select.add(new Option(r.name+(r.total?' · '+time(r.total):''),String(i))));
select.hidden=routes.length===1;
let baseIndex=0;
const source=()=>routes[baseIndex];
const copy=r=>({...r,steps:r.steps.map(s=>({...s}))});
let route=copy(routes[0]), current=selected(), phase='ready', last=0, interval;
const ms=pages.map(()=>0), done=new Set();
let used=ms.slice(), total=0, gap=0;
function tick() {
  if(phase!=='running')return;
  const now=performance.now();
  ms[current]+=Math.max(0,now-last);
  last=now;
}
function account() {
  // Cumulative rounding preserves the displayed total across all pages.
  let sum=0;
  used=ms.map(v=>{const before=Math.floor(sum/1000);sum+=v;return Math.floor(sum/1000)-before});
  total=Math.floor(sum/1000);
}
const active=s=>!route.total || s.sec>0;
const pending=()=>route.steps.filter(s=>active(s)&&!done.has(s.i));
const state=()=>({route,done,used,total,phase,gap});
function change(r,custom=false) {
  if(phase!=='ready')return;
  if(custom) {
    if(select.options.length===routes.length)select.add(new Option('自定义','custom'));
    select.value='custom';
    select.options[select.selectedIndex].textContent='自定义 · '+time(r.total);
  } else {
    if(r.total)baseIndex=Number(select.value);
    if(select.options.length>routes.length)select.remove(routes.length);
    if($('fit-note'))set('fit-note','');
  }
  route=copy(r); done.clear();
  paint(true);
}
const updateExtras=typeof talkExtras==='function'?talkExtras({plan,pages,$,set,time,fmt,item,paint,change,source,state}):null;
function after(){
  const index=route.steps.findIndex(s=>s.i===current);
  const forward=route.steps.slice(index+1).find(s=>active(s)&&!done.has(s.i));
  return forward || (phase==='running'?pending().find(s=>s.i!==current):null);
}
function outline() {
  const host=$('outline');
  const rows=route.steps.filter(active);
  const ids=rows.map(s=>s.i).concat(pages.map((_,i)=>i).filter(i=>!rows.some(s=>s.i===i)));
  if(host.dataset.order!==ids.join(',')){
    host.dataset.order=ids.join(',');
    host.replaceChildren(...ids.map(i=>{
      const row=item('div','pvt-row');
      const check=item('input');
      check.type='checkbox'; check.setAttribute('aria-label',pages[i].title+'已讲');
      check.onchange=()=>{toggle(i)};
      const jump=item('button','',pages[i].title);
      jump.type='button';
      jump.onclick=()=>buttonFor(i).click();
      row.append(check,jump,item('span'));
      return row;
    }));
  }
  ids.forEach((i,k)=>{
    const row=host.children[k],step=rows.find(s=>s.i===i);
    row.firstChild.checked=done.has(i);
    row.firstChild.disabled=!step || phase==='ended';
    row.dataset.here=i===current;
    row.lastChild.textContent=!step?'备查':route.total?time(step.sec):'不限时';
  });
}
function toggle(i) {
  if(phase==='ended')return;
  if(done.has(i))done.delete(i);else done.add(i);
  paint(true);
}
function paint(full=false) {
  tick();account();
  const r=route, budget=r.total-r.qa, remaining=budget-total;
  const step=r.steps.find(s=>s.i===current&&active(s)), goal=step?.sec || 0;
  const p=pages[current],elapsed=used[current];
  const rest=pending().reduce((sum,s)=>sum+Math.max(0,s.sec-used[s.i]),0);
  gap=r.total?Math.max(0,rest-remaining):0;
  const running=phase==='running', idle=phase==='ready', ended=phase==='ended';
  const over=r.total && (remaining<0 || goal && elapsed>goal);
  const warn=r.total && (gap>0 || remaining<=r.reserve || goal && elapsed>=goal*.85);
  trigger.dataset.level=box.dataset.level=over?'late':warn?'near':'ok';
  const summary=!r.total?'不限时':step?time(goal):'备查';
  const badge=idle?summary:time(elapsed)+(goal?'/'+time(goal):'');
  set('open',(running?'本页 ':idle?'演讲 ':ended?'已结束 ':'暂停 ')+badge);
  trigger.title='演讲助手 · '+(r.total?(remaining<0?'已超时 ':'主讲剩余 ')+time(Math.abs(remaining)):'自由浏览');
  if(box.hidden && !full)return;
  const states={ready:'未开始',running:'计时中',paused:'已暂停',ended:'已结束'};
  set('status',states[phase]);
  set('limit',r.total?'答疑 '+time(r.qa)+' · 机动 '+time(r.reserve):'自由浏览 · 不限时');
  set('elapsed',time(total));
  set('left-title',r.total&&remaining<0?'主讲超时':'主讲剩余');
  set('left',r.total?time(Math.abs(remaining)):'—');
  set('page',time(elapsed));
  set('goal',step?(r.total?'建议 '+summary:'不限时'):'备查');
  set('pace',!r.total?'不限时':remaining<0?'总时长超出':gap>0?'预计超出 '+time(gap):over?'本页超时':warn?'接近预算':'进度正常');
  $('bars').hidden=!r.total;
  if(r.total){
    const weight=r.steps.reduce((sum,s)=>sum+s.sec,0);
    const covered=r.steps.reduce((n,s)=>n+(done.has(s.i)?s.sec:0),0);
    const a=weight?Math.round(100*covered/weight):0,b=Math.floor(100*total/budget);
    $('content').value=a; $('time').value=Math.min(100,b);
    set('weight',a+'%'); set('percent',b+'%');
  }
  select.disabled=!idle;
  $('more').hidden=!idle || !r.total;
  $('start').disabled=ended;
  $('end').disabled=idle||ended;
  $('reset').disabled=idle&&!done.size&&!route.dismiss;
  const atStart=idle && r.total && current!==r.steps[0].i;
  set('start',running?'暂停':idle?(atStart?'从首项开始':'开始'):ended?'已结束':'继续');
  set('title',(current+1)+' · '+p.title);
  const shorter=step && r.total && goal<Math.max(...routes.map(x=>x.steps.find(s=>s.i===current)?.original||0));
  set('core',shorter?'短讲　'+p.short:'要点　'+p.core);
  set('cue',shorter?'操作　'+(p.quickCue || '直接指向本页结论与限制，省略展开。'):'操作　'+p.cue);
  $('short').hidden=shorter||p.short===p.core;
  set('short','精简　'+p.short);
  const next=after();
  set('bridge','衔接　'+(next&&next.i===current+1?p.bridge:next?'接下来讲「'+pages[next.i].title+'」':'回顾结论与适用范围。'));
  set('done',done.has(current)?'改为未讲':'标记已讲');
  $('done').disabled=!step||ended;
  $('next').disabled=!next;
  set('next',next?'去讲 '+pages[next.i].title+' →':'已是最后一项');
  if(full)outline();
  if(updateExtras)updateExtras();
}
function move(){
  const i=selected();
  if(!pages[i]||i===current)return;
  tick();
  if(phase==='running' && ms[current]>0 && route.steps.some(s=>s.i===current&&active(s)))done.add(current);
  current=i;
  paint(true);
}
for(let i=0;i<pages.length;i++) {
  new MutationObserver(move).observe(buttonFor(i),{attributes:true,attributeFilter:['aria-current']});
}
select.onchange=()=>change(routes[Number(select.value)]);
$('start').onclick=()=>{
  if(phase==='ended')return;
  if(phase==='ready' && route.total && current!==route.steps[0].i) {
    buttonFor(route.steps[0].i).click();
    move();
    if(current!==route.steps[0].i)return;
  }
  if(phase==='running'){tick();phase='paused';clearInterval(interval)}
  else {phase='running';last=performance.now();interval=setInterval(()=>paint(),250)}
  paint(true);
};
$('end').onclick=()=>{
  tick();
  if(ms[current]>0)done.add(current);
  phase='ended';clearInterval(interval);paint(true);
};
$('reset').onclick=()=>{
  clearInterval(interval);phase='ready';done.clear();ms.fill(0);
  route.dismiss=false;
  for(const s of route.steps)s.sec=s.original;
  $('review').hidden=true; $('rows').replaceChildren();set('sum','');set('lesson','');
  paint(true);
};
$('done').onclick=()=>toggle(current);
$('next').onclick=()=>{const s=after();if(s)buttonFor(s.i).click()};
function show(open) {
  box.hidden=!open;
  trigger.setAttribute('aria-expanded',String(open));
  if(open) {paint(true);$('close').focus({preventScroll:true})}
  else trigger.focus({preventScroll:true});
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && !box.hidden && !document.querySelector('dialog[open]')) {
    e.stopPropagation();show(false);
  }
},true);
trigger.onclick=()=>show(box.hidden);
$('close').onclick=()=>show(false);
for(const host of [trigger,box]) {
  for(const event of ['click','pointerdown','touchstart','touchend','keydown'])host.addEventListener(event,e=>{
    if(event==='keydown') {
      if(e.key==='Escape'&&!box.hidden)show(false);
      else if(host===trigger || (['ArrowLeft','ArrowRight'].includes(e.key)&&!e.target.closest('select,input')))return;
    }
    e.stopPropagation();
  });
}
document.addEventListener('visibilitychange',()=>paint(true));
paint(true);
