/* One path, three lenses. Sequence arrows represent the author's explicit edge types. */
window.ExploreViews.journey=function(x){
 const {$,el,icon,num,select,append,opt,press,button,tools,side,panel,refs,state,order,cfg,ix,nodes,edges,paths,byNode,
        update,jump,routePatch,locate,related,whyFor,goIssue,impact,goSource,openCase,headings,spotlight,get}=x;
 const player=x.player();
 function pathName(id){return ix.paths[id].title}
 function activePath(s,body){
   const route=ix.paths[s.path],row=paths[s.path];
   const active=nodes[s.act],edge=edges[s.edge],index=row[s.position]===s.act?s.position:row.indexOf(s.act);
   const area=el('div','frame xp-path-main xp-stack');
   const picker=select('业务路径',x.list(order.paths,pathName),s.path,v=>locate(paths[v][0],v),'path-picker');
   const cap=append('div','board-title',append('h2','',icon('flow'),picker),el('small','',route.unit));
   const grid=el('div','xp-track');
   grid.dataset.steps=row.length;
   const n=row.length<=2?row.length:3;
   grid.style.setProperty('--across',n);grid.style.setProperty('--strips',Math.ceil(row.length/n));
   for(let i=0;i<row.length;i++){
     const k=row[i],a=nodes[k],j=Math.floor(i/n),col=j%2?n-i%n:1+i%n;
     const b=el('button','xp-stop');
     b.dataset.act=k;b.dataset.focus='step-'+i;b.type='button';
     b.style.setProperty('--r',1+j*2);b.style.setProperty('--c',col*2-1);
     press(b,i===index&&!edge);b.dataset.active=!!edge&&[edge.source,edge.target].includes(k);
     const top=append('div','row-end',el('b','xp-no',num(i+1)),el('span','quiet',cfg.roles?.[k]||a.kind));
     b.append(top,el('strong','',a.title),state(a.state));
     b.onclick=()=>{update({...routePatch(s.path,k),position:i,edge:null,lens:'business'});spotlight()};
     grid.append(b);
     if(i===row.length-1)continue;
     const edgeId=route.edges[i],link=edges[edgeId],down=i%n===n-1;
     const name=link.basis==='有据'?link.kind:link.basis;
     const arrow=el('button','xp-path-link');
     arrow.type='button';arrow.dataset.edge=edgeId;arrow.dataset.tone=name;arrow.dataset.focus='arrow-'+i;
     arrow.dataset.direction=down?'down':j%2?'left':'right';press(arrow,edgeId===s.edge);
     arrow.style.setProperty('--r',String(1+2*j+Number(down)));
     arrow.style.setProperty('--c',String(col*2-1+(down?0:j%2?-1:1)));
     arrow.title=link.label+' · '+link.reason;arrow.setAttribute('aria-label',name+' · '+link.label);
     arrow.append(el('span','',name),icon('right'));
     arrow.onclick=()=>{update({edge:edgeId});spotlight()};
     grid.append(arrow);
   }
   const foot=append('div','xp-foot',icon('shield'),el('span','',route.scope));
   const caseKey=cfg.paths[s.path].case;
   if(caseKey)foot.append(opt('看事件','clock',()=>openCase(caseKey),'path-replay','pv-link primary'));
   area.append(cap,grid,foot);
   let info;
   if(edge){
     info=side(edge.label,'link',state(edge.basis));
     const back=opt('回到步骤','back',()=>update({edge:null}),'unfocus-edge','tag-link');
     const hop=k=>button(nodes[k].title,'flow',()=>update({...routePatch(s.path,k),position:route.edges.indexOf(s.edge)+Number(k===edge.target)}));
     const line=append('div','xp-hop',hop(edge.source),icon('right'),hop(edge.target));
     info.body.append(line,panel(edge.kind,edge.reason),panel('影响范围',edge.kind!=='依赖'?'这里只表示顺序或关联，改动影响不会沿这条线自动传递。':edge.basis==='有据'?'可纳入下游复核范围。是否真正受影响，仍要检查输入契约和回归结果。':'只检查这一跳，缺少进一步证据时停止传播。'),
       button('从上游查改动影响','switch',()=>impact(edge.source)),append('div','side-actions',back,refs(edge.refs)));
   }else{
     info=side('步骤 '+num(index+1),'scene',state(active.state));
     const target=info.body;
     tools(target,[['business','业务'],['how','实现'],['diagnose','诊断']],'lens',s.lens);
     target.append(el('h3','',active.title));
     if(s.lens==='business'){
       target.append(el('p','text-aside',active.summary));
       if(index>0){
         const e=edges[route.edges[index-1]];
         target.append(panel('上一步 · '+e.label,e.reason));
       }
       if(index<row.length-1){
         const e=edges[route.edges[index]];
         target.append(panel('接下来 · '+e.label,e.reason,'accent'));
       }
       const others=byNode[s.act].filter(p=>p!==s.path);
       if(others.length)target.append(append('div','xp-pills',el('b','quiet','同一步还出现在'),...others.map(p=>button(pathName(p),'switch',()=>locate(s.act,p),'tag-link'))));
       target.append(related(s.act,{diagnose:false,source:false}));
     }else if(s.lens==='how'){
       for(const [k,v] of Object.entries(active.details))target.append(panel(k,v));
       if(!cfg.symbols?.[s.act]&&!cfg.modules[s.act])target.append(el('p','quiet','档案只给出了业务材料，具体实现位置待核。'));
       target.append(related(s.act,{diagnose:false}));
     }else{
       const issues=order.findings.filter(k=>ix.findings[k].node===s.act);
       if(issues.length)for(const k of issues){
         const finding=ix.findings[k];
         const fixed=cfg.closed?.includes(k);
         target.append(panel(fixed?'已修订 · 历史观察':finding.kind,finding.observation,fixed?'':'alert'),button(finding.title,'query',()=>goIssue(k)));
       }
       else target.append(panel('覆盖边界',route.scope),el('p','quiet','此步骤没有单列问题。结合路径范围检查，不能据此判断已整体验收。'));
       if(cfg.tests?.[s.act])target.append(panel('回归检查',cfg.tests[s.act].probe));
       target.append(opt('查看改动影响','switch',()=>impact(s.act),'step-impact'));
     }
     target.append(append('div','side-actions',refs(active.refs),opt('数据流转','flow',()=>{
       const f=cfg.paths[s.path].flow;
       const step=cfg.flows[f].steps.findIndex(a=>a.node===s.act);
       const flowNotice=step<0?'「'+active.title+'」未单列流转记录。这里展示所属路径的相关分支。':'';
       jump('data',{sub:'flow',flow:f,step:Math.max(0,step),flowMode:'steps',flowNotice});
     },'step-flow','tag-link')));
   }
   body.append(append('div','duet xp-route',area,info.box));
 }
 function eventPath(s,body){
   const record=cfg.cases[s.caseId],data=x.data.evidence[record.proof],events=data.rows,index=s.event;
   const step=record.steps[index],last=index===events.length-1;
   const {control,seek}=player.control('case',index,events.length,(i,replace)=>{
     const id=record.steps[i].node;
     update({...routePatch(record.path,id),journey:'case',caseId:s.caseId,event:i,caseKey:s.caseKey+1},replace);
   });
   const selectCase=select('回放案例',x.list(order.cases,k=>cfg.cases[k].name),s.caseId,v=>{player.cancel();openCase(v)},'case-picker');
   const left=el('div','frame xp-stack xp-record');
   const list=el('div','xp-record-list');
   for(let i=0;i<events.length;i++){
     const b=el('button','xp-record-row');b.type='button';press(b,i===index);
     b.dataset.eventIndex=i;b.dataset.focus='case-'+i;b.dataset.past=i<index;
     const visible=i<=index,entry=events[i];
     b.append(el('b','xp-time',visible?entry[0]:num(i+1)),append('span','xp-pin',icon(i<index?'tick':i===index?'clock':'right')),
      el('strong','',visible?record.steps[i].action:'下一条记录'),el('span','',visible?entry.slice(1,entry.length>3?-1:undefined).join(' · '):'点此查看该时点'));
     b.onclick=()=>{seek(i);spotlight()};list.append(b);
   }
   left.append(append('div','board-title',selectCase,control),append('div','xp-current-event',el('b','',events[index][0]+' · '+step.action),el('span','',step.result)),list,append('div','xp-foot',icon('shield'),el('span','',record.limit)));
   const info=side('当时可见','clock',state(last?'记录结束':'模拟回放'));
   info.body.append(el('small','quiet',record.scope),el('strong','xp-hero',events[index][0]),el('h3','',step.action),
       el('p','text-aside',step.result),panel('对应步骤',nodes[step.node].title),
       opt('回到该步骤','flow',()=>locate(step.node,record.path),'case-act'));
   const finding=whyFor(step.node);
   if(finding&&last)info.body.append(button('核对该问题','query',()=>goIssue(finding)));
   info.body.append(append('div','side-actions',opt('整组凭证','evidence',()=>{player.cancel();x.openProof(record.proof)},'case-source','tag-link'),
     opt('查看实现','stack',()=>locate(step.node,record.path,'how'),'case-how','tag-link')));
   body.append(append('div','duet',left,info.box));
 }
 function render(s,bar,body){
   const isCase=s.journey==='case'&&!!s.caseId;
   const title=isCase?'这笔记录，走到了哪一步？':ix.paths[s.path].question;
   const i=title.indexOf('，');headings(i<0?[title,'']:[title.slice(0,i+1),title.slice(i+1)]);
   if(order.cases.length)tools(bar,[['path','决策路径','flow'],['case',isCase||cfg.paths[s.path].case?'事件回放':'其他回放','clock']],'journey',s.journey,v=>{
     player.cancel();if(v==='case')openCase(s.caseId||order.cases[0],isCase?s.event:0);else locate(s.act,s.path);
   });
   if(isCase)eventPath(s,body);else {player.cancel();activePath(s,body)}
 }
 return {render,leave:player.cancel};
};
/* A module can be inspected as a graph or as an explicitly reviewed source locator. */
window.ExploreViews.architecture=function(x,old){
 const {$,el,icon,opt,button,append,tools,select,press,side,panel,refs,state,order,cfg,ix,nodes,arch,
        update,jump,locate,related,goModule,actFor,goSource,headings,spotlight}=x;
 const graph=old.architecture(x);
 const sourceNodes=order.nodes.filter(k=>cfg.symbols?.[k]);
 function render(s,bar,body){
   const id=s.sourceId||actFor(s.mod,s.path),row=nodes[id];
   if(s.tech==='graph'){
     graph.render(s,bar,body);
     const legend=bar.querySelector('.tech-legend');
     if(legend)legend.classList.add('xp-legend');
     const oldRef=body.querySelector('.code-ref');
     const code=opt(cfg.symbols?.[id]?'定位源码':'核对依据','link',()=>id?goSource(id):update({tech:'code'}),'find-source','pv-link');
     oldRef.after(append('div','row-end',code,...(id?[button('看步骤','flow',()=>locate(id),'tag-link')]:[])));
     if(id&&x.ruleFor(id))code.parentElement.append(button('试算','decision',()=>x.goRule(x.ruleFor(id)),'tag-link'));
   }else{
     graph.leave();headings(['从业务动作，','追到实现位置']);
     const list=el('div','xp-places local-scroll'),main=el('div','frame xp-stack xp-source-main');
     const model=arch.modules[s.mod];
     const record=cfg.symbols?.[id]?.[s.symbol];
     const records=cfg.symbols?.[id]||[];
     for(const k of sourceNodes){
       const entry=cfg.symbols[k];
       const b=el('button','xp-place');b.type='button';b.dataset.source=k;b.dataset.focus='src-'+k;
       b.append(append('span','',el('b','',nodes[k].title),el('small','',entry[0].file.split('/').pop())),
         el('code','',entry[0].symbol.split('.').pop()),el('span','quiet',entry.length+' 处'),icon('arrow'));
       b.onclick=()=>{goSource(k);spotlight()};press(b,id===k);list.append(b);
     }
     if(!sourceNodes.length)list.append(el('p','pv-info','没有随附可定位的函数。当前只能核对模块说明与证据范围。'));
     main.append(append('div','board-title',append('h2','',icon('system'),'实现索引'),el('small','',sourceNodes.length+' 个步骤 · '+sourceNodes.reduce((n,k)=>n+cfg.symbols[k].length,0)+' 处定位')),
       list,append('div','xp-foot',icon('shield'),el('span','','源码定位只支持静态复核。运行版本、权限生效和外部响应需查独立凭证。')));
     const info=side('实现定位','link',state(record?.digest?'有静态记录':'材料标注'));
     const detail=info.body;
     detail.append(el('h3','',row?.title||model.label));
     if(record){
       if(records.length>1)detail.append(select('选择实现位置',records.map((r,i)=>[i,r.symbol.split('.').pop()]),s.symbol,v=>update({symbol:Number(v)}),'symbol-select'));
       const block=el('div','xp-code');
       block.append(el('small','',record.file),el('code','',record.symbol));
       if(record.lines)block.append(el('b','','第 '+record.lines.join('–')+' 行'));
       detail.append(block,el('p','text-aside',record.note));
       if(record.digest){
         const hash=el('details','xp-hash');
         hash.append(el('summary','','文件指纹 · '+record.digest.slice(0,12)),el('code','','SHA-256  '+record.digest));
         detail.append(hash);
       }
       detail.append(related(id,{source:false,module:false,step:true}),append('div','side-actions',refs(record.refs),
         ...(cfg.modules[id]?[button('关联模块','stack',()=>goModule(cfg.modules[id]),'tag-link')]:[])));
     }else{
       detail.append(panel('记录位置',model.source),el('p','text-aside',model.summary),el('p','quiet','当前步骤无独立源码定位记录。'));
       detail.append(button('核对模块材料','evidence',()=>x.openProof(model.proof)));
     }
     body.append(append('div','duet xp-source-grid',main,info.box));
     const active=list.querySelector('[aria-pressed=true]');
     if(active&&!x.narrow())list.scrollTop=Math.max(0,active.offsetTop-list.offsetTop-list.clientHeight*.35);
   }
   tools(bar,[['graph','分层架构','stack'],['code','实现定位','link']],'tech',s.tech,v=>update({tech:v}));
 }
 return {render,leave:graph.leave};
};
