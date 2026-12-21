;(()=>{
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n.toLocaleString('zh-CN',{maximumFractionDigits:2});
function mount(host,report,scene=null){
 const {objects,links,dimensions,metrics,labels=[],axes}=report;
 const by=id=>objects.find(o=>o.id===id);
 const name=id=>esc(by(id).name);
 let active=report.fact, tab=0,axis=0,metric=0,pin=null,selected=0;
 const btn=(key,i,label,on,attr='')=>`<button type="button" data-pvd-${key}="${i}" ${attr} aria-pressed="${!!on}">${esc(label)}</button>`;
 const passive=(key,label)=>`<button type="button" data-pvd-${key}="">${esc(label)}</button>`;
 const val=(z,m)=>z[0]==null?'—':fmt(z[0])+esc(m.unit);
 const count=z=>`${fmt(z[1])} / ${fmt(z[2])} 行有效`;
 const detail=(z,m)=>z[2]===0?'该组无记录':(m.op==='ratio'?`${fmt(z[3])} ÷ ${fmt(z[4])}　`:'')+count(z);
 function change(pair,m){
   if(pair.length<2)return '';
   const [a,b]=pair;
   if(a[0]==null||b[0]==null)return '<span>不可比</span>';
   const d=b[0]-a[0],desirable=(d>0)===(m.better==='up');
   const delta=d===0?'持平':(d>0?'+':'−')+(Math.abs(d)<0.005?'小于 0.005':fmt(Math.abs(d)))+(m.op==='ratio'?' 个百分点':esc(m.unit));
   return `<strong class="${!d||m.better==='neutral'?'':desirable?'pvd-fav':'pvd-warn'}">${delta}</strong>`;
 }
 function relation(){
   const o=by(active), edges=links.filter(e=>e.from===active||e.to===active);
   const routes=links.map((e,i)=>{
     const on=e.from===active||e.to===active;
     return `<div class="pvd-edge" data-relevant="${on}">${node(e.from)}<div><strong>${esc(e.cardinality)}　→</strong><small>${esc(e.on)}</small></div>${node(e.to)}</div>`;
   }).join('');
   function node(id){
     const obj=by(id);
     return btn('object',id,obj.name,id===active,`data-linked="${!!scene&&obj.scenes.includes(scene)}"`);
   }
   const fields=[['记录粒度',o.grain],['定位字段',o.key],['来源',o.source],['更新时点',o.update],['可见范围',o.access]].filter(x=>x[1]);
   return `<div class="pvd-panes"><div><div class="pvd-top"><b>对象之间如何关联</b><small>选择对象查看上下游</small></div>
    ${routes||node(o.id)}
    <div class="pvd-top"><b>分析维度</b><div class="pvd-opts">${dimensions.map((d,i)=>btn('axis',i,d.name+(axes?' ↗':''),d.object===active)).join('')}</div></div>
    <div class="pvd-top"><b>经营指标</b><div class="pvd-opts">${metrics.map((m,i)=>btn('measure',i,m.name+(axes?' ↗':''),m.object===active)).join('')}</div></div>
   </div><div class="pvd-explain" aria-live="polite"><strong>${name(o.id)}</strong>
    <small>${[...dimensions,...metrics].filter(f=>f.object===o.id).map(f=>esc(f.name)).join(' · ')}</small>
    ${fields.map(([k,v])=>`<div><small>${k}</small> ${esc(v)}</div>`).join('')}
    ${edges.map(e=>`<p><b>${name(e.from)} → ${name(e.to)}</b>　${esc(e.rule)}${e.bridge?'　'+esc(e.bridge):''}</p>`).join('')}
    ${!axes?'<p>待核 · '+esc(report.gap)+'</p>':''}
   </div></div>`;
 }
 function groups(){return pin?axes[pin[0]][pin[1]].split[axis]:axes[axis]}
 function comparison(){
   if(!axes)return `<div class="pvd-explain"><b>经营差异待核</b><p>${esc(report.gap)}</p>${metrics.map(m=>`<p>${esc(m.name)}　${esc(m.rule)}</p>`).join('')}</div>`;
   const m=metrics[metric],rows=groups(),focus=rows[selected],baseline=pin?axes[pin[0]][pin[1]]:null;
   const totals=(baseline?baseline.values:report.total)[metric];
   const peak=Math.max(0,...rows.flatMap(r=>r.values[metric].map(v=>Math.abs(v[0]??0))));
   const control=dimensions.map((d,i)=>pin&&pin[0]===i?'':btn('axis',i,d.name,axis===i)).join('');
   const radio=metrics.map((v,i)=>btn('measure',i,v.name,metric===i)).join('');
   const canPin=!pin && focus.split && dimensions.length>1;
   const chosen=focus.values[metric];
   const ranked=rows.map((r,i)=>({i,r,v:r.values[metric]})).filter(o=>o.v.every(z=>z[0]!=null));
   const score=o=>o.v.length===2?o.v[1][0]-o.v[0][0]:o.v[0][0];
   ranked.sort((l,r)=>score(r)-score(l));
   const extremes=ranked.length>1 && score(ranked[0])!==score(ranked[ranked.length-1])
     ?[ranked[0],ranked[ranked.length-1]].map((o,i)=>{
       const what=(labels.length===2?'差值':'数值')+(i?'最低':'最高');
       const d=score(o),unit=labels.length===2&&m.op==='ratio'?' 个百分点':m.unit;
       return btn('edge',o.i,what+' · '+o.r.label+' '+(d>0&&labels.length===2?'+':'')+fmt(d)+unit,selected===o.i)
     }).join(''):'';
   const hints=extremes?`<div class="pvd-opts pvd-highlights">${extremes}</div>`:'';
   return `<div class="pvd-top"><div class="pvd-opts">${control}</div><div class="pvd-opts">${radio}</div></div>
    <div class="pvd-top"><b>${baseline?esc(dimensions[pin[0]].name)+' · '+esc(baseline.label):'总体'}　${esc(m.name)}</b>
    <div class="pvd-opts">${totals.map((v,i)=>`<span>${esc(labels[i])} <b>${val(v,m)}</b></span>`).join('')}${change(totals,m)}${passive('clear','重置')}</div></div>
    <div class="pvd-panes"><div>
      ${hints}<div class="pvd-line pvd-heading"><b>${esc(dimensions[axis].name)}</b>${labels.map(s=>`<span>${esc(s)}</span>`).join('')}${labels.length===2?'<span>后者 − 前者</span>':''}</div>
      ${rows.map((entry,i)=>`<button type="button" data-pvd-row="${i}" aria-pressed="${i===selected}" class="pvd-line"><b>${esc(entry.label)}</b>${entry.values[metric].map(z=>`<span>${val(z,m)}<small>${count(z)}</small>${z[0]===null?'':`<i style="width:${peak?Math.abs(z[0])*100/peak:0}%"></i>`}</span>`).join('')}${change(entry.values[metric],m)}</button>`).join('')}
      <small>${report.mode==='paired'?'同一批对象配对比较':report.mode==='independent'?'分组独立统计，不能据此归因':'单组描述统计'} · 条长表示绝对值，差值由未舍入数计算。</small>
    </div><div class="pvd-explain" aria-live="polite"><strong>${esc(focus.label)} · ${esc(m.name)}</strong>
      <p>${esc(m.rule)}</p>${chosen.map((v,i)=>`<div><b>${esc(labels[i])}　${val(v,m)}</b><small>${detail(v,m)}</small></div>`).join('')}
      ${change(chosen,m)}<p>${esc(report.evidence)}</p>
      <div class="pvd-opts">${canPin?passive('pin','在这组内细分'):pin?passive('unpin','取消细分'):''}${passive('trace','回查指标对象')+passive('origin','回查分组字段')}</div>
    </div></div>`;
 }
 function render(){
   host.classList.add('pvd');
   host.dataset.groups=labels.length;
   host.innerHTML=`<div class="pvd-top"><div><b>${esc(report.status)} · ${esc(report.scope)}</b><small>${esc(report.grain)}</small></div>
    <div class="pvd-opts">${btn('view',0,'数据关系',tab===0)}${btn('view',1,axes?'经营对照':'待核项',tab===1)}</div></div>${tab?comparison():relation()}`;
 }
 function follow(s){
   scene=s;
   active=objects.find(o=>o.scenes.includes(s))?.id||report.fact;
   tab=axis=metric=selected=0;pin=null;render();
 }
 host.onclick=e=>{
   const el=e.target.closest('button');
   if(!el||!host.contains(el))return;
   const attr=el.getAttributeNames().find(a=>a.startsWith('data-pvd-'));
   if(!attr)return;
   const key=attr.slice(9),raw=el.getAttribute(attr),i=Number(raw);
   if(key==='view')tab=i;
   if(key==='object')active=raw;
   if(key==='axis'||key==='measure'){
      if(!tab)pin=null;
      if(key==='axis')axis=i;else metric=i;
      if(axes){if(!tab||key==='axis')selected=0;tab=1}
      else {active=(key==='axis'?dimensions:metrics)[i].object;tab=0}
   }
   if(key==='row'||key==='edge')selected=i;
   if(key==='pin'){pin=[axis,selected];axis=(axis+1)%dimensions.length;selected=0}
   if(key==='unpin'){pin=null;selected=0}
   if(key==='clear'){pin=null;axis=metric=selected=0}
   if(key==='trace'||key==='origin'){tab=0;active=key==='trace'?metrics[metric].object:dimensions[axis].object}
   render();
   const focus=host.querySelector(`[${attr}="${raw}"]`)||host.querySelector('[data-pvd-view][aria-pressed=true]');
   focus?.focus({preventScroll:true});
   if(host.clientWidth<780 && ['object','edge','row','trace','origin'].includes(key))host.querySelector('.pvd-explain')?.scrollIntoView({block:'nearest'});
   else if(host.clientWidth<780 && ['view','axis','measure','pin'].includes(key))host.scrollIntoView({block:'nearest'});
 };
 follow(scene);
 return {follow};
}
window.ProjectDimensions=Object.freeze({mount});
})();
