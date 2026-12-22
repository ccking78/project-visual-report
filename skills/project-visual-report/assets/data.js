window.ProjectViews.data=function(ui){
 'use strict';
 const {$,all,el,icon,button,append,press,lookup,arch,atlas,stats,data,openProof,update,available,goModule,goObject,goMetric,narrow,small,select,line,headings,jump,toTop}=ui;
 const {objects,joins,adjacent}=atlas;
 const axes=stats.axes||[],dimensions=stats.dimensions||[],metrics=stats.metrics||[];
 let stop=null;
 const leave=()=>{stop?.();stop=null};
 const label=id=>objects[id].label;
 const total=stats.cells?.['-1,-1'];
 const count=Object.keys(objects).length;
 const names=new Map();
 for(const [key,d] of Object.entries(objects)){
   if(!names.has(d.group))names.set(d.group,[]);
   names.get(d.group).push(key);
 }
 function picker(s){
   const field=el('select','pv-select');field.id='dictionary';
   field.setAttribute('aria-label','选择数据对象');
   for(const [group,keys] of names){
     const bucket=el('optgroup');bucket.label=group;
     for(const k of keys)bucket.append(new Option(label(k),k));
     field.append(bucket);
   }
   field.value=s.object;
   field.onchange=()=>update({object:field.value});
   return field;
 }
 const pairs=(s,x=s.x,y=s.y)=>stats.cells[x+','+y];
 const chosen=(s)=>[s.x,s.y].map((idx,i)=>axes[i][idx]).filter(Boolean).join(' × ')||'全部样本';
 const matrixKeys=(axis,i)=>axis===0?[i,-1]:[-1,i];
 const scoreLabel=m=>m.op==='rate'?'个百分点':m.unit;
 const compact=(v)=>{
   if(v===null||v===undefined)return '—';
   const [head,tail]=String(v).split('.');
   return head.replace(/\B(?=(\d{3})+(?!\d))/g,',').replace('-','−')+(tail===undefined?'':'.'+tail);
 };
 const f=(v,m)=>v==null?'—':compact(v)+(m.op==='rate'?'%':'');
 const sign=v=>(Number(v)>0?'+':'')+compact(v);
 const status=(v,m)=>v==null||m.better==='neutral'||Number(v)===0?'flat':(Number(v)>0)===(m.better==='up')?'better':'worse';
 const validDesc=(record,metric)=>{
   if(!record)return '无样本';
   const entry=record.v[metric];
   if(!entry[7])return '数值缺失';
   return entry[2]===null?'分母为零':entry[7]===record.n?record.n+' 对':entry[7]+' / '+record.n+' 对';
 };
 const scaleBtn=(value,act,text,kind,fn,id)=>{
   const b=press(button(text,kind,fn,'choice'),value===act);
   b.dataset.focus=id;b.id=id;return b;
 };
 function metricPick(s,id='metric'){
   return select('经营指标',metrics.map((m,i)=>[i,m.label]),s.metric,val=>{
     update({metric:Number(val),sub:'analysis'});if(s.sub!=='analysis')toTop();
   },id);
 }
 function viewChoice(s,holder){
   const bar=el('div','seg view-choices');
   for(const [id,text,pic] of [['relations','数据关系','flow'],['analysis','经营分析','pulse']]){
     const b=scaleBtn(id,s.sub,text,pic,()=>{update({sub:id});toTop()},'view-'+id);b.dataset.mode=id;
     bar.append(b);
   }
   holder.append(bar);
 }
 function relation(s,body){
   const id=s.object,obj=objects[id],neighbours=adjacent[id];
   const current=neighbours.includes(s.join)?s.join:
     neighbours.find(i=>joins[i].ratio==='N:M')??neighbours.find(i=>joins[i].a===id)??neighbours[0];
   const link=joins[current];
   const grid=el('div','duet data-grid'),stage=el('div','relationship-main'),card=el('div','frame relation-chart');
   const title=append('h2','',icon('data'),'对象关联');
   title.append(el('small','dict-count',count+' 个对象 · '+joins.length+' 条关系'));
   const dict=append('label','dictionary-control',el('span','quiet','查看对象'),picker(s));
   card.append(append('div','board-title',title,dict));
   const canvas=el('div','map-body');
   const left=el('div','relation-neighbors in'),right=el('div','relation-neighbors out');
   const center=append('div','relation-center',append('div','center-type',icon('data'),obj.group),el('h2','',obj.label),el('span','',obj.grain));
   center.id='focus-entity';
   const arrows=[];
   for(const i of neighbours){
     const edge=joins[i],incoming=edge.b===id,other=incoming?edge.a:edge.b,peer=objects[other];
     const node=el('div','relation-node');node.dataset.active=String(i===current);
     node.dataset.evidence=edge.status;
     const focus=button(peer.label,null,()=>{update({object:other,join:i});if(narrow())$('.relation-chart').scrollIntoView({block:'start'})},'entity');
     focus.dataset.entity=other;focus.setAttribute('aria-label','以'+peer.label+'为中心');
     focus.append(icon('arrow'));
     focus.dataset.focus='entity-'+other;
     const inspect=press(button(edge.ratio,null,()=>{
       update({join:i});
       if(narrow())$('#join-detail').scrollIntoView({block:'nearest'});
     },'cardinality'),i===current);
     inspect.setAttribute('aria-label','查看'+label(edge.a)+'和'+label(edge.b)+'的关联规则');
     inspect.append(el('small','',edge.bridge?'经'+label(edge.bridge):edge.status));
     inspect.dataset.join=String(i);inspect.dataset.focus='join-'+i;inspect.title=edge.on;
     node.append(focus,inspect);
     (incoming?left:right).append(node);
     arrows.push({...edge,kind:edge.ratio,note:edge.on,quiet:i!==current,color:i===current?'gold':edge.status==='待核'?'warning':'teal',
       dashed:edge.status!=='实证'&&edge.status!=='虚构示例',left:incoming?node:center,right:incoming?center:node});
   }
   const hints=['关联起点','关联终点'];
   for(const [n,col] of [left,right].entries()){
     if(!col.childElementCount)col.append(append('div','empty-neighbor',el('b','',hints[n]),el('span','',n?'暂无下游对象':'暂无上游对象')));
     else col.prepend(el('small','rel-label',n?'下游对象':'上游对象'));
   }
   canvas.style.setProperty('--degree',Math.max(1,left.children.length-1,right.children.length-1));
   canvas.append(left,center,right);
   const caption=el('div','join-caption');caption.id='join-detail';
   const kind=el('span','join-kind',link.status);kind.dataset.state=link.status;
   const meta=append('div','join-title',kind,el('b','',label(link.a)),el('strong','',link.ratio),el('b','',label(link.b)));
   if(link.bridge){
     const b=button('经'+label(link.bridge),'link',()=>goObject(link.bridge),'tag-link');b.dataset.bridge=link.bridge;meta.append(b);
   }
   const cycle=button('换条关系','switch',()=>update({join:nextJoin()}),'tag-link');cycle.id='cycle-link';
   function nextJoin(){return neighbours[(neighbours.indexOf(current)+1)%neighbours.length]}
   const head=append('div','row-end',meta);
   if(neighbours.length>1)head.append(cycle);
   caption.append(head,el('p','',link.on+(/[。？！]$/.test(link.on)?'':'。')+' '+link.check));
   card.append(canvas,caption);
   const actions=el('div','frame dim-strip');
   if(stats.gap)actions.append(el('strong','',stats.scope),el('p','quiet',stats.gap));
   else{
     const names=append('div','dim-intro',el('b','','分析维度'),el('span','quiet',stats.scope));
     const axesPick=el('div','entry-axes');
     dimensions.forEach((dim,i)=>{
       const b=button(dim.label,null,()=>jump('data',{sub:'analysis',axis:i,x:-1,y:-1,table:false}),'entry-axis');
       b.dataset.axisEntry=String(i);b.append(el('small','',axes[i].length+' 组'),icon('arrow'));axesPick.append(b);
     });
     const pick=append('label','metric-entry',el('span','quiet','指标'),metricPick(s,'choose-metric'));
     actions.append(names,axesPick,pick);
   }
   stage.append(card,actions);
   const info=el('aside','frame side-info');info.id='entity-info';
   const headRight=el('span','status-tag',obj.group);
   info.append(append('div','info-title',append('h2','',icon('box'),'数据字典'),headRight));
   const content=el('div','side-content');content.tabIndex=0;
   content.append(append('div','row-end',el('h3','',obj.label),el('span','quiet',neighbours.length+' 条关联')),el('p','text-aside',obj.note));
   const facts=el('div','entity-fields');
   for(const [key,text] of [['grain','记录粒度'],['key','关联键'],['fields','关键字段'],['source','数据来源'],['update','更新时点'],['access','可见范围']])facts.append(line(text,obj[key],key));
   content.append(facts,append('div','pv-info',el('strong','','核对要点　'),obj.quality));
   const uses=(arch.uses?.[id]||[]).slice().sort((a,b)=>Number(arch.routes[s.scene].ids.includes(b))-Number(arch.routes[s.scene].ids.includes(a)));
   const tools=el('div','link-line');
   if(available('architecture')&&uses.length){
     const sel=select('反查使用模块',uses.map(k=>[k,arch.modules[k].label]),uses.includes(s.mod)?s.mod:uses[0],()=>{},'uses');
     const go=button('查实现','link',()=>goModule(sel.value),'tag-link');go.id='jump-module';
     tools.append(sel,go);
   }
   const m=metrics.findIndex(m=>m.object===id);
   const dim=dimensions.findIndex(d=>d.object===id);
   const event=data.core.events.find(e=>e.object===id);
   const foot=append('div','side-actions',tools);
   if(event){
     const btn=button(event.title,'evidence',()=>openProof(event.proof),'tag-link');btn.dataset.event=event.proof;foot.append(btn);
   }else if(dim>=0)foot.append(button('按'+dimensions[dim].label+'分析','pulse',()=>jump('data',{sub:'analysis',axis:dim,x:-1,y:-1,table:false}),'tag-link'));
   else if(m>=0)foot.append(button('看指标','pulse',()=>goMetric(metrics[s.metric]?.object===id?s.metric:m),'tag-link'));
   if(foot.textContent)content.append(foot);
   info.append(content);
   grid.append(stage,info);body.append(grid);
   stop=window.PVLines(canvas,arrows,true);
 }
 function proofFor(s,metric){
   const current=pairs(s),v=current?.v[s.metric],unit=scoreLabel(metric);
   const title=metric.label+' · '+chosen(s);
   const fmt=(r,i)=>r[i]==null?'—':compact(r[i])+(metric.op==='rate'?'%':'');
   const rows=[],warning=[];
   const columns=['配对',dimensions[0].label,dimensions[1].label,...stats.sides,'差值（'+unit+'）'];
   const valueAt=(v,i)=>{
     if(v[i]==null)return '—';
     const denom=v[i===0?4:6],num=v[i===0?3:5];
     return fmt(v,i)+(denom===null&&metric.scale==null?'':'  ('+compact(num)+' / '+compact(denom??metric.scale)+')');
   };
   for(const [key,x,y,values] of stats.pairs){
     if((s.x>=0&&x!==s.x)||(s.y>=0&&y!==s.y))continue;
     const entry=values[s.metric];
     if(status(entry[2],metric)==='worse')warning.push(rows.length);
     rows.push([key,axes[0][x],axes[1][y],valueAt(entry,0),valueAt(entry,1),sign(entry[2])]);
   }
   const claim=metric.rule+'。'+(v?.[2]==null?validDesc(current,s.metric):
    '按 '+v[7]+' 对有效样本汇总，'+stats.sides[0]+' '+valueAt(v,0)+'，'+stats.sides[1]+' '+valueAt(v,1)+'，相差 '+sign(v[2])+' '+unit+'。');
   const rec={title,scope:stats.scope,source:stats.source,claim,limit:stats.limit+(/[。！？.!?]$/.test(stats.limit)?'':'。')+
     (rows.length?' '+(metric.better==='neutral'?'':warning.length+' 对退步。')+'使用未舍入值计算差值。':' 本项目仅公开汇总结果。')};
   if(rows.length)Object.assign(rec,{columns,rows,emphasis:warning,markLabel:'只看退步'});
   openProof(rec);
   // On a phone keep both compared values on the same row as the pair ID.
   const table=$('#proof-body table');
   if(table){
     table.classList.add('paired-proof');
     for(const row of table.tBodies[0].rows){
       for(const cell of row.cells){
         const i=cell.cellIndex;
         cell.dataset.column=i===5?'差值 · '+unit:columns[i];
         if(i!==3&&i!==4)continue;
         const text=cell.textContent,at=text.indexOf('  (');
         if(at>0)cell.replaceChildren(text.slice(0,at),' ',el('span','pair-fraction',text.slice(at+2)));
       }
     }
   }
 }
 function noStats(body){
   const missing=append('div','frame data-gap',icon('data'),el('h2','',stats.scope),el('p','text-aside',stats.gap),
    button('看数据关系','back',()=>update({sub:'relations'})));
   body.append(missing);
 }
 function listChart(s,metric,box){
   const axis=s.axis,items=axes[axis].map((group,i)=>{
     const [x,y]=matrixKeys(axis,i),record=pairs(s,x,y);
     return {group,i,x,y,record,v:record?.v[s.metric]}
   });
   const scale=Math.max(0,...items.map(t=>Math.abs(Number(t.v?.[2]))||0))||1;
   const mixed=items.some(t=>Number(t.v?.[2])<0)&&items.some(t=>Number(t.v?.[2])>0);
   const left=mixed?50:items.some(t=>Number(t.v?.[2])<0)?100:0;
   const header=el('div','group-line group-head');
   for(const label of [dimensions[axis].label,'样本',...stats.sides,'差值幅度','差值 · '+scoreLabel(metric)])header.append(el('span','',label));
   box.append(header);
   const rows=el('div','comparison-rows local-scroll');
   for(const {group,i,x,y,record,v} of items){
     const b=el('button','group-line');b.type='button';b.dataset.group=i;b.dataset.focus='group-'+i;
     const chosen=s.x===x&&s.y===y;
     press(b,chosen);b.onclick=()=>{update(chosen?{x:-1,y:-1}:{x,y});if(narrow())$('#analysis-info').scrollIntoView({block:'nearest'})};
     const c=v?.[2];const tone=status(c,metric);b.dataset.tone=tone;
     b.append(el('b','group-name',group),el('span','group-size',validDesc(record,s.metric)));
     for(const k of [0,1]){
       const cell=el('span','side-figure figure-'+k,f(v?.[k],metric));
       cell.dataset.label=stats.sides[k];b.append(cell);
     }
     const track=el('span','chart-rail');
     track.style.setProperty('--origin',left+'%');
     if(c!=null){
       const fill=el('i','chart-fill');
       const len=(mixed?50:100)*Math.abs(Number(c))/scale;
       fill.style.left=(Number(c)<0?left-len:left)+'%';fill.style.width=len+'%';
       if(!Number(c))fill.classList.add('zero');
       track.append(fill);
     }
     const delta=el('strong','delta',c==null?'—':sign(c));
     b.append(track,delta);rows.append(b);
   }
   box.append(rows);
 }
 function heatmap(s,metric,box){
   const axis=s.axis,other=1-axis;
   const groups=axes[axis],parts=axes[other];
   const matrix=el('div','matrix local-scroll');
   matrix.style.setProperty('--cols-count',parts.length);matrix.dataset.cols=parts.length;
   const h=el('div','matrix-inner');
   const origin=el('small','matrix-key',dimensions[axis].label+' ↓');h.append(origin);
   for(const part of parts)h.append(el('b','matrix-axis',part));
   const scale=Math.max(0,...Object.entries(stats.cells).filter(([k])=>!k.includes('-1')).map(([,c])=>Math.abs(Number(c.v[s.metric][2]))||0))||1;
   for(const [i,name] of groups.entries()){
     h.append(el('b','matrix-y',name));
     for(const [j,part] of parts.entries()){
       const [x,y]=axis===0?[i,j]:[j,i];
       const record=pairs(s,x,y),value=record?.v[s.metric][2];
       const cell=el('button','heat');cell.type='button';
       const statusName=status(value,metric);
       cell.dataset.tone=statusName;cell.dataset.cell=x+','+y;cell.dataset.focus='cell-'+x+'-'+y;
       if((x===s.x&&s.y===-1)||(y===s.y&&s.x===-1))cell.dataset.slice='true';
       const isActive=x===s.x&&y===s.y;
       press(cell,isActive);cell.style.setProperty('--shade',(7+32*Math.abs(Number(value)||0)/scale)+'%');
       const desc=validDesc(record,s.metric);
       cell.setAttribute('aria-label',name+' × '+part+'，'+desc+(value!=null?'，'+sign(value)+' '+scoreLabel(metric):''));
       if(record&&value!=null)cell.append(el('strong','',sign(value)),el('small','',desc));
       else {cell.classList.add('empty-cell');cell.append(el('small','',desc))}
       cell.onclick=()=>{
         update(isActive?{x:-1,y:-1}:{x,y});
         if(narrow())$('#analysis-info').scrollIntoView({block:'nearest'});
       };h.append(cell);
     }
   }
   matrix.append(h);box.append(matrix);
 }
 function analysisInfo(s,metric){
   const info=el('aside','frame side-info');info.id='analysis-info';
   const record=pairs(s),v=record?.v[s.metric], all=s.x===-1&&s.y===-1;
   const top=append('div','info-title',append('h2','',icon('query'),all?'总体核算':'分组核算'));
   const restore=button('看总体','reset',()=>{update({x:-1,y:-1});if(narrow())$('.result-stage').scrollIntoView({block:'start'})},'tag-link');restore.id='clear-group';
   if(!all)top.append(restore);else top.append(el('span','quiet',total.n+' 对样本'));
   info.append(top);
   const panel=el('div','side-content');panel.tabIndex=0;
   const scope=el('h3','split-name',chosen(s));scope.id='subset-label';panel.append(scope);
   const outcome=el('div','active-score');outcome.dataset.tone=status(v?.[2],metric);
   if(v?.[2]!=null){
     outcome.append(el('strong','',sign(v[2])),el('span','',scoreLabel(metric)));
     outcome.append(el('small','',validDesc(record,s.metric)+'有效'));
   }else outcome.append(el('b','',validDesc(record,s.metric)));
   panel.append(outcome);
   if(record){
     const operands=el('div','operands');
     stats.sides.forEach((label,i)=>{
       const val=el('b','',f(v[i],metric)+(v[i]!==null&&metric.op!=='rate'?' '+metric.unit:''));
       const item=append('div','term',el('span','',label),val);
       const a=v[3+2*i],b=v[4+2*i];
       if(b!=null)item.append(el('small','',compact(a)+' ÷ '+compact(b)+(metric.op==='rate'?' × 100%':'')));
       if(a!=null&&metric.scale)item.append(el('small','',compact(a)+' ÷ '+compact(metric.scale)));
       operands.append(item);
     });
     panel.append(operands);
   }else panel.append(el('p','text-aside','这两个条件下没有配对记录。无法计算该组差值，也不能把它计作零。'));
   const formula=append('div','pv-info',el('strong','','计算口径　'),metric.rule);
   if(metric.op!=='sum')formula.append(el('small','calculation-note','用原始合计数计算差值，最后四舍五入。'));
   panel.append(formula);
   if(record&&stats.pairs.length){
     const counts={better:0,worse:0,flat:0,missing:0};
     for(const [,x,y,values] of stats.pairs){
       if((s.x!==-1&&x!==s.x)||(s.y!==-1&&y!==s.y))continue;
       const value=values[s.metric][2];counts[value===null?'missing':status(value,metric)]++;
     }
     if(metric.better!=='neutral'){
       const distribution=el('div','breakdown');
       for(const [tone,name] of [['better','改善'],['flat','持平'],['worse','退步'],['missing','缺值']]){
         if(tone==='missing'&&!counts.missing)continue;
         const token=append('div','',el('b','',counts[tone]+' 对'),el('span','',name));token.dataset.tone=tone;
         distribution.append(token);
       }
       panel.append(distribution);
     }
   }
   const by=el('div','dimension-links');
   const dims=s.table?[s.axis,1-s.axis]:[s.axis];
   for(const i of dims){
     const d=dimensions[i];
     const go=button('查'+(d.label===label(d.object)||dims.some(k=>k!==i&&dimensions[k].object===d.object)?d.label+'定义':label(d.object)),'data',()=>goObject(d.object),'tag-link');
     go.dataset.dimensionSource=i;go.title='查看分组依据';
     by.append(go);
   }
   panel.append(by);
   const foot=el('div','side-actions');
   const jumpData=button('查'+label(metric.object),'data',()=>goObject(metric.object),'tag-link');
   jumpData.id='metric-source';foot.append(jumpData);
   if(record){
     const proof=button(stats.pairs.length?'配对明细':'核算依据','evidence',()=>proofFor(s,metric),'pv-link primary');
     proof.id='audit-pairs';foot.append(proof);
   }
   panel.append(foot);info.append(panel);
   return info;
 }
 function analyse(s,body){
   if(stats.gap){noStats(body);return}
   const metric=metrics[s.metric],g=total.v[s.metric],domain=scoreLabel(metric);
   const grid=el('div','duet analysis-grid'),stage=el('div','frame result-stage');
   const controls=el('div','tool-band'),seg=el('div','seg axis-switch');
   dimensions.forEach((d,i)=>{
     const b=scaleBtn(i,s.axis,d.label,null,()=>update(s.table||s.axis===i?{axis:i}:{axis:i,x:-1,y:-1}),'axis-'+i);
     b.dataset.axis=i;seg.append(b);
   });
   const matrix=press(button('交叉对照','stack',()=>{
     const patch={table:!s.table};
     if(s.table&&s.x>=0&&s.y>=0){if(s.axis===0)patch.y=-1;else patch.x=-1}
     update(patch);
   },'pill'),s.table);
   matrix.id='matrix';
   const input=append('label','filter-set',el('span','quiet','指标'),metricPick(s));
   controls.append(append('div','cluster',seg,matrix),input);
   const summary=el('div','analysis-overview');
   summary.append(append('div','overview-label',el('b','',metric.label+' · '+metric.unit),el('small','',stats.scope)));
   for(const i of [0,1]){
     summary.append(append('div','overall',el('small','',stats.sides[i]),el('strong','',f(g[i],metric))));
   }
   const delta=append('div','overall gain',el('small','','差值 · '+domain),el('strong','',sign(g[2])));
   delta.dataset.tone=status(g[2],metric);summary.append(delta);
   const box=el('div','group-comparison');box.classList.toggle('is-cross',s.table);
   if(s.table)heatmap(s,metric,box);else listChart(s,metric,box);
   const foot=el('div','chart-note');
   const direction=metric.better==='up'?'越高越好':metric.better==='down'?'越低越好':'仅作对比';
   const note=el('span','',direction+'  ·  '+stats.sides[1]+' − '+stats.sides[0]+'，先汇总再取差值');
   const brief=el('strong','',s.table?dimensions[s.axis].label+' × '+dimensions[1-s.axis].label:'点击分组核对明细');
   foot.append(note,brief);
   stage.append(controls,summary,box,foot);
   grid.append(stage,analysisInfo(s,metric));body.append(grid);
 }
 function render(s,tools,body){
   leave();viewChoice(s,tools);
   if(s.sub==='analysis'){
     headings(stats.gap?['数据边界，','还有哪些待核？']:['同批样本，','换个维度看差异']);
     $('#section-scope').textContent=stats.limit||stats.scope;
     analyse(s,body);
   }else relation(s,body);
 }
 return {render,leave};
};
