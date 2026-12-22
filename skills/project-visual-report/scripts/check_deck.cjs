/** Exercise a trusted multi-chapter report in a temporary browser. Node 18+ and Playwright. */
'use strict';
const fs=require('node:fs'), path=require('node:path'), {pathToFileURL}=require('node:url');
const {performance}=require('node:perf_hooks');
const [file,dir,playwrightPath,executablePath]=process.argv.slice(2);
if(!file||!dir)throw new Error('Use: node check_deck.cjs page.html new-results [playwright-module] [chromium-binary]');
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


function inspectReport(){
  const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
  const view=document.documentElement.dataset;
  const root=$('#bp'),page=root.dataset.page,kind=root.dataset.kind;
  const bad=[];
  const visible=el=>el&&el.getClientRects().length;
  const nav=visible($('#chapters'))?$('#chapters'):$('#chapter-picker');
  if(!visible(nav)||nav.scrollWidth>nav.clientWidth+2)bad.push('chapter navigation');
  if($('#chapter-picker').value!==page||$('[data-page-key][aria-current=page]')?.dataset.pageKey!==page)bad.push('wrong page shown');
  const check='header button,footer button,#surface button,#surface p,#surface .frame,#page-title,.display-title,.result-scope,.result-delta,.opening-lead';
  const bounds=[...root.querySelectorAll(check)].filter(visible);
  if(Boolean(visible($('main[data-pv-main]')))!==(page==='blueprint'))bad.push('active main');
  const title=page==='blueprint'?$('main h1'):$('h1.display-title')||$('#page-title');
  if(!visible(title))bad.push('missing title');
  const min=view.bpSize==='small'?21:view.bpSize==='wide'?27:24;
  if(parseFloat(getComputedStyle(title).fontSize)<min)bad.push('title too small');
  
  if(document.documentElement.scrollWidth>innerWidth+2)bad.push('document width');
  for(const el of bounds){
    const box=el.getBoundingClientRect();
    if(box.left<-2||box.right>innerWidth+2)bad.push('outside view '+(el.className||el.tagName));
    if(el.scrollWidth>el.clientWidth+3&&!el.matches('.trace-step,.local-scroll'))bad.push('overflow '+(el.className||el.id));
    if(el.matches('button')&&!el.textContent.trim()&&!el.getAttribute('aria-label'))bad.push('unnamed button');
  }
  if(all('svg path[d="undefined"]').length)bad.push('missing icon');
  if(!visible($('#pv-view'))&&!visible($('#devices')))bad.push('device choice');
  const first={blueprint:'.bp-scene',cover:'.opening-copy',value:'.value-peek, .value-line[data-outcome]',architecture:'[data-module]',loop:'.trace-step',data:'#focus-entity, #metric, .data-gap',team:'.person-head',feature:'.feature-tab',review:'.lesson-heading',close:'.question-line'};
  const selector=first[kind];
  const target=selector?all(selector).find(visible):$('#surface').firstElementChild;
  const y=target?.getBoundingClientRect().top+scrollY,foot=$('.bp-foot');
  const space=innerHeight-(getComputedStyle(foot).position==='sticky'?foot.offsetHeight:0);
  if(!target||!visible(target)||y>space-15)bad.push('first meaningful content below fold '+kind+' '+Math.round(y)+' / '+space);
  return {page,kind,y:Math.round(y),height:document.body.scrollHeight,theme:view.theme,layout:view.pvLayout,manual:view.pvView,bad};
}
const fmt=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const sec=t=>t.split(':').reduce((a,b)=>a*60+Number(b),0);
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
    if(touch){
      await x.evaluate(b=>b.scrollIntoView({block:'center',inline:'center',behavior:'instant'}));
      await x.tap();
    }else await x.click();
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
    const v=await page.evaluate(inspectReport);
    expect(!v.bad.length,key+': '+v.bad.join(', '));expect(v.page===key,'unexpected page '+v.page+' / '+key);
    expect(!errors.length,errors.join(', '));
    if(['blueprint','data','architecture'].includes(key)){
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
    expect(!await visible('#pvt-box'),'timer open by default');
    expect((await screen(keys[0])).layout===mode,'wrong automatic layout');
    for(const [i,pg] of pages.entries()){
      if(i>0)await click('#next');
      const v=await screen(pg.type);
      r.chapters.push({type:pg.type,kind:pg.kind,height:v.height,first:v.y});
      expect(v.layout===mode&&v.manual==='auto','automatic layout '+v.page);
      await screenshot(pg.type);
    }
    await click('#next');expect(await current()===keys[0],'loop to beginning');
    await click('#restore');await chapter(B);
    for(const scene of Object.keys(data.scenes)){
      await click('[data-node="'+scene+'"]');
      await frame(page);const v=await page.evaluate(inspect);
      expect(v.key===scene,'scene '+scene);
      if(keys.includes(A)){
        await click('#detail .title-jump');await frame(page);
        const s=await page.evaluate(inspectLinked);
        expect(s.mod===arch.routes[scene].focus&&!s.issues.length,'linked scene '+scene+' '+s.issues.join(' '));
        await backTo(B);
      }
    }
    await click('#restore');

    for(const pg of pages){
      const cfg=pg.content,key=pg.type;
      if(!cfg||pg.kind==='custom')continue;
      await chapter(key);await screen(key);
      if(pg.kind==='cover'){
        await click('#begin-report');expect(await current()===B,'start button');await backTo(key);
        if(cfg.dial){
          expect(await txt('.meter-reading strong')===String(cfg.dial.amount),'dial numerator');
          await goProof('.meter-marks [data-proof]',cfg.dial.proof);
          if(cfg.dial.page){await click('.meter-marks .pv-link');expect(await current()===cfg.dial.page,'dial drill');await backTo(key)}
        }
        for(const [index,x] of cfg.facts.entries()){
          const sel='[data-fact="'+index+'"]';
          if(x.metric&&keys.includes(D)||x.page){
            await click(sel);expect(await current()===(x.metric&&keys.includes(D)?D:x.page),'opening target '+index);
            if(x.metric&&keys.includes(D))expect(await loc('#metric').inputValue()===String(stats.metrics.findIndex(m=>m.id===x.metric)),'opening measure');
            await backTo(key);
          }else await goProof(sel,x.proof);
        }
      }
      if(pg.kind==='value'){
        expect(await count('[data-outcome]')===cfg.outcomes.length,'value rows');
        for(const role of cfg.roles){
          await click('[data-role="'+role.id+'"]');
          const expected=cfg.outcomes.flatMap((x,i)=>x.roles.includes(role.id)?[String(i)]:[]);
          const got=await page.locator('[data-match=yes]').evaluateAll(v=>v.map(el=>el.dataset.outcome));
          expect(JSON.stringify(expected)===JSON.stringify(got),'role '+role.label);
        }
        if(await visible('.value-peek')){
          await click('.value-peek');
          expect(await page.evaluate(()=>document.activeElement?.closest('[data-match]')?.dataset.match==='yes'),'mobile result link');
        }
        await screenshot('linked-'+key);
        await click('#all-roles');expect(!await count('[data-match=yes]'),'role reset');
        for(const role of cfg.roles){
          const a=role.actions[0];
          await click('[data-function="'+role.id+'-0"]');
          if(a.module&&keys.includes(A))expect(await press('[data-module="'+a.module+'"]'),'role to module');
          else expect(await current()===B,'role to scene');
          expect(await context()===a.scene,'role scene '+role.id);
          await backTo(key);
        }
        for(const [i,row] of cfg.outcomes.entries()){
          const sel='[data-value-source="'+i+'"]';
          if(row.metric&&keys.includes(D)){
            await click(sel);await screen(D);
            expect(+await loc('#metric').inputValue()===stats.metrics.findIndex(m=>m.id===row.metric),'outcome chart '+row.metric);
            expect(await context()===row.scene,'outcome scene '+row.scene);
            await backTo(key);
          }else await goProof(sel,row.proof);
        }
      }
      if(pg.kind==='loop'){
        for(const [i,c] of cfg.cases.entries()){
          if(cfg.cases.length>1)await click('[data-trace-case="'+i+'"]');
          expect(await count('[data-step]')===c.steps.length,'step count');
          for(const [j,t] of c.steps.entries()){
            await click('[data-step="'+j+'"]');
            expect(await press('[data-step="'+j+'"]')&&await txt('.trace-detail-text')===t.detail&&await txt('.trace-outcome')===t.result,'case '+i+' step '+j);
            if(t.rows)expect(await count('.trace-event[aria-pressed=true]')===t.rows.length,'event links');
          }
          const j0=await loc('[data-event-step]').getAttribute('data-event-step');await expectStep(j0);if(j0!=='0')await click('[data-step="0"]');
          function expectStep(j){return click('[data-event-step="'+j+'"]').then(async()=>expect(await press('[data-step="'+j+'"]'),'event to step'))}
          await click('#trace-next');expect(await press('[data-step="1"]'),'advance');
          await click('#trace-prev');expect(await press('[data-step="0"]'),'previous');
          await goProof('.trace-links [data-proof]',c.proof);
          if(c.steps[0].object&&keys.includes(D)){
            await click('[data-data-link]');
            expect(await loc('#dictionary').inputValue()===c.steps[0].object,'trace to data');await backTo(key);
          }
          if(c.steps[0].module&&keys.includes(A)){
            await click('[data-module-link]');
            expect(await press('[data-module="'+c.steps[0].module+'"]'),'trace to module');await backTo(key);
          }
        }
        await click('#play-trace');expect(await press('#play-trace'),'start playback');
        await click('#play-trace');expect(!await press('#play-trace'),'pause playback');
        await click('#play-trace');await chapter(B);await backTo(key);
        expect(!await press('#play-trace'),'replay stopped on leave');
      }
      if(pg.kind==='feature'){
        for(const [i,item] of cfg.items.entries()){
          await click('[data-item="'+i+'"]');
          expect(await press('[data-item="'+i+'"]')&&await txt('.feature-result p')===item.finding,'feature details');
          await goProof('.feature-result [data-proof]',item.proof);
        }
      }
      if(pg.kind==='team')for(const [i,p] of cfg.people.entries()){
        await goProof('[data-work="'+i+'-0"]',p.work[0].proof);
      }
      if(pg.kind==='review')for(const [i,x] of cfg.lessons.entries())await goProof('[data-lesson="'+i+'"]',x.proof);
      if(pg.kind==='close')for(const [i,x] of cfg.questions.entries()){
        await click('[data-question="'+i+'"]');
        await screen(x.page);
        if(x.metric)expect(+await loc('#metric').inputValue()===stats.metrics.findIndex(m=>m.id===x.metric),'question metric');
        if(x.object)expect(await loc('#dictionary').inputValue()===x.object,'question object');
        if(x.module)expect(await press('[data-module="'+x.module+'"]'),'question module');
        if(x.scene)expect(await context()===x.scene,'question scene');
        await backTo(key);
      }
    }
    await click('#restore');
    if(keys.includes(D)){
      await chapter(D);await click('[data-mode=analysis]');
      if(stats.gap){
        expect((await txt('.data-gap')).includes(stats.gap)&&!await count('#metric'),'data gap');
      }else{
        expect(await count('#metric option')===stats.metrics.length,'missing metrics');
        await click('#matrix');await screen(D);
        expect(await count('[data-cell]')===stats.axes[0].length*stats.axes[1].length,'matrix size');
        const [xy,rec]=Object.entries(stats.cells).find(([k])=>!k.includes('-1'));
        await click('[data-cell="'+xy+'"]');await click('#axis-1');
        await swap('#metric',stats.metrics.length-1);await screenshot('slice');
        const expected=await page.evaluate(inspectLinked);
        expect(expected.cell===xy&&+expected.metric===stats.metrics.length-1,'joint selection');
        await click('#audit-pairs');
        expect(await count('#proof tbody tr')===(stats.pairs.length?rec.n:0),'proof row count');await click('#close');
        await click('#metric-source');expect(await loc('#dictionary').inputValue()===stats.metrics.at(-1).object,'metric to source');
        await backTo(D);
      }
    }
    await click('#theme');const id=await current();const before=await screen(id);await screenshot('light');
    expect(before.theme==='light','theme switch');
    const filter=async()=>page.evaluate(()=>[document.querySelector('#context').value,document.querySelector('#metric')?.value,document.querySelector('[data-cell][aria-pressed=true]')?.dataset.cell].join('/'));
    const saved=await filter();
    for(const choice of ['phone','tablet','desktop','wall','auto']){
      await device(choice);
      const v=await page.evaluate(()=>({...document.documentElement.dataset}));
      expect(v.pvView===choice&&v.pvLayout===(choice==='auto'?mode:choice)&&v.theme==='light','manual '+choice);
      expect(await current()===id&&await filter()===saved,'view lost selection '+choice);
      r.manual.push(choice);
    }
    await click('#theme');await click('#restore');
    if(mode==='desktop'){
      await page.keyboard.press('ArrowRight');expect(await current()===keys[1],'keyboard next');
      await page.keyboard.press('ArrowLeft');expect(await current()===keys[0],'keyboard previous');
    }

    if(await count('#pvt-open')){
      const plan=JSON.parse(await txt('#pvt-plan')),routes=plan.routes||[];
      const ps=name=>'#pvt-'+name,act=n=>click(ps(n)),read=n=>txt(ps(n));
      const title=async()=>expect((await read('title')).endsWith(pages[keys.indexOf(await current())].label),'timer did not follow chapter');
      const box=async()=>{
        const ok=await loc(ps('box')).evaluate(el=>{
          const b=el.getBoundingClientRect();return b.left>=-1&&b.top>=-1&&b.right<=innerWidth+2&&b.bottom<=innerHeight+2&&el.clientWidth+3>=el.scrollWidth
        });
        expect(ok,'assistant outside viewport');
      };
      await act('open');await box();
      expect(await read('elapsed')==='00:00'&&await read('status')==='未开始','idle clock');
      expect(await count('#pvt-route option')===routes.length+1,'free route');
      for(const [i,route] of routes.entries()){
        await swap(ps('route'),i);
        const scheduled=route.steps.reduce((n,[k,a,b,c,d])=>n+a+b+c+d,0);
        expect(scheduled+route.reserve+route.qa===route.total,'route sums');
        expect(await read('left')===fmt(route.total-route.qa)&&await read('limit')==='答疑 '+fmt(route.qa)+' · 机动 '+fmt(route.reserve),'route budget');
        expect(plan.pages.every((p,i)=>p.priority>=2||route.steps.some(row=>row[0]===i+1&&row[5]>0)),'unprotected mandatory content');
        r.routes.push({name:route.name,scheduled,qa:route.qa,reserve:route.reserve});
      }
      if(routes.length){
        await swap(ps('route'),routes.length);
        expect(await read('left')==='—'&&!await visible(ps('bars')),'untimed');
        await swap(ps('route'),0);
        const route=routes[0],floor=route.steps.reduce((n,s)=>n+s[5],route.qa);
        if(plan.custom){
          if(floor>1){
            await loc(ps('mins')).fill('0.01');await act('fit');
            expect((await read('fit-note')).includes(fmt(floor)),'minimum not enforced');
          }
          await loc(ps('mins')).fill(String((floor+2)/60));await act('fit');
          expect(await loc(ps('route')).inputValue()==='custom','could not shorten');
          const rows=await page.locator('#pvt-outline .pvt-row').evaluateAll(v=>v.map(el=>[el.querySelector('button').textContent,el.lastElementChild.textContent]));
          const order=(await loc(ps('outline')).getAttribute('data-order')).split(',').map(Number);
          expect(plan.pages.every((p,i)=>p.priority>=2||rows[order.indexOf(i)][1]!=='备查'),'custom lost protected page');
          expect(rows.reduce((t,row)=>t+(row[1]==='备查'?0:sec(row[1])),0)+route.qa<=floor+2,'custom exceeds target');
          await swap(ps('route'),0);
        }
      }
      // Check a real start/pause and, separately, controlled elapsed time in this throwaway browser tab.
      await act('start');await title();
      expect(await read('status')==='计时中','start');
      if(mode==='desktop')await page.waitForTimeout(1110);
      await act('start');expect(await read('status')==='已暂停','pause');
      if(mode==='desktop')expect(sec(await read('elapsed'))>=1,'time did not advance');
      await act('reset');
      await page.evaluate(()=>{window.pvTestTime=1000;Object.defineProperty(performance,'now',{configurable:true,value:()=>window.pvTestTime})});
      const elapse=n=>page.evaluate(n=>{window.pvTestTime+=n*1000;document.dispatchEvent(new Event('visibilitychange'))},n);
      await act('start');await elapse(3);
      expect(await read('elapsed')==='00:03'&&await read('page')==='00:03','first page time');
      await act('close');await elapse(2);await act('open');
      expect(await read('elapsed')==='00:05','collapsed timer');
      if(!await loc(ps('next')).isDisabled()){
        const before=await current();await act('next');await title();
        expect(await current()!==before,'route next');
        await elapse(4);expect(await read('page')==='00:04','new page time');
        await act('close');await click('#back');expect(await current()===before,'history and timer');
        await act('open');await elapse(2);expect(await read('page')==='00:07','return accumulation');
      }
      await act('start');const frozen=await read('elapsed');
      await act('close');await click('#theme');
      await device(mode==='phone'?'tablet':'phone');await device('auto');
      await click('#theme');await act('open');await elapse(30);
      expect(await read('elapsed')===frozen,'pause did not freeze time');await act('reset');
      if(routes.length){
        const src=routes[0],idx=routes.length-1;
        const first=src.steps[0],later=keys[first[0]%keys.length];
        await act('close');await chapter(later);await act('open');await act('start');
        const key=keys[first[0]-1];
        expect(await current()===key,'start from first route page');await title();
        const firstBudget=first.slice(1,5).reduce((a,b)=>a+b,0);
        await elapse(firstBudget+src.reserve+1);await box();
        expect(await current()===key&&await loc(ps('box')).getAttribute('data-level')==='late','overrun jumped pages');
        if(plan.adapt&&await visible(ps('adopt'))){
          await act('keep');expect(!await visible(ps('advice')),'decline');
          await act('undo');await act('adopt');
          expect(await visible(ps('undo')),'apply changes');
          await act('undo');expect(await visible(ps('advice')),'recover original suggestion');
        }
        await elapse(src.total);
        expect(await read('pace')==='总时长超出'&&await current()===key,'session timeout');
        if(plan.adapt)expect((await read('list')).includes('仍缺'),'irreducible overrun');
        await screenshot('overrun');
        await act('end');expect(await read('status')==='已结束','end');
        if(plan.review){
          const sum=await page.locator('#pvt-rows .pvt-grid span:nth-child(3)').allTextContents();
          expect(sum.reduce((n,t)=>n+sec(t),0)===sec(await read('elapsed'))&&sum.length===src.steps.length,'rehearsal arithmetic');
          expect((await read('sum')).includes(await read('elapsed')),'rehearsal total');await box();
          await screenshot('review-clock');
        }
        await act('reset');await swap(ps('route'),idx);await act('start');
        const quick=routes[idx],startStep=quick.steps[0];
        expect(await current()===keys[startStep[0]-1],'alternate route starts at wrong page');
        if(quick.steps.length>1){
          await elapse(1);await act('next');expect(await current()===keys[quick.steps[1][0]-1],'alternate sequence');
        }
      }else await act('start');
      await act('reset');await act('close');
      expect(!await visible(ps('box'))&&!await visible(ps('review')),'reset and close');
      r.timing='real and simulated';await page.evaluate(()=>{delete performance.now;delete window.pvTestTime});
    }

    expect(!errors.length,errors.join(', '));
  }catch(e){
    summary.failures.push({width,message:e.message,step:e.stack?.split('\n').find(x=>x.includes('check_deck.cjs:'))?.split('check_deck.cjs:').pop(),errors});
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
