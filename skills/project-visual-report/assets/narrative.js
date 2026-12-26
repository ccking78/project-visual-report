/* Optional report chapters. Evidence links and the original business context remain available throughout. */
(()=>{
'use strict';
const accent=(node,ui,i)=>node.style.setProperty('--accent','var(--'+['teal','positive','gold','purple'][i%4]+')');
const note=(ui,str,ico='guard')=>ui.append('div','report-note',ui.icon(ico),ui.el('span','',str));
const lead=(ui,tools,str)=>tools.append(ui.append('span','section-cue',ui.icon('pointer'),str));
function target(ui,item,key){
 const module=item.module&&ui.available('architecture')?item.module:null;
 if(!item.scene&&!module)return;
 const m=module?ui.arch.modules[module].label:ui.lookup.get(item.scene).label;
 const act=ui.button(m,module?'flow':'scene',()=>ui.follow({scene:item.scene,module}),'pv-link');
 act.dataset.via=key;act.title=module?'查看实现模块':'查看业务场景';
 act.setAttribute('aria-label',act.title+' · '+m);act.dataset.focus='via-'+key;
 return act;
}
window.ProjectViews.feature=function(ui){
 const {cfg,local,change,el,append,press,icon,num,proof,lookup}=ui;
 function render(s,tools,body){
   lead(ui,tools,cfg.items.some(x=>x.scene===s.scene)?'选择一项协作，查看过程与记录':'当前场景未单列，以下展示可核对的协作');
   const {items}=cfg;
   const n=local(s).pick??Math.max(0,items.findIndex(it=>it.scene===s.scene));
   const it=items[n],panel=el('div','feature-layout');
   const choices=el('div','feature-options');
   items.forEach((item,i)=>{
     const a=el('button','feature-tab frame rp-press');a.type='button';
     a.dataset.item=i;a.dataset.focus='item-'+i;accent(a,ui,i);press(a,i===n);
     const row=append('div','feature-label',el('span','n-index',num(i+1)),el('b','',item.label),icon('arrow'));
     a.append(row,el('span','feature-intro',item.intro),el('small','feature-status',item.status));
     a.onclick=()=>change({pick:i},{scene:item.scene,node:null,tab:'detail'});
     choices.append(a);
   });
   const detail=el('section','feature-body frame');
   accent(detail,ui,n);
   const ttl=append('div','feature-ttl',append('div','feature-topic',icon('scene'),lookup.get(it.scene).label,el('i',''),it.status),el('h2','',it.question));
   const points=el('div','feature-path');
   for(const [i,[name,text]] of it.points.entries()){
     const x=append('div','feature-mark',el('span','n-index',num(i+1)));
     points.append(append('div','feature-point',x,append('div','',el('h3','',name),el('p','',text))));
   }
   const actions=append('div','evidence-links',target(ui,it,n),proof(it.proof,'打开记录'));
   const result=append('div','feature-result',append('strong','',icon('check'),'核对结果'),el('p','',it.finding),actions);
   detail.append(ttl,points,result);panel.append(choices,detail);
   body.append(panel,note(ui,cfg.note));
 }
 return {render};
};
window.ProjectViews.team=function(ui){
 const {cfg,el,append,icon,proof}=ui;
 function render(s,tools,body){
   lead(ui,tools,'查看对应模块与业务凭证');
   const grid=el('div','people-grid');
   grid.style.setProperty('--people',Math.min(cfg.people.length,3));
   cfg.people.forEach((person,i)=>{
     const block=el('article','person frame');accent(block,ui,i);
     const badge=el('div','member-monogram',Array.from(person.name)[0]);badge.setAttribute('aria-hidden','true');
     block.append(append('div','person-head',badge,append('div','',el('h2','',person.name),el('span','',person.area))));
     person.work.forEach((w,j)=>{
       const v=append('div','work-content',append('h3','',icon('tick'),w.label),el('p','',w.action));
       const row=append('div','work-row',v);
       const links=el('div','evidence-links');
       const key=i+'-'+j;
       const more=target(ui,w,key);if(more)links.append(more);
       const open=proof(w.proof,'依据');open.dataset.work=key;open.dataset.focus='work-'+key;
       links.append(open);row.append(links);block.append(row);
     });
     grid.append(block);
   });
   const together=append('div','team-together',append('strong','',icon('users'),'共同验收'),el('span','',cfg.common));
   body.append(grid,together,el('div','team-origin',cfg.source));
 }
 return {render};
};
window.ProjectViews.review=function(ui){
 const {cfg,append,el,icon,proof,num,lookup}=ui;
 function render(s,tools,body){
   lead(ui,tools,'点选依据，回查当时的记录');
   const grid=el('div','lesson-grid');
   grid.style.setProperty('--lessons',Math.min(cfg.lessons.length,3));
   for(const [i,it] of cfg.lessons.entries()){
     const col=el('article','lesson frame');
     accent(col,ui,i);
     col.append(append('div','lesson-heading',el('span','lesson-n',num(i+1)),el('h2','',it.title)));
     for(const [label,name,mark] of [['发现问题','observation','query'],['改变做法','change','switch'],['下一步判断','next','goal']]){
       const box=append('div','lesson-point',append('h3','',icon(mark),label),el('p','',it[name]));
       box.dataset.stage=name;col.append(box);
     }
     const links=el('div','evidence-links');
     const more=target(ui,it,i);
     if(more)links.append(more);
     const open=proof(it.proof,'查看依据');open.dataset.lesson=i;open.dataset.focus='lesson-'+i;
     links.append(open);col.append(links);
     grid.append(col);
   }
   body.append(grid,note(ui,cfg.note,'evidence'));
 }
 return {render};
};
})();