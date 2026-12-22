/* One live DOM. Only explicit previews override the viewport rules. */
(() => {
  'use strict';
  const root = document.documentElement, $ = s => document.querySelector(s);
  const sizes = {phone:390, tablet:820, desktop:1366, wall:1920};
  const names = {phone:'手机',tablet:'平板',desktop:'电脑',wall:'大屏'};
  const mode = w => w <= 640 ? 'phone' : w <= 1100 ? 'tablet' : w < 1800 ? 'desktop' : 'wall';
  const select = document.createElement('select');
  select.id = 'pv-view';
  select.setAttribute('aria-label','显示模式');
  select.title = '显示模式 · 自动跟随窗口或手动预览';
  select.add(new Option('自动','auto'));
  for(const [key,name] of Object.entries(names)) select.add(new Option(name,key));
  const host = $('[data-pv-view-slot]') || $('header .tools');
  if (host) host.append(select);
  else {
    const box = document.createElement('div');
    box.id = 'pv-view-bar';
    box.append(select);
    document.body.prepend(box);
  }
  // Keep a usable way out even if the selected canvas is much wider than a phone.
  const reset = document.createElement('button');
  reset.id='pv-auto'; reset.type='button'; reset.hidden=true;
  reset.textContent='返回自动'; document.body.append(reset);
  const styles=[];
  function save(rules) {
    for (const rule of rules) {
      if (rule.media && /(?:min|max)-(?:width|height)/i.test(rule.media.mediaText))
        styles.push([rule.media, rule.media.mediaText]);
      if (rule.cssRules) save(rule.cssRules);
    }
  }
  function media(w,h,on) {
    if (!styles.length && on) {
      for (const sheet of document.styleSheets) {
        if (sheet.href) continue;
        try { save(sheet.cssRules); } catch (_) { /* inaccessible sheet */ }
      }
    }
    for (const [m,orig] of styles) {
      const text=on ? orig.replace(/\(\s*(min|max)-(width|height)\s*:\s*([\d.]+)(px|em|rem)\s*\)/gi,
        (_,edge,axis,val,unit) => {
          const screen=axis==='width'?w:h, bound=Number(val)*(unit==='px'?1:16);
          return (edge==='max'?screen<=bound:screen>=bound)?'(min-width: 0px)':'(max-width: 0px)';
        }) : orig;
      if (text!==m.mediaText) m.mediaText=text;
    }
  }
  let last='', previous='auto', pending;
  function apply() {
    const manual=select.value!=='auto';
    if(root.dataset.pvView!==select.value)root.dataset.pvView=select.value;
    const available=Math.round(root.getBoundingClientRect().width) || root.clientWidth || innerWidth;
    const chosen=manual?select.value:mode(innerWidth);
    const w=manual?sizes[chosen]:innerWidth;
    const fit=manual?Math.min(1,available/w):1;
    const h=Math.round(innerHeight/fit), signature=[select.value,w,h,available].join('/');
    if(last===signature) return;
    last=signature;
    select.options[0].textContent='自动 · '+names[mode(innerWidth)];
    root.dataset.pvLayout=chosen;
    root.style.setProperty('--pv-w',w+'px');
    root.style.setProperty('--pv-h',h+'px');
    root.style.setProperty('--pv-fit',fit);
    root.style.setProperty('--pv-unit',(w/100)+'px');
    root.style.setProperty('--pv-reset-zoom',1/fit);
    reset.hidden=fit>=.78;
    if(manual || previous!=='auto') media(w,h,manual);
    previous=select.value;
    window.ProjectViewport={width:w,height:h,mode:chosen,choice:select.value,scale:fit};
    const label=$('#device');
    if(label)label.textContent=names[chosen];
    window.dispatchEvent(new CustomEvent('pv:layout',{detail:window.ProjectViewport}));
  }
  function change() {
    apply();
    // Notify charts that listen for a window resize without replacing page state.
    window.dispatchEvent(new Event('resize'));
    requestAnimationFrame(apply);
  }
  select.addEventListener('change',change);
  select.addEventListener('keydown',e=>e.stopPropagation());
  select.addEventListener('click',e=>e.stopPropagation());
  reset.addEventListener('click',e=>{
    e.stopPropagation(); select.value='auto'; change(); select.focus({preventScroll:true});
  });
  window.addEventListener('resize',()=>{
    cancelAnimationFrame(pending); pending=requestAnimationFrame(apply);
  });
  apply();
})();
