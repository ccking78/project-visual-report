/* Closed integer expression set, validated on every allowed input range by trial_math.py. */
window.ExploreViews.rules=function(x){
 const {el,num,select,icon,button,append,opt,press,side,panel,refs,order,cfg,update,jump,related,goRule,get}=x;
 const operators={'+':(a,b)=>a+b,'-':(a,b)=>a-b,'*':(a,b)=>a*b,'//':(a,b)=>Math.floor(a/b),min:Math.min,max:Math.max,
    '<':(a,b)=>+(a<b),'<=':(a,b)=>+(a<=b),'=':(a,b)=>+(a===b),and:(a,b)=>+(!!a&&!!b),or:(a,b)=>+(!!a||!!b),
    if:(a,b,c)=>a?b:c};
 const fmt=n=>String(n).replace('-','−');
 function run(tree,values){
   if(typeof tree==='number')return tree;
   if(typeof tree==='string')return values[tree];
   return operators[tree[0]](...tree.slice(1).map(a=>run(a,values)));
 }
 function print(tree,values,options,level=0){
   if(!Array.isArray(tree))return fmt(run(tree,values));
   const [op]=tree,a=tree.slice(1).map(v=>print(v,values,options,level+1));
   if(op==='if'){
     const n=run(tree[1],values),choice=typeof tree[1]==='string'&&options[tree[1]];
     return choice?choice[n]+' → '+(n?a[1]:a[2]):(n?a[1]+'（条件成立）':a[2]+'（条件不成立）');
   }
   if(op==='min'||op==='max')return (op==='min'?'取小':'取大')+'('+a.join(', ')+')';
   if(op==='//')return '⌊'+a.join(' ÷ ')+'⌋';
   const signs={'*':'×','-':'−','<=':'≤',and:'且',or:'或'};
   const s=a.join(' '+(signs[op]||op)+' ');return level?'('+s+')':s;
 }
 
 function render(s,bar,body){
   const key=s.trial,rule=cfg.rules[key],baseline=x.X.trials[key].default;
   const initial=Object.fromEntries(rule.inputs.map(i=>[i.id,i.value]));
   const draft={...initial,...s.edits[key]};
   const pick=select('选择推演规则',x.list(order.rules,k=>cfg.rules[k].label),key,goRule,'trial-picker');
   const reset=opt('恢复本例','reset',()=>apply({}),'trial-reset','pv-link');
   const apply=patch=>update({edits:{...s.edits,[key]:{...patch}}});
   bar.append(pick,reset);
   const inputs=el('div','frame xp-stack xp-knobs');
   const content=el('div','xp-sliders local-scroll');
   const notice=el('div','xp-invalid');notice.setAttribute('role','alert');notice.hidden=true;
   const mini=opt('看推演结论','decision',()=>x.spotlight(),'trial-mini','xp-mini');
   const controls=[];
   const inputMap={},options=Object.fromEntries(rule.inputs.filter(t=>t.options).map(t=>[t.id,t.options]));
   for(const t of rule.inputs){
     const b=el('div','xp-knob');
     const id='edit-'+t.id,head=append('div','row-end',el('label','',t.label));
     head.firstChild.htmlFor=id;
     if(t.options){
       const control=select(t.label,t.options.map((v,i)=>[i,v]),draft[t.id],v=>{draft[t.id]=Number(v);commit()},id);
       inputMap[t.id]=control;b.append(head,control);
     }else{
       const numBox=el('input','xp-number');numBox.type='number';numBox.step='1';numBox.id=id;
       const knob=el('input','xp-range');knob.type='range';knob.step='1';knob.id='slider-'+t.id;
       knob.setAttribute('aria-label',t.label+'（滑动调整）');
       for(const node of [knob,numBox]){node.min=t.min;node.max=t.max;node.value=draft[t.id];node.onchange=commit}
       knob.oninput=()=>{draft[t.id]=Number(knob.value);numBox.value=knob.value;paint()};
       numBox.oninput=()=>{
         if(numBox.checkValidity()&&Number.isInteger(numBox.valueAsNumber)){
           draft[t.id]=numBox.valueAsNumber;knob.value=numBox.value;
         }
         paint();
       };
       inputMap[t.id]=numBox;
       const unit=el('span','quiet',t.unit);
       head.append(append('div','xp-number-wrap',numBox,unit));
       b.append(head,knob);
     }
     content.append(b);
   }
   inputs.append(append('div','board-title',append('h2','',icon('switch'),'调整输入'),el('small','',x.paths[s.path].includes(rule.node)?'教学推演':'独立算例')),content,notice,append('div','xp-foot',icon('pointer'),el('span','',rule.note)));
   const mid=el('div','frame xp-stack xp-calc');
   const steps=el('div','xp-formulas');
   mid.append(append('div','board-title',append('h2','',icon('flow'),'逐步计算'),el('small','','初始 → 本次')),steps);
   for(const [i,step] of rule.steps.entries()){
     const display=el('div','xp-eq'),val=el('strong','xp-answer'),start=el('del','');
     const card=append('div','xp-expression',el('span','xp-no',num(i+1)),
       append('div','xp-arithmetic',append('div','row-end',el('b','',step.label),append('div','xp-compare',start,val,el('small','',step.unit))),
         display,el('p','',step.detail)));
     val.dataset.result=step.id;
     steps.append(card);controls.push({step,display,val,start,card});
   }
   const info=side('推演结论','decision',el('small','quiet','仅本页生效'));
   info.box.classList.add('xp-decision');
   const title=el('strong',''),text=el('p',''),delta=el('span',''),base=el('p','quiet','初始 · '+rule.decisions[baseline.decision].title);
   const verdict=append('div','xp-verdict',title,text);verdict.id='trial-answer';verdict.setAttribute('aria-live','polite');
   info.body.append(base,verdict,delta,panel('适用条件',rule.limit));
   const links=related(rule.node,{step:true,rule:false,object:false,module:false,diagnose:false});
   links.append(button('输入数据','data',()=>x.goObject(rule.object)),button('改动影响','switch',()=>x.impact(rule.node)));
   if(x.whyFor(rule.node))links.append(button('复核问题','query',()=>x.goIssue(x.whyFor(rule.node))));
   info.body.append(links,append('div','side-actions',refs(rule.refs),el('small','quiet','不提交动作')));
   const strip=append('div','frame xp-variants',append('b','',icon('decision'),'换个条件'));
   const presets=rule.presets.map((p,i)=>{
     const b=opt(p.label,null,()=>apply(p.set),'variant-'+i,'pv-link');
     b.dataset.variant=i;strip.append(b);return b;
   });
   const grid=append('div','xp-rule-grid',inputs,mid,info.box);
   function valid(){
     return !rule.inputs.some(t=>{
       const a=inputMap[t.id];
       return !t.options&&(!Number.isInteger(a.valueAsNumber)||!a.validity.valid);
     });
   }
   function commit(){
     paint();
     if(!valid())return;
     const before={...initial,...s.edits[key]};
     if(rule.inputs.every(t=>draft[t.id]===before[t.id]))return;
     x.editing=true;
     try{apply(draft);s=get()}finally{x.editing=false}
   }
   function paint(){
     const invalid=!valid();
     notice.hidden=!invalid;
     notice.textContent=invalid?'请输入滑块范围内的整数，修正后重新计算。':'';
     reset.disabled=!invalid&&rule.inputs.every(t=>draft[t.id]===initial[t.id]);
     grid.dataset.invalid=invalid;
     for(const t of rule.inputs){
       const a=inputMap[t.id];
       a.closest('.xp-knob').dataset.changed=draft[t.id]!==initial[t.id];
       if(!t.options){
         const range=a.closest('.xp-knob').querySelector('.xp-range');
         range.style.setProperty('--level',100*(draft[t.id]-t.min)/(t.max-t.min)+'%');
         range.setAttribute('aria-valuetext',draft[t.id]+' '+t.unit);
         a.setAttribute('aria-invalid',String(!Number.isInteger(a.valueAsNumber)||!a.validity.valid));
         a.title='整数范围 '+t.min+' 至 '+t.max;
       }
     }
     presets.forEach((b,i)=>press(b,!invalid&&rule.inputs.every(t=>draft[t.id]===(rule.presets[i].set[t.id]??initial[t.id]))));
     const env={...draft},changed=[];
     for(const {step,display,val,start,card} of controls){
       const v=run(step.expr,env),prev=baseline.values[step.id];
       env[step.id]=v;display.textContent=invalid?'输入待修正':print(step.expr,env,options);
       if(step.labels)val.nextElementSibling.textContent=invalid?'':'· '+step.labels[v];
       val.textContent=invalid?'—':fmt(v);start.textContent=prev!==v&&!invalid?fmt(prev)+' →':'';
       card.dataset.changed=!invalid&&prev!==v;
       if(v!==prev)changed.push(step.label);
     }
     if(invalid){
       mini.lastChild.textContent=title.textContent='输入待修正';text.textContent='结果暂时隐藏';delta.textContent='';verdict.removeAttribute('data-decision');return;
     }
     const i=rule.decisions.findIndex(c=>run(c.when,env)),out=rule.decisions[i];
     mini.lastChild.textContent='看结论 · '+out.title;title.textContent=out.title;text.textContent=out.why;
     verdict.dataset.decision=i;verdict.dataset.changed=baseline.decision!==i;
     delta.className='xp-delta';
     delta.textContent=changed.length?'最先变化 · '+changed[0]+'，共 '+changed.length+' 步变化':reset.disabled?'当前为初始示例':'输入已变，计算结果保持不变';
   }
   const top=append('div','xp-lab',strip,mini,grid);body.append(top);paint();
 }
 return {render};
};
