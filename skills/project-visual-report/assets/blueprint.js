/* Shared blueprint. A single semantic model feeds the canvas, reading pane and evidence table. */
(()=>{
'use strict';
const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s));
const root=document.documentElement, data=JSON.parse($('#blueprint').textContent), layers=data.layers;
const board=$('#board'), wire=$('#wires'), pane=$('#detail'), compact=$('#compact');
const scenes=layers[1].nodes, lookup=new Map(layers.flatMap((layer,n)=>layer.nodes.map(node=>[node.id,{...node,n}])));
const pict={
 goal:'M21 12a9 9 0 1 1-9-9M17 12a5 5 0 1 1-5-5M12 12 21 3M17 3v4h4',
 scene:'M3 5h5v5H3zM16 14h5v5h-5zM8 7.5h8q3 0 3 3M16 16.5H8q-3 0-3-3M11 4.5l3 3-3 3',
 decision:'M9 18H7a4 4 0 0 1-2-7 4 4 0 0 1 2-6 3 3 0 0 1 5 0 3 3 0 0 1 5 0 4 4 0 0 1 2 6 4 4 0 0 1-2 7h-2M12 5v15m-5-9h2l3 3m5-4h-2l-3 3M8 20h8',
 data:'M4 6c0-4 16-4 16 0S4 10 4 6m0 0v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0',
 system:'M3 4h18v13H3zM8 21h8m-4 0v-4M7 12l3-3 3 3 4-5',
 guard:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8.5 11.5l2.5 2.5 4.5-5',
 inbox:'M5 3h14v18l-3-2-4 2-4-2-3 2zM9 7h6m-6 4h6m-6 4h3',
 pulse:'M3 4v16h18M6 15l4-5 3 2 5-7M15 5h4v4',
 stack:'M4 5h4m4 0h8M4 12h10m4 0h2M4 19h3m4 0h9M10 3v4m6 3v4m-7 3v4',
 check:'M9 4H5v17h14V4h-4M9 2h6v5H9zM8 13l3 3 5-6',
 users:'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0m-12 12c0-8 16-8 16 0M17 5q5 3 0 6m2 4q3 1 3 5',
 query:'M18 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6M8 9h6m-6 3h3',
 box:'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 6v6l4 2',
 switch:'M4 7h16l-4-4m4 14H4l4 4M20 7l-4 4M4 17l4-4',
 auto:'M3 4h13v11H3zM6 19h7m-3-4v4M18 9h4v11h-4z',
 phone:'M7 2h10v20H7zM11 19h2',tablet:'M5 2h14v20H5zM11 19h2',
 desktop:'M2 4h20v13H2zM8 21h8m-4-4v4',wall:'M2 3h20v15H2zM7 21l2-3m8 3-2-3',
 sun:'M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
 moon:'M20.5 15A9 9 0 0 1 9 3.5a9 9 0 1 0 11.5 11.5Z',
 full:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5',
 shrink:'M8 3v5H3m18 0h-5V3M3 16h5v5m8 0v-5h5',
 close:'M6 6l12 12M18 6 6 18',left:'M20 12H4m7-7-7 7 7 7',right:'M4 12h16m-7-7 7 7-7 7',
 reset:'M3 5v6h6M3 11a9 9 0 1 1 2 7',back:'M9 5 3 11l6 6M3 11h12q6 0 6 5v3',
 evidence:'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6m-6 4h4',
 pointer:'M6 12V7a2 2 0 0 1 4 0v5-8a2 2 0 1 1 4 0v8-5a2 2 0 0 1 4 0v6-3a2 2 0 0 1 4 0v4c0 5-3 8-8 8h-2c-3 0-5-2-7-5l-3-4a2 2 0 0 1 3-2l1 1',
 arrow:'M9 6l6 6-6 6', tick:'M5 12l5 5L20 7',link:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2'
};
pict.flow=pict.scene;pict.shield=pict.guard;
const svgNS='http://www.w3.org/2000/svg';
function icon(name){
 const svg=document.createElementNS(svgNS,'svg'),path=document.createElementNS(svgNS,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('class','bp-icon');
 path.setAttribute('d',pict[name]);svg.append(path);return svg;
}
function el(tag,cl='',v=''){
 const x=document.createElement(tag);if(cl)x.className=cl;if(v!==''&&v!=null)x.textContent=v;return x;
}
function btn(name,kind,handler,cls=''){
 const b=el('button',cls);b.type='button';b.setAttribute('aria-label',name);
 if(kind)b.append(icon(kind));if(name)b.append(el('span','',name));b.onclick=handler;return b;
}
function wireButton(id,name,kind,handler,after=false){
 const b=$(id),text=el('span','',name);
 b.replaceChildren(...(after?[text,icon(kind)]:[icon(kind),text]));
 b.setAttribute('aria-label',name);b.onclick=handler;
}
const num=n=>String(n).padStart(2,'0');
const sceneKeys=scenes.map(n=>n.id);
const memberships=new Map();
const focus=new Map();
for(const key of sceneKeys){
 const set=new Set(data.scenes[key].edges.flatMap(e=>e.slice(0,2)));
 focus.set(key,set);
 for(const n of set){if(!memberships.has(n))memberships.set(n,[]); memberships.get(n).push(key)}
}
let deck=null;
const begin=()=>({scene:data.default,tab:'detail',node:null,...(deck?.initial()||{})});
let state=begin(), history=[], mode='desktop', frame=0;
const nodeViews=new Map();
const rowViews=[];
function tile(node,level,index){
 const b=el('button','bp-node');b.type='button';b.dataset.node=node.id;
 b.setAttribute('aria-controls','detail');
 b.title=node.note;
 const label=el('span','bp-label',node.label);
 if(level===0){
  const val=el('strong','bp-value',node.value);val.append(el('small','',node.unit));
  b.append(label,val);
 }else if(level===1){
  const meta=el('span','bp-node-top');
  meta.append(icon(node.icon),el('span','',node.tag));
  b.append(meta,label);
  b.setAttribute('aria-label',num(index+1)+' '+node.label+'，'+node.tag);
 }else b.append(label);
 b.onclick=()=>choose(node.id,true);
 nodeViews.set(node.id,b);
 return b;
}
function makeLayer(layer,i){
 const row=el('div','bp-layer bp-'+layer.kind);
 row.dataset.layer=layer.kind;
 if(layer.weights)row.style.setProperty('--cols',layer.weights.map(x=>'minmax(0,'+x+'fr)').join(' '));
 const heading=el('div','bp-row-title'), head=el('h2','',layer.name);
 heading.append(icon(layer.kind),head,el('span','',layer.hint));
 const cells=el('div','bp-cells');
 row.style.setProperty('--count',layer.nodes.length);
 if(i===2){
   const len=layer.nodes.length/3;
   layer.groups.forEach((title,gi)=>{
     const g=el('div','bp-group'), cap=el('div','bp-group-cap');
     cap.append(el('b','','R'+(gi+1)),el('span','',title));
     const parts=el('div','bp-group-nodes');
     layer.nodes.slice(gi*len,(gi+1)*len).forEach((n,j)=>parts.append(tile(n,i,j)));
     g.append(cap,parts);cells.append(g);
   });
 }else layer.nodes.forEach((n,j)=>cells.append(tile(n,i,j)));
 row.append(heading,cells);board.append(row);rowViews.push(row);
}
layers.forEach(makeLayer);
const intro={brand:data.brand,byline:data.byline,home:data.topic,scope:data.scope,title1:data.title[0],title2:data.title[1]};
for(const [id,text] of Object.entries(intro))$('#'+id).textContent=text;
$('#home').prepend(icon('scene'));
const devices={auto:'自动',phone:'手机',tablet:'平板',desktop:'电脑',wall:'大屏'};
function device(k){
 const native=$('#pv-view'); if(!native)return;
 native.value=k;native.dispatchEvent(new Event('change',{bubbles:true}));
}
for(const [id,name] of Object.entries(devices)){
 const b=btn(name,id,()=>device(id));b.dataset.device=id;$('#devices').append(b);
}
function initButtons(){
 const light=root.dataset.theme==='light';
 wireButton('#theme',light?'深色':'浅色',light?'moon':'sun',()=>{
   root.dataset.theme=light?'dark':'light';initButtons();
 });
 const fs=!!document.fullscreenElement;
 wireButton('#full',fs?'退出':'全屏',fs?'shrink':'full',async()=>{
   try{if(fs)await document.exitFullscreen();else await root.requestFullscreen()}
   catch {$('#notice').textContent='浏览器未允许全屏，请使用系统全屏。';$('#full').title=$('#notice').textContent;}
 });
 $('#full').hidden=!document.fullscreenEnabled;
}
initButtons();document.addEventListener('fullscreenchange',initButtons);
function step(delta){
 if(deck){deck.pageStep(delta);return}
 const i=sceneKeys.indexOf(state.scene);
 choose(sceneKeys[(i+delta+scenes.length)%scenes.length],false);
 if(mode==='phone'||mode==='tablet')rowViews[1].scrollIntoView({block:'nearest'});
}
function reset(){
 history=[];state=begin();render(true);
 if(deck||mode==='phone'||mode==='tablet') window.scrollTo({top:0,behavior:'instant'});
}
wireButton('#prev','上一场景','left',()=>step(-1));
wireButton('#next','下一场景','right',()=>step(1),true);
wireButton('#back','返回','back',back);
wireButton('#restore','复原','reset',reset);
wireButton('#close','关闭','close',()=>$('#proof').close());
$('#home').onclick=()=>{
 if(data.core?.report){update({...begin(),page:'blueprint'});window.scrollTo({top:0,behavior:'instant'})}
 else reset();
};
$('#tips').append(icon('pointer'),el('span','','点选节点查看关联'),el('i'),el('span','','←  →  切换场景'));
function update(patch,replace=false) {
 const next=deck?deck.resolve(state,patch):{...state,...patch};
 if(Object.keys(next).every(k=>next[k]===state[k]))return;
 if(!replace){history.push(state);if(history.length>80)history.shift();}
 const rewire=state.scene!==next.scene;
 state=next;render(rewire);
}
function back(){
 if(!history.length)return;
 const old=state.scene;state=history.pop();render(state.scene!==old);
}
function choose(id,fromMap){
 const n=lookup.get(id),cur=state.scene;
 if(n.n===1){
  update({scene:id,node:null,tab:'detail'});
 }else{
  const options=memberships.get(id);
  const key=options.includes(cur)?cur:options[0];
  update({scene:key,node:id,tab:'node'});
 }
 if(fromMap && n.n!==1 && ['phone','tablet'].includes(mode))$('#story').scrollIntoView({block:'start',behavior:'instant'});
}
function showTab(t){update({tab:t,node:null})}
const tabs=all('#topics button');
tabs.forEach((b,i)=>{
 b.onclick=()=>showTab(b.dataset.tab);
 b.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.stopPropagation();e.preventDefault();
  const t=tabs[(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length]; t.focus();t.click();
 };
});
function moreProof(key,label){
 const b=btn(label||data.evidence[key].title,'evidence',()=>openProof(key),'bp-source');
 b.append(icon('arrow'));b.dataset.proof=key;return b;
}
function openProof(key){
 const x=typeof key==='string'?data.evidence[key]:key, body=$('#proof-body'),dlg=$('#proof');
 $('#proof-tag').textContent=x.scope;$('#proof-title').textContent=x.title;
 body.replaceChildren(el('p','bp-claim',x.claim),el('p','bp-limit',x.limit));
 if(x.rows){
   const wrap=el('div','bp-table-wrap'),table=el('table'),thead=table.createTHead(),heads=thead.insertRow();
   wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',x.title+'明细');
   table.setAttribute('aria-label',x.title);
   for(const label of x.columns){const th=el('th','',label);th.scope='col';heads.append(th)}
   const tbody=table.createTBody();
   x.rows.forEach((record,i)=>{
    const row=tbody.insertRow();if(x.emphasis?.includes(i))row.className='bp-warning';
    for(const cell of record)row.insertCell().textContent=cell;
   });
   wrap.append(table);
   const block=el('div','bp-table-block'), bar=el('div','bp-table-meta');
   const total=el('span','',x.rows.length+' 行 · '+x.columns.length+' 列');
   const direction=el('span','bp-scroll-note','左右滑动查看');direction.hidden=true;
   total.setAttribute('aria-live','polite');bar.append(total,direction);
   if(x.emphasis?.length&&x.emphasis.length<x.rows.length&&(x.rows.length>6||x.markLabel)){
     const filter=btn(x.markLabel||'只看标注',null,()=>{
       const only=filter.getAttribute('aria-pressed')!=='true';
       filter.setAttribute('aria-pressed',String(only));
       const label=only?'显示全部':x.markLabel||'只看标注';
       filter.firstChild.textContent=label;filter.setAttribute('aria-label',label);
       for(const tr of tbody.rows)tr.hidden=only&&!tr.classList.contains('bp-warning');
       total.textContent=(only?x.emphasis.length+' / ':'')+x.rows.length+' 行 · '+x.columns.length+' 列';
       wrap.scrollTop=0;
     },'bp-filter');
     filter.setAttribute('aria-pressed','false');bar.append(filter);
   }
   block.append(bar,wrap);body.append(block);
   const updateHint=()=>{direction.hidden=wrap.scrollWidth<=wrap.clientWidth+2};
   const obs=new ResizeObserver(updateHint);obs.observe(wrap);
   dlg.addEventListener('close',()=>obs.disconnect(),{once:true});
 }
 body.append(el('div','bp-origin','来源 · '+x.source));
 dlg.showModal();body.scrollTop=0;
}
$('#proof').addEventListener('click',e=>{
 if(e.target!==$('#proof'))return;const r=e.target.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('#proof').close();
});
function storyTitle(scene){
 const header=el('div','bp-story-head');
 const title=el('div','bp-role');
 title.append(icon(lookup.get(state.scene).icon),el('span','',scene.role));
 header.append(title,el('h2','',scene.question));
 return header;
}
function comparison(scene){
 const card=el('div','bp-result'),c=scene.compare,e=data.evidence[scene.evidence[0]];
 const top=el('div','bp-res-head');
 top.append(el('strong','',e.scope));
 if(state.tab==='detail'){
   const go=btn('明细','arrow',()=>openProof(scene.evidence[0]),'bp-chart-proof');
   go.dataset.proof=scene.evidence[0];go.setAttribute('aria-label','查看'+e.title);
   top.append(go);
 }
 card.append(top,el('div','bp-outcome',scene.outcome));
 if(c){
   const chart=el('div','bp-compare');
   c.values.forEach((v,i)=>{
     const l=el('div','bp-bar'), track=el('span','bp-track'), fill=el('span');
     fill.style.width=(100*Number(v.replaceAll(',',''))/c.max)+'%';
     track.append(fill);
     l.append(el('span','',c.labels[i]),track,el('b','',v+c.unit));chart.append(l);
   });card.append(chart);
 }
 card.append(el('div','bp-limit',scene.boundary));
 return card;
}
function detail(){
 const s=data.scenes[state.scene], modeName=state.tab;
 pane.replaceChildren();pane.dataset.tab=modeName;
 pane.setAttribute('aria-labelledby','tab-'+(modeName==='node'?'detail':modeName));
 for(const t of tabs){
  const sel=t.dataset.tab===(modeName==='node'?'detail':modeName);
  t.setAttribute('aria-selected',String(sel));t.tabIndex=sel?0:-1;
 }
 if(modeName==='node'){
  const node=lookup.get(state.node);
  const head=el('div','bp-story-head');
  const line=el('div','bp-role');line.append(icon(layers[node.n].kind),el('span','',layers[node.n].name+' · 关联节点'));
  head.append(line,el('h2','',node.label+(node.value?'  '+node.value+' '+node.unit:'')));
  pane.append(head,el('p','bp-note',node.note));
  const choices=el('div','bp-peers');
  for(const k of memberships.get(node.id)){
    const b=btn(lookup.get(k).label,null,()=>update({scene:k})); b.dataset.related=k;
    b.setAttribute('aria-pressed',String(k===state.scene));choices.append(b);
  }
  pane.append(el('h3','','关联场景'),choices);
  const adjacent=el('div','bp-adjacent');
  for(const [a,b,relation] of s.edges){
    if(![a,b].includes(node.id))continue;
    const id=a===node.id?b:a, entry=btn(lookup.get(id).label,null,()=>choose(id,false),'bp-row-link');
    entry.dataset.neighbor=id;
    entry.append(icon('arrow'),el('small','',relation));adjacent.append(entry);
  }
  pane.append(adjacent);
  const returnBtn=btn('回到场景详情','back',()=>showTab('detail'),'bp-subtle');
  const source=node.source||s.evidence[0];
  pane.append(moreProof(source),returnBtn);
 }else if(modeName==='proof'){
  const title=el('div','bp-story-head');title.append(el('div','bp-role','证据范围'),el('h2','',lookup.get(state.scene).label));
  pane.append(title,comparison(s));
  const references=el('div','bp-sources');for(const ref of s.evidence)references.append(moreProof(ref));
  pane.append(references);
  if(data.date)pane.append(el('small','bp-origin','资料截至 '+data.date));
 }else if(modeName==='why'){
  pane.append(storyTitle(s));
  for(const [label,body] of [['现场难题',s.problem],['处理方式',s.answer],['适用边界',s.boundary]]){
   const group=el('div','bp-why-block');group.append(el('h3','',label),el('p','',body));pane.append(group);
  }
  pane.append(moreProof(s.evidence[0]));
 }else{
  pane.append(storyTitle(s));
  const steps=el('ol','bp-steps');
  s.steps.forEach(([label,note],i)=>{
    const li=el('li');li.append(el('span','bp-index',num(i+1)),el('b','',label),el('p','',note));steps.append(li);
  });
  pane.append(steps,comparison(s));
 }
 pane.scrollTop=0;
}
function compactPath(){
 // Compact screens keep the same set of nodes, with the active route next to each label.
 if(!compact.hidden){
  const on=focus.get(state.scene);
  for(const row of rowViews){
   if(row===rowViews[1])continue;
   const entries=row.querySelectorAll('.bp-node');
   for(const entry of entries)entry.dataset.related=String(on.has(entry.dataset.node));
  }
  $('#compact-label').textContent=lookup.get(state.scene).label+' · 关联路径';
 }
}
function adaptCompact(isCompact){
 if(isCompact===!compact.hidden)return;
 if(isCompact){
   const bar=el('div','bp-compact-head'),ttl=el('b');ttl.id='compact-label';
   bar.append(ttl);
   const btnAll=btn('显示全部',null,()=>{
    const expand=compact.classList.toggle('bp-all');btnAll.firstChild.textContent=expand?'只看关联':'显示全部';
    btnAll.setAttribute('aria-label',btnAll.firstChild.textContent);
    btnAll.setAttribute('aria-pressed',String(expand));
   });
   btnAll.id='all-nodes';btnAll.setAttribute('aria-pressed','false');bar.append(btnAll);
   compact.replaceChildren(bar);
   compact.classList.remove('bp-all');
   for(const row of rowViews)if(row!==rowViews[1])compact.append(row);
   compact.hidden=false;
   compactPath();
 }else{
   for(const row of rowViews)board.append(row);
   compact.replaceChildren();compact.hidden=true;
 }
}
function render(draw){
 $('#back').disabled=!history.length;
 if(deck?.render(state,draw)){wire.replaceChildren();return}
 const key=state.scene,on=focus.get(key);
 for(const [id,b] of nodeViews){
   b.dataset.active=String(on.has(id));b.dataset.pick=String(state.node===id);
   b.setAttribute('aria-pressed',String(lookup.get(id).n===1?id===key:id===state.node));
 }
 if(!deck)$('#counter').textContent=num(sceneKeys.indexOf(key)+1)+' / '+num(scenes.length);
 $('#notice').textContent='当前场景 '+lookup.get(key).label+'。'+data.scenes[key].question;
 detail();compactPath();deck?.augment(state);
 drawGraph(draw);
}
const colors=['gold','purple','teal','teal','teal'];
function drawGraph(animate=false){
 cancelAnimationFrame(frame);
 frame=requestAnimationFrame(()=>{
   wire.replaceChildren();
   if(!compact.hidden)return;
   const box=wire.getBoundingClientRect();
   if(!box.width||!box.height)return;
   const w=wire.clientWidth, h=wire.clientHeight;
   wire.setAttribute('viewBox','0 0 '+w+' '+h);
   const anchors=new Map();
   for(const [id,view] of nodeViews){
    const r=view.getBoundingClientRect(),group=view.closest('.bp-group');
    const band=group?group.getBoundingClientRect():r;
    const top=(band.top-box.top)*h/box.height, bottom=(band.bottom-box.top)*h/box.height;
    anchors.set(id,{x:(r.left+r.width/2-box.left)*w/box.width,top,bottom});
   }
   const ns=(tag,attrs)=>{
    const t=document.createElementNS(svgNS,tag);
    for(const [k,v] of Object.entries(attrs))t.setAttribute(k,v);return t;
   };
   const dots=new Map(), edges=data.scenes[state.scene].edges;
   const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
   for(const [a,b,reason] of edges){
     const n=lookup.get(a).n,up=n===0;
     const xy=anchors.get(a),zy=anchors.get(b);
     const x1=up?zy.x:xy.x, y1=up?zy.top:xy.bottom, x2=up?xy.x:zy.x, y2=up?xy.bottom:zy.top;
     const rise=(y2-y1)*.49;
     const d='M'+x1+' '+y1+' C '+x1+' '+(y1+rise)+', '+x2+' '+(y2-rise)+', '+x2+' '+y2;
     const tone='var(--'+colors[n]+')';
     const path=ns('path',{d,stroke:tone,fill:'none','stroke-width':n===0?2.3:n===1?2:1.65,'stroke-linecap':'round','data-source':a,'data-target':b});
     if(state.node)path.setAttribute('opacity',[a,b].includes(state.node)?'1':'.38');
     const title=ns('title',{});title.textContent=reason;path.append(title);wire.append(path);
     if(animate&&!reduced&&path.animate){
       const len=path.getTotalLength();
       path.animate([{strokeDasharray:String(len+1),strokeDashoffset:len+1},{strokeDasharray:String(len+1),strokeDashoffset:0}],
                    {duration:380,delay:[0,25,100,170,220][n],easing:'cubic-bezier(.25,.6,.35,1)',fill:'backwards'});
     }
     for(const [x,y] of [[x1,y1],[x2,y2]])dots.set(x+'/'+y,ns('circle',{cx:x,cy:y,r:n<=1?3:2.5,fill:tone}));
   }
   for(const dot of dots.values())wire.append(dot);
 });
}
function layout(){
 mode=root.dataset.pvLayout||'desktop';
 const width=window.ProjectViewport?.width || innerWidth;
 const vertical=mode==='phone'||width<780;
 $('#brand').textContent=width<=600?data.brand.split(' · ')[0]:data.brand;
 root.dataset.bpSize=vertical?'small':mode==='tablet'?'medium':'wide';
 adaptCompact(vertical);
 for(const b of all('[data-device]')) b.setAttribute('aria-pressed',String((root.dataset.pvView||'auto')===b.dataset.device));
 drawGraph();
}
window.addEventListener('pv:layout',layout);
const sizes=new ResizeObserver(()=>drawGraph());sizes.observe(board);
document.fonts?.ready.then(()=>drawGraph());
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.target.closest("#pvt-box")||e.ctrlKey||e.metaKey||e.isComposing||$('#proof').open||e.target.closest('input,select,textarea,[contenteditable=true]'))return;
 if(e.altKey&&e.key==='ArrowLeft'){e.preventDefault();back();return}
 if(e.altKey)return;
 const k=e.key.toLowerCase();
 if(deck&&e.shiftKey&&(k==='arrowleft'||k==='arrowright')){e.preventDefault();deck.sceneStep(k==='arrowleft'?-1:1);return}
 if(k==='arrowleft'||k==='arrowright') {e.preventDefault();step(k==='arrowleft'?-1:1)}
 else if(k===' '&&!e.target.closest('button,summary')){e.preventDefault();step(1)}
 else if(/^[1-6]$/.test(k)&&+k<=scenes.length){if(deck)deck.changeScene(sceneKeys[+k-1]);else choose(sceneKeys[+k-1],false);}
 else if(k==='t')$('#theme').click();
 else if(k==='r')reset();
 else if(k==='f'&&!$('#full').hidden)$('#full').click();
 else if(k==='escape')back();
 else if(k==='m'){const keys=Object.keys(devices);device(keys[(keys.indexOf(root.dataset.pvView)+1)%keys.length])}
});
let start;
board.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
board.addEventListener('touchend',e=>{
 const t=e.changedTouches[0],s=start;start=null;
 if(s&&t&&Math.abs(s.clientX-t.clientX)>65&&Math.abs(s.clientY-t.clientY)<40)step(s.clientX>t.clientX?1:-1);
},{passive:true});
if(data.core){
 deck=window.ProjectDeck({$,all,el,icon,btn,wireButton,openProof,update,lookup,memberships,focus,num,sceneKeys,data,get:()=>state});
 state=begin();
}
layout();render(true);
})();
