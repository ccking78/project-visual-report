/* The dictionary, joins, flows and feature matrix share one object selection. */
window.ExploreViews.data=function(x,legacy){
 const {$,all,el,num,icon,button,append,press,select,line,opt,side,tools,spotlight,panel,state,refs,
        jump,update,goObject,goModule,locate,goRule,ruleFor,order,cfg,objects,nodes,arch,stats,atlas,headings}=x;
 const data=legacy.data(x),player=x.player();
 const {adjacent,joins}=atlas;
 const title=id=>objects[id].label;
 const groups=new Map();
 for(const id of order.objects){
   const group=objects[id].group;
   if(!groups.has(group))groups.set(group,[]);
   groups.get(group).push(id);
 }
 const uses=Object.fromEntries(cfg.uses.map(u=>[u.object+'/'+u.feature,u]));
 function other(edge,id){return edge.a===id?edge.b:edge.a}
 function featureDefault(s){
   const cur=cfg.uses.find(u=>u.object===s.object&&u.feature===s.feature);
   return cur||cfg.uses.find(u=>u.object===s.object);
 }
 function choose(s,view){
   const patch={sub:view};
   if(view==='flow'&&s.sub!=='flow'){
     const matches=k=>cfg.flows[k].steps.some(step=>step.object===s.object);
     const key=matches(s.flow)?s.flow:order.flows.find(matches);
     const current=cfg.flows[s.flow].steps[s.step];
     if(key&&!(s.flow===key&&(current?.object===s.object||s.flowMode==='time'&&s.lastFlowObject===s.object)))
       Object.assign(patch,{flow:key,step:cfg.flows[key].steps.findIndex(step=>step.object===s.object),flowMode:'steps'});
     if(!key&&s.lastFlowObject!==s.object)patch.flowNotice='「'+title(s.object)+'」暂无逐步流转记录。下方展示另一条有据分支。';
     if(key)patch.flowNotice='';
   }
   if(view==='matrix'&&s.lastMatrixObject!==s.object)Object.assign(patch,{feature:featureDefault(s)?.feature||s.feature,group:''});
   update(patch);x.toTop();
 }
 function connect(board,id,buttons){
   const make=(tag,attrs)=>{
     const a=document.createElementNS('http://www.w3.org/2000/svg',tag);
     for(const [k,v] of Object.entries(attrs))a.setAttribute(k,v);return a;
   };
   const svg=make('svg',{class:'diagram-ink xp-wiring','aria-hidden':'true'});
   board.prepend(svg);
   let frame;
   function draw(){
     svg.replaceChildren();const w=svg.clientWidth,h=svg.clientHeight,r=svg.getBoundingClientRect();
     if(!r.width||!r.height||!w||!h)return;
     svg.setAttribute('viewBox','0 0 '+w+' '+h);
     const box=k=>{const q=buttons[k].getBoundingClientRect();
       return {x:(q.left+q.width/2-r.left)*w/r.width,y:(q.top-r.top)*h/r.height,b:(q.bottom-r.top)*h/r.height}};
     const gap=Math.max(8,Math.min(16,Number.parseFloat(getComputedStyle(board).rowGap)*.45));
     let lane=0;
     for(const i of adjacent[id]){
       const e=joins[i],a=box(e.a),b=box(e.b),incoming=e.b===id;
       const same=Math.abs(a.y-b.y)<2,dy=b.y>a.y?1:-1;
       const y=same||dy===1?a.b:a.y,Y=same?b.b:dy===1?b.y:b.b;
       const tint='var(--'+(incoming?'purple':'teal')+')';
       let path;
       if(same){
         const depth=Math.min(gap*1.7,gap+.9*lane++);
         path='M'+a.x+' '+y+' C'+a.x+' '+(y+depth)+','+b.x+' '+(Y+depth)+','+b.x+' '+Y;
       }else if(Math.abs(y-Y)<gap*4.2){
         path='M'+a.x+' '+y+' C'+a.x+' '+((y+Y)/2)+','+b.x+' '+((y+Y)/2)+','+b.x+' '+Y;
       }else{
         const laneX=w-7-((lane++)%4)*3;
         path='M'+a.x+' '+y+' V'+(y+dy*gap)+' H'+laneX+' V'+(Y-dy*gap)+' H'+b.x+' V'+Y;
       }
       const group=make('g',{'data-a':e.a,'data-b':e.b});
       group.append(make('path',{d:path,stroke:tint,'stroke-width':1.9,'stroke-linejoin':'round',fill:'none','stroke-dasharray':e.status==='实证'?'none':'5 4'}),
         make('circle',{cx:a.x,cy:y,r:2.8,fill:tint}),make('polygon',{fill:tint,points:[b.x+','+Y,(b.x-4)+','+(Y-(same?-1:dy)*7),(b.x+4)+','+(Y-(same?-1:dy)*7)].join(' ')}));
       svg.append(group);
     }
   }
   const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(draw)};
   const resize=new ResizeObserver(schedule);resize.observe(board);
   for(const b of Object.values(buttons))resize.observe(b);
   window.addEventListener('pv:layout',schedule);schedule();
   return ()=>{resize.disconnect();window.removeEventListener('pv:layout',schedule);cancelAnimationFrame(frame);svg.remove()};
 }
 let cleanup;
 /* Focused inspection uses the same geometry and dictionary as the inline map. */
 function enlarge(original,initial){
   const dialog=$('#proof'),area=$('#proof-body'),heading=$('#proof-title');
   const board=original.cloneNode(true),tiles={};
   board.querySelector('.xp-wiring')?.remove();
   for(const el of board.querySelectorAll('[data-dict]')){
     const key=el.dataset.dict;
     tiles[key]=el;delete el.dataset.dict;delete el.dataset.focus;
     el.dataset.zoomNode=key;el.onclick=()=>focusObject(key);
   }
   const content=append('div','xp-field',board),pane=append('div','xp-canvas local-scroll',content);
   pane.tabIndex=0;pane.setAttribute('aria-label','数据对象关系图，可拖动或用方向键平移');
   const status=el('output',''),meta=el('div','xp-map-caption');
   let zoom=1,active=initial,detach=null,drag=null,ignoreTap=false;
   const minus=opt('−',null,()=>scale(zoom-.2),'map-smaller','pv-link');
   const plus=opt('＋',null,()=>scale(zoom+.2),'map-larger','pv-link');
   minus.setAttribute('aria-label','缩小关系图');plus.setAttribute('aria-label','放大关系图');
   const fit=opt('适应',null,()=>scale(Math.min(1,pane.clientWidth/board.offsetWidth,pane.clientHeight/board.offsetHeight)),'map-fit');
   const locate=opt('居中','query',center,'map-center');
   const read=opt('查关系','flow',()=>{dialog.close();goObject(active)},'map-relations');
   const bar=append('div','xp-map-tools',minus,status,plus,fit,locate,read);
   function focusObject(key){
     active=key;
     heading.textContent=title(key)+' · '+adjacent[key].length+' 条直接关联';
     for(const [k,t] of Object.entries(tiles)){
       const edge=adjacent[key].map(i=>joins[i]).find(e=>other(e,key)===k);
       const direction=edge?(edge.a===k?'上游':'下游'):'';
       press(t,k===key);t.dataset.lit=direction;
       t.lastElementChild.textContent=(direction?direction+' · ':'')+cfg.dictionary[k].kind;
     }
     meta.replaceChildren(el('b','',title(key)),el('span','',objects[key].grain+' · '+objects[key].quality));
     detach?.();detach=connect(board,key,tiles);
   }
   function scale(v){
     const cx=(pane.scrollLeft+pane.clientWidth/2)/zoom,cy=(pane.scrollTop+pane.clientHeight/2)/zoom;
     zoom=Math.max(.15,Math.min(2.5,v));board.style.transform='scale('+zoom+')';
     content.style.width=board.offsetWidth*zoom+'px';content.style.height=board.offsetHeight*zoom+'px';
     status.textContent=Math.round(zoom*100)+'%';minus.disabled=zoom<=.15;plus.disabled=zoom>=2.5;
     pane.scrollTo(cx*zoom-pane.clientWidth/2,cy*zoom-pane.clientHeight/2);
   }
   function center(){
     const r=tiles[active].getBoundingClientRect(),p=pane.getBoundingClientRect();
     pane.scrollBy((r.left+r.width/2-p.left-p.width/2)*pane.clientWidth/p.width,
                   (r.top+r.height/2-p.top-p.height/2)*pane.clientHeight/p.height);
     if(pane.scrollLeft<4*parseFloat(getComputedStyle(board).fontSize))pane.scrollLeft=0;
   }
   function resize(){
     if(!dialog.open||!pane.isConnected)return;
     board.style.width=Math.max(900,pane.clientWidth)+'px';
     board.style.minHeight=Math.max(390,pane.clientHeight)+'px';
     scale(zoom);center();
   }
   pane.addEventListener('pointerdown',e=>{
     if(e.button!==0||e.pointerType==='touch')return;
     ignoreTap=false;drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:pane.scrollLeft,top:pane.scrollTop};
   });
   pane.addEventListener('pointermove',e=>{
     if(!drag||drag.id!==e.pointerId||!e.buttons)return;
     const dx=drag.x-e.clientX,dy=drag.y-e.clientY;
     if(Math.abs(dx)+Math.abs(dy)>5){
       if(!pane.hasPointerCapture(e.pointerId))pane.setPointerCapture(e.pointerId);
       ignoreTap=true;pane.scrollTo(drag.left+dx,drag.top+dy);
     }
   });
   for(const event of ['pointerup','pointercancel','lostpointercapture'])pane.addEventListener(event,()=>{drag=null});
   pane.addEventListener('click',e=>{
     if(ignoreTap&&e.detail){ignoreTap=false;e.preventDefault();e.stopPropagation()}
   },true);
   $('#proof-tag').textContent='数据全景 · 拖动平移，点选对象查上下游';
   area.replaceChildren(bar,pane,meta);dialog.classList.add('xp-map-dialog');dialog.showModal();
   focusObject(initial);resize();
   const observer=new ResizeObserver(resize);observer.observe(pane);
   dialog.addEventListener('close',()=>{
     observer.disconnect();detach?.();dialog.classList.remove('xp-map-dialog');
     if(x.get().page==='data'&&x.get().sub==='overview'&&active!==initial)update({object:active});
   },{once:true});
 }
 function panorama(s,body){
   const id=s.object,o=objects[id],m=cfg.dictionary[id];
   const board=el('div','xp-atlas'),tiles={};
   const top=append('div','board-title',append('h2','',icon('data'),order.objects.length+' 个数据对象'),
     append('div','xp-lines',el('span','','上游'),el('span','','下游'),el('small','','虚线为概念或待核')),opt('放大图','query',()=>enlarge(board,id),'map-expand','pv-link'));
   for(const [name,keys] of groups){
     const line=el('div','xp-domain'),nodes=el('div','xp-domain-body');
     nodes.style.setProperty('--columns',Math.min(5,keys.length));
     line.append(el('b','',name),nodes);
     for(const key of keys){
       const chip=el('button','xp-data-node'),a=objects[key];
       chip.type='button';chip.dataset.dict=key;chip.dataset.focus='dict-'+key;press(chip,key===id);
       const edge=adjacent[id].map(i=>joins[i]).find(e=>other(e,id)===key);
       const direction=edge?(edge.a===key?'上游':'下游'):'';
       chip.dataset.lit=direction;
       chip.append(el('b','',a.label),el('small','',(direction?direction+' · ':'')+cfg.dictionary[key].kind));
       chip.onclick=()=>{update({object:key});spotlight()};
       tiles[key]=chip;nodes.append(chip);
     }
     board.append(line);
   }
   const info=side('对象字典','box',state(nodes[m.node].state));
   const lines=append('div','xp-facts',line('记录粒度',o.grain),line('识别方式',o.key),line('关键字段',o.fields),line('来源',o.source),line('更新',o.update),line('可见范围',o.access));
   const crosslinks=el('div','xp-pills');
   for(const i of adjacent[id]){
     const e=joins[i],b=opt((e.a===id?'→ ':'← ')+title(other(e,id))+' · '+e.ratio,null,()=>jump('data',{sub:'relations',object:id,join:i}),'link-card-'+i,'tag-link');
     crosslinks.append(b);
   }
   const downstream=cfg.uses.filter(a=>a.object===id).length;
   const metrics=(stats.metrics||[]).map((v,i)=>[v,i]).filter(([v])=>v.object===id);
   const related=append('div','xp-pills',button('看业务步骤','flow',()=>locate(m.node),'tag-link'));
   for(const [v,i] of metrics)related.append(button(v.label,'pulse',()=>x.goMetric(i),'tag-link'));
   info.body.append(el('h3','',o.label),el('p','text-aside',o.note),lines,panel('核对要点',o.quality),related,append('div','side-actions',refs(m.refs),
     opt('数据应用 · '+downstream,'stack',()=>choose(s,'matrix'),'object-matrix','pv-link primary')));
   const main=append('div','frame xp-stack xp-map',top,board,append('div','xp-foot',el('b','','直接关联'),crosslinks));
   body.append(append('div','duet xp-domain-grid',main,info.box));
   cleanup=connect(board,id,tiles);
 }
 function relation(s,body){
   data.render({...s,sub:'relations'},el('div'),body);
   const active=Number(body.querySelector('[data-join][aria-pressed=true]').dataset.join);
   const link=joins[active],card=body.querySelector('#join-detail'),desc=card.querySelector('p');
   const full=desc.textContent;
   const left=title(link.a),right=title(link.b);
   const plain={'1:N':'一条「'+left+'」可对应多条「'+right+'」。','N:1':'多条「'+left+'」可能归到一条「'+right+'」。',
     '1:1':'按约定范围逐条对照「'+left+'」和「'+right+'」。','N:M':'两端都能对应多条，需经「'+(link.bridge?title(link.bridge):'')+'」识别。'};
   if(s.reading==='plain')desc.textContent=(plain[link.ratio]||'基数待核。')+link.check;
   const toggle=opt(s.reading==='plain'?'查关联键':'看业务含义','switch',()=>update({reading:s.reading==='plain'?'key':'plain'}),'read-join','tag-link');
   card.querySelector('.join-title').append(toggle,refs(cfg.joinRefs[link.a+'/'+link.b]));
   if(s.reading!=='plain')desc.textContent=full;
   const sId=cfg.dictionary[s.object];
   const summary=body.querySelector('#entity-info .side-content');
   summary.querySelector('.row-end').append(refs(sId.refs));
 }

 function flow(s,body){
   const f=cfg.flows[s.flow],replay=f.replay,see=replay&&s.flowMode==='time';
   const label=select('流转分支',x.list(order.flows,k=>cfg.flows[k].name),s.flow,v=>update({flow:v,step:0}),'flow-picker');
   const main=el('div','frame xp-stack xp-river'),top=append('div','board-title',label);
   if(replay)tools(top,[['steps','流转步骤'],['time','可见时点','clock']],'flowMode',s.flowMode);
   else{
     const timed=order.flows.find(k=>cfg.flows[k].replay);
     if(timed)top.append(opt('切到时点回放','clock',()=>update({flow:timed,flowMode:'time'}),'try-replay','pv-link'));
   }
   main.append(top);
   let info;
   if(see){
     const frames=replay.frames,r=frames[s.frame];
     const {control,seek}=player.control('clock',s.frame,frames.length,(i,replace)=>update({frame:i,caseKey:s.caseKey+1},replace));
     const track=el('div','xp-timeline');
     frames.forEach((v,i)=>{
       const b=opt(i<=s.frame?v.time:'时点 '+num(i+1),null,()=>seek(i),'frame-'+i,'xp-moment');
       b.dataset.frame=i;press(b,i===s.frame);b.dataset.past=i<s.frame;b.prepend(el('i',''));track.append(b);
     });
     const counts=el('div','xp-counters');
     for(const [k,v] of Object.entries(r.values)){
       const before=frames[s.frame-1]?.values[k],changed=before!=null&&v!==before;
       const box=append('div','xp-counter',el('span','quiet',k),el('strong','',v));
       if(changed)box.append(el('small','','上一时点 '+before));
       box.dataset.changed=changed;counts.append(box);
     }
     const current=append('div','xp-freeze',append('div','row-end',append('h3','',el('strong','',r.time),el('span','',r.label)),control),counts,track);
     current.dataset.time=r.time;
     main.append(current);
     info=side('当时判断','clock',state(replay.kind));
     info.body.append(el('p','quiet',replay.scope),el('h3','gold',r.result),panel('直接依据',r.reason),panel('可见范围','只展示选中时点及之前已知的事实。下一个时点独立读取，未显示的记录仍待核。','accent'),
      append('div','side-actions',refs(replay.refs,'完整来源'),button('回到流转','flow',()=>update({flowMode:'steps'}),'tag-link')));
   }else{
     player.cancel();
     const grid=el('div','xp-stream'),p=f.steps[s.step],act=p.node||cfg.dictionary[p.object].node;
     for(const [i,v] of f.steps.entries()){
       const b=el('button','xp-water');b.type='button';b.dataset.step=i;b.dataset.focus='flow-'+i;press(b,i===s.step);
       b.append(el('span','xp-no',num(i+1)),append('div','',el('small','',title(v.object)),el('b','',v.name)),el('span','',v.out),icon('arrow'));
       b.onclick=()=>{update({step:i,object:v.object});spotlight()};grid.append(b);
     }
     main.append(grid);
     info=side('环节 '+num(s.step+1),'flow',state(nodes[act].state));
     info.body.append(el('h3','',p.name),panel('输入 · '+title(p.object),p.method),panel('产出',p.out,'accent'),panel('异常处理',p.fail,'alert'),
      append('div','xp-pills',button('关联对象','data',()=>goObject(p.object)),button('追到实现','stack',()=>locate(act,undefined,'how'))));
     const actions=append('div','side-actions',refs(p.refs));
     if(ruleFor(act))actions.append(button('试算规则','decision',()=>goRule(ruleFor(act)),'tag-link'));
     info.body.append(actions);
   }
   main.append(append('div','xp-foot',icon('shield'),el('span','',s.flowNotice?s.flowNotice+' '+f.scope:f.scope)));
   body.append(append('div','duet',main,info.box));
 }
 function matrix(s,body){
   const id=s.object,feature=s.feature,chosen=uses[id+'/'+feature],fs=order.features;
   const pick=select('按数据域查看',[['','全部数据域'],...Array.from(groups.keys()).map(v=>[v,v])],s.group,v=>{
     update({group:v,object:v?groups.get(v)[0]:id});
   },'domain-select');
   const grid=el('div','xp-application xp-autoscroll local-scroll'),table=el('table','xp-table');
   table.setAttribute('aria-label','数据对象与功能的使用关系');
   const head=table.createTHead().insertRow();
   head.append(el('th','','数据对象'));
   for(const key of fs){
     const a=press(button(cfg.features[key],null,()=>update({feature:key}),'xp-th'),key===feature);
     a.dataset.feature=key;head.append(append('th','',a));
   }
   const rows=table.createTBody();
   const keys=s.group?groups.get(s.group):order.objects;
   for(const k of keys){
     const tr=rows.insertRow();tr.dataset.sel=k===id;
     const name=button(title(k),null,()=>update({object:k,group:s.group}),'xp-th');
     tr.append(append('th','',name));
     for(const col of fs){
       const use=uses[k+'/'+col],kind=use?.kind||'未映射';
       const cell=tr.insertCell();
       const value=opt(kind==='未映射'?'·':kind,null,()=>{update({object:k,feature:col,group:s.group});spotlight()},'use-'+k+'-'+col,'xp-cell');
       value.dataset.kind=kind;value.setAttribute('aria-label',title(k)+' · '+cfg.features[col]+' · '+kind);
       cell.dataset.sel=col===feature;press(value,k===id&&col===feature);cell.append(value);
     }
   }
   grid.append(table);grid.tabIndex=0;
   const info=side('交点说明','link',state(chosen?.kind||'未映射'));
   info.body.append(el('h3','',title(id)+' × '+cfg.features[feature]));
   if(chosen)info.body.append(panel('如何使用',chosen.why),panel('缺少时',chosen.missing,'alert'));
   else info.body.append(panel('尚无用途记录','当前材料未说明这个交点。无法据此判断数据闲置或功能不存在。','alert'));
   const peers=cfg.uses.filter(v=>v.object===id),column=cfg.uses.filter(v=>v.feature===feature);
   const buttons=(items,fn)=>{
     const line=el('div','xp-pills');
     for(const u of items)line.append(fn(u));
     return line;
   };
   const links=buttons(peers,u=>press(button(cfg.features[u.feature],null,()=>update({feature:u.feature}),'tag-link'),u.feature===feature));
   const inputs=buttons(column,u=>press(button(title(u.object),null,()=>update({object:u.object,group:''}),'tag-link'),u.object===id));
   if(peers.length)info.body.append(append('div','xp-panel',el('b','','该对象的用途 · '+peers.length),links));
   if(column.length)info.body.append(append('div','xp-panel',el('b','','该功能的输入 · '+column.length),inputs));
   info.body.append(append('div','side-actions',chosen?refs(chosen.refs):el('span','quiet','关联待补'),button('查功能','flow',()=>locate(feature),'tag-link'),button('查对象','data',()=>goObject(id),'tag-link')));
   const top=append('div','board-title',append('h2','',icon('stack'),cfg.uses.length+' 项用途 · '+fs.length+' 项功能'),pick);
   const byFeature=select('按功能定位',fs.map(k=>[k,cfg.features[k]]),feature,v=>update({feature:v}),'feature-select');
   byFeature.classList.add('xp-feature-select');top.append(byFeature);
   const foot=append('div','xp-foot',icon('pointer'),el('span','','选行看共享用途，选列看输入。点号表示未映射。表内可滚动。'));
   body.append(append('div','duet',append('div','frame xp-stack xp-table-shell',top,grid,foot),info.box));
   const active=table.querySelector('.xp-cell[aria-pressed=true]')?.parentElement;
   function position(){
     const w=grid.clientWidth;if(!w)return;
     const perPage=Math.min(fs.length,Math.max(1,Math.floor((w-102)/79)));
     if(w<780&&perPage<fs.length){
       const size=(w-102)/perPage;
       table.style.setProperty('--cell-width',size+'px');
       table.style.setProperty('--row-width','102px');
       table.style.width=(102+size*fs.length)+'px';
       grid.classList.add('xp-snap');
       if(active)grid.scrollLeft=Math.max(0,(active.cellIndex-1-Math.floor(perPage/2))*size);
     }else{
       table.removeAttribute('style');grid.classList.remove('xp-snap');
       if(active)grid.scrollLeft=Math.max(0,active.offsetLeft-grid.clientWidth*.55);
     }
     if(active)grid.scrollTop=Math.max(0,active.offsetTop-grid.clientHeight*.48);
   }
   const monitor=new ResizeObserver(position);monitor.observe(grid);position();
   cleanup=()=>monitor.disconnect();
 }
 function leave(){cleanup?.();cleanup=null;data.leave();player.cancel()}
 function render(s,bar,body){
   cleanup?.();cleanup=null;data.leave();
   if(s.sub!=='flow')player.cancel();
   tools(bar,[['overview','数据全景','data'],['relations','数据关系','flow'],['flow','数据流转','clock'],['matrix','数据应用','stack']],'sub',s.sub,v=>choose(s,v));
   if(s.sub==='flow')headings(['从产生到使用，','当时能看到什么？']);
   if(s.sub==='matrix')headings(['同一份数据，','哪些功能在用？']);
   if(s.sub==='relations')headings([title(s.object)+'，','靠什么条件关联？']);
   ({overview:panorama,relations:relation,flow,matrix})[s.sub](s,body);
 }
 return {render,leave};
};

