// Optional route editing, compression and session review. Pure planning, no clock.
function talkExtras(api) {
  const {plan, pages, $, set, time, fmt, item, paint, change, source} = api;
  const controls = $('more');
  let offer = null;
  if (plan.custom) {
    controls.insertAdjacentHTML('beforeend',
      '<div class="pvt-row"><label for="pvt-mins">总时长（分）</label><input type="number" id="pvt-mins" min="0.01" step="any" inputmode="decimal"><button type="button" id="pvt-fit">生成路线</button></div><small id="pvt-fit-note" role="status"></small>');
    $('fit').onclick = () => {
      const total = Math.round($('mins').valueAsNumber * 60);
      const base = source();
      if (!Number.isSafeInteger(total) || total <= 0) return set('fit-note','请输入有效分钟数。');
      const floor = base.steps.reduce((n,s)=>n+s.min,0);
      if(total < floor + base.qa) return set('fit-note','必讲与答疑至少需要 '+time(floor + base.qa)+'，请延长时间或重新审定内容。');
      const reserve = Math.min(total-base.qa-floor, Math.round(total*base.reserve/base.total));
      const original = base.total-base.qa-base.reserve;
      const target = Math.min(original,total-base.qa-reserve);
      const draft = { ...base, name:'自定义', total, reserve:total-base.qa-target, steps:base.steps.map(s=>({...s})) };
      shorten(draft, original-target, () => 0, new Set());
      draft.steps = draft.steps.filter(s=>s.sec>0);
      draft.reserve=total-base.qa-draft.steps.reduce((n,s)=>n+s.sec,0);
      for (const s of draft.steps) s.original=s.sec;
      change(draft,true);
      set('fit-note', target<original?'已按优先级压缩，保留必讲页和答疑。':'已保留全部内容，富余时间转为机动。');
    };
  }

  // Reduce the lowest priority first. Never reclaim elapsed or protected time.
  function shorten(route, deficit, actual, done) {
    const edits=[];
    for (const s of [...route.steps].sort((a,b)=>pages[b.i].priority-pages[a.i].priority)) {
      if (deficit<=0) break;
      if (done.has(s.i)) continue;
      const spent=actual(s.i);
      let save=Math.min(deficit,Math.max(0,s.sec-Math.max(spent,s.min)));
      if(!save) continue;
      // An optional page may move to reference. Don't leave an unpresentable fragment.
      const keep=pages[s.i].minKeep || Math.min(s.original,10);
      if(!s.min && s.sec-save<keep) save=s.sec-spent;
      s.sec-=save;
      deficit=Math.max(0,deficit-save);
      const tip=!s.sec?'转为备查':s.sec===spent?'本页讲到这里':'精简至 '+time(s.sec);
      edits.push(pages[s.i].title+' · '+tip+'（省 '+time(save)+'）');
    }
    return {edits,deficit};
  }

  if (plan.adapt) {
    $('suggest').hidden=false;
    $('adopt').onclick=()=>{
      if(!offer) return;
      const r=api.state().route;
      r.steps=offer.steps;
      offer=null;
      paint(true);
    };
    $('keep').onclick=()=>{api.state().route.dismiss=true; paint(true)};
    $('undo').onclick=()=>{
      const r=api.state().route;
      r.dismiss=false;
      for(const s of r.steps) s.sec=s.original;
      paint(true);
    };
  }

  function update() {
    const {route,done,used,total,phase,gap}=api.state();
    if(plan.adapt) {
      const show = route.total && gap>0 && phase!=='ended' && !route.dismiss;
      $('advice').hidden=!show;
      $('undo').hidden=!(route.dismiss||route.steps.some(s=>s.original!==s.sec));
      offer=null;
      if(show) {
        const draft={steps:route.steps.map(s=>({...s}))};
        const {edits,deficit}=shorten(draft,gap,i=>used[i],done);
        const rest=deficit>0?'仍缺 '+time(deficit)+'，请协商延时或调整范围。':'';
        set('gap','需节省 '+time(gap)+' · 保留必讲与答疑');
        set('list',[...edits,rest].join('\n'));
        $('adopt').hidden=$('keep').hidden=!edits.length;
        if(edits.length) offer=draft;
      }
    }
    if (!plan.review || phase!=='ended') return;
    $('review').hidden=false;
    const lines=$('rows');
    lines.replaceChildren();
    const header=item('div','pvt-grid');
    for(const title of ['本次演练','计划','实际','偏差']) header.append(item('b','',title));
    lines.append(header);
    let largest=0, slow;
    const order=route.steps.map(s=>s.i);
    pages.forEach((p,i)=>{if(!order.includes(i)&&used[i])order.push(i)});
    for(const i of order) {
      const s=route.steps.find(q=>q.i===i), row=item('div','pvt-grid');
      const goal=s?.original || 0, delta=used[i]-goal;
      for(const str of [pages[i].title,route.total?time(goal):'—',time(used[i]),route.total?fmt(delta):'—']) row.append(item('span','',str));
      lines.append(row);
      if(delta>largest) {largest=delta;slow=i}
    }
    const limit=route.total-route.qa;
    const length=route.steps.reduce((n,s)=>n+s.original,0);
    set('sum','实讲 '+time(total)+(route.total?' · 较原计划 '+fmt(total-length)+' · '+(total>limit?'超时 ':'剩余 ')+time(Math.abs(total-limit)):''));
    const missing=pages.filter((p,i)=>p.priority<2 && !done.has(i)).map(p=>p.title);
    const tips=[];
    if(missing.length)tips.push('待补讲 · '+missing.join('、'));
    if(route.total&&largest) tips.push('复讲时精简「'+pages[slow].title+'」 · '+pages[slow].short);
    set('lesson',tips.join('。')||'记录仅在本次页面中保留。');
  }
  return update;
}
