window.ProjectViews.architecture=function(ui){
 'use strict';
 const {$,el,icon,button,append,press,lookup,arch,atlas,available,jump,openProof,update,goModule,goObject,goBlueprint,narrow,small,num}=ui;
 const stages=['inbox','shield','decision','stack','check','data','clock'];
 let cleanup=null;
 const leave=()=>{cleanup?.();cleanup=null};
 function render(s,tools,body){
   leave();
   const active=arch.routes[s.scene], selected=arch.modules[s.mod];
   const links=active.links.map(i=>arch.edges[i]), linked=links.filter(e=>[e.a,e.b].includes(s.mod));
   const cards=new Map();
   const legend=append('div','tech-legend',el('span','solid','流程与依赖'),el('span','dashed','建议与关联'),el('span','pending','待核'));
   const short=button(s.allTech?'只看关联':'全部模块','stack',()=>update({allTech:!s.allTech}),'pv-link expand-modules');
   short.setAttribute('aria-pressed',String(s.allTech));short.dataset.focus='show-architecture';
   tools.append(legend,short);
   const grid=el('div','duet tech-grid'), board=el('div','frame tech-board'), canvas=el('div','tech-canvas');
   const bar=el('div','board-title');
   bar.append(append('h2','',icon(lookup.get(s.scene).icon),lookup.get(s.scene).label),
    el('small','',active.ids.length+' 个关联模块  /  共 '+Object.keys(arch.modules).length+' 个'));
   board.append(bar,canvas);canvas.dataset.show=String(s.allTech);
   function selectModule(k){
     goModule(k);
     if(narrow())$('#module-info').scrollIntoView({block:'start',behavior:'instant'});
   }
   arch.layers.forEach((layer,i)=>{
     const row=el('div','tech-row');
     const head=append('div','tech-cap',append('b','',icon(stages[i%stages.length]),layer.name),el('span','',layer.hint));
     row.style.setProperty('--tier','var(--'+['teal','gold','purple','positive','teal'][i%5]+')');
     row.style.setProperty('--slots',layer.ids.length);
     const cells=el('div','tech-nodes');
     for(const id of layer.ids){
       const m=arch.modules[id], activeNode=active.ids.includes(id), highlight=s.mod===id;
       const b=el('button','tech-node');
       b.type='button';b.dataset.module=id;b.dataset.focus='module-'+id;
       b.dataset.lit=String(activeNode);press(b,highlight);
       b.setAttribute('aria-label',layer.name+' · '+m.label+'，'+m.hint+'，'+m.status);
       b.title=m.summary;
       b.append(el('b','',m.label),el('span','',m.hint));
       if(m.status==='待核')b.classList.add('uncertain');
       b.onclick=()=>selectModule(id);cards.set(id,b);cells.append(b);
     }
     row.append(head,cells);canvas.append(row);
   });
   const info=el('aside','frame side-info');info.id='module-info';
   const tag=el('span','status-tag',selected.status);tag.dataset.state=selected.status;
   info.append(append('div','info-title',append('h2','',icon('flow'),'模块详情'),tag));
   const detail=el('div','side-content');detail.tabIndex=0;
   const title=append('div','row-end',el('h3','',selected.label));
   const backNode=selected.nodes.find(k=>ui.focus.get(s.scene).has(k));
   if(backNode)title.append(button('回看蓝图','back',()=>goBlueprint(backNode),'tag-link'));
   detail.append(title,el('p','text-aside',selected.summary));
   const code=append('div','code-ref',icon('link'),el('span','',selected.source));code.title='项目快照中的依据位置';detail.append(code);
   const list=el('div','dependencies');
   for(const e of linked){
     const incoming=e.b===s.mod,id=incoming?e.a:e.b;
     const go=el('button','dependency');go.type='button';go.dataset.trace=id;go.dataset.focus='trace-'+id;
     go.onclick=()=>selectModule(id);
     go.append(el('small','',incoming?'上游':'下游'),el('b','',arch.modules[id].label),icon('arrow'),el('span','',e.kind+' · '+e.reason));
     list.append(go);
   }
   detail.append(list);
   const chips=el('div','link-line');
   for(const obj of selected.objects){
     if(available('data')){
       const chip=button(atlas.objects[obj].label,'data',()=>goObject(obj),'pv-link obj-chip');
       chip.dataset.objectJump=obj;chips.append(chip);
     }else chips.append(el('span','pv-info',atlas.objects[obj].label));
   }
   detail.append(append('div','data-uses',el('h4','','关联数据'),chips));
   const proof=button('查看依据','evidence',()=>openProof(selected.proof),'tag-link');
   proof.dataset.proof=selected.proof;
   const actions=append('div','side-actions',proof);
   if(available('data'))actions.append(button('数据关系','right',()=>goObject(selected.objects[0]),'pv-link primary'));
   detail.append(actions);
   info.append(detail);
   grid.append(board,info);body.append(grid);
   cleanup=window.PVLines(canvas,links.map(e=>({
     ...e,left:cards.get(e.a),right:cards.get(e.b),note:e.reason,
     color:e.kind==='待核'?'warning':e.kind==='建议'?'purple':e.kind==='关联'?'muted':e.kind==='授权'?'gold':'teal',
     dashed:['建议','关联','待核'].includes(e.kind),undirected:e.kind==='关联'
   })));
 }
 return {render,leave};
};
