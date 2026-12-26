/** Exercise a trusted offline blueprint in a temporary browser. Node 18+ and Playwright. */
'use strict';
const fs=require('node:fs'), path=require('node:path'), {pathToFileURL}=require('node:url');
const {performance}=require('node:perf_hooks');
const [file,dir,playwrightPath,executablePath]=process.argv.slice(2);
if(!file||!dir)throw new Error('Use: node check_blueprint.cjs page.html new-results [playwright-module] [chromium-binary]');
const {chromium}=require(playwrightPath||'playwright');
const url=pathToFileURL(path.resolve(file)).href;
const sizes=[[1366,768,'desktop'],[390,844,'phone'],[820,1024,'tablet'],[1920,1080,'wall']];
const summary={engine:'Chromium',offline:true,checks:0,viewports:[],failures:[]};
const start=performance.now();
function expect(ok,reason){
  summary.checks++;
  if(!ok)throw new Error(reason);
}
const {inspect,frame}=require('./view_checks.cjs');
async function check(browser,[width,height,mode]){
  const touch=width<=1100, errors=[];
  const page=await browser.newPage({viewport:{width,height},offline:true,hasTouch:touch,reducedMotion:'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(2600);
  const loc=s=>page.locator(s).first(), click=async s=>{
    const el=loc(s);
    if(touch)await el.tap(); else await el.click();
  };
  const screenshot=name=>page.screenshot({path:path.join(dir,width+'-'+name+'.png')});
  const checkView=async(expected,desc)=>{
    await frame(page);
    const got=await page.evaluate(inspect);
    expect(!got.issues.length,width+' '+desc+' '+got.issues.join(', '));
    expect(got.key===expected,width+' '+desc+' wrong scene '+got.key);
    expect(!errors.length,errors.join(', '));
    return got;
  };
  const result={width,height,mode,simulatedTouch:touch,scenes:[],manual:[]};
  summary.viewports.push(result);
  try{
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(r.url()!==url&&!r.url().startsWith('data:'))errors.push('external request')});
    await page.goto(url,{waitUntil:'load'});
    await page.evaluate(()=>document.fonts.ready);
    const data=JSON.parse(await loc('#blueprint').textContent()), ids=data.layers[1].nodes.map(n=>n.id);
    const initial=result.open=await checkView(data.default,'open');
    expect(initial.layout===mode&&initial.manual==='auto','auto layout');
    expect(initial.sceneBottom<=height,'scenes below fold');
    expect(initial.labelPx>=14&&initial.stepPx>=15,'text too small');
    expect(initial.compact===(mode==='phone'),'compact mode');
    if(!touch)expect(initial.pageHeight<=height+2,'scrolling desktop at '+width);
    await screenshot('home');
    for(const k of ids){
      await click('[data-node='+k+']');
      const state=await checkView(k,k);
      result.scenes.push({key:k,highlighted:state.active,paths:state.paths});
      const s=data.scenes[k];
      await click('.bp-chart-proof');
      const ref=data.evidence[s.evidence[0]];
      expect(await loc('#proof-title').textContent()===ref.title&&await loc('#proof-body .bp-claim').textContent()===ref.claim,'evidence identity');
      expect(await page.locator('#proof tbody tr').count()===(ref.rows?.length||0),'evidence rows');
      if(k===data.default)await screenshot('evidence');
      if(ref.emphasis?.length&&ref.rows.length>6&&ref.emphasis.length<ref.rows.length){
        await click('.bp-filter');
        const visible=await page.locator('#proof tbody tr:visible').evaluateAll(rr=>rr.map(r=>r.sectionRowIndex));
        expect(JSON.stringify(visible)===JSON.stringify([...ref.emphasis].sort((a,b)=>a-b)),'highlight filter');
        await click('.bp-filter');
        expect(await page.locator('#proof tbody tr:visible').count()===ref.rows.length,'restore rows');
      }
      if(touch)await click('#close');else await page.keyboard.press('Escape');
      expect(!(await loc('#proof').isVisible()),'closing evidence');
      await click('#tab-why');
      expect((await loc('#detail').textContent()).includes(s.problem),'problem');
      await click('#tab-proof');
      const keys=await page.locator('#detail [data-proof]').evaluateAll(els=>els.map(e=>e.dataset.proof));
      expect(JSON.stringify(keys)===JSON.stringify(s.evidence),'evidence index');
      await click('#tab-detail');
    }
    await click('#restore');
    await click('#next');
    await checkView(ids[(ids.indexOf(data.default)+1)%ids.length],'next');
    await click('#prev');
    await checkView(data.default,'prev');
    if(touch&&mode==='phone'){
      await click('#all-nodes');
      expect(await page.locator('.bp-node:visible').count()===data.layers.flatMap(l=>l.nodes).length,'expanded path');
      await click('#all-nodes');
    }
    const scene=data.scenes[data.default], starts=scene.edges.find(x=>x[1]===data.default);
    await click('[data-node='+starts[0]+']');
    expect((await checkView(data.default,'node')).tab==='node','node panel');
    expect((await loc('#detail').textContent()).includes(starts[2]),'edge explanation');
    const peer=loc('#detail .bp-peers [aria-pressed=false]');
    if(await peer.count()){
      const related=await peer.getAttribute('data-related');await click('#detail .bp-peers [aria-pressed=false]');
      await checkView(related,'peer');await click('#back');await checkView(data.default,'peer back');
    }
    await click('[data-neighbor='+data.default+']');
    expect((await checkView(data.default,'neighbor')).tab==='detail','neighbor');
    await click('#back');
    expect((await checkView(data.default,'back')).tab==='node','back');
    await click('#restore');
    const alternate=ids.find(id=>id!==data.default);
    await click('[data-node='+alternate+']');await click('#tab-why');await click('#theme');
    expect((await checkView(alternate,'light')).theme==='light','theme');
    await page.evaluate(()=>window.scrollTo(0,0));
    await screenshot('light');
    if(mode==='desktop'||mode==='phone'){
      const choices=mode==='desktop'?['phone','tablet','desktop','wall','auto']:['wall','auto'];
      for(const choice of choices){
        if(choice==='auto'&&await loc('#pv-auto').isVisible())await click('#pv-auto');
        else if(await loc('#pv-view').isVisible())await loc('#pv-view').selectOption(choice);
        else await click('[data-device='+choice+']');
        const state=await checkView(alternate,'manual '+choice);
        expect(state.manual===choice&&state.layout===(choice==='auto'?mode:choice),'manual layout '+choice);
        expect(state.tab==='why'&&state.theme==='light','manual lost tab or theme');
        result.manual.push({choice,layout:state.layout,paths:state.paths});
      }
    }
    await click('#back');expect((await checkView(alternate,'retained history')).tab==='detail','history');
    await click('#restore');await click('#theme');
    if(mode==='desktop'){
      await page.keyboard.press('2');await checkView(ids[1],'numeric');
      await page.keyboard.press('ArrowLeft');await checkView(ids[0],'arrow');
      await page.keyboard.press('r');await checkView(data.default,'reset');
      await loc('#tab-detail').focus();await page.keyboard.press('ArrowRight');
      expect((await checkView(data.default,'tab roles')).tab==='why','keyboard tab');
      await click('#restore');
      if(await loc('#pvt-open').count()){
        await click('#pvt-open');await click('#pvt-start');
        expect(await loc('#pvt-status').textContent()==='计时中','timer start');
        await click('#pvt-start');
        expect(await loc('#pvt-status').textContent()==='已暂停','timer pause');
        await click('#pvt-reset');await click('#pvt-close');
        expect(!(await loc('#pvt-box').isVisible()),'timer close');
        result.timer='start, pause, reset, close';
      }
    }
    await checkView(data.default,'finish');
  }catch(e){
    summary.failures.push({width,message:e.message,errors});await screenshot('failure').catch(()=>{});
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
