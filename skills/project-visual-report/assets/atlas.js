const {atlas:A,only:compact}=JSON.parse($('dataset').textContent);
const obj=keyed(A.objects),features=keyed(A.features),an=A.analysis;
const sections=['全景蓝图','场景拆解','技术架构','数据维度','规则推演','数据分析','进度与诊断'];
const panels=['数据全景','数据关系','数据流转','数据应用'];
const layers=[...new Set(A.objects.map(o=>o.layer))];
const el=(name,key,label,on=false,cls='')=>`<button type="button" class="${cls}" data-at="${name}" data-v="${E(key)}" aria-pressed="${on}">${label}</button>`;
const group=(...s)=>`<div class="opts">${s.join('')}</div>`;
const tag=(s,c='teal')=>`<span class="badge ${c}">${E(s)}</span>`;
const ctl=(act,t,i)=>group(...t.map((s,j)=>el(act,j,E(s),j===i)));
const pane=(name,content,extra='',c='')=>`<section class="panel ${c}"><div class="hd flex"><h2>${name}</h2>${extra}</div><div class="pad">${content}</div></section>`;
const info=(k,v)=>`<div class="datum"><b>${E(k)}</b><span>${E(v)}</span></div>`;
const note=s=>`<p class="note">${E(s)}</p>`;
const source=(list,l='核对依据')=>el('source',list.join(','),E(l)+' ↗',false,'textlink');
const inspect=(id,l='技术与证据')=>el('inspect',id,E(l)+' ↗',false,'textlink');
const interest=id=>A.uses.filter(x=>x.object===id);
const selected=()=>obj.get(state.obj);
const join=(id)=>A.links.filter(e=>e.a===id||e.b===id);
const opposite=(e,k)=>e.a===k?e.b:e.a;
function flowAt(id){return A.flows.findIndex(f=>f.steps.some(x=>x.object===id))}
function forObject(id){
 const active=A.flows[state.flow].steps.some(s=>s.object===id)?state.flow:flowAt(id);
 const hit=interest(id),k=hit.find(x=>x.feature===state.feature)||hit[0];
 return {obj:id,feature:k?.feature||'',flow:Math.max(0,active),flowMatch:active>=0,step:active<0?0:A.flows[active].steps.findIndex(x=>x.object===id),frame:0,zoom:1}
}
function routeFor(node,prior){
 let path=routes[prior]?.list.includes(node)?prior:routes.findIndex(p=>p.list.includes(node));
 return {path,index:routes[path].list.indexOf(node)}
}
function startAtlas(){
 const id=A.initial,o=obj.get(id),f=flowAt(id);
 return {...routeFor(o.node,0),page:compact?3:0,obj:id,section:0,tech:false,zoom:1,flow:Math.max(0,f),flowMatch:f>=0,step:f<0?0:A.flows[f].steps.findIndex(s=>s.object===id),frame:0,feature:interest(id)[0]?.feature||'',metric:0,x:-1,y:-1,focusNode:o.node}
}
function syncAtlas(p){
 if('page' in p)return;
 const id=routes[p.path??state.path].list[p.index??state.index];
 const o=selected().node===id?selected():A.objects.find(v=>v.node===id)||obj.get(A.uses.find(u=>u.feature===id)?.object);
 if(o&&o.id!==state.obj)Object.assign(p,forObject(o.id));
 p.focusNode=id;p.page=1
}
function atlasLinks(){
 const id=current().id,items=A.objects.filter(o=>o.node===id||interest(o.id).some(x=>x.feature===id));
 return items.length?group(...items.map(x=>el('object',x.id,'数据 · '+E(x.name)))):note('当前步骤暂无可核的数据映射。')
}
function move(p,top=false){go({page:state.page,...p},top?'top':'stay')}
function pick(id,p={}){const node=obj.get(id).node;move({...forObject(id),focusNode:node,...routeFor(node,state.path),page:3,tab:0,...p})}
function header(k,t,sub,extra=''){
 return `<div class="lead"><section><div class="label">0${k+1}　/　${sections[k]}　 ·　${E(m.version)}</div><h1>${t}</h1>${note(sub)}</section>${extra}</div>`
}
function traceNav(id){
 if(!an)return el('page',5,'查看数据缺口 →');
 const i=an.metrics.findIndex(x=>x.object===id);
 return i>=0?el('metricPage',i,'看'+E(an.metrics[i].name)+' →',false,'cta'):el('page',5,'切到分析样本 →')
}
function objDetail(o){
 const n=nodes.get(o.node),u=interest(o.id);
 return pane(E(o.name),`<p class="abstract">${E(o.summary)}</p>${info('一条记录',o.grain)}${info('识别依据',o.key)}${info('核心字段',o.fields)}${info('来源',o.source)}${info('更新时机',o.update)}${info('可见范围',o.access)}${info('质量检查',o.quality)}${info('验证状态',n.state)}
 ${u.length?group(...u.map(x=>el('feature',x.feature,E(features.get(x.feature).name)+' ↗'))):note('未记录功能引用。')}
 ${group(inspect(o.node),source(o.refs),traceNav(o.id))}`,tag(o.kind,'purple'),'facts')
}
function overview(){
 let sel=state.obj,linked=join(sel).map(x=>opposite(x,sel));
 const table=layers.map((l,i)=>{
  const items=A.objects.filter(o=>o.layer===l);
  return `<div class="band ink${i%5}"><div><small>0${i+1}</small><strong>${E(l)}</strong></div><div class="cells" style="--n:${Math.min(5,items.length)}">${items.map(o=>el('select',o.id,`<b>${E(o.name)}</b><small>${E(o.kind)}</small>`,o.id===sel,linked.includes(o.id)?'adjacent':'')).join('')}</div></div>`
 }).join('');
 return `<div class="two"><div class="panel overview"><div class="hd flex"><h2>${A.objects.length} 个对象　·　${A.links.length} 条关系</h2>${group(tag('当前对象','gold'),tag('相邻对象'))}</div><div id="maparea">${table}<svg id="lines" aria-hidden="true"></svg></div><div class="mapfoot flex">${note('点击节点查看关联。虚线标记设计中或待核。')}${el('section',1,'沿关系查看 →')}</div></div>${objDetail(selected())}</div>`
}
function paint(){
 const map=$('maparea'),svg=$('lines');if(!svg||(window.ProjectViewport?.width??innerWidth)<=760)return;
 const base=map.getBoundingClientRect(),box=id=>map.querySelector('[data-v="'+id+'"]').getBoundingClientRect();
 const id=state.obj;
 svg.setAttribute('viewBox','0 0 '+base.width+' '+base.height);
 svg.innerHTML=join(id).map((e,i)=>{
  const a=box(e.a),b=box(e.b),down=b.top>a.top,side=Math.abs(b.top-a.top)<2,offset=side?-10:0;
  const x=a.left+a.width/2-base.left,y=(side||!down?a.top:a.bottom)-base.top;
  const u=b.left+b.width/2-base.left,v=(side||down?b.top:b.bottom)-base.top;
  const color=e.a===id?'teal':'purple',dash=['设计中','待核'].includes(e.type)?'stroke-dasharray="5 4"':'';
  const mid=side?y-20:(y+v)/2;
  const d=Math.abs(v-y)<80?`M${x} ${y} C${x} ${mid} ${u} ${mid} ${u} ${v}`:
   `M${x} ${y} Q${x} ${y+(down?12:-12)} ${x+8} ${y+(down?12:-12)} H${base.width-9-i*2} V${v+(down?-12:12)} H${u} V${v}`;
  return `<path d="${d}" stroke="var(--${color})" stroke-width="1.8" ${dash} fill="none"/><circle cx="${u}" cy="${v}" r="3" fill="var(--${color})"/>`
 }).join('')
}
function linkDetails(e){
 show(obj.get(e.a).name+' → '+obj.get(e.b).name,group(tag(e.type),tag(e.card,'gold'))+info('关联条件',e.on)+info('核对方法',e.rule)+(e.via?info('中间对象',obj.get(e.via).name):'')+refs(e.refs)+group(...[e.a,e.via,e.b].filter(Boolean).map(id=>el('select',id,E(obj.get(id).name)))) )
}
function relationships(){
 const o=selected(),tech=state.tech,L=join(o.id);
 function col(incoming){
  const list=L.filter(x=>(x.b===o.id)===incoming);
  return `<div class="branch"><h3>${incoming?'上游对象':'下游对象'}</h3>${list.map(e=>{
    const x=obj.get(opposite(e,o.id));
    return `<div class="arm ${incoming?'before':'after'} ${['待核','设计中'].includes(e.type)?'dashed':''}">${el('select',x.id,'<b>'+E(x.name)+'</b><small>'+E(tech?x.key:x.grain)+'</small>')}${el('edgeAt',A.links.indexOf(e),E(e.card)+'　'+E(e.type)+' ↗',false,'edgeBtn')}</div>`
  }).join('')||note('当前范围未记录')}</div>`
 }
 const graph=`<div class="viewport" id="drag"><div class="branchGrid" style="zoom:${state.zoom}"><svg class="connectors" aria-hidden="true"></svg>${col(true)}<div class="centerNode"><small>选定对象</small><h2>${E(o.name)}</h2>${note(tech?o.fields:o.summary)}</div>${col(false)}</div></div>`;
 return `<div class="two"><div>${pane('对象关系　/　局部聚焦',graph+note('点击基数核对关联条件，点击对象继续向外追。可拖动画布。')+group(...A.objects.map(x=>el('select',x.id,E(x.name),x.id===o.id))),group(el('tech',0,tech?'切换业务视角':'切换技术视角'),el('zoom',-1,'−'),el('zoom',0,Math.round(state.zoom*100)+'%'),el('zoom',1,'＋')))}</div>
 ${pane('关联与去重',info('识别依据',o.key)+info('质量检查',o.quality)+L.map(e=>`<div class="explain">${el('edgeAt',A.links.indexOf(e),E(obj.get(e.a).name)+' → '+E(obj.get(e.b).name)+'　'+E(e.card)+' ↗',false,'textlink')}${note(tech?e.on:e.rule)}</div>`).join('')+group(inspect(o.node),source(o.refs)),tag(tech?'技术视角':'业务视角'))}</div>`
}
function lineage(){
 const f=A.flows[state.flow],s=f.steps[state.step],o=obj.get(s.object),r=f.replay;
 let bottom='';
 if(r){
  const p=r.frames[state.frame],prev=r.frames[state.frame-1];
  bottom=pane(E(r.scope),`<div class="frames">${r.frames.map((v,i)=>el('frame',i,E(v.time)+'<small>'+E(v.label)+'</small>',state.frame===i)).join('')}</div><div class="readouts">${Object.entries(p.values).map(([k,v])=>`<div><small>${E(k)}</small><b class="${prev&&prev.values[k]!==v?'gold':'teal'}">${E(v)}</b></div>`).join('')}</div>
 <div class="outcome"><b class="gold">${E(p.result)}</b>　${E(p.reason)}</div>`,group(tag(r.kind,'purple'),source(r.refs)))
 }
 return group(...A.flows.map((x,i)=>el('flow',i,E(x.name),state.flow===i)))+
 (!state.flowMatch?note('所选对象没有独立的流转记录。下方为其他对象的示例，未将它关联到当前对象。'):'')+
 `<div class="flowbox">${pane(E(f.name),note(f.scope)+`<div class="stages">${f.steps.map((st,i)=>el('stage',i,`<small>0${i+1}　${E(obj.get(st.object).name)}</small><b>${E(st.name)}</b>`,state.step===i)).join('')}</div><div class="triptych">${['处理方法','输出','异常与边界'].map((k,i)=>`<div><b>${k}</b>${note([s.method,s.out,s.fail][i])}</div>`).join('')}</div>`+group(el('object',o.id,'查看'+E(o.name)),inspect(o.node),source(s.refs)),tag(o.update))}</div>`+bottom
}
function matrix(){
 const o=selected(),u=interest(o.id).find(z=>z.feature===state.feature),unmapped=A.objects.filter(x=>!interest(x.id).length);
 const colors={'直接':'green','间接':'gold','设计中':'purple','待核':'muted'};
 const lines=A.objects.map(x=>`<tr><th>${el('row',x.id,E(x.name),x.id===o.id)}</th>${A.features.map(f=>{
  const item=interest(x.id).find(z=>z.feature===f.id);
  return `<td>${item?el('use',x.id+','+f.id,'<span class="'+colors[item.kind]+'">● '+E(item.kind)+'</span>',x.id===o.id&&state.feature===f.id):'<span class="muted">—</span>'}</td>`
 }).join('')}</tr>`).join('');
 return `<div class="two"><div class="panel"><div class="hd flex"><h2>数据对象 × 功能</h2><small>— 未建立映射</small></div><div class="tablewrap"><table><thead><tr><th>数据对象</th>${A.features.map(f=>`<th>${el('column',f.id,E(f.name),state.feature===f.id)}</th>`).join('')}</tr></thead><tbody>${lines}</tbody></table></div></div>
 ${pane(E(o.name),u?`<h3>${E(features.get(u.feature).name)}</h3>${info('为什么用',u.why)}${info('如果缺失',u.missing)}${group(source(u.refs),inspect(u.feature,'查功能实现'))}`+info('相关对象','点击切换数据对象')+group(...A.uses.filter(x=>x.feature===u.feature).map(x=>el('use',x.object+','+x.feature,E(obj.get(x.object).name),x.object===o.id)))+info('还用在哪',interest(o.id).map(x=>features.get(x.feature).name).join('、'))+group(el('section',1,'查看数据关系'),traceNav(o.id))+(unmapped.length?note('尚未建立用途映射的对象有 '+unmapped.map(x=>x.name).join('、')+'。'):'' ):note('没有找到该对象的功能映射。仍需核对使用方。')+source(o.refs),u?tag(u.kind,colors[u.kind]):'','sticky')}</div>`
}

