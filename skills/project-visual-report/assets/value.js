/* Keep unmatched rows visible so that a change of focus preserves context. */
window.ProjectViews.value=function(ui){
 'use strict';
 const {cfg,el,append,icon,button,press,change,local,tone,follow,proof,format,lookup,available}=ui;
 function render(s,tools,body){
   const {roles,outcomes}=cfg,chosen=local(s).role;
   const reset=press(button('显示全部','reset',()=>change({role:null}),'pill'),!chosen);
   reset.dataset.allRoles='';reset.id='all-roles';
   const indicator=el('span','section-cue',chosen?roles.find(r=>r.id===chosen).label+' · '+outcomes.filter(o=>o.roles.includes(chosen)).length+' 项关联结果':'点击角色，查看相关结果');
   indicator.setAttribute('aria-live','polite');
   const relevant=outcomes.filter(o=>!chosen||o.roles.includes(chosen));
   const lead=relevant.find(o=>o.scene===s.scene)||relevant[0];
   const summary=lead.metric?format(lead.metric):lead;
   const peek=button(lead.name,null,()=>{
     const active=body.querySelector('[data-outcome="'+outcomes.indexOf(lead)+'"]');
     active.scrollIntoView({block:'center',behavior:'instant'});
     active.querySelector('button').focus({preventScroll:true});
   },'value-peek');
   peek.setAttribute('aria-label',lead.name+' '+summary.delta+'，定位相关结果');
   peek.setAttribute('aria-live','polite');
   peek.append(el('b','',summary.delta),icon('arrow'));
   tools.append(indicator,peek,reset);
   const top=el('div','role-groups');top.style.setProperty('--roles',Math.min(roles.length,3));
   const roleNames=new Map(roles.map(r=>[r.id,r.label]));
   roles.forEach((role,i)=>{
     const group=el('section','role-box frame'),on=role.id===chosen;
     group.style.setProperty('--accent','var(--'+tone[i%tone.length]+')');
     group.dataset.selected=String(on);
     group.dataset.linked=String(role.actions.some(a=>a.scene===s.scene));
     const heading=press(button(role.label,'users',()=>change({role:on?null:role.id}),'role-name'),on);
     heading.dataset.role=role.id;heading.dataset.focus='role-'+role.id;
     heading.append(el('small','',role.hint),icon(on?'tick':'switch'));
     group.append(heading);
     const list=el('div','role-functions');
     for(const [j,a] of role.actions.entries()){
       const f=el('button','role-fn');f.type='button';f.dataset.function=role.id+'-'+j;f.dataset.focus='fn-'+role.id+'-'+j;
       f.setAttribute('aria-label',a.label+'，解决'+a.pain+'，打开'+(a.module?'实现模块':'业务场景'));
       f.title=(a.module?'查看实现':'回到蓝图')+' · '+lookup.get(a.scene).label;
       f.dataset.related=String(s.scene===a.scene);
       f.onclick=()=>follow(a);
       f.append(el('b','',a.label),icon('arrow'),el('span','',a.pain));
       list.append(f);
     }
     group.append(list);top.append(group);
   });
   const table=el('section','frame value-sheet');
   const cap=append('div','board-title',append('h2','',icon('pulse'),'业务目标与验证结果'),
     append('span','section-cue',icon('scene'),lookup.get(s.scene).label+(outcomes.some(o=>o.scene===s.scene)?' · 圆点标出关联结果':' · 无独立指标，保留整体对照')));
   const hd=el('div','value-line value-head');
   for(const t of ['目标与判断','样本范围','基准 → 结果','变化','相关角色','回查'])hd.append(el('span','',t));
   table.append(cap,hd);
   const rows=el('div','outcome-list');
   for(const [i,o] of outcomes.entries()){
     const r=el('article','value-line'),v=o.metric?format(o.metric):o;
     r.dataset.outcome=i;
     r.dataset.sceneMatch=String(s.scene===o.scene);
     r.dataset.match=chosen?(o.roles.includes(chosen)?'yes':'no'):'all';
     const label=append('div','result-name',el('b','',o.name),el('small','',o.caption));
     const scope=el('span','result-scope',o.scope);
     const change=el('strong','result-delta',v.delta);change.dataset.tone=v.direction||'';
     const figure=append('div','result-compare',el('span','',v.before),icon('arrow'),el('b','',v.after));
     const tag=el('div','result-roles');
     for(const k of o.roles){
       const token=el('span','',roleNames.get(k));token.dataset.hot=String(chosen===k);tag.append(token);
     }
     const action=o.metric&&available('data')?button('分组','pulse',()=>follow(o),'tag-link'):proof(o.proof,'依据');
     action.dataset.valueSource=i;action.dataset.focus='outcome-'+i;
     action.setAttribute('aria-label',o.name+' · '+(o.metric&&available('data')?'核对分组':'查看依据'));
     r.append(label,scope,figure,change,tag,action);rows.append(r);
   }
   table.append(rows,append('div','result-note',icon('guard'),cfg.note));
   body.append(top,table);
 }
 return {render};
};
