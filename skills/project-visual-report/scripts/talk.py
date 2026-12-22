"""Attach a public, local-only presentation clock to a complete HTML report."""
import argparse
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from runpy import run_path

ASSETS = Path(__file__).resolve().parents[1] / 'assets'


def require(ok, msg):
    if not ok:
        raise ValueError(msg)


def unique(pairs):
    d = {}
    for k, v in pairs:
        require(k not in d, f'Duplicate key: {k}')
        d[k] = v
    return d


def read_plan(path):
    return json.loads(path.read_text(encoding='utf-8-sig'), object_pairs_hook=unique)


def check(plan):
    require(isinstance(plan, dict) and set(plan) <= {'pages', 'routes', 'adapt', 'custom', 'review'}, 'Unexpected talk field')
    for opt in ('adapt', 'custom', 'review'):
        require(type(plan.get(opt, False)) is bool, opt + ' must be boolean')
    pages, routes = plan.get('pages'), plan.get('routes', [])
    require(isinstance(pages, list) and pages, 'Missing talk pages')
    must = set()
    for i, p in enumerate(pages, 1):
        fields = {'title', 'core', 'cue', 'short', 'bridge'}
        require(isinstance(p, dict) and set(p) - {'quickCue','minKeep'} == fields | {'priority'}, f'Check public fields on page {i}')
        require(all(isinstance(p[k], str) and p[k].strip() for k in fields), f'Empty prompt on page {i}')
        require(type(p['priority']) is int and 0 <= p['priority'] <= 3, f'Bad priority on page {i}')
        if 'quickCue' in p:
            require(isinstance(p['quickCue'], str) and p['quickCue'].strip(), 'Check quickCue')
        if 'minKeep' in p:
            require(type(p['minKeep']) is int and p['minKeep'] > 0, 'minKeep must be positive seconds')
        if p['priority'] < 2:
            must.add(i)
    require(any(p['priority'] == 0 for p in pages), 'Mark core content P0')
    require(isinstance(routes, list), 'Expected routes list')
    require(routes or not (plan.get('custom') or plan.get('adapt')), 'Dynamic timing needs a timed route')
    names = set()
    for r in routes:
        require(isinstance(r, dict) and set(r) == {'name','total','qa','reserve','steps'}, 'Invalid route keys')
        name = r['name']
        require(isinstance(name, str) and name.strip() and name not in names, 'Route names must be unique')
        names.add(name)
        require(all(type(r[k]) is int and r[k] >= 0 for k in ('total','qa','reserve')), 'Use whole nonnegative seconds')
        require(isinstance(r['steps'], list) and r['steps'], 'Missing route steps')
        seen = set()
        seconds = r['qa'] + r['reserve']
        for row in r['steps']:
            require(isinstance(row, list) and len(row) == 6 and all(type(v) is int and v >= 0 for v in row),
                    'Expected [page, speech, action, wait, transition, minimum] in whole seconds')
            i, *parts, minimum = row
            require(1 <= i <= len(pages) and i not in seen, f'Bad or repeated page {i} in {name}')
            seen.add(i)
            require(sum(parts) > 0 and minimum <= sum(parts) and
                    (i not in must or minimum > 0), f'Invalid protected minimum on page {i}')
            if not minimum:
                require(pages[i-1].get('minKeep', 0) <= sum(parts), f'Check minKeep on page {i}')
            seconds += sum(parts)
        require(must <= seen, f'Missing required pages {sorted(must - seen)}')
        require(seconds == r['total'], f'{name}: expected {r["total"]}s, allocated {seconds}s incl. Q&A and reserve')
    raw = json.dumps(plan, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
    require(not re.search(r'(?:\b[A-Za-z]:[\\/]|/(?:home|Users)/|sk-[\w-]{18,}|-----BEGIN .*PRIVATE KEY|Bearer\s+[\w.-]{12,})', raw, re.I),
            'Remove private paths and secrets from the plan')
    return raw.replace('<', r'\u003c').replace('>', r'\u003e').replace('&', r'\u0026')


class Scan(HTMLParser):
    def __init__(self):
        super().__init__()
        self.slides = []
        self.legacy = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        key = a.get('id') or ''
        require(not key.startswith('pvt-'), 'Reserved pvt- ID or assistant already attached')
        if key == 'project' and tag == 'script':
            self.legacy = True
        if 'data-pv-slide' in a:
            self.slides.append(a['data-pv-slide'])


def attach(html, plan, legacy=False):
    safe = check(plan)
    scan = Scan()
    scan.feed(html)
    scan.close()
    if legacy:
        require(scan.legacy, 'Legacy report expected')
    else:
        numbers = [str(i+1) for i in range(len(plan['pages']))]
        require(sorted(scan.slides) == sorted(numbers),
                'Mark each persistent navigation button data-pv-slide="1", "2", ... exactly once')
    head = re.search(r'</head\s*>', html, re.I)
    body = list(re.finditer(r'</body\s*>', html, re.I))
    require(head and body and head.end() < body[-1].start(), 'Expected complete HTML')
    def asset(filename):
        return (ASSETS / filename).read_text(encoding='utf-8')
    extra = asset('talk-extra.js') if any(plan.get(k) for k in ('adapt','custom','review')) else ''
    css = '<style id="pvt-style">' + asset('talk.css') + '</style>\n'
    js = '<script type="application/json" id="pvt-plan">' + safe + '</script>\n'
    js += '<script id="pvt-engine">(()=>{\n"use strict";\n' + extra + '\n' + asset('talk.js') + '\n})();</script>\n'
    i, j = head.start(), body[-1].start()
    return html[:i] + css + html[i:j] + js + html[j:]


def legacy_plan(pages):
    # Older files carry only a page total. Do not infer a speech/operation split.
    prompts = []
    for i, p in enumerate(pages):
        prompts.append(dict(title=p['label'], core=p['title']+p['focus'], priority=0,
                            cue=p['tip'], short=p.get('conclusion') or p['title']+p['focus'],
                            bridge='接下来讲'+pages[i+1]['label'] if i+1 < len(pages) else '回顾结论与适用范围'))
    plan = {'pages': prompts}
    if all('seconds' in p for p in pages):
        rows = [[i, p['seconds'], 0, 0, 0, p['seconds']] for i, p in enumerate(pages, 1)]
        plan['routes'] = [dict(name='原稿', total=sum(r[1] for r in rows), qa=0, reserve=0, steps=rows)]
    return plan


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('source', type=Path)
    ap.add_argument('output', type=Path)
    ap.add_argument('--plan', type=Path, required=True)
    ap.add_argument('--own-views', action='store_true', help='Keep an existing custom responsive solution')
    a = ap.parse_args()
    try:
        require(a.output.suffix.lower() == '.html' and not a.output.is_symlink(), 'Choose a new .html file')
        html = a.source.read_text(encoding='utf-8-sig')
        if not a.own_views:
            html = run_path(str(Path(__file__).with_name('finish.py')))['mount'](html)
        result = attach(html, read_plan(a.plan))
        a.output.parent.mkdir(parents=True, exist_ok=True)
        with a.output.open('x', encoding='utf-8', newline='') as out:
            out.write(result)
    except (OSError, ValueError, TypeError) as e:
        ap.error(str(e))


if __name__ == '__main__':
    main()
