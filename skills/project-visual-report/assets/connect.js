/* Extend a deck only in explorer builds. Other report bundles use the original controllers. */
(()=>{
 const makeDeck=window.ProjectDeck, V=window.ProjectViews, old={data:V.data,architecture:V.architecture};
 window.ProjectDeck=function(ui){
   const {$,get,data,update,lookup}=ui;
   const {pages,arch,stats}=data.core;
   let x;
   for(const pg of pages.slice(1)){
     V[pg.type]=raw=>{
       if(!x)x=window.ExplorerUI(raw);
       const factory=window.ExploreViews[pg.type];
       if(!factory&&pg.type==='rules')return {render(s,tools,body){
         body.append(x.append('div','data-gap frame',x.icon('decision'),x.el('h2','','缺少可核对的算式'),x.el('p','text-aside',x.cfg.gap),
           x.button('查看步骤','flow',()=>x.locate(s.act))));
       }};
       return factory(x,old);
     };
   }
   const deck=makeDeck(ui);
   const {el,append,icon,button,opt,select,jump,locate,paths,ix,cfg,order,ruleFor,actFor,moduleFor,whyFor,objectFor}=x;
   const root=$('#bp'),bar=$('#chapters');
   root.classList.add('is-report','xp');root.dataset.length='mid';
   window.ExplorerSearch(x);
   const quick=select('选择拆解视图',pages.map((p,i)=>[p.type,ui.num(i+1)+' · '+p.label]),pages[0].type,v=>jump(v),'chapter-picker');
   bar.after(append('div','jump-chapter',icon('stack'),quick));
   function reflow(){
     root.classList.remove('rp-condense','rp-limit','rp-picker');
     if(bar.scrollWidth>bar.clientWidth+1)root.classList.add('rp-condense');
     if(bar.scrollWidth>bar.clientWidth+1)root.classList.add('rp-limit');
     if(bar.scrollWidth>bar.clientWidth+1)root.classList.add('rp-picker');
   }
   if(document.fonts)document.fonts.ready.then(reflow);
   window.addEventListener('pv:layout',reflow);
   window.addEventListener('resize',reflow);
   const watch=new ResizeObserver(reflow);watch.observe($('#native-view'));
   const start=cfg.start[data.default];
   const firstMod=arch.routes[data.default].focus;
   const firstIssue=order.findings.find(k=>!(cfg.closed||[]).includes(k)&&ix.findings[k].kind==='已确认问题')||order.findings[0];
   function initial(){
     return {...deck.initial(),sub:'overview',path:start[0],act:start[1],edge:null,journey:'path',lens:'business',
       caseId:cfg.paths[start[0]].case||order.cases[0],event:0,tech:'graph',sourceId:actFor(firstMod,start[0])||start[1],symbol:0,
       flow:cfg.paths[start[0]].flow,step:0,frame:0,flowMode:'steps',feature:order.features[0],group:'',reading:'plain',
       trial:ruleFor(start[1])||order.rules[0],edits:{},reportView:'summary',pairId:null,subset:'all',
       check:'status',issue:firstIssue,filter:'all',target:start[1],via:null,reviewNode:start[1],revision:order.revisions[0],
       pageNo:0,viewed:null,caseKey:0};
   }
   function resolve(prev,changes){
     const patch={...changes};
     if(patch.page==='journey'&&!patch.path&&prev.page==='data'){
       const id=cfg.dictionary[prev.object]?.node;
       if(id&&paths[prev.path].includes(id))Object.assign(patch,x.routePatch(prev.path,id),{journey:'path',lens:'business'});
     }
     const metricJump=patch.sub==='analysis';
     if(metricJump){patch.page='analysis';delete patch.sub;patch.reportView='summary'}
     if(patch.sub==='relations'&&!patch.page&&prev.page==='analysis')patch.page='data';
     if(patch.page==='architecture'&&patch.mod&&!patch.tech)patch.tech='graph';
     let s=deck.resolve(prev,patch);
     const changed=prev.scene!==s.scene, scenePick=changed||('scene' in patch&&!patch.node&&patch.tab==='detail');
     if(scenePick&&!patch.path){
       [s.path,s.act]=cfg.start[s.scene];
       s.edge=null;s.journey='path';s.lens='business';s.step=0;s.feature=order.features[0];
       if(!patch.sub)s.sub='overview';
       s.event=0;s.caseId=cfg.paths[s.path].case||order.cases[0];
     }
     if((patch.mod||patch.node)&&!patch.act&&!(scenePick&&patch.tab==='detail')){
       const id=actFor(s.mod,s.path);
       if(id){s.path=x.pathFor(id,s.path);s.act=id;s.edge=null;s.journey='path'}
     }
     if((patch.path||changed||s.path!==prev.path||scenePick)&&!patch.flow)s.flow=cfg.paths[s.path].flow;
     if((s.flow!==prev.flow||patch.flow)&&!('frame' in patch)){
       s.step=patch.step??0;s.frame=0;s.flowMode=patch.flowMode||'steps';
     }
     if(s.page==='data'&&s.sub==='flow'&&patch.flow&&!patch.object){
       s.object=cfg.flows[s.flow].steps[s.step].object;s.domain=x.objects[s.object].group;
     }
     if(!('position' in patch)&&(s.path!==prev.path||s.act!==prev.act||patch.path))s.position=undefined;
     if((s.path!==prev.path||patch.path)&&!patch.caseId){s.caseId=cfg.paths[s.path].case||order.cases[0];s.event=0}
     if(s.act!==prev.act||patch.act||scenePick){
       if(!patch.target){s.target=s.act;s.via=null}
       if(!patch.reviewNode){s.reviewNode=s.act;s.viewed=null;s.stage='';s.reviewIndex=s.position}
       if(!patch.issue&&whyFor(s.act))s.issue=whyFor(s.act);
       if(!patch.trial)s.trial=ruleFor(s.act)||order.rules.find(k=>paths[s.path].includes(cfg.rules[k].node))||s.trial;
       if(!patch.feature&&cfg.features[s.act])s.feature=s.act;
     }
     if(s.mod!==prev.mod||patch.mod||scenePick){
       if(!patch.sourceId){s.sourceId=actFor(s.mod,s.path)||null;s.symbol=0}
       if(!patch.tech)s.tech='graph';
     }
     if(s.object!==prev.object){s.group=patch.group??'';s.join=patch.join??null}
     if(s.page==='data'&&s.sub==='matrix')s.lastMatrixObject=s.object;
     if(s.page==='data'&&s.sub==='flow'){
       if(('flow' in patch||'step' in patch||'flowMode' in patch)&&!('flowNotice' in patch))s.flowNotice='';
       s.lastFlowObject=s.object;
     }
     if('metric' in patch||'axis' in patch||'x' in patch||'y' in patch||'table' in patch){
       if(!patch.pairId)s.pairId=null;
       if(!patch.subset)s.subset='all';
     }
     if(patch.page==='rules'&&!patch.trial&&prev.page==='data'){
       const k=order.rules.find(r=>cfg.rules[r].object===s.object);
       if(k)s.trial=k;
     }
     if(patch.page==='health'&&prev.page!=='health'&&!patch.check)s.check='status';
     
     return s;
   }
   const tips={journey:'点步骤看实现，点箭头查关系',data:'结构与用途 · 数据分析另页核算',rules:'仅在此页试算，不提交业务动作',analysis:'选择分组，回查配对和依据',health:'区分已证实的依赖与待核关系'};
   function pause(){
     const playing=$('.xp-play')?.dataset.running==='true';
     window.dispatchEvent(new Event('explore:stop'));
     if(playing)update({caseKey:get().caseKey+1},true);
   }
   window.addEventListener('explore:pause',pause);
   const dialog=$('#proof');
   new MutationObserver(()=>{if(dialog.open)pause()}).observe(dialog,{attributes:true,attributeFilter:['open']});
   let lastKey='';
   function render(s,draw){
     const changed=s.page!==lastKey;lastKey=s.page;
     root.dataset.kind=s.page;quick.value=s.page;
     if(!changed&&s.page==='rules'&&x.editing)return true;
     const result=deck.render(s,draw);
     const t=$('.footer-hint');if(tips[s.page])t.textContent=tips[s.page];
     if(changed)reflow();
     const selected=$('.xp-places [aria-pressed=true],.xp-list [aria-pressed=true],.xp-read-list [aria-pressed=true]');
     if(selected){
       const list=selected.closest('.local-scroll'),box=list.getBoundingClientRect(),hit=selected.getBoundingClientRect();
       if(list.clientHeight&&box.height)list.scrollTop+=(hit.top-box.top-(box.height-hit.height)*.35)*(list.clientHeight/box.height);
     }
     const info=$('#xp-detail');
     if(info&&s.page!=='rules'&&!info.querySelector('.xp-return')){
       info.append(opt('回到所选项','back',()=>{
         const anchor=$('#surface .xp-application [aria-pressed=true].xp-cell,#surface .xp-record-row[aria-pressed=true],#surface [data-focus][aria-pressed=true],#surface .xp-pill[aria-pressed=true],#surface .xp-moment[aria-pressed=true]');
         (anchor||$('#linked')).scrollIntoView({block:anchor?'center':'start',behavior:'instant'});
         anchor?.focus({preventScroll:true});
       },'xp-return','tag-link xp-return'));
     }
     return result;
   }
   function augment(s){
     deck.augment(s);
     const holder=$('#detail .bp-role');
     if(!holder)return;
     const b=opt('拆场景','flow',()=>locate(s.act,s.path),'open-journey','tag-link title-jump');
     holder.append(b);
   }
   document.addEventListener('keydown',e=>{
     if(e.target.closest('input[type=range]')&&['ArrowLeft','ArrowRight'].includes(e.key))e.stopImmediatePropagation();
   },true);
   return {...deck,initial,resolve,render,augment};
 };
})();
