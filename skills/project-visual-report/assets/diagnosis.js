/* Progress is a set of claims with evidence, not an invented completion rate. */
window.ExploreViews.health=function(x){
 const {$,el,num,icon,button,append,press,select,line,opt,side,tools,spotlight,panel,state,refs,jump,update,locate,related,goRule,goSource,
        order,cfg,objects,nodes,ix,edges,paths,findings,headings,goIssue,impact}=x;
 const closed=new Set(cfg.closed||[]),open=k=>!closed.has(k);
 const variants=['已验证','模拟验证','已实现','设计中','待核','虚构示例'].filter(k=>order.nodes.some(n=>nodes[n].state===k));
 const tone=k=>({'已验证':'positive','模拟验证':'teal','已实现':'purple','设计中':'muted','待核':'warning','虚构示例':'gold'}[k]);
 function grid(s,body){
   const id=s.reviewNode,n=nodes[id],focused=s.viewed&&paths[s.viewed]?.includes(id)?s.viewed:x.pathFor(id,s.path);
   const head=el('div','xp-progress-key');
   for(const status of variants){
     const ids=order.nodes.filter(k=>nodes[k].state===status);
     const b=press(button(status,null,()=>update({stage:s.stage===status?'':status,reviewNode:ids[0],viewed:null,reviewIndex:undefined}),'xp-token'),s.stage===status);
     b.style.setProperty('--tone','var(--'+tone(status)+')');b.dataset.stage=status;
     b.append(el('strong','',ids.length));head.append(b);
   }
   const board=el('div','xp-coverage xp-autoscroll local-scroll');
   const longest=Math.max(...order.paths.map(p=>paths[p].length));
   board.style.setProperty('--n',String(longest));
   for(const path of order.paths){
     const p=ix.paths[path],row=el('div','xp-health-row');row.dataset.hot=path===focused;
     const label=button(p.title,null,()=>locate(p.start,path),'xp-health-label');label.title=p.question;row.append(label);
     for(const [i,k] of paths[path].entries()){
       const step=nodes[k];
       const tile=press(button(num(i+1),null,()=>{update({reviewNode:k,viewed:path,stage:'',reviewIndex:i});spotlight()},'xp-check-tile'),k===id);
       tile.dataset.claim=k;tile.dataset.origin=path;tile.dataset.focus='claim-'+path+'-'+i;tile.dataset.dim=!!s.stage&&step.state!==s.stage;
       tile.style.setProperty('--tone','var(--'+tone(step.state)+')');
       tile.title=p.title+' · '+step.title+' · '+step.state;tile.setAttribute('aria-label',tile.title);
       if(x.whyFor(k))tile.append(el('i',''));row.append(tile);
     }
     board.append(row);
   }
   const main=append('div','frame xp-stack xp-checks',append('div','board-title',append('h2','',icon('stack'),order.paths.length+' 条路径 · '+order.nodes.length+' 个独立步骤'),head),board,
      append('div','xp-foot',icon('pointer'),el('span','','数字是路径内的步骤。颜色表示证据范围，圆点表示有关联诊断。跨路径的同一步只计一次。')));
   const info=side('验证状态','check',state(n.state));
   info.body.append(el('p','quiet',ix.paths[focused].title+' · 第 '+((paths[focused][s.reviewIndex]===id?s.reviewIndex:paths[focused].indexOf(id))+1)+' 步'),el('h3','',n.title),
     el('p','text-aside',n.summary),panel('适用范围',ix.paths[focused].scope));
   const issues=order.findings.filter(k=>findings[k].node===id);
   for(const k of issues)info.body.append(button((closed.has(k)?'已修订 · ':'')+findings[k].title,'query',()=>goIssue(k)));
   if(n.details['待核'])info.body.append(panel('仍缺什么',n.details['待核'],'alert'));
   info.body.append(related(id,{module:false,object:false,diagnose:false}),
     append('div','side-actions',refs(n.refs),button('看业务路径','flow',()=>locate(id,focused,'business',s.reviewIndex),'tag-link'),button('看影响','switch',()=>impact(id),'tag-link')));
   body.append(append('div','duet xp-progress',main,info.box));
 }
 function issues(s,body){
   const group=k=>closed.has(k)?'已修订':findings[k].kind;
   const kinds=['全部',...new Set(order.findings.map(group))],sel=s.filter==='all'?'全部':s.filter;
   const matches=category=>order.findings.filter(k=>category==='全部'||group(k)===category);
   const keys=matches(sel).sort((a,b)=>{const score=k=>closed.has(k)?4:findings[k].kind==='已确认问题'?0:findings[k].kind==='风险假设'?1:2;return score(a)-score(b)});
   const chosen=keys.includes(s.issue)?s.issue:keys[0],f=findings[chosen];
   const tag=select('诊断分类',kinds.map(k=>[k,k+' · '+matches(k).length]),sel,v=>update({filter:v,issue:matches(v)[0]}),'issue-filter');
   const main=el('div','frame xp-stack xp-issues');
   const list=el('div','xp-list xp-autoscroll local-scroll');
   main.append(append('div','board-title',append('h2','',icon('query'),'复核清单'),tag),list,
     append('div','xp-foot',icon('shield'),el('span','','历史修订与待处理问题分开。观察、影响和通过条件均以条目所附材料为限。')));
   for(const k of keys){
     const a=findings[k],b=el('button','xp-issue');b.type='button';b.dataset.issue=k;b.dataset.focus='issue-'+k;press(b,k===chosen);
     b.append(state(group(k)),append('div','',el('b','',a.title),el('p','',a.observation)),icon('arrow'));
     b.onclick=()=>{update({issue:k});spotlight()};list.append(b);
   }
   if(!f){list.append(el('p','pv-info','本次没有单列的复核项。资料的覆盖范围仍需检查。'));body.append(main);return}
   const info=side('怎样复核','guard',state(group(chosen)));
   info.body.append(el('h3','',f.title));
   if(f.expected)info.body.append(panel('原定条件',f.expected));
   info.body.append(panel('影响',f.impact,'alert'),panel('最小检查',f.check,'accent'),panel('通过条件',f.accept,'strong'));
   const chain=append('div','xp-pills',button('回到问题步骤','flow',()=>locate(f.node,undefined,'diagnose')),button('追改动影响','switch',()=>impact(f.node)));
   for(const k of order.cases){
     const c=cfg.cases[k],i=c.steps.findIndex(item=>item.node===f.node);
     if(i>=0){
       const mark=x.data.evidence[c.proof].emphasis?.find(j=>c.steps[j]?.node===f.node);
       chain.append(button('回看事件','clock',()=>x.openCase(k,mark??i)));
     }
   }
   const metric=statsIndex(chosen);
   if(metric>=0&&x.stats.pairs?.length)chain.append(opt('查退步配对','pulse',()=>jump('analysis',{metric,x:-1,y:-1,reportView:'pairs',subset:'worse'}),'issue-pairs'));
   const rev=order.revisions.find(k=>cfg.revisions[k].node===f.node);
   if(rev)chain.append(button('看修订','switch',()=>update({check:'versions',revision:rev})));
   info.body.append(chain,refs(f.refs));body.append(append('div','duet xp-review',main,info.box));
   const hit=list.querySelector('[aria-pressed=true]');
   if(hit)list.scrollTop=Math.max(0,hit.offsetTop-list.clientHeight*.45);
 }
 function statsIndex(finding){return x.stats.metrics?.findIndex(m=>cfg.metrics?.[m.id]?.finding===finding)??-1}
 function propagate(start){
   const queue=[start],known=new Map([[start,[]]]),uncertain=new Map();
   for(const key of queue){
     for(const e of Object.values(edges)){
       if(e.source!==key||e.kind!=='依赖')continue;
       const path=[...known.get(key),e.id];
       if(e.basis!=='有据'){if(!uncertain.has(e.target))uncertain.set(e.target,path)}
       else if(!known.has(e.target)){known.set(e.target,path);queue.push(e.target)}
     }
   }
   for(const k of known.keys())uncertain.delete(k);
   known.delete(start);
   return {known,uncertain};
 }
 function changes(s,body){
   const id=s.target,n=nodes[id],{known,uncertain}=propagate(id);
   const direct=[...known].filter(([k,sequence])=>sequence.length===1);
   const indirect=[...known].filter(([k,sequence])=>sequence.length>1);
   const cases=cfg.tests||{},t=cases[id];
   const main=el('div','frame xp-stack xp-change');
   const choose=k=>update({target:k,via:null});
   const pick=select('改动的步骤',x.names(order.nodes,nodes),id,choose,'change-target');
   const row=append('div','board-title',append('h2','',icon('switch'),'假设改动'),pick);
   const sample=el('div','xp-pills xp-try');
   if(Object.keys(cases).length){
     const field=select('选择回归案例',[['','选一个变更例子'],...x.list(Object.keys(cases),k=>cases[k].change)],t?id:'',k=>{if(k)choose(k)},'change-example');
     sample.append(field);
   }
   main.append(row);
   const map=el('div','xp-effects');
   const source=append('div','xp-from',icon('decision'),append('div','',el('small','','起点'),el('strong','',n.title)),sample);
   map.append(source);
   const columns=el('div','xp-impact-levels');
   for(const [kind,tag,rows] of [['direct','直接依赖',direct],['indirect','间接依赖',indirect],['pending','待核即停',[...uncertain]]]){
     const column=append('div','xp-impact-col',append('div','row-end',el('b','',tag),el('b','',rows.length)));column.dataset.tier=kind;
     if(!rows.length)column.append(el('p','quiet',kind==='pending'?'没有待核依赖':'无已证路径'));
     for(const [k,route] of rows){
       const chip=el('button','xp-impact-chip');chip.type='button';chip.dataset.impact=k;chip.dataset.focus='impact-'+k;
       chip.append(el('b','',nodes[k].title),append('small','',route.length+' 跳 · '+edges[route.at(-1)].label,icon('arrow')));
       chip.onclick=()=>{update({via:s.via===k?null:k});spotlight()};
       press(chip,s.via===k);column.append(chip);
     }
     columns.append(column);
   }
   map.append(columns);
   const exclude=Object.values(edges).filter(e=>e.source===id&&e.kind!=='依赖');
   const quiet=exclude.length?'不沿'+exclude.map(e=>'「'+e.label+'」').join('、')+'传播。':'没有登记的依赖不能推成“无影响”。';
   main.append(map,append('div','xp-foot',icon('shield'),el('span','','只沿有依据的依赖向下查，遇待核边即停。'+quiet)));
   const chain=known.get(s.via)||uncertain.get(s.via),info=side(chain?'为什么要查':'最小回归检查','flow');
   if(chain){
     info.body.append(append('div','row-end',el('h3','',nodes[s.via].title),button('看回归','back',()=>update({via:null}),'tag-link')));
     chain.forEach((k,i)=>{
       const edge=edges[k];
       info.body.append(append('div','xp-panel '+(edge.basis==='有据'?'':'alert'),el('b','',num(i+1)+' · '+edge.label+' / '+edge.basis),
         el('p','',nodes[edge.source].title+' → '+nodes[edge.target].title),el('p','',edge.reason),refs(edge.refs)));
     });
     info.body.append(button('看该步骤','flow',()=>locate(s.via)),button('改从此处检查','switch',()=>choose(s.via)));
   }else{
     if(t){
       info.body.append(el('h3','',t.change),panel('保持不变',t.keep),panel('怎样检验',t.probe,'accent'),panel('判定标准',t.pass,'strong'),refs(t.refs));
     }else{
       info.body.append(el('h3','',n.title),panel('本次依据',n.summary),panel('待补检查','没有与此步骤配套的回归案例。需先固定输入与版本，再按上游和下游约束核对。','alert'),refs(n.refs));
     }
     info.body.append(related(id,{step:true,diagnose:false,module:false,object:false}));
   }
   body.append(append('div','duet',main,info.box));
 }

 function versions(s,body){
   const main=el('div','xp-versions');
   if(order.revisions.length){
     const v=cfg.revisions[s.revision];
     const buttons=el('div','row-end board-title');
     buttons.append(append('h2','',icon('switch'),'有据修订'),select('修订条目',x.list(order.revisions,k=>cfg.revisions[k].label),s.revision,k=>update({revision:k}),'revision-picker'));
     const compare=append('div','xp-before-after',
       append('div','',el('b','quiet','先前条目'),el('p','',v.before)),icon('right'),
       append('div','',el('b','teal','当前条目'),el('p','',v.after)));
     const context=append('div','xp-foot',el('span','',v.scope),refs(v.refs),button('核对步骤','flow',()=>locate(v.node)));
     main.append(append('div','frame xp-stack',buttons,compare,context));
   }
   const diff=x.X.diff;
   if(diff){
     const section=append('div','frame xp-stack',append('div','board-title',append('h2','',icon('stack'),'档案变更'),el('small','',diff.previous+' → '+cfg.snapshot)));
     const names={nodes:'步骤',edges:'关系',paths:'路径',evidence:'证据',findings:'诊断'};
     const list=el('div','xp-diff-list');
     for(const [k,row] of Object.entries(diff.groups)){
       const line=append('div','xp-diff-row',el('b','',names[k]));
       for(const [type,label] of [['added','新增'],['removed','移出'],['changed','修改']]){
         const sub=append('div','',el('b','',label+' '+row[type].length));
         if(row[type].length)sub.append(el('p','',row[type].join(' · ')));line.append(sub);
       }
       list.append(line);
     }
     section.append(list,append('div','xp-foot',icon('shield'),el('span','','仅比较两次档案条目。范围、材料和权限也会改变记录，需另查实际版本和执行结果。')));
     main.append(section);
   }
   body.append(main);
 }
 function render(s,bar,body){
   const keys=[['status','进度矩阵','stack'],['findings','问题复核','query'],['impact','改动影响','flow']];
   if(order.revisions.length||x.X.diff)keys.push(['versions','版本对照','switch']);
   tools(bar,keys,'check',s.check,v=>update({check:v,via:null}));
   if(s.check==='findings')headings(['已知问题，','下一步怎样验证？']);
   if(s.check==='impact')headings(['改动这一步，','哪些地方需要复核？']);
   if(s.check==='versions')headings(['对照前后记录，','哪些说法更新了？']);
   ({status:grid,findings:issues,impact:changes,versions})[s.check](s,body);
 }
 return {render};
};
