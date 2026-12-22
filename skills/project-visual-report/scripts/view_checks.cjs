/** Browser-side helpers for trusted, local single or linked project files. */
'use strict';
async function frame(page){
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))));
}
// Use the embedded plan, not a second copy of the relationships.
function inspect(){
  const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s));
  const data=JSON.parse($('#blueprint').textContent), key=$('.bp-scene [aria-pressed=true]').dataset.node;
  const story=data.scenes[key], compact=!$('#compact').hidden;
  const active=new Set(story.edges.flatMap(e=>e.slice(0,2)));
  const tiles=all('.bp-node'), nodes=Object.fromEntries(tiles.map(b=>[b.dataset.node,b]));
  const wrong=tiles.filter(n=>active.has(n.dataset.node)!==(n.dataset.active==='true')).map(n=>n.dataset.node);
  const clipped=tiles.filter(n=>n.scrollWidth>n.clientWidth+2||n.scrollHeight>n.clientHeight+2).map(n=>n.dataset.node);
  const lines=all('#wires path'), badLines=[], mistakes=[];
  if(compact){
    if(lines.length||!$('#all-nodes'))mistakes.push('compact view');
    for(const tile of tiles){
      if(tile.closest('#compact') && active.has(tile.dataset.node)!==(tile.dataset.related==='true'))mistakes.push('compact relation '+tile.dataset.node);
    }
  }else{
    if(lines.length!==story.edges.length)mistakes.push('edge count');
    const anchor=(id,top)=>{
      const target=nodes[id],rect=target.getBoundingClientRect(), band=(target.closest('.bp-group')||target).getBoundingClientRect();
      return [(rect.left+rect.right)/2,top?band.top:band.bottom];
    };
    for(const [a,b,why] of story.edges){
      const line=lines.find(p=>p.dataset.source===a&&p.dataset.target===b);
      if(!line||line.querySelector('title')?.textContent!==why){badLines.push(a+'/'+b);continue}
      const up=b===key, ends=up?[anchor(b,true),anchor(a,false)]:[anchor(a,false),anchor(b,true)];
      for(const [i,expected] of ends.entries()){
        const pt=line.getPointAtLength(i?line.getTotalLength():0).matrixTransform(line.getScreenCTM());
        if(Math.hypot(pt.x-expected[0],pt.y-expected[1])>3)badLines.push(a+'/'+b);
      }
    }
  }
  if(wrong.length)mistakes.push('selection '+wrong.join(','));
  if(badLines.length)mistakes.push('link geometry '+badLines.join(','));
  if(clipped.length)mistakes.push('clipped nodes '+clipped.join(','));
  const featured=$('#detail').dataset.tab==='detail';
  if(featured){
    if($('#detail h2')?.textContent!==story.question||$('.bp-outcome')?.textContent!==story.outcome||$('.bp-result .bp-limit')?.textContent!==story.boundary)mistakes.push('result');
    if(!compact && document.documentElement.dataset.bpSize==='wide' && $('#detail').scrollHeight>$('#detail').clientHeight+2)mistakes.push('detail overflow '+($('#detail').scrollHeight-$('#detail').clientHeight));
    if(story.compare){
      const labels=all('.bp-bar b').map(e=>e.textContent);
      if(JSON.stringify(labels)!==JSON.stringify(story.compare.values.map(v=>v+story.compare.unit)))mistakes.push('chart');
    }
  }
  if(document.documentElement.scrollWidth>innerWidth+2)mistakes.push('horizontal overflow');
  if($('#detail').scrollWidth>$('#detail').clientWidth+2)mistakes.push('pane overflow');
  if(!$('#pv-view').getClientRects().length && !$('#devices').getClientRects().length)mistakes.push('no device choice');
  const box=$('.bp-scene').getBoundingClientRect(), view=document.documentElement.dataset;
  return {key,compact,manual:view.pvView,layout:view.pvLayout,theme:view.theme,tab:$('#detail').dataset.tab,paths:lines.length,active:active.size,issues:mistakes,
          sceneTop:Math.round(box.top+scrollY),sceneBottom:Math.round(box.bottom+scrollY),pageHeight:document.body.scrollHeight,
          labelPx:parseFloat(getComputedStyle($('.bp-scene .bp-label')).fontSize),stepPx:featured?parseFloat(getComputedStyle($('.bp-steps p')).fontSize):null};
}

