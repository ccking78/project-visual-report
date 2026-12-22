/** Exercise a trusted seven-view explorer in a temporary browser. Node 18+ and Playwright. */
'use strict';
const fs=require('node:fs'), path=require('node:path'), {pathToFileURL}=require('node:url');
const {performance}=require('node:perf_hooks');
const [file,dir,playwrightPath,executablePath]=process.argv.slice(2);
if(!file||!dir)throw new Error('Use: node check_explorer.cjs page.html new-results [playwright-module] [chromium-binary]');
const {chromium}=require(playwrightPath||'playwright');
const url=pathToFileURL(path.resolve(file)).href;
const sizes=[[1366,768,'desktop'],[390,844,'phone'],[820,1024,'tablet'],[1920,1080,'wall']];
const summary={engine:'Chromium',offline:true,checks:0,viewports:[],failures:[]};
const start=performance.now();
function expect(ok,reason){
  summary.checks++;
  if(!ok)throw new Error(reason);
}
const {inspect,frame,inspectLinked}=require('./view_checks.cjs');


function inspectExplorer(){
  const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
  const view=document.documentElement.dataset,page=$('#bp').dataset.page,bad=[];
  const visible=e=>!!(e&&e.getClientRects().length);
  const nav=visible($('#chapters'))?$('#chapters'):$('#chapter-picker');
  if(!visible(nav)||nav.scrollWidth>nav.clientWidth+2)bad.push('navigation width');
  if($('#chapter-picker').value!==page||$('[data-page-key][aria-current=page]')?.dataset.pageKey!==page)bad.push('wrong page');
  if(visible($('main[data-pv-main]'))!==(page==='blueprint'))bad.push('wrong main');
  const title=page==='blueprint'?$('main h1'):$('#page-title');
  if(!visible(title)||parseFloat(getComputedStyle(title).fontSize)<(view.bpSize==='small'?21:24))bad.push('title');
  if(document.documentElement.scrollWidth>innerWidth+2)bad.push('page overflow');
  const bounds=all('#bp .bp-head button,#bp .bp-foot button,#surface button,#surface p,#surface .frame,#page-title,#surface b').filter(visible);
  for(const el of bounds){
    const box=el.getBoundingClientRect();
    if((box.left<-2||box.right>innerWidth+2)&&!el.closest('.local-scroll,.cross-scroll'))bad.push('outside '+(el.className||el.tagName));
    if(el.clientWidth&&el.scrollWidth>el.clientWidth+3&&!el.matches('.local-scroll'))bad.push('clipped '+(el.className||el.id));
    if(el.matches('button')&&!el.textContent.trim()&&!el.getAttribute('aria-label')&&!el.title)bad.push('unnamed '+el.id);
  }
  if(all('svg path[d="undefined"]').length)bad.push('missing icon');
  if(!visible($('#pv-view'))&&!visible($('#devices')))bad.push('device selector');
  const target=page==='blueprint'?$('.bp-scene'):$('#surface').firstElementChild;
  const y=target?.getBoundingClientRect().top+scrollY;
  if(!target||!visible(target)||y>innerHeight-45)bad.push('empty first screen');
  return {page,y:Math.round(y),height:document.body.scrollHeight,theme:view.theme,layout:view.pvLayout,manual:view.pvView,bad:[...new Set(bad)]};
}
async function check(browser,[width,height,mode]){
  const touch=width<=1100,errors=[];
  const page=await browser.newPage({viewport:{width,height},offline:true,hasTouch:touch,reducedMotion:'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(4000);
  const r={width,height,mode,simulatedTouch:touch,chapters:[],manual:[],routes:[]};
  summary.viewports.push(r);
  const loc=s=>page.locator(s).first(),count=s=>page.locator(s).count();
  const visible=s=>loc(s).isVisible(),txt=s=>loc(s).textContent();
  const click=async s=>{
    const x=loc(s);
    r.last=s;
    if(touch){
      await x.evaluate(b=>b.scrollIntoView({block:'center',inline:'center',behavior:'instant'}));
      await x.tap();
    }else {await x.evaluate(b=>b.scrollIntoView({block:'center',inline:'center',behavior:'instant'}));await x.click()}
  };
  const swap=(k,v)=>loc(k).selectOption(String(v));
  const current=()=>loc('#bp').getAttribute('data-page');
  const context=()=>loc('#context').inputValue();
  const press=sel=>loc(sel).getAttribute('aria-pressed').then(v=>v==='true');
  const screenshot=async name=>{
    await page.evaluate(()=>scrollTo(0,0));await frame(page);
    await page.screenshot({path:path.join(dir,width+'-'+name+'.png')});
  };
  const chapter=async key=>{
    await frame(page);
    if(await visible('#chapter-picker'))await swap('#chapter-picker',key);
    else await click('[data-page-key="'+key+'"]');
  };
  const screen=async key=>{
    await frame(page);
    const v=await page.evaluate(inspectExplorer);
    expect(!v.bad.length,key+': '+v.bad.join(', '));expect(v.page===key,'unexpected page '+v.page+' / '+key);
    expect(!errors.length,errors.join(', '));
    if(key==='blueprint'||(key==='data'&&await visible('#dictionary'))||(key==='architecture'&&await visible('#module-info'))){
      const d=await page.evaluate(key==='blueprint'?inspect:inspectLinked);
      expect(!d.issues.length,key+' '+d.issues.join(', '));
    }
    return v;
  };
  try{
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(r.url()!==url&&!r.url().startsWith('data:'))errors.push('unexpected external request')});
    page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,130))});
    await page.goto(url,{waitUntil:'load'});await page.evaluate(()=>document.fonts.ready);
    const data=JSON.parse(await txt('#blueprint'));
    const {arch,atlas,pages,stats}=data.core;
    const A='architecture',B='blueprint',D='data',base=data.default,keys=pages.map(p=>p.type);
    const goProof=async (selector,id)=>{
      await click(selector);
      expect(await visible('#proof')&&await txt('#proof-title')===data.evidence[id].title,'source '+id);
      await click('#close');expect(!await visible('#proof'),'stuck evidence dialog');
    };
    const backTo=async key=>{await click('#back');expect(await current()===key,'wrong return to '+key)};
    const device=async name=>{
      if(name==='auto'&&await visible('#pv-auto'))await click('#pv-auto');
      else if(await visible('#pv-view'))await swap('#pv-view',name);
      else await click('[data-device='+name+']');
      await frame(page);
    };
    expect(await count('[data-page-key]')===keys.length,'wrong chapter count');
    expect(keys.join('|')==='blueprint|journey|architecture|data|rules|analysis|health','wrong order');
    expect((await screen(keys[0])).layout===mode,'wrong automatic layout');
    for(const [i,pg] of pages.entries()){
      if(i>0)await click('#next');
      const v=await screen(pg.type);
      r.chapters.push({type:pg.type,height:v.height,first:v.y});
      expect(v.layout===mode&&v.manual==='auto','automatic layout '+v.page);
      await screenshot(pg.type);
    }
    await click('#next');expect(await current()===keys[0],'loop to beginning');
    await click('#restore');await chapter(B);
    const {cfg,order,ix,paths,trials,diff}=data.core.explore;
    const sel=s=>loc(s).inputValue();
    const title=s=>loc(s).innerText();
    const match=async(q,label)=>expect((await title(q)).includes(label),'missing text '+q+' / '+label);
    for(const scene of Object.keys(data.scenes)){
      await click('[data-node="'+scene+'"]');
      expect(await context()===scene,'scene selector '+scene);
      await screen(B);
      await click('#open-journey');const [p,act]=cfg.start[scene];
      expect(await current()==='journey'&&await sel('#path-picker')===p&&await press('[data-act="'+act+'"]'),'wrong path for '+scene);
      r.routes.push({scene,path:p,step:act});
      await backTo(B);
    }
    await click('#restore');await chapter('journey');
    const active=await sel('#path-picker'),route=ix.paths[active];
    if(route.edges.length){
      await click('[data-edge="'+route.edges[0]+'"]');
      await match('#xp-detail',ix.edges[route.edges[0]].reason);
      await click('#unfocus-edge');
    }
    await click('#lens-how');await click('#lens-diagnose');await click('#lens-business');
    if(await visible('#xp-detail [data-refs]')){
      const q='#xp-detail [data-refs]',ref=(await loc(q).getAttribute('data-refs')).split(' ')[0];
      await click(q);expect(await txt('#proof-title')===ix.evidence[ref].title,'wrong evidence');await click('#close');
    }
    if(order.cases.length){
      await click('#journey-case');
      for(const id of order.cases){
        if(await sel('#case-picker')!==id)await swap('#case-picker',id);
        const c=cfg.cases[id],steps=c.steps;
        expect(await count('[data-event-index]')===steps.length,'case length');
        expect(await press('[data-event-index="0"]')&&!(await txt('[data-event-index="1"]')).includes(data.evidence[c.proof].rows[1][0]),'case revealed later event');
        await click('#case-next');await match('#xp-detail',steps[1].result);
        await click('[data-event-index="'+(steps.length-1)+'"]');
        await match('#xp-detail',steps.at(-1).result);await goProof('#case-source',c.proof);
      }
    }else expect(!await count('#journey-case'),'fabricated case');
    await click('#restore');await chapter(A);
    await screen(A);
    await click('#tech-code');
    const src=Object.keys(cfg.symbols||{})[0];
    if(src){
      await click('[data-source="'+src+'"]');
      await match('.xp-code',cfg.symbols[src][0].symbol);
      if(cfg.symbols[src][0].digest){await click('.xp-hash summary');await match('.xp-hash code',cfg.symbols[src][0].digest)}
    }else expect(!await count('.xp-code'),'fabricated source');
    await screen(A);
    await click('#restore');await chapter(D);
    expect(await count('[data-dict]')===order.objects.length,'dictionary size');
    await click('[data-dict="'+order.objects[0]+'"]');
    await click('#map-expand');
    expect(await count('[data-zoom-node]')===order.objects.length,'expanded map');
    await click('#map-larger');await match('.xp-map-tools output','120%');
    await click('#map-smaller');await click('#map-center');
    await click('[data-zoom-node="'+order.objects[1]+'"]');await match('#proof-title',atlas.objects[order.objects[1]].label);
    await click('#map-relations');await screen(D);
    expect(await sel('#dictionary')===order.objects[1],'expanded map handoff');
    await swap('#dictionary',order.objects[0]);
    await screen(D);
    expect(await sel('#dictionary')===order.objects[0],'dictionary focus');
    await click('#read-join');
    const j=await loc('[data-join][aria-pressed=true]').getAttribute('data-join');
    await match('#join-detail',atlas.joins[+j].on);
    await click('#sub-flow');
    const timed=order.flows.find(k=>cfg.flows[k].replay);
    if(timed){
      if(await sel('#flow-picker')!==timed)await swap('#flow-picker',timed);
      await click('#flowMode-time');
      const frames=cfg.flows[timed].replay.frames;
      expect(!await txt('#frame-1').then(t=>t.includes(frames[1].time)),'future frame');
      await click('#clock-next');
      await match('.xp-freeze',frames[1].time);await match('#xp-detail',frames[1].result);
      await click('#clock-prev');await match('.xp-freeze',frames[0].time);
    }
    await click('#sub-matrix');await screen(D);
    expect(await count('.xp-cell')===order.objects.length*order.features.length,'matrix size');
    if(cfg.uses.length){
      const u=cfg.uses[0],domain=atlas.objects[u.object].group;
      await swap('#domain-select',domain);
      expect(await sel('#domain-select')===domain&&await count('.xp-cell')===order.features.length*order.objects.filter(k=>atlas.objects[k].group===domain).length,'domain filter');
      await click('#use-'+u.object+'-'+u.feature);
      await match('#xp-detail',u.why);await match('#xp-detail',u.missing);
      await swap('#domain-select','');
    }
    if(await count('.xp-cell[data-kind="未映射"]')){
      await click('.xp-cell[data-kind="未映射"]');await match('#xp-detail','尚无用途记录');
    }
    await click('#restore');await chapter('rules');
    r.exercises=0;
    async function verifyMath(expected){
      const values=await page.locator('[data-result]').evaluateAll(a=>Object.fromEntries(a.map(t=>[t.dataset.result,Number(t.textContent.replace('−','-'))])));
      for(const [k,val] of Object.entries(expected.values))expect(values[k]===val,'equation '+k+' / '+val);
      expect(+(await loc('#trial-answer').getAttribute('data-decision'))===expected.decision,'decision mismatch');
      r.exercises++;
    }
    for(const key of order.rules){
      if(await sel('#trial-picker')!==key)await swap('#trial-picker',key);
      const rule=cfg.rules[key],basis=trials[key];
      await verifyMath(basis.default);
      for(const [i,v] of basis.examples.entries()){
        await click('#variant-'+i);await verifyMath(v);
      }
      await click('#trial-reset');await verifyMath(basis.default);
      const field=rule.inputs.find(t=>!t.options);
      if(field){
        const editor=loc('#edit-'+field.id);
        await editor.fill(String(field.max+1));
        expect(await visible('.xp-invalid')&&await loc('#trial-answer').getAttribute('data-decision')===null,'invalid input exposed a decision');
        await click('#trial-reset');await verifyMath(basis.default);
      }
      await screen('rules');
    }
    if(!order.rules.length)await match('.data-gap',cfg.gap);
    await click('#restore');await chapter('analysis');
    if(!stats.gap){
      expect(await count('#metric option')===stats.metrics.length,'metric list');
      await click('#matrix');await click('[data-cell="0,0"]');await click('#axis-1');
      expect(await press('[data-cell="0,0"]'),'transpose lost selection');
      await click('#metric-source');
      expect(await current()===D&&await sel('#dictionary')===stats.metrics[0].object,'metric source');
      await backTo('analysis');
      if(stats.pairs.length){
        await click('#restore');await chapter('analysis');
        await click('#reportView-pairs');
        expect(await count('[data-pair]')===stats.pairs.length,'population');
        await click('[data-pair]');await click('#pair-grid');
        expect(await count('[data-cell][aria-pressed=true]')===1,'pair to cell');
      }
      await click('#reportView-read');expect(await count('[data-by-metric]')===stats.metrics.length,'metric reading');
      await screen('analysis');
    }else await match('.data-gap',stats.gap);
    await click('#restore');await chapter('health');
    expect(await count('[data-claim]')===Object.values(paths).reduce((a,b)=>a+b.length,0),'status cells');
    await click('[data-stage]');await click('#check-findings');
    expect(await count('[data-issue]')===order.findings.length,'finding count');
    if(order.findings.length)await click('[data-issue]');
    await click('#check-impact');
    await swap('#change-target',order.nodes[0]);await screen('health');
    if(await count('[data-impact]')){await click('[data-impact]');await match('#xp-detail','为什么要查')}
    if(order.revisions.length||diff){
      await click('#check-versions');await screen('health');
      if(diff)await match('.xp-versions',diff.previous);
    }
    await click('#xp-search');
    await loc('#xp-query').fill(ix.nodes[order.nodes[0]].title);
    await click('.xp-match');
    expect(await current()==='journey'&&await press('[data-act="'+order.nodes[0]+'"]'),'search target');
    await click('#theme');
    const saved=await sel('#path-picker');
    for(const choice of ['phone','tablet','desktop','wall','auto']){
      await device(choice);
      const v=await page.evaluate(()=>({...document.documentElement.dataset}));
      expect(v.pvView===choice&&v.pvLayout===(choice==='auto'?mode:choice)&&v.theme==='light','manual '+choice);
      expect(await current()==='journey'&&await sel('#path-picker')===saved,'selection lost '+choice);
      r.manual.push(choice);
    }
    await click('#theme');await click('#restore');
    if(mode==='desktop'){
      await page.keyboard.press('ArrowRight');expect(await current()==='journey','keyboard next');
      await page.keyboard.press('ArrowLeft');expect(await current()===B,'keyboard previous');
      await page.keyboard.press('/');expect(await visible('#xp-query'),'search shortcut');await page.keyboard.press('Escape');
    }
    delete r.last;
    expect(!errors.length,errors.join(', '));
  }catch(e){
    summary.failures.push({width,last:r.last,message:e.message,step:e.stack?.split('\n').find(x=>x.includes('check_explorer.cjs:'))?.split('check_explorer.cjs:').pop(),errors});
    await screenshot('failure').catch(()=>{});
  }finally{await page.close()}
}
(async()=>{
  fs.mkdirSync(dir,{recursive:false});
  const browser=await chromium.launch({headless:true,executablePath:executablePath||undefined,args:['--disable-extensions','--disable-background-networking']});
  try{
    for(const viewport of sizes)await check(browser,viewport);
  }finally{await browser.close()}
  summary.seconds=+(0.001*(performance.now()-start)).toFixed(2);
  fs.writeFileSync(path.join(dir,'results.json'),JSON.stringify(summary,null,2),'utf8');
  console.log(JSON.stringify({checks:summary.checks,seconds:summary.seconds,failures:summary.failures}));
  if(summary.failures.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
