"""Test the finished file in an offline chromium context, using project-specific interactions."""
from pathlib import Path
from argparse import ArgumentParser
import json
import re
from playwright.sync_api import sync_playwright

SIZES=[(1920,1080),(1440,900),(1366,768),(1024,768),(820,1180),(390,844),(320,568),(844,390)]

def demand(value,msg):
    if not value:
        raise ValueError(msg)

def verify(page, step, dest, num):
    if 'click' in step:
        page.locator(step['click']).click()
    if 'press' in step:
        page.keyboard.press(step['press'])
    if 'scroll' in step:
        page.locator(step['scroll']).scroll_into_view_if_needed()
    if 'advance' in step:
        page.clock.fast_forward(step['advance'])
    if 'ready' in step:page.locator(step['ready']).wait_for(state='visible')
    if not getattr(page,'_pv_frozen',False):page.evaluate('() => new Promise(done => requestAnimationFrame(()=>done(true)))')
    for sel in step.get('visible',[]):
        page.locator(sel).wait_for(state='visible')
    for sel,count in step.get('count',{}).items():
        demand(page.locator(sel).count()==count,f'{sel} expected {count} nodes')
    for sel,count in step.get('shown',{}).items():
        els=page.locator(sel).all()
        demand(sum(e.is_visible() for e in els)==count,f'{sel} expected {count} visible nodes')
    for sel,need in step.get('text',{}).items():
        el=page.locator(sel)
        demand(el.is_visible(),f'{sel} hidden')
        body=' '.join(el.inner_text().split())
        for phrase in need:
            demand(phrase in body, f'{sel} missing {phrase}')
    for sel in step.get('fits',[]):
        for el in page.locator(sel).all():
            demand(el.evaluate('(e)=>e.scrollWidth<=e.clientWidth+3 && e.scrollHeight<=e.clientHeight+3'),f'Clipping or internal scroll {sel}')
    demand(page.evaluate('document.documentElement.scrollWidth<=innerWidth+2'),'Horizontal overflow')
    if 'shot' in step:
        name=step['shot']
        demand(re.fullmatch('[a-z0-9_-]+',name),'Invalid screenshot name')
        page.screenshot(path=str(dest/f'{num:02}-{name}.png'))

def main():
    ap=ArgumentParser(description=__doc__)
    ap.add_argument('html',type=Path)
    ap.add_argument('plan',type=Path)
    ap.add_argument('dest',type=Path)
    ap.add_argument('--browser')
    a=ap.parse_args()
    plan=json.loads(a.plan.read_text(encoding='utf-8-sig'))
    demand(plan.get('steps'),'Supply at least one test step')
    demand(not a.dest.exists(), 'Choose a new output folder')
    a.dest.mkdir(parents=True)
    errors=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,executable_path=a.browser,args=['--disable-extensions','--disable-background-networking'])
        for w,h in plan.get('sizes',SIZES):
            dst=a.dest/f'{w}x{h}'
            dst.mkdir()
            tab=browser.new_page(offline=True,has_touch=w<=1100,viewport={'width':w,'height':h},reduced_motion='reduce')
            tab.set_default_timeout(2500)
            tab.on('pageerror',lambda err:errors.append(f'{w} JS {str(err)[:180]}'))
            tab.on('request',lambda req:None if req.url==a.html.resolve().as_uri() or req.url.startswith(('data:','blob:')) else errors.append(f'{w} external resource'))
            try:
                if plan.get('clock'):tab.clock.install();tab._pv_frozen=True
                tab.goto(a.html.resolve().as_uri())
                tab.evaluate('document.fonts.ready.then(()=>true)')
                for i,step in enumerate(plan['steps'],1):
                    if w<step.get('min',0) or w>step.get('max',10000):continue
                    try:
                        verify(tab,step,dst,i)
                    except Exception as e:
                        errors.append(f'{w}x{h} step {i} {str(e)[:190]}')
                        tab.screenshot(path=str(dst/'failure.png'))
                        break
                print(w,h,len(list(dst.glob('*.png'))),'screens',flush=True)
            finally:
                tab.close()
        browser.close()
    (a.dest/'results.json').write_text(json.dumps({'errors':errors},ensure_ascii=False),encoding='utf-8')
    for e in errors:print(e)
    raise SystemExit(int(bool(errors)))

if __name__=='__main__':
    main()