function number(n,m,delta=false){
 if(n===null)return '待核';if(Math.abs(n)<1e-9)n=0;
 return (n>0&&delta?'+':'')+n.toLocaleString('zh-CN',{maximumFractionDigits:m.digits,minimumFractionDigits:m.digits})+(delta&&m.op==='百分比'?' 个百分点':E(m.unit))
}
function aggregate(rows,index){
 const m=an.metrics[index];
 // Compare the same eligible units in each branch.
 const ok=rows.filter(r=>r.values.every(b=>b[index]&&b[index][1]>0));
 const parts=an.groups.map((name,g)=>{
  const [a,b]=ok.reduce(([n,d],r)=>[n+r.values[g][index][0],d+r.values[g][index][1]],[0,0]);
  const val=ok.length?(m.op==='总和'?a:a/b*(m.op==='百分比'?100:1)):null;
  return {name,a,b,val}
 });
 const d=ok.length?(parts.length===2?parts[1].val-parts[0].val:parts[0].val):null;
 const tone=parts.length===1||d===null||Math.abs(d)<1e-9||m.better==='中性'?'teal':(d>0)===(m.better==='高')?'green':'red';
 return {parts,d,tone,n:ok.length}
}
function metricTrace(){
 const k=an.metrics[state.metric],o=obj.get(k.object),f=obj.get(an.fact);
 show(k.name+'　/　从结果反查来源',info('计算',k.rule)+info('分析单位',f.grain)+info('数据来源',f.source)+info('核对方法',f.quality)+info('业务对象',o.name+' · '+o.grain)+info('追溯边界',an.limit)+group(el('object',f.id,'核对样本粒度'),el('relation',o.id,'查看业务关系'),inspect(o.node),el('usage',o.id,'核对用途'))+refs(an.refs))
}
function sample(i){
 const row=an.samples[i];
 show(row.label+'　/　'+an.axes.map((a,j)=>a.values[row.at[j]]).join(' · '),`<div class="sample"><div><b>指标</b>${an.groups.map(g=>'<b>'+E(g)+'</b>').join('')}</div>${an.metrics.map((m,k)=>{
 const z=aggregate([row],k);
 return `<div>${el('sampleMetric',k,E(m.name)+' ↗',k===state.metric)}${z.parts.map(a=>`<span>${number(a.val,m)}<small>${!z.n?'无有效值':m.op==='总和'?'':a.a+' ÷ '+a.b}</small></span>`).join('')}</div>`
 }).join('')}</div>`+note(an.limit)+source(an.refs))
}
function analysis(){
 const title=header(5,an?'同一指标，<span class="teal">换个维度看差异</span>':'数据分析的证据边界',an?an.scope:A.gap,el('page',3,'← 数据维度'));
 if(!an)return title+objDetail(selected());
 const {x,y,metric:k}=state,m=an.metrics[k],[a,b]=an.axes;
 const lookup=(i,j)=>an.samples.filter(r=>(i<0||r.at[0]===i)&&(!b||j<0||r.at[1]===j));
 const list=lookup(x,y),r=aggregate(list,k),two=r.parts.length===2;
 const filters=an.axes.map((axis,i)=>`<div class="filter"><b>${E(axis.name)}</b>${group(...['全部',...axis.values].map((n,t)=>el(i?'y':'x',t-1,E(n),[x,y][i]===t-1)))+el('relation',axis.object,'查维度 ↗',false,'textlink')}</div>`).join('')+
 `<div class="filter"><b>指标</b>${ctl('metric',an.metrics.map(m=>m.name),k)}</div>`;
 const cell=(i,j)=>{
   const rows=lookup(i,j),z=aggregate(rows,k);
   return !rows.length?'<span class="empty">无样本</span>':el('split',i+','+j,`<b class="${z.tone}">${number(z.d,m,two).replace(' 个百分点','')}</b><small>${z.n} ${E(an.unit)}</small>`,x===i&&y===j)
 };
 const vals=b?b.values:['全部'];
 const table=`<div class="heatwrap"><div class="heat" style="--count:${vals.length}"><b>${E(a.name)}</b>${vals.map(v=>'<small>'+E(v)+'</small>').join('')}${a.values.map((v,i)=>el('x',i,E(v),i===x)+vals.map((_,j)=>cell(i,b?j:-1)).join('')).join('')}</div></div>`;
 const grid=pane(E(m.name)+(two?'差值':''),table+note((two?an.groups[1]+' 减 '+an.groups[0]+'。':'')+(two&&m.op==='百分比'?'格内单位为百分点。':'')+'格内按各自分组计算，点击查看对应样本。'),el('all',0,'清除条件'));
 const max=Math.max(1,...r.parts.map(z=>Math.abs(z.val||0)));
 const card=pane([x<0?'全部'+a.name:a.values[x],b&&(y<0?'全部'+b.name:b.values[y])].filter(Boolean).map(E).join(' · '),
 !list.length?note('当前组合无样本，不能按零计算。')+el('all',0,'查看全部'):`<h1 class="${r.tone}">${number(r.d,m,two)}</h1>${r.parts.map(z=>`<div class="bar"><span>${E(z.name)}</span><div><i style="width:${Math.abs(z.val||0)/max*100}%"></i></div><b>${number(z.val,m)}</b></div>`).join('')}${info('计算口径',m.rule)}${info('汇总后算',r.n?r.parts.map(z=>m.op==='总和'?number(z.a,m):z.a+' ÷ '+z.b).join(' → '):'无有效分母')+note(an.limit)}${group(el('trace',0,'追溯数据 ↗',false,'cta'),source(an.refs))}`,tag('有效 '+r.n+' / '+list.length+' '+an.unit));
 const related=selected().id===an.fact||selected().id===m.object||an.axes.some(d=>d.object===state.obj);
 return title+`<div class="panel pad">${filters}</div>`+(related?'':note('已保留「'+selected().name+'」。此处为独立统计范围，不能据此推断该对象的单独效果。'))+
 `<div class="two compare">${grid+card}</div>`+(list.length?pane('逐项核对　·　'+E(m.name),`<div class="samples">${list.map(q=>{
  const stat=aggregate([q],k);
  return el('sample',an.samples.indexOf(q),E(q.label)+`<span class="${stat.tone}">${number(stat.d,m,two).replace(' 个百分点','pp')}</span>`)
 }).join('')}</div>`,tag(list.length+' '+an.unit)):'')
}
function other(){
 const id=state.focusNode,n=nodes.get(id),path=here(),p=state.page;
 let top=header(p,E(path.question),path.scope,el('page',3,'核对数据 →'));
 const choose=group(...routes.map((v,i)=>el('route',i,E(v.title),i===state.path)));
 const items=group(...path.list.map(k=>el('node',k,E(nodes.get(k).title),k===id)));
 const problems=m.findings.filter(f=>f.node===id);
 if(p===0)return top+pane('选择业务场景',choose)+pane('沿当前路径查看',items+info(n.title,n.summary)+group(el('page',1,'沿场景拆解'),el('page',2,'技术实现'),source(n.refs)));
 if(p===6)return top+pane(E(n.title),items+(!problems.length?note('此节点暂无已记录问题。'):problems.map(f=>info(f.title,f.observation)+info('怎么查',f.check)+info('通过条件',f.accept)+source(f.refs)).join(''))+group(...m.findings.map(x=>el('node',x.node,E(x.title),x.node===id))),tag(n.state));
 return top+pane(p===2?'节点与实现':'按材料检查规则和边界',items+info(n.title,n.summary)+Object.entries(n.details).map(([k,v])=>info(k,v)).join('')+
 (p===2?joinImpl(id):note('仅展示已存规则与案例。可计算时按项目扩展交互推演。'))+group(el('page',1,'查看路径'),source(n.refs)),tag(n.state))
}
function joinImpl(id){return related(id).map(e=>el('edgeImpl',e.id,E(nodes.get(e.source).title)+' → '+E(nodes.get(e.target).title)+' · '+E(e.kind)+' / '+E(e.basis))).join(' ')}
function drawAtlas(){
 $('pages').innerHTML=sections.map((v,i)=>!compact||[3,5].includes(i)?el('page',i,E(v),state.page===i):'').join('');
 $('back').disabled=!historyStack.length;
 const v=state.page;
 $('atlas').hidden=v===1;$('business').hidden=v!==1;
 document.querySelector('.foot span').textContent=v===1?'点击连线查看依据。方向键切换步骤。':'项目拆解 v2.5　·　'+(compact?'数据专题　·　':'')+'离线浏览　·　Esc 返回上一步';
 if(v===1){$('atlas').innerHTML='';return false}
 const o=selected(),i=state.section;
 const top=header(3,['一张图看清<span class="teal">数据从哪里来、用在哪里</span>','从一个对象，<span class="teal">追到上下游</span>','从输入到决策，<span class="teal">每一步都能复核</span>','每项功能，<span class="teal">用到了哪些数据？</span>'][i],m.scope,group(el('find',0,'查找对象'),el('context',0,'当前 · '+E(o.name),false,'chip')));
 $('atlas').innerHTML=v===3?top+`<div class="subnav">${panels.map((t,j)=>el('section',j,'0'+(j+1)+'　'+t,i===j)).join('')}</div>`+[overview,relationships,lineage,matrix][i]():v===5?analysis():other();
 if(v===3&&i===0)requestAnimationFrame(paint);
 const box=$('drag');
 if(box){
  let start;
  requestAnimationFrame(branchWires);
  box.onpointerdown=e=>{if(e.pointerType!=='mouse'||e.target.closest('button'))return;box.setPointerCapture(e.pointerId);start=[e.clientX,e.clientY,box.scrollLeft,box.scrollTop]};
  box.onpointermove=e=>{if(start&&e.buttons){box.scrollLeft=start[2]+start[0]-e.clientX;box.scrollTop=start[3]+start[1]-e.clientY}};
  box.onlostpointercapture=()=>start=null
 }
 return true
}

