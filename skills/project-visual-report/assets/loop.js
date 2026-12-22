/* A trace is replayed from the supplied records. No simulated event is added. */
window.ProjectViews.loop=function(ui){
 'use strict';
 const {$,cfg,el,append,icon,button,press,local,change,proof,data,get,num,lookup,goModule,goObject,available,arch,atlas,small}=ui;
 let timer=null,playing=false,ownTick=false;
 const traces=cfg.cases;
 function leave(){clearTimeout(timer);timer=null;playing=false}
 const match=s=>Math.max(0,traces.findIndex(c=>c.scenes.includes(s.scene)));
 const caseFor=s=>local(s).caseIndex??match(s);
 function labelState(){
   const btn=$('#play-trace');
   if(!btn)return;
   const s=get(),record=traces[caseFor(s)],i=local(s).step??0;
   const label=playing?'暂停':i===record.steps.length-1?'重新播放':i?'继续播放':'播放过程';
   btn.querySelector('span').textContent=label;
   btn.setAttribute('aria-pressed',String(playing));btn.setAttribute('aria-label',label);
   btn.dataset.playing=String(playing);
 }
 function advance(index){
   ownTick=true;
   try{change({step:index},{},true)}finally{ownTick=false}
 }
 function pause(){leave();labelState()}
 function queue(){
   clearTimeout(timer);timer=null;
   if(!playing)return;
   timer=setTimeout(()=>{
     const s=get();
     if(s.page!==ui.pg.type||!playing||document.hidden||$('#proof').open){pause();return}
     const i=local(s).step??0,c=traces[caseFor(s)];
     if(i+1>=c.steps.length-1)playing=false;
     advance(Math.min(i+1,c.steps.length-1));
   },cfg.interval||3400);
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)pause()});
 function render(s,tools,body){
   if(!ownTick)leave();
   const ci=caseFor(s),record=traces[ci],list=record.steps,i=local(s).step??0,step=list[i];
   const choice=el('div','seg trace-choice');
   for(const [j,c] of traces.entries()){
     const b=press(button(c.label,null,()=>{pause();change({caseIndex:j,step:0},{scene:c.scenes.includes(s.scene)?s.scene:c.scenes[0],node:null,tab:'detail'})},'choice'),j===ci);
     b.dataset.traceCase=j;b.dataset.focus='case-'+j;choice.append(b);
   }
   const play=button('播放过程',null,()=>{
     if(playing){pause();return}
     playing=true;
     if(i===list.length-1)advance(0);
     else{labelState();queue()}
   },'page-action');
   play.id='play-trace';
   if(traces.length>1)tools.append(choice);
   tools.append(play);
   const stage=el('section','trace-stage');
   const bar=el('div','trace-track');
   bar.style.setProperty('--steps',list.length);
   bar.dataset.size=list.length>5?'many':'few';
   for(const [j,t] of list.entries()){
     const b=el('button','trace-step rp-press');
     b.type='button';b.dataset.step=j;b.dataset.focus='step-'+j;b.dataset.visited=String(j<i);press(b,i===j);
     b.setAttribute('aria-label','第 '+(j+1)+' 步，'+t.label+'，'+t.time);
     const tag=append('div','step-label',el('span','','STEP '+num(j+1)),icon(j<i?'tick':['inbox','decision','check','stack','goal'][j%5]));
     b.append(tag,el('b','',t.label),el('span','trace-actor',t.actor),el('span','trace-action',t.action),el('time','',t.time));
     b.style.setProperty('--accent','var(--'+['teal','positive','gold','purple','teal'][j%5]+')');
     b.onclick=()=>{pause();change({step:j});if(small())$('.trace-stage').scrollIntoView({block:'start'})};
     bar.append(b);
   }
   const title=append('div','trace-case',el('b','',record.ref),el('span','',record.title));
   if(!record.scenes.includes(s.scene)){
     title.prepend(el('span','trace-fallback','当前场景无专属记录，以下为其他案例'));
   }
   const back=button('上一步','left',()=>{pause();change({step:i-1})},'trace-arrow');
   const next=button('下一步','right',()=>{pause();change({step:i+1})},'trace-arrow');
   back.id='trace-prev';next.id='trace-next';back.disabled=i===0;next.disabled=i===list.length-1;
   const stepper=append('div','trace-controls',back,el('span','',num(i+1)+' / '+num(list.length)),next);
   const head=append('div','trace-head',title,stepper);
   const info=el('section','frame trace-detail');
   info.setAttribute('aria-live','polite');
   const result=el('b','trace-outcome',step.result);
   const detailTitle=append('div','trace-title',el('b','',num(i+1)+'　'+step.label),result);
   const links=el('div','link-line trace-links');
   if(step.module&&available('architecture')){
     const chip=button(arch.modules[step.module].label,'flow',()=>{pause();goModule(step.module)});
     chip.dataset.moduleLink=step.module;links.append(chip);
   }
   if(step.object&&available('data')){
     const chip=button(atlas.objects[step.object].label,'data',()=>{pause();goObject(step.object)});
     chip.dataset.dataLink=step.object;links.append(chip);
   }
   const evidence=data.evidence[record.proof];
   const entry=proof(record.proof,'完整凭证');
   entry.addEventListener('click',pause,true);
   links.append(entry);
   info.append(detailTitle,el('p','trace-meta',step.time+' · '+step.actor+' · '+step.action),el('p','trace-detail-text',step.detail),links);
   const side=el('aside','frame trace-log');
   const indexed=new Map();
   list.forEach((t,j)=>{for(const r of t.rows||[])indexed.set(r,j)});
   const events=indexed.size&&evidence.rows?evidence.rows.map((row,k)=>[row[0],row.slice(1).join(' · '),indexed.get(k)]):
     list.map((t,j)=>[t.time,t.result,j]);
   side.append(append('div','trace-log-head',append('b','',icon('clock'),indexed.size?evidence.title:'事件记录'),el('small','',indexed.size?evidence.scope:record.ref)));
   const chain=el('div','trace-list local-scroll');
   for(const [idx,[at,name,j]] of events.entries()){
     const row=el(j==null?'div':'button','trace-event');
     if(j!=null){
       row.type='button';row.dataset.eventStep=j;row.dataset.focus='event-'+idx;
       row.onclick=()=>{pause();change({step:j})};
       press(row,j===i);
     }
     row.append(el('span','trace-at',at),el('span','trace-pin'),el('span','trace-event-name',name));
     chain.append(row);
   }
   side.append(chain);
   const note=append('div','trace-recap',el('strong','',record.summary),el('span','',record.limit));
   stage.append(head,bar,append('div','trace-grid',info,side),note);
   body.append(stage);
   labelState();queue();
 }
 return {render,leave};
};
