/** Exercise a trusted linked project in a temporary browser. Node 18+ and Playwright. */
'use strict';
const fs=require('node:fs'), path=require('node:path'), {pathToFileURL}=require('node:url');
const {performance}=require('node:perf_hooks');
const [file,dir,playwrightPath,executablePath]=process.argv.slice(2);
if(!file||!dir)throw new Error('Use: node check_project.cjs page.html new-results [playwright-module] [chromium-binary]');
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

async function check(browser,[width,height,mode]){
  const touch=width<=1100,errors=[];
  const page=await browser.newPage({viewport:{width,height},offline:true,hasTouch:touch,reducedMotion:'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(3500);
  const result={width,height,mode,simulatedTouch:touch,scenes:[],manual:[]};
  summary.viewports.push(result);
  const loc=s=>page.locator(s).first(),count=s=>page.locator(s).count();
  const click=async s=>{
    const el=loc(s);
    if(touch){
      await el.evaluate(x=>x.scrollIntoView({block:'center',inline:'center',behavior:'instant'}));
      await el.tap();
    }else await el.click();
  };
  const swap=async(k,value)=>{await loc(k).selectOption(String(value))};
  const screenshot=async name=>{
    await page.evaluate(()=>scrollTo(0,0));await frame(page);
    await page.screenshot({path:path.join(dir,width+'-'+name+'.png')});
  };
  const verify=async(key,scene,note=key)=>{
    await frame(page);
    const state=await page.evaluate(key==='blueprint'?inspect:inspectLinked);
    expect(!state.issues.length,width+' '+note+' '+state.issues.join(', '));
    expect(key==='blueprint'?state.key===scene:state.page===key&&state.scene===scene,'lost context '+note);
    expect(!errors.length,errors.join(', '));
    return state;
  };
  const chapter=k=>click('[data-page-key="'+k+'"]');
  try{
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(r.url()!==url&&!r.url().startsWith('data:'))errors.push('unexpected external request')});
    await page.goto(url,{waitUntil:'load'});await page.evaluate(()=>document.fonts.ready);
    const data=JSON.parse(await loc('#blueprint').textContent());
    const {arch,atlas,pages,stats}=data.core;
    const A='architecture',B='blueprint',D='data',base=data.default;
    const ids=data.layers[1].nodes.map(n=>n.id),kinds=pages.map(p=>p.type);
    const initial=await verify(B,base);
    expect(initial.manual==='auto'&&initial.layout===mode,'layout');
    expect(initial.sceneBottom<=height&&initial.labelPx>=14&&initial.stepPx>=15,'opening scene or type too small');
    expect(await count('[data-page-key]')===kinds.length,'page count');
    await screenshot('blueprint');
    for(const key of ids){
      await click('[data-node="'+key+'"]');
      const got=await verify(B,key);
      result.scenes.push({key,paths:got.paths});
      if(kinds.includes(A)){
        await click('#detail .title-jump');
        const view=await verify(A,key);
        expect(view.mod===arch.routes[key].focus,'focus not linked for '+key);
        await click('#back');await verify(B,key,'history');
      }
    }
    await click('#restore');await verify(B,base);
    await click('#next');await verify(kinds[1],base,'next');
    await click('#prev');await verify(B,base,'prev');
    if(kinds.includes(A)){
      await chapter(A);
      const details=await verify(A,base);
      const m=arch.modules[details.mod];
      await screenshot('architecture');
      await click('#module-info [data-proof]');
      expect(await loc('#proof-title').textContent()===data.evidence[m.proof].title,'evidence mismatch');
      await click('#close');
      if(await count('[data-trace]')){
        const id=await loc('[data-trace]').getAttribute('data-trace');
        await click('[data-trace]');expect((await verify(A,base)).mod===id,'trace wrong endpoint');
        await click('#back');expect((await verify(A,base)).mod===details.mod,'lost module');
      }
      if(mode==='phone'){
        await click('.expand-modules');
        expect(await count('[data-module]:visible')===Object.keys(arch.modules).length,'show all');
        await click('.expand-modules');await verify(A,base);
      }
      if(kinds.includes(D)){
        await click('[data-object-jump]');const state=await verify(D,base);
        expect(state.object===m.objects[0],'module to object');
        await click('#jump-module');
        expect((await verify(A,base)).mod===details.mod,'object to module');
      }
    }
    if(kinds.includes(D)){
      await chapter(D);
      const rel=await verify(D,base),obj=rel.object;
      await screenshot('relations');
      if(await count('#cycle-link')){
        const active=()=>loc('[data-join][aria-pressed=true]').getAttribute('data-join');
        const before=await active();await click('#cycle-link');
        expect(before!==await active(),'rotate adjacent relation');
      }
      const other=await loc('[data-entity]').getAttribute('data-entity');
      await click('[data-entity]');
      expect((await verify(D,base)).object===other,'wrong other end');
      await click('#back');expect((await verify(D,base)).object===obj,'lost object');
      const bridge=atlas.joins.find(j=>j.bridge);
      if(bridge){
        await swap('#dictionary',bridge.a);
        await click('[data-join="'+atlas.joins.indexOf(bridge)+'"]');await click('[data-bridge]');
        expect((await verify(D,base)).object===bridge.bridge,'many-to-many');
      }
      await click('[data-mode=analysis]');
      if(stats.gap){
        expect((await loc('.data-gap').textContent()).includes(stats.gap)&&!await count('#metric'),'missing data gap');
        await click('.data-gap button');await verify(D,base);
      }else{
        await verify(D,base);await screenshot('analysis');
        expect(await count('#metric option')===stats.metrics.length,'metrics not complete');
        expect(await count('[data-group]')===stats.axes[0].length,'first dimension');
        const group=stats.axes[0].findIndex((d,i)=>stats.cells[i+',-1']);
        await click('[data-group="'+group+'"]');
        expect((await verify(D,base)).subset===stats.axes[0][group],'group');
        await click('#audit-pairs');
        expect(await loc('#proof').isVisible(),'group evidence');
        const rows=stats.pairs.length?stats.cells[group+',-1'].n:0;
        expect(await count('#proof tbody tr')===rows,'group proof row count');
        await click('#close');await click('#clear-group');
        await click('#axis-1');
        expect(await count('[data-group]')===stats.axes[1].length,'second dimension');
        await click('#axis-0');await click('#matrix');await verify(D,base);
        expect(await count('[data-cell]')===stats.axes[0].length*stats.axes[1].length,'cross product');
        await screenshot('matrix');
        const cells=Object.entries(stats.cells).filter(([k])=>!k.includes('-1'));
        const [xy,rec]=cells.sort((a,b)=>b[1].n-a[1].n)[0];
        const cell='[data-cell="'+xy+'"]';
        if(await count('.empty-cell')){
          const empty=await page.locator('.empty-cell').evaluateAll(rr=>rr.find(r=>r.textContent==='无样本')?.dataset.cell);
          if(empty){
            await click('[data-cell="'+empty+'"]');
            expect(!await count('#audit-pairs')&&await loc('.active-score').textContent()==='无样本','empty is not zero');
          }
        }
        await click(cell);const slice=await verify(D,base);
        expect(slice.cell===xy,'wrong intersection');
        await click('#axis-1');expect((await verify(D,base)).cell===xy,'transpose lost intersection');
        await click('#axis-0');
        const index=stats.metrics.length-1;
        await swap('#metric',index);
        const changed=await verify(D,base);
        expect(changed.cell===xy&&+changed.metric===index,'metric lost intersection');
        await click('#audit-pairs');
        expect(await count('#proof tbody tr')===(stats.pairs.length?rec.n:0),'rows differ after metric switch');
        await click('#close');
        await click('#metric-source');
        expect((await verify(D,base)).object===stats.metrics[index].object,'metric source');
        await click('#back');expect((await verify(D,base)).cell===xy,'back lost cell');
        await click('[data-dimension-source="0"]');
        expect((await verify(D,base)).object===stats.dimensions[0].object,'group source');
        await click('#back');
      }
    }
    const last=await verify(kinds.includes(D)?D:A,base);
    const key=last.page;
    await click('#theme');await screenshot('light');
    if(mode==='desktop'||mode==='phone'){
      const choices=mode==='desktop'?['phone','tablet','desktop','wall','auto']:['wall','auto'];
      for(const choice of choices){
        if(choice==='auto'&&await loc('#pv-auto').isVisible())await click('#pv-auto');
        else if(await loc('#pv-view').isVisible())await swap('#pv-view',choice);
        else await click('[data-device='+choice+']');
        const got=await verify(key,base,'manual '+choice);
        expect(got.manual===choice&&got.layout===(choice==='auto'?mode:choice),'manual layout '+choice);
        expect(got.cell===last.cell&&got.metric===last.metric&&got.mod===last.mod&&got.object===last.object&&got.theme==='light','manual lost selection');
        result.manual.push({choice,layout:got.layout});
      }
    }
    await click('#theme');await click('#restore');await verify(B,base);
    if(mode==='desktop'){
      await page.keyboard.press('ArrowRight');await verify(kinds[1],base);
      const next=ids[(ids.indexOf(base)+1)%ids.length];
      await page.keyboard.press('Shift+ArrowRight');await verify(kinds[1],next);
      await page.keyboard.press('Escape');await verify(kinds[1],base);
      await page.keyboard.press('r');await verify(B,base);
      if(await count('#pvt-open')){
        await click('#pvt-open');await click('#pvt-start');
        expect(await loc('#pvt-status').textContent()==='计时中','timer start');
        await click('#pvt-start');expect(await loc('#pvt-status').textContent()==='已暂停','timer pause');
        await click('#pvt-reset');await click('#pvt-close');
        expect(!await loc('#pvt-box').isVisible(),'close timer');
        result.timer='start, pause, reset, close';
      }
    }
    await verify(B,base,'finish');
  }catch(e){
    summary.failures.push({width,message:e.message,step:e.stack?.split('\n').find(x=>x.includes('check_project.cjs:'))?.split('check_project.cjs:').pop(),errors});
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