function branchWires(){
 const g=document.querySelector('.branchGrid');if(!g||(window.ProjectViewport?.width??innerWidth)<=760)return;
 const box=g.getBoundingClientRect(),target=g.querySelector('.centerNode').getBoundingClientRect(),svg=g.querySelector('svg');
 svg.setAttribute('viewBox',`0 0 ${box.width} ${box.height}`);
 svg.innerHTML=Array.from(g.querySelectorAll('.arm')).map(z=>{
  const rect=z.querySelector('button').getBoundingClientRect(),incoming=z.classList.contains('before');
  let x=(incoming?rect.right:rect.left)-box.left,y=rect.top+rect.height/2-box.top;
  let u=(incoming?target.left:target.right)-box.left,v=target.top+target.height/2-box.top;
  const m=(x+u)/2;
  return `<path d="M${x} ${y} C${m} ${y} ${m} ${v} ${u} ${v}" stroke="var(--teal)" stroke-width="1.8" fill="none" ${z.classList.contains('dashed')?'stroke-dasharray="4 3"':''}/>`;
 }).join('')
}
function initAtlas(){
 window.addEventListener('resize',branchWires);
 window.addEventListener('resize',paint);
window.addEventListener('pv:layout',()=>{paint();branchWires()});
 document.addEventListener('input',e=>{
  if(e.target.id==='seek'){
   const s=e.target.value.toLowerCase();
   $('matches').innerHTML=group(...A.objects.filter(x=>JSON.stringify(x).toLowerCase().includes(s)).map(x=>el('object',x.id,E(x.name))))||'';
   if(!$('matches').querySelector('button'))$('matches').textContent='没有匹配的数据对象。'
  }
 });
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-at]');if(!b)return;
  const {at:k,v}=b.dataset,i=Number(v),a=state;
  const table=document.querySelector('.tablewrap'),yPos=table?.scrollTop||0,xPos=table?.scrollLeft||0;
  const detail=()=>{if((window.ProjectViewport?.width??innerWidth)<=900)document.querySelector('#atlas .two>.panel:last-child')?.scrollIntoView()};
  if(k==='source')show('资料与范围',refs(v.split(',').filter(Boolean)));
  else if(k==='context')show(selected().name,objDetail(selected()));
  else if(k==='find'){
   show('查找数据对象','<input type="search" id="seek" placeholder="名称、字段、来源或质量规则" aria-label="查找数据对象"><div id="matches"></div>');
   $('seek').dispatchEvent(new Event('input',{bubbles:true}));$('seek').focus()
  }else if(k==='inspect'){
   const n=nodes.get(v);
   show(n.title,note(n.summary)+Object.entries(n.details).map(([x,y])=>info(x,y)).join('')+refs(n.refs)+(!compact?el('nodePage',v,'打开场景 →'):''))
  }else if(k==='page'){
   const p={page:i,...routeFor(a.focusNode,a.path)};
   if(i===5&&an&&a.page!==5){const h=an.metrics.findIndex(m=>m.object===a.obj);if(h>=0&&!an.metrics.some((m,j)=>j===a.metric&&m.object===a.obj))p.metric=h}
   move(p,true)
  }else if(k==='route'||k==='node'||k==='nodePage'){
   const id=k==='route'?routes[i].start:v;
   const o=A.objects.find(x=>x.node===id)||obj.get(A.uses.find(x=>x.feature===id)?.object);
   move({...o?forObject(o.id):{},...routeFor(id,k==='route'?i:a.path),focusNode:id,tab:0,page:k==='nodePage'?1:a.page},true)
  }else if(k==='edgeImpl')showEdge(v);
  else if(k==='object'||k==='relation'||k==='select'||k==='row'){
   pick(v,{section:k==='object'?0:k==='relation'?1:a.section});
   if(k==='object'||k==='relation')window.scrollTo(0,0);
   else if(k==='row'||a.section===0)detail()
  }else if(k==='usage'){pick(v,{section:3});window.scrollTo(0,0)}
  else if(k==='tech')move({tech:!a.tech});
  else if(k==='zoom')move({zoom:i?Math.min(2,Math.max(.8,a.zoom+i*.2)):1});
  else if(k==='edgeAt')linkDetails(A.links[i]);
  else if(k==='section')move({page:3,section:i},a.page!==3);
  else if(k==='flow'||k==='stage'){
   const flow=k==='flow'?i:a.flow,step=k==='flow'?0:i;
   pick(A.flows[flow].steps[step].object,{flow,step,flowMatch:true,frame:k==='flow'?0:a.frame})
  }else if(k==='use'||k==='column'||k==='feature'){
   const [o,f]=k==='use'?v.split(','):[k==='column'?(interest(a.obj).some(u=>u.feature===v)?a.obj:A.uses.find(u=>u.feature===v)?.object):a.obj,v];
   if(!o){show('功能映射',note('未建立可核的对象关联。'));return}
   pick(o,{section:3,feature:f});detail()
  }else if(k==='metricPage'){move({metric:i,page:5},true)}
  else if(k==='frame'||k==='x'||k==='y'||k==='metric'){move({[k]:i});if(k==='frame')document.querySelector('.outcome')?.scrollIntoView({block:'nearest'})}
  else if(k==='all')move({x:-1,y:-1});
  else if(k==='split'){const [x,y]=v.split(',').map(Number);move({x,y});detail()}
  else if(k==='trace')metricTrace();
  else if(k==='sample')sample(i);
  else if(k==='sampleMetric'){move({metric:i});metricTrace()}
  const next=document.querySelector('.tablewrap');
  if(next&&table&&next!==table){next.scrollTop=yPos;next.scrollLeft=xPos}
  if(!b.isConnected&&e.detail===0)Array.from(document.querySelectorAll('[data-at]')).find(x=>x.dataset.at===k&&x.dataset.v===v)?.focus({preventScroll:true})
 })
}
