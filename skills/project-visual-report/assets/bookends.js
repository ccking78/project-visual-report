/* Opening and closing chapters reuse the brand already embedded in the blueprint. */
(()=>{
'use strict';
const logo=()=>document.querySelector('.bp-brand img,.bp-brand .bp-initial')?.cloneNode(true);
const tint=(el,key)=>el.style.setProperty('--accent','var(--'+key+')');
function meter(d,ui){
 const {el,append,proof,follow,icon,button}=ui;
 const wrap=el('section','opening-meter');
 const ring=el('div','meter-dial');ring.setAttribute('aria-label',d.label+' '+d.amount+' / '+d.total+' '+d.unit);
 const create=(tag,attrs)=>{
   const x=document.createElementNS('http://www.w3.org/2000/svg',tag);
   for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);
   return x;
 };
 const svg=create('svg',{viewBox:'0 0 320 320','aria-hidden':true,class:'meter-art',fill:'none'});
 const ratio=d.amount/d.total;
 const pt=(r,t)=>[160+r*Math.sin(t*Math.PI*2),160-r*Math.cos(t*Math.PI*2)];
 const addCircle=(r,c,w,a={})=>svg.append(create('circle',{cx:160,cy:160,r,stroke:c,'stroke-width':w,...a}));
 addCircle(151,'var(--line2)',1,{'stroke-dasharray':'3 6'});
 addCircle(128,'var(--line2)',9);
 addCircle(128,'var(--teal)',9,{pathLength:100,'stroke-dasharray':(100*ratio)+' 100','stroke-linecap':ratio?'round':'butt',transform:'rotate(-90 160 160)'});
 addCircle(113,'var(--line)',1);
 let d1='',d2='';
 for(let i=0;i<60;i++){
   const [x,y]=pt(i%5?139:136,i/60),[X,Y]=pt(i%5?143:146,i/60);
   const p='M'+x+' '+y+'L'+X+' '+Y;
   if(i/60<ratio)d1+=p;else d2+=p;
 }
 svg.append(create('path',{d:d1,stroke:'var(--teal)','stroke-width':2}),create('path',{d:d2,stroke:'var(--muted)',opacity:'.55','stroke-width':1.6}));
 const [cx,cy]=pt(128,ratio);
 svg.append(create('circle',{cx,cy,r:16,fill:'var(--gold)',opacity:'.16'}),create('circle',{cx,cy,r:7,fill:'var(--gold)',stroke:'var(--panel)','stroke-width':3}));
 const center=append('div','meter-core',icon('clock'),el('span','',d.label),append('div','meter-reading',el('strong','',d.amount),el('span','',d.unit)),el('small','',(d.basis||'总计')+' '+d.total+' '+d.unit));
 ring.append(svg,center);
 const note=el('div','meter-marks');
 d.marks.forEach(([label,value],i)=>note.append(append('div','meter-row',el('b','',label),el('span','',value))));
 const shortcuts=append('div','open-links',proof(d.proof,'核对记录'));
 if(d.page)shortcuts.append(button('看过程','flow',()=>follow(d),'pv-link'));
 note.prepend(el('b','meter-mobile-label',d.label));note.append(shortcuts);
 wrap.append(ring,note);return wrap;
}
window.ProjectViews.cover=function(ui){
 const {el,cfg,pg,append,button,jump,follow,icon,data}=ui;
 function render(s,tools,body){
   const main=el('div','opening');
   const copy=el('div','opening-copy');
   const title=append('h1','display-title',el('span','',pg.title[0]),el('em','',pg.title[1]));
   const status=append('div','opening-cap',el('i',''),pg.scope);
   const link=button('进入全景蓝图',null,()=>jump('blueprint'),'page-action');
   link.id='begin-report';link.append(icon('right'));
   const area=append('div','open-links',link,el('span','speakers',cfg.authors));
   copy.append(status,title,el('p','opening-lead',cfg.intro),area);
   main.append(copy);
   if(cfg.dial)main.append(meter(cfg.dial,ui));
   else{
     const art=el('div','brand-orbit'),mark=logo();
     art.append(mark||icon('goal'));main.append(art);
   }
   const list=el('div','opening-totals');
   list.style.setProperty('--count',Math.min(cfg.facts.length,4));
   for(const [i,f] of cfg.facts.entries()){
     const a=el('button','open-fact rp-press');
     a.type='button';a.dataset.fact=i;
     tint(a,['teal','positive','gold','purple'][i%4]);
     const target=f.metric&&ui.available('data')?'查看分组':f.page?'打开章节':'查看依据';
     a.title=target;
     a.setAttribute('aria-label',f.label+f.value+'，'+target);
     a.append(append('div','',el('span','',f.label),el('b','',f.value)),icon('arrow'));
     a.onclick=()=>follow(f);
     list.append(a);
   }
   const meta=append('div','opening-stamp',icon('evidence'));
   if(data.date)meta.append(el('span','',data.date),el('i',''));
   meta.append(el('span','','选择结果核对依据'));
   body.append(main,list,meta);
 }
 return {render};
};
window.ProjectViews.close=function(ui){
 const {el,cfg,pg,append,button,jump,follow,icon,data}=ui;
 function render(s,tools,body){
   const main=el('div','closing');
   const art=el('div','brand-orbit');
   art.append(logo()||icon('goal'));
   const head=append('div','closing-main',art,append('div','',
     append('div','opening-cap',el('i',''),pg.scope),
     append('h1','display-title',el('span','',pg.title[0]),el('em','',pg.title[1])),
     el('p','closing-msg',cfg.message),el('span','speakers',cfg.signature)));
   const questions=el('div','question-list frame');
   questions.append(append('h2','',icon('query'),'答疑索引'));
   cfg.questions.forEach((q,i)=>{
     const pg=data.core.pages.find(p=>p.type===q.page);
     const line=el('button','question-line');
     line.type='button';line.dataset.question=i;line.dataset.focus='ask-'+i;
     line.append(el('span','question-index',ui.num(i+1)),el('b','',q.label),el('small','',pg.label),icon('arrow'));
     line.onclick=()=>follow(q);
     questions.append(line);
   });
   const bar=append('div','close-links',button('回到全景蓝图','scene',()=>jump('blueprint'),'page-action'),el('span','section-cue','查完证据后，点「返回」继续答疑'));
   main.append(head,append('div','question-block',questions,bar));body.append(main);
 }
 return {render};
};
})();