/* Connections follow measured element bounds, including when the viewport controller previews a different width. */
window.PVLines=function(container,links,horizontal=false){
 const svgNS='http://www.w3.org/2000/svg';
 const draw=(type,attrs)=>{
   const v=document.createElementNS(svgNS,type);
   for(const [name,value] of Object.entries(attrs))v.setAttribute(name,String(value));return v;
 };
 const svg=draw('svg',{'aria-hidden':true,class:'diagram-ink'});container.prepend(svg);
 let request=0;
 function paint(){
   svg.replaceChildren();
   const rect=svg.getBoundingClientRect(),w=svg.clientWidth,h=svg.clientHeight;
   if(!(w&&h&&rect.width&&rect.height))return;
   svg.setAttribute('viewBox','0 0 '+w+' '+h);
   const point=(ctrl,origin)=>{
     const r=ctrl.getBoundingClientRect();
     const x=horizontal?(origin?r.right:r.left):(r.left+r.right)/2;
     const y=horizontal?(r.top+r.bottom)/2:(origin?r.bottom:r.top);
     return [(x-rect.left)*w/rect.width,(y-rect.top)*h/rect.height];
   };
   const measured=links.filter(e=>e.left?.getClientRects().length&&e.right?.getClientRects().length)
      .map(e=>[e,point(e.left,true),point(e.right,false)]);
   for(const [e,[x,y],[X,Y]] of measured){
     const gap=horizontal?X-x:Y-y;if(gap<4)continue;
     const hx=horizontal?gap*.44:0,hy=horizontal?0:gap*.44;
     const tone='var(--'+(e.color||'teal')+')';
     const g=draw('g',{'data-a':e.a,'data-b':e.b,'data-kind':e.kind,opacity:e.quiet?.48:1});
     const p=draw('path',{d:'M'+x+' '+y+' C'+(x+hx)+' '+(y+hy)+','+(X-hx)+' '+(Y-hy)+','+X+' '+Y,fill:'none',stroke:tone,
       'stroke-width':e.quiet?1.6:2.25,'stroke-linecap':'round','stroke-dasharray':e.dashed?'5 4':'none'});
     const title=draw('title',{});title.textContent=e.kind+' · '+e.note;p.append(title);g.append(p);
     g.append(draw('circle',{cx:x,cy:y,r:e.quiet?2:2.9,fill:tone}));
     const size=Math.min(7,gap/2.5), offset=size*.62;
     const points=horizontal?[[X,Y],[X-size,Y-offset],[X-size,Y+offset]]:[[X,Y],[X-offset,Y-size],[X+offset,Y-size]];
     if(e.undirected)g.append(draw('circle',{cx:X,cy:Y,r:2.75,fill:tone}));
     else g.append(draw('polygon',{points:points.map(pair=>pair.join(',')).join(' '),fill:tone}));
     svg.append(g);
   }
 }
 function schedule(){cancelAnimationFrame(request);request=requestAnimationFrame(paint)}
 const observer=new ResizeObserver(schedule);
 for(const n of new Set([container,...links.flatMap(e=>[e.left,e.right])]))if(n)observer.observe(n);
 window.addEventListener('pv:layout',schedule);schedule();
 return ()=>{observer.disconnect();window.removeEventListener('pv:layout',schedule);cancelAnimationFrame(request);svg.remove()};
};
/* Share the blueprint's history, visible scene and evidence dialog across all mounted views. */
window.ProjectViews=Object.create(null);
window.ProjectDeck=function(ui,prepare){
 'use strict';
 const {$,all,el,icon,btn,wireButton,openProof,update,lookup,memberships,focus,num,sceneKeys,data,get}=ui;
 const {arch,atlas,pages,stats}=data.core;
 const nav=all('[data-page-key]'), kinds=pages.map(p=>p.type), B='blueprint', A='architecture', D='data';
 const available=k=>kinds.includes(k);
 const entry=scene=>arch.routes?.[scene]?.focus||null;
 const primary=(mod,scene)=>mod?arch.modules[mod].objects[0]:arch.anchors[scene];
 const next=(list,now,step)=>list[(list.indexOf(now)+step+list.length)%list.length];
 const toTop=()=>window.scrollTo({top:0,behavior:'instant'});
 const small=()=>document.documentElement.dataset.bpSize==='small';
 const narrow=()=>document.documentElement.dataset.bpSize!=='wide';
 const append=(tag,cls,...parts)=>{const x=el(tag,cls);x.append(...parts);return x};
 const line=(name,text,cl='')=>append('div','kv '+cl,el('small','',name),el('div','',text));
 const button=(name,ico,fn,cl='pv-link')=>btn(name,ico,fn,cl);
 const press=(b,flag)=>{b.setAttribute('aria-pressed',String(flag));return b};
 function select(label,options,current,change,id){
   const s=el('select','pv-select');
   s.id=id;s.setAttribute('aria-label',label);
   for(const [key,text] of options)s.add(new Option(text,key));
   s.value=current;s.onchange=()=>change(s.value);return s;
 }
 function jump(key,patch={}){
   if(!available(key))return;
   update({page:key,...patch});
   toTop();
 }
 function goModule(id){
   const s=get(), owners=arch.owners[id], scene=owners.includes(s.scene)?s.scene:owners[0];
   jump(A,{scene,mod:id});
 }
 function goObject(id){jump(D,{sub:'relations',object:id,join:null})}
 function goBlueprint(id){
   const s=get(),owners=memberships.get(id)||[],scene=owners.includes(s.scene)?s.scene:owners[0];
   jump(B,{scene,node:id,tab:'node'});
 }
 function goMetric(index){
   jump(D,{sub:'analysis',metric:index});
 }
 function changeScene(scene){
   update({scene,node:null,tab:'detail',mod:entry(scene),sub:'relations'});
   toTop();
 }
 function sceneStep(delta){changeScene(next(sceneKeys,get().scene,delta))}
 function pageStep(delta){jump(next(kinds,get().page,delta))}
 function headings(title){
   $('#page-title span').textContent=title[0];$('#page-title em').textContent=title[1];
 }
 function targetFor(id,scene,prefer){
   if(!available(A))return null;
   const owners=arch.implements[id]||[], allowed=arch.routes[scene].ids;
   return owners.includes(prefer)&&allowed.includes(prefer)?prefer:owners.find(k=>allowed.includes(k));
 }
 function initial(){
   const mod=entry(data.default);
   return {page:kinds[0],...(data.core.report?{panels:{}}:{}),sub:'relations',mod,object:primary(mod,data.default),join:null,axis:0,metric:0,x:-1,y:-1,table:false,domain:'',allTech:false};
 }
 function resolve(prev,patch){
   const s={...prev,...patch};
   const changed=prev.scene!==s.scene;
   if('scene' in patch&&patch.tab==='detail'&&!patch.node&&!('mod' in patch)){
     s.mod=entry(s.scene);
     s.object=primary(s.mod,s.scene);s.join=null;s.sub='relations';s.domain='';
   }
   if(changed){
     if(!('node' in patch)&&!prev.node)s.tab='detail';
     if(s.node&&!focus.get(s.scene).has(s.node)){s.node=null;s.tab='detail'}
     s.mod=patch.mod||entry(s.scene);
     s.allTech=false;
   }
   if(s.node&&('node' in patch||changed)&&!('mod' in patch)){
     s.mod=targetFor(s.node,s.scene,entry(s.scene))||entry(s.scene);
   }
   if((changed||'mod'in patch||('node'in patch&&s.node))&&!('object'in patch)){
     s.object=primary(s.mod,s.scene);s.join=null;s.sub='relations';s.domain='';
     const m=stats?.metrics?.findIndex(m=>m.goal===s.node)??-1;
     if(m>=0){s.metric=m;s.object=stats.metrics[m].object}
   }
   if(patch.mod&&patch.mod!==prev.mod&&!('node' in patch)){
     const key=arch.modules[s.mod].nodes.find(k=>focus.get(s.scene).has(k));
     s.node=key||null;s.tab=s.node?'node':'detail';
   }
   if('sub' in patch)s.sub=patch.sub;
   if('metric' in patch)s.metric=patch.metric;
   if('object' in patch){s.object=patch.object;s.domain=atlas.objects[s.object].group;s.join=patch.join??null}
   if('scene' in patch&&!patch.node&&patch.tab==='detail'){s.node=null;s.tab='detail'}
   if(data.core.report&&(changed||('scene' in patch&&patch.tab==='detail'))){
     s.panels={...s.panels};
     for(const pg of pages)if(['value','loop','feature'].includes(pg.kind)&&s.panels[pg.type]===prev.panels[pg.type])delete s.panels[pg.type];
   }
   return s;
 }
 const shared={...ui,arch,atlas,stats,available,append,line,button,press,select,small,narrow,jump,toTop,
               goModule,goObject,goBlueprint,goMetric,changeScene,headings};
 const report=data.core.report?window.ReportTools(shared):null;
 prepare?.(shared);
 const view=Object.create(null);
 function mounted(pg){
   if(!view[pg.type]){
     const factory=window.ProjectViews[pg.kind==='custom'?pg.type:pg.kind||pg.type];
     view[pg.type]=factory(report?report.forPage(pg):shared);
   }
   return view[pg.type];
 }
 const sceneSelect=select('当前业务场景',sceneKeys.map(k=>[k,lookup.get(k).label]),data.default,changeScene,'context');
 const tips=el('span','footer-hint');
 $('#tips').replaceChildren(append('label','context-label',icon('scene'),sceneSelect),tips);
 $('#bp').classList.add('is-deck');
 nav.forEach(b=>b.onclick=()=>jump(b.dataset.pageKey));
 wireButton('#prev','上一页','left',()=>pageStep(-1));
 wireButton('#next','下一页','right',()=>pageStep(1),true);
 $('#prev').setAttribute('title','上一页（←）');$('#next').setAttribute('title','下一页（→）');
 $('#back').setAttribute('title','返回上一步（Alt + ←）');
 $('#restore').title='恢复初始状态（R）';
 let oldPage;
 function render(s,animate){
   const key=s.page,i=kinds.indexOf(key),pg=pages[i];
   const changed=oldPage!==key;
   const active=document.activeElement, previousId=active?.id;
   const match=active?.dataset?.focus;
   $('#bp').dataset.page=key;
   $('#bp').style.setProperty('--progress',(i+1)/pages.length*100+'%');
   $('main[data-pv-main]').hidden=key!==B;
   $('#linked').hidden=key===B;
   $('#counter').textContent=num(i+1)+' / '+num(pages.length);
   $('#next span').textContent=i===kinds.length-1?'回首页':'下一页';
   $('#next').setAttribute('aria-label',$('#next span').textContent);
   $('#prev').disabled=i===0;
   sceneSelect.value=s.scene;
   tips.textContent=key===B?'点选节点查看关联  ·  ← → 翻页':key===A?'点选模块追踪数据和依据':'切换视图保留当前选择';
   for(const b of nav){
     if(b.dataset.pageKey===key){
       if(!b.hasAttribute('aria-current'))b.setAttribute('aria-current','page');
     }else b.removeAttribute('aria-current');
   }
   report?.sync(pg,s,changed);
   if(changed&&oldPage)toTop();
   if(changed&&view[oldPage])view[oldPage].leave?.();
   oldPage=key;
   if(key===B){$('#surface').replaceChildren();$('#page-tools').replaceChildren();return false}
   $('#section-kicker').textContent=num(i+1)+' · '+pg.label;
   $('#section-scope').textContent=pg.scope;
   headings(pg.title);
   $('#notice').textContent=pg.label+' · '+lookup.get(s.scene).label;
   const tools=$('#page-tools'),body=$('#surface');
   tools.replaceChildren();body.replaceChildren();
   mounted(pg).render(s,tools,body,changed||animate);
   if(!changed&&active&&!active.isConnected){
     const replacement=(previousId&&document.getElementById(previousId))||(match&&all('[data-focus]').find(b=>b.dataset.focus===match));
     if(replacement)replacement.focus({preventScroll:true});
   }
   return true;
 }
 function augment(s){
   const mod=s.node?targetFor(s.node,s.scene,s.mod):s.mod;
   const metric=stats?.metrics?.findIndex(x=>x.goal===s.node)??-1;
   const holder=$('#detail .bp-role');
   if(!holder)return;
   const action=metric>=0&&available(D)?button('看分组','pulse',()=>goMetric(metric)):mod&&available(A)?
    button('看实现','link',()=>jump(A,{mod})):available(D)?button(s.node?'查场景数据':'查数据','data',()=>goObject(s.object)):null;
   if(action){action.classList.add('title-jump');holder.append(action)}
 }
 let touchStart=null;
 $('#linked').addEventListener('touchstart',e=>{
   touchStart=e.touches.length===1&&!e.target.closest('select,.local-scroll,button')?e.touches[0]:null;
 },{passive:true});
 $('#linked').addEventListener('touchend',e=>{
   const first=touchStart,last=e.changedTouches[0];touchStart=null;
   if(first&&last&&Math.abs(first.clientX-last.clientX)>80&&Math.abs(first.clientY-last.clientY)<35)pageStep(first.clientX>last.clientX?1:-1);
 },{passive:true});
 return {initial,resolve,render,augment,pageStep,sceneStep,changeScene};
};