/* Pairs retain their published IDs and scope. A row is a matched observation, never two independent requests. */
window.ExploreViews.analysis=function(x,legacy){
 const {el,num,icon,button,append,press,select,line,opt,side,tools,spotlight,panel,state,refs,
        jump,update,goObject,locate,goIssue,order,cfg,objects,nodes,arch,stats,atlas,headings}=x;
 const standard=legacy.data(x);
 const fmt=v=>v==null?'—':String(v).replace('-','−');
 const signed=v=>(v!=null&&Number(v)>0?'+':'')+fmt(v);
 const unit=m=>m.op==='rate'?'百分点':m.unit;
 const exact=(v,m)=>{
   if(v[2]==null)return 'none';
   if(m.better==='neutral')return 'neutral';
   const a=BigInt(v[3])*BigInt(v[6]??1),b=BigInt(v[5])*BigInt(v[4]??1);
   return a===b?'flat':(a<b)===(m.better==='up')?'better':'worse';
 };
 const caption={worse:'退步',better:'改善',flat:'持平',none:'缺数',neutral:'对照'};
 const pick=s=>select('经营指标',stats.metrics.map((m,i)=>[i,m.label]),s.metric,v=>update({metric:Number(v)}),'alternate-metric');
 const selected=s=>[s.x,s.y].map((a,i)=>a>=0?stats.axes[i][a]:'').filter(Boolean).join(' × ')||'全部样本';
 function scopeReading(s,m,record,v){
   const n=record.n,valid=v[7],text=selected(s)+' · '+(n===valid?n+' 对全部纳入核算。':n+' 对中 '+valid+' 对纳入核算。');
   const delta=signed(v[2])+' '+unit(m);
   const verb=exact(v,m);
   const same=Number(v[2])===0&&(verb==='worse'||verb==='better');
   const outcome=same?'按未取整数值判断为'+caption[verb]+'，差值小于当前显示精度。':caption[verb]+'，差值 '+delta+'。';
   let exception='',exceptions=[];
   if(stats.pairs.length&&!['none','neutral'].includes(verb)){
     const reverse=stats.pairs.filter(([,i,j,c])=>(s.x<0||s.x===i)&&(s.y<0||s.y===j)&&exact(c[s.metric],m)==='worse');
     exceptions=reverse.slice(0,3);
     exception=reverse.length?'其中 '+reverse.length+' 对退步。':'此范围内没有可判定为退步的配对。';
   }
   const p=panel('当前选择',text+outcome+exception,verb==='worse'?'alert':verb==='better'?'strong':'accent');
   p.id='selection-reading';
   if(exceptions.length){
     const row=el('div','xp-pills');
     for(const [id] of exceptions){
       const b=button(id,'query',()=>update({reportView:'pairs',pairId:id,subset:'worse'}),'tag-link');
       b.dataset.reverse=id;row.append(b);
     }
     p.append(row);
   }
   return p;
 }
 const value=(m,row,i)=>row[i]==null?row[7]?'分母为零':'数值缺失':fmt(row[i])+m.unit;
 function links(m,s){
   const a=cfg.metrics?.[m.id];
   const group=el('div','xp-pills');
   group.append(button('查'+objects[m.object].label,'data',()=>goObject(m.object),'tag-link'));
   if(a){
     group.append(button('看业务口径','flow',()=>locate(a.node),'tag-link'));
     if(a.finding)group.append(opt('复核问题','query',()=>goIssue(a.finding),'metric-finding','tag-link'));
   }
   return group;
 }
 function detail(s,body){
   const m=stats.metrics[s.metric],name=selected(s);
   const visible=stats.pairs.filter(([id,i,j])=>(s.x<0||s.x===i)&&(s.y<0||s.y===j));
   const count={all:visible.length},neutral=m.better==='neutral';
   for(const v of visible){const k=exact(v[3][s.metric],m);count[k]=(count[k]||0)+1}
   const filter=neutral?['all','neutral','none']:['all','worse','better','flat','none'];
   const group=filter.includes(s.subset)?s.subset:'all';
   const rows=visible.filter(v=>group==='all'||exact(v[3][s.metric],m)===group);
   const focus=rows.find(row=>row[0]===s.pairId)||rows.find(r=>exact(r[3][s.metric],m)==='worse')||rows[0];
   const strip=el('div','xp-pair-filters');
   tools(strip,filter.filter(k=>k!=='none'||count.none).map(k=>[k,(k==='all'?'全部':caption[k])+' '+(count[k]||0)]),'subset',group,
     subset=>update({subset,pairId:null}));
   const restore=opt('全部分组','reset',()=>update({x:-1,y:-1}),'pair-reset','tag-link');
   const header=append('div','board-title',append('h2','',icon('pulse'),name),pick(s));
   if(s.x!==-1||s.y!==-1)strip.append(restore);
   const list=el('div','xp-pair-list xp-autoscroll local-scroll');
   const max=Math.max(0.0001,...visible.map(r=>Math.abs(Number(r[3][s.metric][2]))));
   for(const [id,i,j,values] of rows){
     const v=values[s.metric],tone=exact(v,m),row=el('button','xp-result');
     row.type='button';row.dataset.tone=tone;row.dataset.pair=id;row.dataset.focus='pair-'+id;
     row.onclick=()=>{update({pairId:id});spotlight()};press(row,focus[0]===id);
     const bar=el('span','xp-pair-bar');bar.style.setProperty('--w',Math.abs(Number(v[2]))/max*49+'%');
     bar.dataset.negative=Number(v[2])<0;bar.append(el('i',''));
     row.append(el('b','',id),append('span','xp-pair-title',el('b','',stats.axes[0][i]),el('small','',stats.axes[1][j])),
       bar,el('span','xp-difference',v[2]==null?value(m,v,2):signed(v[2])+' '+unit(m)),el('span','xp-outcome',caption[tone]));
     list.append(row);
   }
   if(!rows.length)list.append(el('p','pv-info',visible.length?'这个分组没有符合条件的配对。请切换筛选。':'这个交叉格没有配对。没有样本时不计算差值。'));
   const left=append('div','frame xp-stack xp-pair-main',header,strip,list,
     append('div','xp-foot',icon('evidence'),el('span','','按原数判断方向。柱向左表示差值为负，向右表示正。'+stats.limit+'。')));
   const info=side('同一配对','query',state(focus?.[0]||'无样本'));
   if(focus){
     const [id,i,j,values]=focus,v=values[s.metric];
     const summary=append('div','xp-audit',el('h3','',m.label+' · '+id),el('p','quiet',stats.axes[0][i]+' × '+stats.axes[1][j]));
     for(const [idx,tag] of stats.sides.entries()){
       const top=v[3+idx*2],den=v[4+idx*2];
       const formula=top==null?'原值缺失':fmt(top)+(den!=null?' ÷ '+fmt(den)+(m.op==='rate'?' × 100%':''):m.scale?' ÷ '+m.scale:'');
       summary.append(append('div','xp-audit-row',el('b','',tag),el('strong','',value(m,v,idx)),el('small','',formula)));
     }
     info.body.append(summary);
     const switcher=el('div','xp-companions');
     for(const [n,metric] of stats.metrics.entries()){
       if(n===s.metric)continue;
       const token=button(metric.label,null,()=>update({metric:n,pairId:id,subset:'all'}),'xp-pair-other');
       const cell=values[n];token.dataset.tone=exact(cell,metric);
       token.append(el('strong','',cell[2]==null?'—':signed(cell[2])+' '+unit(metric)));
       switcher.append(token);
     }
     const source=opt('查原数与口径','evidence',()=>x.openProof({
       title:id+' · '+m.label,scope:stats.scope,claim:m.rule,limit:stats.limit,source:stats.source,
       columns:['分支','分子或原值','分母','倍率除数','结果'],rows:stats.sides.map((name,k)=>[name,fmt(v[3+k*2]),fmt(v[4+k*2]),fmt(m.scale||1),value(m,v,k)])}),'pair-proof','tag-link');
     info.body.append(append('div','row-end',source,opt('回到交叉格','stack',()=>update({reportView:'summary',table:true,x:i,y:j}),'pair-grid','tag-link')),
       links(m,s),switcher);
   }else info.body.append(panel('没有可复核的结果','切换分组或选择全部，未提供的值保留为空。'));
   body.append(append('div','duet',left,info.box));
   const hit=list.querySelector('[aria-pressed=true]');
   if(hit)list.scrollTop=Math.max(0,hit.offsetTop-list.clientHeight*.42);
 }
 function explain(s,body){
   const m=stats.metrics[s.metric],a=cfg.metrics?.[m.id],k=s.x+','+s.y,record=stats.cells[k],v=record?.v[s.metric];
   const which=selected(s),info=side('核对与行动','check');
   const left=el('div','frame xp-stack xp-readings');
   left.append(append('div','board-title',append('h2','',icon('pulse'),which),pick(s)));
   const set=el('div','xp-read-list xp-autoscroll local-scroll');
   set.append(append('div','xp-reading xp-read-title',el('b','','经营指标'),el('span','',stats.sides[0]),el('i',''),el('span','',stats.sides[1]),el('span','','差值')));
   for(const [i,metric] of stats.metrics.entries()){
     const row=el('button','xp-reading');row.type='button';row.dataset.byMetric=metric.id;
     const v=record?.v[i];
     press(row,i===s.metric);row.dataset.tone=v?exact(v,metric):'none';
     row.append(el('b','',metric.label),el('span','',v?value(metric,v,0):'无样本'),icon('right'),
       el('span','',v?value(metric,v,1):'无样本'),el('strong','',v?.[2]==null?'—':signed(v[2])+' '+unit(metric)));
     row.onclick=()=>{update({metric:i});spotlight()};set.append(row);
   }
   left.append(set,append('div','xp-foot',icon('shield'),el('span','',stats.scope+' · '+stats.sides.join(' → ')+' · '+stats.limit)));
   info.body.append(el('h3','',m.label),panel('计算口径',m.rule));
   if(!v||v[2]==null)info.body.append(panel('先补样本',!v?'这个格子没有样本，无法比较。':value(m,v,2),'alert'));
   else {
     info.body.append(scopeReading(s,m,record,v));
     if(a){
       const filtered=s.x>=0||s.y>=0;
       if(filtered){
         const note=append('details','xp-notes',el('summary','','全部样本的解读与下一步'),panel('总体解读',a.read,'accent'),panel('核对建议',a.next),refs(a.refs));
         info.body.append(note);
       }else info.body.append(panel('解读提示',a.read,'accent'),panel('下一步',a.next),refs(a.refs));
     }else info.body.append(panel('可说明的范围',stats.limit));
   }
   info.body.append(links(m,s),append('div','side-actions',button('回到分组','back',()=>update({reportView:'summary'}),'tag-link'),
     ...(stats.pairs.length?[button('逐对回查','query',()=>update({reportView:'pairs'}),'tag-link')]:[])));
   body.append(append('div','duet',left,info.box));
 }
 function render(s,bar,body){
   if(!stats.gap){
     const choices=[['summary','分组对照','pulse']];
     if(stats.pairs.length)choices.push(['pairs','配对回查','query']);
     choices.push(['read','解读与行动','check']);
     tools(bar,choices,'reportView',s.reportView);
   }
   if(stats.gap||s.reportView==='summary'){
     standard.render({...s,sub:'analysis'},el('div'),body);
     if(!stats.gap)headings(x.data.core.pages.find(p=>p.type==='analysis').title);
     if(!stats.gap){
       const label=body.querySelector('#analysis-info .info-title');
       if(stats.pairs.length){
         const act=opt('逐对看','query',()=>update({reportView:'pairs',subset:'all'}),'open-pairs','tag-link');
         label.append(act);
       }
     }
   }else{
     if(s.reportView==='pairs'){headings(['哪几对改善，','哪几对有例外？']);detail(s,body)}
     else {headings(['把指标放在一起，','下一步查什么？']);explain(s,body)}
   }
 }
 return {render,leave:standard.leave};
};
