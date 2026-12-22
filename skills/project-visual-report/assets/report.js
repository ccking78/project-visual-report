/* Linked report controls. The blueprint still owns navigation and history. */
window.ReportTools=function(ui){
 'use strict';
 const {$,el,append,button,icon,get,data,stats,openProof,jump,update,available,goModule}=ui;
 const {pages}=data.core;
 const root=$('#bp'),bar=$('#chapters');
 root.classList.add('is-report');
 root.dataset.length=pages.length<=5?'short':pages.length<9?'mid':'long';
 
 // Condense controls only when their measured width would hide a chapter.
 const quick=ui.select('选择章节',pages.map((p,i)=>[p.type,ui.num(i+1)+' · '+p.label]),pages[0].type,jump,'chapter-picker');
 const quickBox=append('div','jump-chapter',icon('stack'),quick);
 bar.after(quickBox);
 function fit(){
   root.classList.remove('rp-condense','rp-limit','rp-picker');
   if(bar.scrollWidth<=bar.clientWidth+1)return;
   root.classList.add('rp-condense');
   if(bar.scrollWidth<=bar.clientWidth+1)return;
   root.classList.add('rp-limit');
   if(bar.scrollWidth<=bar.clientWidth+1)return;
   root.classList.add('rp-picker');
 }
 let queued=false;
 function reflow(){
   if(queued)return;
   queued=true;
   queueMicrotask(()=>{queued=false;fit()});
 }
 if(document.fonts)document.fonts.ready.then(reflow);
 window.addEventListener('resize',reflow);
 const speaker=new ResizeObserver(reflow);
 speaker.observe($('#speaker'));
 window.addEventListener('pv:layout',reflow);
 function sync(pg,s,changed){
   root.dataset.kind=pg.kind;
   $('#linked').querySelector('.bp-intro').hidden=['cover','close'].includes(pg.kind);
   quick.value=pg.type;
   if(changed)reflow();
   const notes={cover:'选择一项结果查看证据',value:'点选角色，联动业务结果',loop:'逐步核对事件与交付时点',feature:'切换场景查看能力边界',team:'点选交付物核对依据',review:'选择复盘项查看记录',close:'选择问题返回相关章节'};
   if(notes[pg.kind])$('.footer-hint').textContent=notes[pg.kind];
   if(pg.kind==='custom')$('.footer-hint').textContent=pg.label;
 }
 const tone=['positive','teal','purple','gold'];
 const number=v=>v==null?'—':String(v).replace(/\B(?=(\d{3})+(?!\d))/g,',').replace('-','−');
 const index=k=>stats?.metrics?.findIndex(m=>m.id===k)??-1;
 function format(k){
   const i=index(k),m=stats.metrics[i],v=stats.cells['-1,-1'].v[i];
   const unit=m.op==='rate'?'%':' '+m.unit,deltaUnit=m.op==='rate'?' 个百分点':unit;
   const side=k=>number(k)+(k===null?'':unit);
   return {before:side(v[0]),after:side(v[1]),delta:(Number(v[2])>0?'+':'')+number(v[2])+(v[2]==null?'':deltaUnit),metric:k,
     direction:v[2]==null||Number(v[2])===0||m.better==='neutral'?'flat':(Number(v[2])>0)===(m.better==='up')?'better':'worse'};
 }
 function follow(item){
   if(item.metric&&available('data')){
     jump('data',{...(item.scene?{scene:item.scene,node:null,tab:'detail'}:{}),sub:'analysis',metric:index(item.metric),axis:0,x:-1,y:-1,table:false});
   }else if(item.module&&available('architecture')){
     if(item.scene)jump('architecture',{scene:item.scene,mod:item.module,node:null,tab:'detail'});
     else goModule(item.module);
   }else if(item.object&&available('data'))jump('data',{...(item.scene?{scene:item.scene,node:null,tab:'detail'}:{}),sub:'relations',object:item.object,join:null});
   else if(item.page)jump(item.page,item.scene?{scene:item.scene,node:null,tab:'detail'}:{});
   else if(item.proof)openProof(item.proof);
   else if(item.scene)jump('blueprint',{scene:item.scene,node:null,tab:'detail'});
 }
 function forPage(pg){
   const key=pg.type;
   const local=s=>s.panels?.[key]||{};
   function change(patch,global={},replace=false){
     const s=get();
     update({...global,panels:{...s.panels,[key]:{...local(s),...patch}}},replace);
   }
   function proof(k,name='查看依据',cl='tag-link'){
     const a=button(name,'evidence',()=>openProof(k),cl);
     a.dataset.proof=k;a.dataset.focus=key+'-proof-'+k;return a;
   }
   return {...ui,pg,cfg:pg.content,local,change,proof,tone,format,number,follow,index};
 }
 return {sync,forPage};
};
