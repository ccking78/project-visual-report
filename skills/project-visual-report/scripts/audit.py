"""Exercise a locally generated report. Requires Playwright for Python and Chromium or Chrome."""
from pathlib import Path
import argparse
import json
import sys
from playwright.sync_api import sync_playwright

SIZES=[(1920,1080),(1440,900),(1366,768),(1024,768),(820,1180),(390,844),(320,568),(844,390)]

def audit(tab,path,shots):
    errors=[]
    def check(ok,msg):
        if not ok:
            errors.append(msg)
    tab.on('pageerror',lambda err:errors.append('JS '+str(err)[:160]))
    tab.on('request',lambda r:check(r.url==path.as_uri() or r.url.startswith('data:'),'存在外部请求'))
    tab.set_default_timeout(3200)
    tab.goto(path.as_uri())
    loc=tab.locator
    def click(s):
        loc(s).first.click()
    def hit(index):
        click(f'[data-page="{index}"]')
    def report():
        if loc('#trail').is_visible():
            click('#view')
    d=json.loads(loc('#project').text_content())
    pages=d['pages']
    n=len(pages)
    def pager(i):
        check(loc('#counter').text_content()==f'{i+1:02} / {n:02}',f'页码不符 {i+1}')
    report()
    check(loc('nav button').count()==n,'导航项数量')
    if shots:
        shots.mkdir(exist_ok=True,parents=True)
    for w,h in SIZES:
        tab.set_viewport_size({'width':w,'height':h})
        for i,p in enumerate(pages):
            hit(i)
            tab.evaluate("() => new Promise(done => requestAnimationFrame(()=>done(true)))")
            pager(i)
            check(loc('h1').text_content()==p['title']+p['focus'],f'标题不符 {i+1}')
            issues=tab.evaluate("""()=> {
                const m=document.querySelector('main'), out=[];
                if(document.documentElement.scrollWidth>innerWidth+1)out.push('页面超宽');
                if(m.clientHeight<120)out.push('可用高度不足');
                for (const e of document.querySelectorAll('main,header,footer,nav,.panel,.band,.module,.record,.lane,.role,.tools,.chips')){
                    if(e.clientWidth && e.scrollWidth>e.clientWidth+3)out.push(e.className||e.tagName);
                }
                if(innerWidth>1100 && innerHeight>=768 && m.scrollHeight>m.clientHeight+3)out.push('电脑需纵向滚动');
                return out
            }""")
            check(not issues,f'{w}×{h} 第 {i+1} 页 {issues}')
            if p['type']=='map':
                loc('.links path').nth(4).wait_for(state='attached',timeout=3200)
                check(loc('.links path').count()>=5,f'{w} 蓝图缺少连线')
            if shots and w in (1440,820,390):
                tab.screenshot(path=str(shots/f'{w}-{i+1:02}.png'))
    tab.set_viewport_size({'width':1440,'height':900})
    hit(0)
    check(loc('#prev').is_disabled(),'首页仍可后退')
    if n>1:
        tab.keyboard.press('ArrowRight')
        pager(1)
        tab.keyboard.press('ArrowLeft')
        pager(0)
        tab.keyboard.press('Space')
        pager(1)
        click('#prev')
        pager(0)
        click('#next')
        pager(1)
    hit(n-1)
    check(loc('#next').is_disabled(),'末页仍可前进')
    click('#theme')
    check(loc('html').get_attribute('data-theme')=='light','浅色切换')
    tab.keyboard.press('t')
    check(loc('html').get_attribute('data-theme')=='dark','深色切换')
    click('#hint')
    check(loc('#detail').text_content()==pages[-1]['tip'],'讲解提示错页')
    tab.keyboard.press('Escape')
    if loc('#screen').is_visible():
        click('#screen')
        tab.wait_for_timeout(260)
        if tab.evaluate('!!document.fullscreenElement'):
            click('#screen')
            tab.wait_for_timeout(190)
            print('全屏进入与退出已操作')
        else:
            print('当前浏览器未进入全屏，需另核')
            if loc('dialog').is_visible():
                click('#close')
    for i,p in enumerate(pages):
        report()
        hit(i)
        for b in loc('main [data-refs]').all():
            ids=b.get_attribute('data-refs').split(',')
            b.click()
            check(all(d['sources'][k] in loc('#detail').text_content() for k in ids),'依据与当前项不符')
            click('#close')
        if p['type']=='map':
            for b in loc('.node').all():
                b.click()
                check(b.get_attribute('aria-pressed')=='true','节点未选中')
                check(loc('.band [aria-pressed=true]').count()>=6,'关联不完整')
            click('[data-tab=why]')
            check('卡在哪里' in loc('aside').inner_text(),'痛点切换')
            click('[data-tab=scene]')
            if not loc('#trail').is_visible():click('#view')
            for s in d['scenes']:
                sid=s['id']
                click(f'[data-select="{sid}"]')
                check(loc('aside h2').text_content()==s['name'],'详情与场景不符')
                for j,target in enumerate(pages):
                    kind=target['type']
                    if kind in ('map','story'):
                        continue
                    click(f'[data-jump="{j}"]')
                    pager(j)
                    check(loc('#trail [aria-pressed=true]').get_attribute('data-select')==sid,'跨页丢失选择')
                    if kind=='value':
                        check(loc('.record:not(.columns)').count()==len(target['rows']) and loc('.record.spot').count()==sum(sid in r.get('scenes',[r['scene']]) for r in target['rows']),'价值行未联动')
                    if kind=='architecture':
                        check(loc('.lit').count()==sum(sid in m['scenes'] for l in target['layers'] for m in l['items']),'架构未联动')
                    if kind=='data' and 'model' in target:
                        check(loc('[data-pvd-object]').count()>0,'数据对象不可见')
                        for item in target['model']['objects']:
                            marker='true' if sid in item.get('scenes',[]) else 'false'
                            check(loc('[data-pvd-object="'+item['id']+'"][data-linked="'+marker+'"]').count()>=1,'对象场景未联动')
                        click('[data-pvd-view="1"]')
                        if target['model'].get('samples') or target['model'].get('axes'):
                            for k in range(len(target['model']['dimensions'])):
                                click(f'[data-pvd-axis="{k}"]')
                                check(loc('[data-pvd-row]').count()>0,'维度未分组')
                            click('[data-pvd-trace]')
                            check(loc('[data-pvd-object][aria-pressed=true]').count()>0,'未回查指标')
                        else:
                            check('待核' in loc('.pvd').inner_text(),'缺少数据缺口')
                    if kind=='data' and 'model' not in target:
                        check(loc('.lane').count()==len(target['lanes']) and loc('.lane.spot').count()==sum(sid in a['scenes'] for a in target['lanes']),'数据域未联动')
                    if kind=='loop':
                        check(loc('[data-case]').count()==len(target['cases']) and loc('[data-case].spot').count()==sum(sid in c['scenes'] for c in target['cases']),'闭环未联动')
                    hit(i)
        if p['type']=='value':
            for k,r in enumerate(dict.fromkeys(a['role'] for a in p['rows'])):
                click(f'[data-role="{k}"]')
                check(loc('.record:not(.columns)').count()==len(p['rows']) and loc('.record.spot').count()==sum(a['role']==r for a in p['rows']),'角色筛选')
                click('[data-reset]')
        if p['type']=='architecture':
            click('[data-module]')
            check(loc('dialog [data-open]').count()>0,'未显示关联场景')
            click('[data-open]')
            check(loc('#trail').is_visible(),'模块回查')
        if p['type']=='loop':
            for k,c in enumerate(p['cases']):
                click(f'[data-case="{k}"]')
                for j,s in enumerate(c['steps']):
                    click(f'[data-step="{j}"]')
                    check(loc('#explain').text_content()==s['text'],'步骤详情错误')
                click('#play')
                check(loc('.step[aria-pressed=true]').get_attribute('data-step')=='0','重播')
                click('#play')
                check('继续' in loc('#play').text_content(),'暂停')
            click('#play')
            loc('.step[data-step="1"][aria-pressed=true]').wait_for(state='visible',timeout=5000)
            check(loc('.step[aria-pressed=true]').get_attribute('data-step')=='1','自动播放')
            click('#hint')
            click('#close')
            check('暂停' not in loc('#play').inner_text(),'查看提示时仍在播放')
    report()
    tab.set_viewport_size({'width':390,'height':844})
    hit(0)
    if n>1:
        tab.evaluate("""()=>{let e=document.querySelector('main'),t=x=>new Touch({identifier:2,target:e,clientX:x,clientY:155});
        e.dispatchEvent(new TouchEvent('touchstart',{touches:[t(310)]}));
        e.dispatchEvent(new TouchEvent('touchend',{changedTouches:[t(75)]}));}""")
        pager(1)
    for i,p in enumerate(pages):
        if p['type']!='map':
            continue
        hit(i)
        click('.band.c1 .node')
        check(loc('aside').is_visible() and loc('.band.c1 button[aria-pressed=true]').count()>=1,'手机场景未展开')
        if loc('aside [data-jump]').count():
            click('aside [data-jump]')
            check(loc('#trail').is_visible(),'手机跨页丢失场景')
        report()
    print(f"{n} 页 · {len(d['scenes'])} 个场景 · {len(SIZES)} 种视口 · {len(errors)} 项异常")
    for error in errors:
        print(error)
    return int(bool(errors))

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('html',type=Path)
    ap.add_argument('--browser',help='本机 Chrome 或 Chromium 路径')
    ap.add_argument('--shots',type=Path,help='可选，使用本次任务的新截图目录')
    a=ap.parse_args()
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=a.browser,headless=True,args=['--disable-extensions','--disable-background-networking'])
        try:
            tab=browser.new_page(offline=True,reduced_motion='reduce',has_touch=True)
            return audit(tab,a.html.resolve(),a.shots)
        finally:
            browser.close()

if __name__=='__main__':
    sys.exit(main())