// Runs in the page. Geometry must follow the actual cards, including manual zoom.
function inspectLinked(){
  const get=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s));
  const view=document.documentElement.dataset, page=get('#bp').dataset.page;
  const scene=get('#context').value, mod=get('[data-module][aria-pressed=true]')?.dataset.module;
  const {arch,atlas}=JSON.parse(get('#blueprint').textContent).core, object=get('#dictionary')?.value;
  const issues=[];
  if(get('[data-page-key][aria-current=page]')?.dataset.pageKey!==page)issues.push('inactive chapter');
  if(document.documentElement.scrollWidth>innerWidth+2)issues.push('horizontal overflow');
  const clipped=all('#linked button,#linked select,.side-content,.map-body,.kv div,.overall,.tech-row').filter(el=>
    el.offsetWidth && el.scrollWidth>el.clientWidth+3).map(el=>el.id||el.className);
  if(clipped.length)issues.push('clipped '+clipped.join(','));
  const svg=get('.diagram-ink');
  const horizontal=!!object;
  const groups=all('.diagram-ink g');
  if(svg&&svg.clientWidth){
    const expected=horizontal?atlas.adjacent[object].map(i=>atlas.joins[i]):arch.routes[scene].links.map(i=>arch.edges[i]);
    if(groups.length!==expected.length)issues.push('missing edges');
    const card=id=>horizontal?(id===object?get('#focus-entity'):get('[data-entity="'+id+'"]')?.closest('.relation-node')):get('[data-module="'+id+'"]');
    for(const {a,b} of expected){
      const found=groups.find(g=>g.dataset.a===a&&g.dataset.b===b);
      if(!found){issues.push('edge '+a+' / '+b);continue}
      const line=found.querySelector('path');
      for(const [i,id] of [a,b].entries()){
        const n=card(id)?.getBoundingClientRect();
        if(!n||!n.width){issues.push('hidden node '+id);continue}
        const pt=line.getPointAtLength(i?line.getTotalLength():0).matrixTransform(line.getScreenCTM());
        const x=horizontal?(i?n.left:n.right):(n.left+n.right)/2;
        const y=horizontal?(n.top+n.bottom)/2:(i?n.top:n.bottom);
        if(Math.hypot(pt.x-x,pt.y-y)>3)issues.push('edge endpoint '+id);
      }
    }
  }else if(page==='architecture'&&view.bpSize!=='small'||object&&view.bpSize!=='small')issues.push('missing drawing');
  if(page==='architecture'){
    const route=arch.routes[scene].ids;
    if(!mod||!route.includes(mod)||get('#module-info h3').textContent!==arch.modules[mod].label)issues.push('module mismatch');
    if(all('[data-module]').some(el=>(el.dataset.lit==='true')!==route.includes(el.dataset.module)))issues.push('wrong active set');
  }
  if(object){
    if(get('#focus-entity h2').textContent!==atlas.objects[object].label||get('#entity-info h3').textContent!==atlas.objects[object].label)issues.push('object mismatch');
    if(all('[data-join]').length!==atlas.adjacent[object].length||!get('[data-join][aria-pressed=true]'))issues.push('incomplete joins');
  }
  return {scene,mod,page,object,issues,layout:view.pvLayout,manual:view.pvView,theme:view.theme,lines:groups.length,
          metric:get('#metric')?.value,subset:get('#subset-label')?.textContent,cell:get('[data-cell][aria-pressed=true]')?.dataset.cell};
}

module.exports={inspect,frame,inspectLinked};
