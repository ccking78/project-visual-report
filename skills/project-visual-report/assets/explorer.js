/* Shared explorer API. Source indexes contain only the reviewed projection. */
window.ExploreViews=Object.create(null);
window.ExplorerUI=function(ui){
 'use strict';
 const {$,el,icon,button,append,press,update,jump,openProof,select,data,arch,atlas,stats,get,narrow,sceneKeys,lookup}=ui;
 const X=data.core.explore,{cfg,ix,order,paths}=X,{nodes,edges,findings,evidence}=ix,objects=atlas.objects;
 const byMod={},byNode={},byObject={};
 for(const [k,v] of Object.entries(cfg.modules))(byMod[v]??=[]).push(k);
 for(const [k,ids] of Object.entries(paths))for(const id of new Set(ids))(byNode[id]??=[]).push(k);
 for(const k of order.objects)(byObject[cfg.dictionary[k].node]??=[]).push(k);
 const list=(ids,fn)=>ids.map(id=>[id,fn(id)]);
 const names=(keys,group)=>list(keys,id=>group[id].title);
 const actFor=(mid,path)=>byMod[mid]?.find(id=>paths[path]?.includes(id))||byMod[mid]?.[0];
 const pathFor=(id,path=get().path)=>paths[path]?.includes(id)?path:byNode[id]?.[0];
 const moduleFor=id=>cfg.modules[id];
 const ruleFor=id=>order.rules.find(r=>cfg.rules[r].node===id);
 const whyFor=id=>order.findings.find(r=>findings[r].node===id);
 const objectFor=id=>byObject[id]?.[0]||arch.modules[cfg.modules[id]]?.objects[0];
 const opt=(label,ico,fn,id,cls='pv-link')=>{
   const b=button(label,ico,fn,cls);if(id){b.id=id;b.dataset.focus=id}return b;
 };
 const tools=(target,choices,key,selected,on=val=>update({[key]:val}))=>{
   const bar=el('div','seg xp-tabs');bar.dataset.group=key;
   for(const [id,title,pic] of choices){
     const b=press(opt(title,pic,()=>on(id),key+'-'+id,'choice'),id===selected);
     bar.append(b);
   }
   target.append(bar);return bar;
 };
 const side=(name,pic='flow',end=null,id='xp-detail')=>{
   const box=el('aside','frame side-info xp-side'),head=append('div','info-title',append('h2','',icon(pic),name));
   if(end)head.append(end);
   const body=el('div','side-content');body.tabIndex=0;box.id=id;
   box.append(head,body);return {box,body,head};
 };
 const panel=(label,text,cls='')=>append('div','xp-panel '+cls,el('b','',label),el('p','',text));
 function state(label){
   const t=el('span','status-tag',label);t.dataset.state=label;
   return t;
 }
 function spotlight(selector='#xp-detail'){
   if(narrow())$(selector)?.scrollIntoView({behavior:'instant',block:'start'});
 }
 function tabsTo(name,patch){update({[name]:patch});ui.toTop()}
 function evidencePane(refs,label='判断依据'){
   if(!refs?.length)return;
   const area=$('#proof-body'),dialog=$('#proof');
   function draw(k){
     const info=evidence[k];
     $('#proof-tag').textContent=label+' · '+info.scope;
     $('#proof-title').textContent=info.title;area.replaceChildren();
     if(refs.length>1){
       const bar=el('div','xp-ref-choices');
       refs.forEach(t=>bar.append(press(opt(evidence[t].title,'evidence',()=>draw(t),'source-'+t,'pv-link'),k===t)));
       area.append(bar);
     }
     area.append(el('p','bp-claim',info.summary),el('div','bp-origin','来源 · '+info.locator));
     const affected=order.nodes.filter(v=>nodes[v].refs.includes(k));
     if(affected.length){
       const links=append('div','xp-ref-choices',el('b','quiet','引用这份材料的步骤'));
       for(const id of affected)links.append(button(nodes[id].title,'link',()=>{dialog.close();locate(id)}));
       area.append(links);
     }
     area.scrollTop=0;
   }
   draw(refs[0]);dialog.showModal();
 }
 function refs(ids,label='查依据'){
   if(!ids?.length)return el('span','quiet','依据待核');
   const b=opt(label+(ids.length>1?' · '+ids.length:''),'evidence',()=>evidencePane(ids),'','tag-link');
   b.dataset.refs=ids.join(' ');return b;
 }
 function routePatch(path,act){
   const id=act||paths[path][0],config=cfg.paths[path],s=get();
   const scene=(cfg.start[s.scene][0]===path||s.path===path)?s.scene:config.scene;
   const patch={path,act:id,edge:null,scene,node:null,tab:'detail',flow:config.flow,step:0};
   const mod=cfg.modules[id];
   if(mod&&arch.owners[mod].includes(scene))patch.mod=mod;
   else patch.mod=arch.routes[scene].focus;
   if(objectFor(id))patch.object=objectFor(id);
   return patch;
 }
 function locate(act,path=pathFor(act),lens='business',position){
   jump('journey',{...routePatch(path,act),lens,position,journey:'path'});
 }
 function goRule(k){
   const id=cfg.rules[k].node;
   jump('rules',{...routePatch(pathFor(id),id),trial:k,journey:'path',lens:'business'});
 }
 function goIssue(id){jump('health',{check:'findings',issue:id,filter:'all'})}
 function impact(act){jump('health',{check:'impact',target:act,via:null})}
 function openCase(k,index=0){
   const c=cfg.cases[k];
   jump('journey',{...routePatch(c.path,c.steps[index].node),journey:'case',caseId:k,event:index});
 }
 function goSource(id,idx=0){
   const mid=cfg.modules[id],s=get();
   const scene=mid&&!arch.owners[mid].includes(s.scene)?arch.owners[mid][0]:s.scene;
   jump('architecture',{scene,mod:mid||arch.routes[scene].focus,sourceId:id,symbol:idx,tech:'code'});
 }
 function related(act,options={}){
   const list=el('div','link-line xp-related');
   if(!act)return list;
   const {source=true,module=true,object=true,rule=true,diagnose=true,step=false}=options;
   const add=(title,name,fn,tag)=>{const b=button(title,name,fn);b.dataset.action=tag;list.append(b)};
   if(step)add('看步骤','flow',()=>locate(act),'locate');
   if(module&&moduleFor(act))add('看架构','stack',()=>ui.goModule(moduleFor(act)),'module');
   if(source&&cfg.symbols?.[act])add('定位源码','link',()=>goSource(act),'code');
   if(object&&objectFor(act))add('看数据','data',()=>ui.goObject(objectFor(act)),'object');
   if(rule&&ruleFor(act))add('试算','decision',()=>goRule(ruleFor(act)),'rule');
   if(diagnose&&whyFor(act))add('复核问题','query',()=>goIssue(whyFor(act)),'check');
   if(diagnose)add('改动影响','switch',()=>impact(act),'impact');
   return list;
 }
 function transport(count,index,seek,playing,toggle,id){
   const nav=el('div','xp-transport');
   const prev=opt('上一步','left',()=>seek(index-1),id+'-prev','pv-link');
   const next=opt('下一步','right',()=>seek(index+1),id+'-next','pv-link');
   prev.disabled=index===0;next.disabled=index===count-1;
   const auto=opt(playing?'暂停':index===count-1?'重播':index?'继续播放':'自动播放',null,toggle,id+'-play','xp-play');
   auto.dataset.running=String(playing);auto.prepend(el('i','',playing?'Ⅱ':'▶'));
   nav.append(prev,el('b','quiet',ui.num(index+1)+' / '+ui.num(count)),next,auto);
   return nav;
 }
 function player(){
   let timer,active='',running=false;
   const stop=()=>{clearTimeout(timer);running=false};
   const cancel=()=>{stop();active=''};
   function control(id,index,count,fn){
     if(active!==id||index===count-1||document.hidden)stop();
     active=id;clearTimeout(timer);
     const seek=i=>{stop();fn(i,false)};
     if(running)timer=setTimeout(()=>{if(!document.hidden&&running)fn(index+1,true);else stop()},3100);
     const control=transport(count,index,seek,running,()=>{
       running=!running;
       fn(running&&index===count-1?0:index,true);
     },id);
     return {control,seek};
   }
   document.addEventListener('visibilitychange',()=>{if(document.hidden&&running){stop();window.dispatchEvent(new Event('explore:pause'))}});
   window.addEventListener('explore:stop',stop);
   return {control,cancel};
 }
 return {...ui,X,cfg,ix,order,paths,nodes,edges,findings,evidence,objects,byNode,byMod,byObject,list,names,
    actFor,pathFor,moduleFor,objectFor,ruleFor,whyFor,opt,tools,side,panel,state,spotlight,tabsTo,evidencePane,refs,
    routePatch,locate,goRule,goIssue,impact,openCase,goSource,related,player};
};
/* Quick lookup searches the same nodes used by the visualizations. */
window.ExplorerSearch=function(x){
 const {$,el,append,button,icon,opt,objects,ix,order,cfg,nodes,evidence,arch,stats,jump,openProof,locate,goModule,goObject,goRule,goIssue,goSource,openCase,evidencePane}=x;
 const dlg=$('#proof'),body=$('#proof-body');
 const catalog=[];
 const add=(type,title,sub,more,go)=>catalog.push({type,title,sub,match:[type,title,sub,more].join(' ').toLowerCase(),go});
 for(const key of x.sceneKeys){
   const scene=x.lookup.get(key),[path,id]=cfg.start[key];
   add('场景',scene.label,nodes[id].summary,ix.paths[path].title,()=>jump('blueprint',{scene:key,node:null,tab:'detail'}));
 }
 for(const k of order.paths){const p=ix.paths[k];add('路径',p.title,p.question,p.scope,()=>locate(p.start,k))}
 for(const k of order.nodes){
   const n=nodes[k];
   add('步骤',n.title,n.kind+' · '+n.summary,[k,...Object.values(n.details)].join(' '),()=>locate(k));
   (cfg.symbols?.[k]||[]).forEach((s,i)=>add('源码',s.symbol,s.file+(s.lines?' · '+s.lines.join('–'):''),s.note,()=>goSource(k,i)));
 }
 for(const [k,m] of Object.entries(arch.modules))add('模块',m.label,m.summary,m.source,()=>goModule(k));
 for(const [k,o] of Object.entries(objects))add('数据',o.label,o.group+' · '+o.fields,[o.note,o.key,o.grain,o.source,k].join(' '),()=>goObject(k));
 for(const k of order.flows)add('流转',cfg.flows[k].name,cfg.flows[k].scope,k,()=>jump('data',{sub:'flow',flow:k,step:0,flowMode:'steps'}));
 for(const k of order.rules)add('推演',cfg.rules[k].label,cfg.rules[k].note,k,()=>goRule(k));
 for(const k of order.findings){const f=ix.findings[k];add('诊断',f.title,f.observation,f.accept,()=>goIssue(k))}
 for(const k of order.cases){
   const c=cfg.cases[k];
   add('回放',c.name,c.scope,x.data.evidence[c.proof].rows.flat().join(' '),()=>openCase(k));
 }
 for(const [k,e] of Object.entries(evidence))add('依据',e.title,e.locator,e.summary,()=>evidencePane([k]));
 for(const [k,e] of Object.entries(x.data.evidence))add('凭证',e.title,e.scope,[e.source,e.claim,...(e.rows||[]).flat()].join(' '),()=>openProof(k));
 for(const [i,m] of (stats.metrics||[]).entries())add('指标',m.label,m.rule,m.unit,()=>jump('analysis',{metric:i,reportView:'summary'}));
 for(const row of stats.pairs||[])add('配对',row[0],stats.axes[0][row[1]]+' × '+stats.axes[1][row[2]],'',()=>jump('analysis',{reportView:'pairs',pairId:row[0],x:row[1],y:row[2],table:true,subset:'all'}));
 function find(){
   if(dlg.open)return;
   window.dispatchEvent(new Event('explore:pause'));
   const input=el('input','xp-input'),items=el('div','xp-results'),count=el('span','quiet');
   input.type='search';input.placeholder='搜场景、函数、字段或记录编号';input.setAttribute('aria-label','搜索项目');input.autocomplete='off';input.id='xp-query';
   $('#proof-tag').textContent=x.X.title+' · '+x.cfg.snapshot;$('#proof-title').textContent='搜索项目';
   body.replaceChildren(append('div','xp-find',icon('query'),input,count),items);
   function run(){
     const words=input.value.toLowerCase().trim().split(/\s+/);
     const score=v=>words.reduce((n,w)=>n+(v.title.toLowerCase()===w?10:v.title.toLowerCase().includes(w)?4:1),0);
     const matches=catalog.filter(o=>words.every(w=>o.match.includes(w))).sort((a,b)=>score(b)-score(a));
     count.textContent=matches.length+' 项';items.replaceChildren();
     for(const o of matches){
       const b=el('button','xp-match');
       b.type='button';b.append(el('span','',o.type),append('div','',el('b','',o.title),el('small','',o.sub)),icon('arrow'));
       b.onclick=()=>{dlg.close();o.go()};items.append(b);
     }
     if(!matches.length)items.append(el('p','pv-info','没有匹配的项目记录。试试更短的关键词。'));
     body.scrollTop=0;
   }
   input.oninput=run;
   input.onkeydown=e=>{if(e.isComposing)return;if(e.key==='Enter')items.firstElementChild?.click();if(e.key==='ArrowDown'){e.preventDefault();items.querySelector('button')?.focus()}};
   items.onkeydown=e=>{
     if(['ArrowUp','ArrowDown'].includes(e.key)){
       e.preventDefault();(e.key==='ArrowUp'?(e.target.previousElementSibling||input):e.target.nextElementSibling)?.focus();
     }
   };
   run();dlg.showModal();input.focus();
 }
 const search=opt('搜索','query',find,'xp-search','');
 search.title='搜索项目（/ 或 Ctrl + K）';$('#theme').before(search);
 document.addEventListener('keydown',e=>{
   if(dlg.open||e.target.closest('input,textarea,select,[contenteditable=true]')||e.isComposing)return;
   if(e.key==='/'||((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k')){e.preventDefault();find()}
 });
};
