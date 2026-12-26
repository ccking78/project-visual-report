'use strict';
const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s));
const project=JSON.parse($('#project').textContent);
const {pages,scenes,sources}=project, main=$('main');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const seq=(list,fn)=>list.map(fn).join(''), num=n=>String(n).padStart(2,'0');
const byId=id=>scenes.find(s=>s.id===id), current=()=>pages[index];
let index=0, scene=pages.find(p=>p.type==='map')?.initial||scenes[0].id;
let explore=project.mode==='explore', why=false, role='', example=0, step=0, timer=0;
const flag=(pressed)=>`aria-pressed="${!!pressed}"`;
const matches=o=>(o.scenes||[o.scene]).includes(scene);
const goals=s=>[s.goal,...(s.otherGoals||[])];
const badge=o=>o.status?`<span class="badge" data-status="${esc(o.status)}">${esc(o.status)}</span>`:'';
const refs=o=>o.refs?.length?`<button class="refs" data-refs="${esc(o.refs.join(','))}">查依据 ↗</button>`:'';
const stamp=o=>`<div class="stamp">${badge(o)}${refs(o)}</div>`;
const titleOf=o=>o.name||o.title;
$('#brand').textContent=project.name;
$('#label').textContent=project.label;
$('nav').innerHTML=seq(pages,(p,i)=>`<button data-page="${i}"><span>${num(i+1)}</span> ${esc(p.label)}</button>`);
function popup(title,body){
  $('#dialogTitle').textContent=title;
  $('#detail').innerHTML=body;
  if(!$('dialog').open)$('dialog').showModal();
  $('dialog').scrollTop=0;
}
function showRefs(ids){
  popup('依据与口径',`<small>${esc(project.scope)}</small>`+seq(ids,(id,i)=>`<article><b>${num(i+1)}</b><p>${esc(sources[id])}</p></article>`));
}
function jumpButtons(){
  return seq(pages,(p,i)=>['value','architecture','data','loop'].includes(p.type)?
    `<button class="jump" data-jump="${i}">${esc(p.label)} ↗</button>`:'');
}
function drawTrail(){
  $('#view').textContent=explore?'按页讲解':'场景探索';
  $('#view').title=explore?'退出联动，恢复整页内容':'跟随选中的场景跨页查看';
  $('#trail').hidden=!explore;
  $('#trail').innerHTML=explore?`<b>跟随场景</b>${seq(scenes,s=>`<button data-select="${s.id}" ${flag(s.id===scene)}>${esc(s.name)}</button>`)}<span class="space"></span><span class="goal">${esc(goals(byId(scene)).join(" · "))}</span>${stamp(byId(scene))}`:'';
}
function drawer(){
  const s=byId(scene);
  return `<div class="tabs"><button data-tab="why" ${flag(why)}>业务痛点</button><button data-tab="scene" ${flag(!why)}>场景详情</button></div>
    <div class="inside"><h2>${esc(s.name)}</h2>${stamp(s)}
    ${why?`<h4>卡在哪里</h4><p>${esc(s.pain)}</p><h4>想改变什么</h4><p>${esc(goals(s).join(" · "))}</p>`:
          `<h4>角色与触发</h4><p>${esc(s.actor)}</p><h4>如何处理</h4><p>${esc(s.action)}</p>`}
    <h4>边界与例外</h4><p>${esc(s.boundary)}</p>
    <h4>沿此场景查看</h4><div class="jumps">${jumpButtons()||refs(s)}</div></div>`;
}
const bands=[['goal','业务目标','想改变什么'],['name','业务场景','关键动作'],['rules','判断与规则','如何做决定'],['data','数据对象','需要哪些事实'],['systems','系统与入口','在哪里完成'],['guards','控制与保障','例外如何处理']];
function mapHTML(){
  const rows=seq(bands,([key,label,sub],level)=>{
    const chips=new Map();
    for(const s of scenes)for(const text of (key==="goal"?goals(s):[].concat(s[key]))){
      if(!chips.has(text))chips.set(text,[]);
      chips.get(text).push(s.id);
    }
    return `<div class="band c${level}"><div class="bandTitle"><b>${label}</b><small>${sub}</small></div><div class="chips">${seq([...chips],([text,ids])=>
      `<button class="node" data-ids="${ids.join(',')}" ${flag(ids.includes(scene))}>${esc(text)}</button>`)}</div></div>`;
  });
  return `<div class="blueprint"><div class="map panel"><svg class="links" aria-hidden="true"></svg>${rows}</div><aside class="panel">${drawer()}</aside></div>`;
}
function curves(){
  const svg=$('.links');
  if(!svg)return;
  svg.replaceChildren();
  const area=svg.getBoundingClientRect();
  if(!area.width)return;
  svg.setAttribute('viewBox','0 0 '+area.width+' '+area.height);
  const bands=all('.band');
  const rows=bands.map(r=>Array.from(r.querySelectorAll('[aria-pressed=true]'),b=>b.getBoundingClientRect()));
  for(let i=1;i<rows.length;i++){
    const top=rows[i-1],bottom=rows[i];
    const wrapped=r=>{
      const boxes=Array.from(r.querySelectorAll('.node'),b=>b.getBoundingClientRect());
      return Math.max(...boxes.map(b=>b.top))>=Math.min(...boxes.map(b=>b.bottom))
    };
    if((window.ProjectViewport?.width??innerWidth)<=640||wrapped(bands[i-1])||wrapped(bands[i])){
      // On stacked chips draw a link between layers, away from text and unrelated chips.
      const above=bands[i-1].getBoundingClientRect(),below=bands[i].getBoundingClientRect();
      const x=area.width/2,y=above.bottom-area.y,v=below.top-area.y;
      const path=document.createElementNS('http://www.w3.org/2000/svg','path');
      path.setAttribute('d','M'+x+' '+y+' V'+v+' M'+(x-4)+' '+((y+v)/2-2)+' l4 4 4 -4');
      path.style.stroke=['var(--gold)','var(--purple)','var(--teal)','var(--teal)','var(--green)'][i-1];
      svg.append(path);
      continue;
    }
    // Every chip is associated with this scene. Never infer pairwise dependencies.
    const pivot=(Math.max(...top.map(t=>t.bottom))+Math.min(...bottom.map(t=>t.top)))/2-area.y;
    const mid=top.concat(bottom).reduce((sum,r)=>sum+r.x+r.width/2-area.x,0)/(top.length+bottom.length);
    for(const [items,above] of [[top,true],[bottom,false]]){
      for(const box of items){
        const x=box.x+box.width/2-area.x,y=(above?box.bottom:box.top)-area.y;
        const path=document.createElementNS('http://www.w3.org/2000/svg','path');
        path.setAttribute('d',`M${x} ${y} C${x} ${pivot} ${mid} ${(y+pivot)/2} ${mid} ${pivot}`);
        path.style.stroke=['var(--gold)','var(--purple)','var(--teal)','var(--teal)','var(--green)'][i-1];
        svg.append(path);
      }
    }
  }
}
function pickNode(el){
  const ids=el.dataset.ids.split(',');
  scene=ids[(ids.indexOf(scene)+1)%ids.length];
  why=false;
  drawTrail();
  all('.node').forEach(b=>b.setAttribute('aria-pressed',b.dataset.ids.split(',').includes(scene)));
  $('aside').innerHTML=drawer();
  curves();
  if((window.ProjectViewport?.width??innerWidth)<=960)$('aside').scrollIntoView({block:'nearest'});
}
const blank=()=>`<div class="panel blank">${esc(byId(scene).name)}在本页没有对应材料。<button data-all>查看整页</button></div>`;
function valueHTML(p){
  const rows=p.rows;
  if(!rows.length)return blank();
  const roles=[...new Set(rows.map(r=>r.role))];
  const cards=seq(roles,(r,i)=>`<button class="role panel c${[5,3,2,0][i%4]}" data-role="${i}" ${flag(role===r)}>
    <strong>${esc(r)} <span>↗</span></strong>${seq(rows.filter(o=>o.role===r),o=>`<div><b>${esc(o.feature)}</b><span>${esc(o.pain)}</span></div>`)}</button>`);
  let table=seq(rows,o=>`<div class="record ${role?(role===o.role?"spot":""):explore&&matches(o)?"spot":""}"><div><small>${esc(o.role)} · ${esc(byId(o.scene).name)}</small><b>${esc(byId(o.scene).goal)}</b></div>
      <div>${esc(o.feature)}</div><div><em>${esc(o.metric)}</em><small>${esc(o.note)}</small></div>${stamp(o)}</div>`);
  return `<div class="value"><div class="cards roles">${cards}</div><div class="panel ledger"><div class="bar"><h3>目标与结果</h3><button data-reset>${explore?'显示全部场景':'显示全部角色'}</button></div><div class="record columns"><span>角色与业务目标</span><span>对应功能</span><span>结果与口径</span><span>证据状态</span></div>${table}</div></div>`;
}
function architectureHTML(p){

  return `<div class="layers">${seq(p.layers,(l,i)=>`<div class="layer c${[3,0,2,5,1,4][i%6]}"><div class="bandTitle"><b>${esc(l.name)}</b><small>${esc(l.sub)}</small></div>
    <div class="modules">${seq(l.items,(m,j)=>`<button data-module="${i},${j}" class="module ${explore?(matches(m)?'lit':'dim'):''}"><b>${esc(m.title)}</b><small>${esc(m.text)}</small></button>`)}</div></div>`)}</div>`;
}
function moduleDetail(pair){
  const [i,j]=pair.split(',').map(Number),p=current(),m=p.layers[i].items[j];
  popup(m.title,`<p>${esc(m.text)}</p>${stamp(m.refs?m:p)}<h4>关联场景</h4>${seq(m.scenes,id=>`<article><button data-open="${id}">${esc(byId(id).name)} ↗</button><p>${esc(byId(id).action)}</p></article>`)}`);
}
function dataHTML(p){
  if(p.model)return '<section id="pvdHost"></section>';
  const lanes=p.lanes;
  if(!lanes.length)return blank();
  const sections=[['source','数据源与粒度'],['align','清洗与对齐'],['output','输出与更新'],['check','核验方式']];
  return `<div class="cards lanes">${seq(lanes,o=>`<section class="panel lane ${explore&&matches(o)?"spot":""}"><h2>${esc(o.title)}</h2>
    ${seq(sections,([key,label])=>`<div class="datum"><b>${label}</b><p>${esc(o[key])}</p></div>`)}${stamp(o)}</section>`)}</div>`;
}
function cases(){return current().cases}
function loopHTML(){
  const list=cases();
  if(!list.length)return blank();
  const c=list[example];
  return `<div class="trace"><div class="bar cases">${seq(list,(o,i)=>`<button class="${explore&&matches(o)?'spot':''}" data-case="${i}" ${flag(example===i)}>${esc(o.title)}</button>`)}<span class="space"></span><button id="play" class="accent">▶ 逐步演示</button></div>
   <div class="cards steps">${seq(c.steps,(s,i)=>`<button class="step c${[3,5,0,2,4][i%5]}" data-step="${i}" ${flag(i===step)}><small>STEP ${num(i+1)}${explore&&s.scenes&&matches(s)?' · 当前场景':''}</small><strong>${esc(s.title)}</strong><span>${esc(s.who)}</span><b>${esc(s.state)}</b></button>`)}</div>
   <section class="panel traceDetail"><div class="bar"><h2 id="traceTitle"></h2>${stamp(c)}</div><p id="explain" aria-live="polite"></p><div id="change"></div></section></div>`;
}
function highlight(){
  if(!$('#play'))return;
  const c=cases()[example],s=c.steps[step];
  all('.step').forEach((el,i)=>el.setAttribute('aria-pressed',i===step));
  $('#traceTitle').textContent=s.who+' · '+s.title;
  $('#explain').textContent=s.text;
  $('#change').textContent=(step?c.steps[step-1].state+' → ':'')+s.state;
  $('#play').textContent=timer?'Ⅱ 暂停':step===c.steps.length-1?'↻ 重新播放':step?'▶ 继续':'▶ 逐步演示';
}
function stop(){
  if(timer){clearInterval(timer);timer=0;highlight()}
}
function play(){
  if(timer){stop();$('#play').textContent='▶ 继续';return}
  const last=cases()[example].steps.length-1;
  if(step===last)step=0;
  timer=setInterval(()=>{step++;if(step===last)stop();else highlight()},3300);
  highlight();
}
function storyHTML(p){
  const cards=p.cards;
  if(!cards.length)return blank();
  return `<div class="cards stories">${seq(cards,(o,i)=>`<section class="panel story c${i%6} ${explore&&matches(o)?'spot':''}"><em>${num(i+1)}</em><h2>${esc(o.title)}</h2><p>${esc(o.text)}</p>${stamp(o)}</section>`)}</div>`;
}
const renderers={map:mapHTML,value:valueHTML,architecture:architectureHTML,data:dataHTML,loop:loopHTML,story:storyHTML};
const resize=new ResizeObserver(curves);
function render(reset=true){
  resize.disconnect();
  const p=current(), n=pages.length;
  drawTrail();
  all('[data-page]').forEach((b,i)=>{if(i===index)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
  main.innerHTML=`<div class="heading"><div><div class="eyebrow">${num(index+1)} · ${esc(p.label)}　<span>${esc(p.caption)}</span></div><h1>${esc(p.title)}<span>${esc(p.focus)}</span></h1></div>
    <div class="meta"><b>${esc(project.scope)}</b>${p.seconds&&!explore&&!document.getElementById('pvt-style')?`<span>约 ${p.seconds} 秒</span>`:''}${badge(p)}${refs(p)}</div></div>
    ${renderers[p.type](p)}${p.conclusion?`<p class="conclusion">${esc(p.conclusion)}</p>`:''}`;
  if($('.map')){resize.observe($('.map'));requestAnimationFrame(curves)}
  if(p.type==='data'&&p.model)ProjectDimensions.mount($('#pvdHost'),p.model,explore?scene:null);
  if(p.type==='loop')highlight();
  $('#prev').disabled=index===0;
  $('#next').disabled=index===n-1;
  $('#counter').textContent=num(index+1)+' / '+num(n);
  $('.progress i').style.width=(index+1)/n*100+'%';
  if(reset){window.scrollTo(0,0);main.scrollTop=0;main.focus({preventScroll:true})}
}
function go(i,linked=explore){
  if(i<0||i>=pages.length)return;
  stop(); index=i;explore=linked;step=0;role='';why=false;example=0;
  if(explore&&current().type==='loop'){
    example=Math.max(0,cases().findIndex(matches));
  }
  render();
}
function theme(){
  const light=document.documentElement.dataset.theme==='light';
  document.documentElement.dataset.theme=light?'dark':'light';
  $('#theme').textContent=light?'☀ 浅色':'☾ 深色';
}
$('#theme').textContent='☀ 浅色';
async function fullscreen(){
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{popup('浏览器未允许全屏','<p>仍可直接翻页、查看场景和切换主题。</p>')}
}
document.addEventListener('fullscreenchange',()=>{$('#screen').textContent=document.fullscreenElement?'退出全屏':'⛶ 全屏'});
$('#screen').hidden=!document.fullscreenEnabled;
function device(){
  if(!window.ProjectViewport)$('#device').textContent=innerWidth<=640?'手机':innerWidth<=1100?'平板':innerWidth>=1800?'大屏':'电脑';
  curves();
}
window.addEventListener('resize',device);
window.addEventListener('pv:layout',curves);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const d=b.dataset;
  if(b.id==='play')return play();
  if(b.id==='prev')return go(index-1);
  if(b.id==='next')return go(index+1);
  if(b.id==='view')return go(index,!explore);
  if(b.id==='theme')return theme();
  if(b.id==='screen')return fullscreen();
  if(b.id==='close')return $('dialog').close();
  if(b.id==='hint'){stop();return popup('讲解提示 · '+current().label,`<p>${esc(current().tip)}</p>`)}
  if('refs'in d){stop();return showRefs(d.refs.split(','))}
  if('module'in d)return moduleDetail(d.module);
  if('page'in d)return go(+d.page);
  if('jump'in d)return go(+d.jump,true);
  if('select'in d){stop();scene=d.select;return go(index,true)}
  if('open'in d){$('dialog').close();scene=d.open;const k=pages.findIndex(p=>p.type==='map');return go(k<0?index:k,true)}
  if('ids'in d)return pickNode(b);
  if('tab'in d){why=d.tab==='why';$('aside').innerHTML=drawer();$('aside [aria-pressed=true]').focus({preventScroll:true});return}
  if('all'in d||'reset'in d)return go(index,false);
  if('role'in d){
    const r=[...new Set(current().rows.map(o=>o.role))][+d.role];
    role=role===r?'':r;render(false);
    $('[data-role="'+d.role+'"]').focus({preventScroll:true});
    if((window.ProjectViewport?.width??innerWidth)<=640)$('.ledger').scrollIntoView({block:'nearest'});return;
  }
  if('case'in d){stop();example=+d.case;step=0;render(false);$('[data-case="'+example+'"]').focus({preventScroll:true});return}
  if('step'in d){stop();step=+d.step;highlight();if((window.ProjectViewport?.width??innerWidth)<=640)$('.traceDetail').scrollIntoView({block:'nearest'})}
});
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing||$('dialog').open)return;
  const key=e.key.toLowerCase();
  if(key===' '&&e.target.closest('button'))return;
  if([' ','arrowright','arrowleft'].includes(key)){e.preventDefault();go(index+(key==='arrowleft'?-1:1))}
  else if(key==='t')theme();
  else if(key==='f')fullscreen();
  else if(/^[1-9]$/.test(key))go(+key-1);
  else if(key==='0')go(9);
});
let start=null;
main.addEventListener('touchstart',e=>{start=e.touches.length===1&&!e.target.closest('button')?e.touches[0]:null},{passive:true});
main.addEventListener('touchcancel',()=>start=null);
main.addEventListener('touchend',e=>{
  if(!start||!e.changedTouches.length)return;
  const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;start=null;
  if(Math.abs(dx)>65&&Math.abs(dx)>1.8*Math.abs(dy))go(index+(dx<0?1:-1));
},{passive:true});
device();go(0);
